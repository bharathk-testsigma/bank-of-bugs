// Postgres storage driver for the real backend (Neon in production, local Postgres in tests).
// The same business rules in src/backend/server.ts run unchanged: this driver only swaps where
// the bank's data lives. Each tester gets an isolated sandbox (one JSONB row), and a Postgres
// advisory lock serializes requests per sandbox so two machines can't overwrite each other.
import pg from 'pg';
import type { DB } from '../src/backend/types';
import { createSeed, SEED_VERSION } from '../src/backend/seed';
import type { StorageDriver } from '../src/backend/storage';

const { Pool } = pg;

let pool: pg.Pool | null = null;
function getPool(): pg.Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  pool = new Pool({
    connectionString: url,
    max: 3,
    // Neon's free plan scales compute to zero when idle, which kills open sockets.
    // Short idle timeout discards stale clients, and the error handler stops a dying
    // idle client from crashing the whole function instance (the cause of cold 502s).
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    ssl: /neon\.tech|neon\.com|sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
  });
  pool.on('error', () => { /* dead idle client (e.g. Neon scaled to zero); pool discards it */ });
  return pool;
}

let schemaReady: Promise<void> | null = null;
function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getPool()
      .query(
        `CREATE TABLE IF NOT EXISTS sandboxes (
           id text PRIMARY KEY,
           version int NOT NULL,
           data jsonb NOT NULL,
           updated_at timestamptz NOT NULL DEFAULT now()
         )`
      )
      .then(() => undefined);
  }
  return schemaReady;
}

// A Netlify Function instance handles one request at a time, so per-request state can be module level.
let sandbox = 'default';
let tx: pg.PoolClient | null = null;

/** Sets which tester's sandbox the next request works in. Call before handle(). */
export function setSandbox(id: string) {
  sandbox = /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : 'default';
}

async function load(client: pg.PoolClient): Promise<DB> {
  const got = await client.query('SELECT version, data FROM sandboxes WHERE id = $1', [sandbox]);
  if (got.rows.length && got.rows[0].version === SEED_VERSION) return got.rows[0].data as DB;
  const fresh = createSeed();
  await save(client, fresh);
  return fresh;
}

async function save(client: pg.PoolClient, db: DB): Promise<void> {
  await client.query(
    `INSERT INTO sandboxes (id, version, data, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (id) DO UPDATE SET version = $2, data = $3, updated_at = now()`,
    [sandbox, db.version, JSON.stringify(db)]
  );
}

export const pgDriver: StorageDriver = {
  async loadDb() {
    if (!tx) throw new Error('loadDb outside serial()');
    return load(tx);
  },
  async saveDb(db) {
    if (!tx) throw new Error('saveDb outside serial()');
    return save(tx, db);
  },
  // One transaction per request, holding a per-sandbox advisory lock: requests to the same
  // sandbox run one after another (no lost updates), different sandboxes run in parallel.
  async serial<T>(task: () => Promise<T>): Promise<T> {
    // Opening the transaction can fail on a connection that died while Neon was scaled
    // to zero. Nothing has run yet at that point, so retrying on a fresh connection is
    // safe; the retry also gives Neon's compute time to wake.
    const client = await (async () => {
      for (let attempt = 1; ; attempt++) {
        let c: pg.PoolClient | null = null;
        try {
          await ensureSchema();
          c = await getPool().connect();
          await c.query('BEGIN');
          await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['sandbox:' + sandbox]);
          return c;
        } catch (e) {
          schemaReady = null;
          if (c) {
            await c.query('ROLLBACK').catch(() => undefined);
            c.release(true);
          }
          if (attempt >= 3) throw e;
          await new Promise((r) => setTimeout(r, 300 * attempt));
        }
      }
    })();
    try {
      tx = client;
      const out = await task();
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      tx = null;
      client.release();
    }
  },
};

/** Drops sandboxes idle for 14+ days. Called occasionally (on resets); errors are ignored. */
export async function cleanupStale(): Promise<void> {
  try {
    await ensureSchema();
    await getPool().query(`DELETE FROM sandboxes WHERE updated_at < now() - interval '14 days'`);
  } catch {
    /* best effort */
  }
}
