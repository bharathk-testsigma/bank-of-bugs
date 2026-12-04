// Persistence for the simulated backend: IndexedDB when available (works in pages and service workers),
// otherwise memory. Every request loads, changes and saves the whole database, one request at a time.
import type { DB } from './types';
import { createSeed, SEED_VERSION } from './seed';

const DB_NAME = 'bank-of-bugs';
const STORE = 'kv';
const KEY = 'db';
let memory: DB | null = null;
let idbBroken = false;

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(): Promise<DB | undefined> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => { resolve(req.result as DB | undefined); idb.close(); };
    req.onerror = () => { reject(req.error); idb.close(); };
  });
}

async function idbPut(db: DB): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(db, KEY);
    tx.oncomplete = () => { resolve(); idb.close(); };
    tx.onerror = () => { reject(tx.error); idb.close(); };
  });
}

/**
 * Pluggable storage driver. The browser keeps the default (IndexedDB/memory) driver;
 * the real server (Netlify Function) installs a Postgres driver via setStorageDriver,
 * so server.ts runs the same business rules against a real database.
 */
export interface StorageDriver {
  loadDb(): Promise<DB>;
  saveDb(db: DB): Promise<void>;
  /** Runs tasks so two requests never overwrite each other's changes. */
  serial<T>(task: () => Promise<T>): Promise<T>;
}

let driver: StorageDriver | null = null;
export function setStorageDriver(d: StorageDriver | null) { driver = d; }

export async function loadDb(): Promise<DB> {
  if (driver) return driver.loadDb();
  if (!idbBroken && typeof indexedDB !== 'undefined') {
    try {
      const got = await idbGet();
      if (got && got.version === SEED_VERSION) return got;
      const fresh = createSeed();
      await idbPut(fresh);
      return fresh;
    } catch {
      idbBroken = true;
    }
  }
  if (!memory || memory.version !== SEED_VERSION) memory = createSeed();
  return memory;
}

export async function saveDb(db: DB): Promise<void> {
  if (driver) return driver.saveDb(db);
  if (!idbBroken && typeof indexedDB !== 'undefined') {
    try { await idbPut(db); return; } catch { idbBroken = true; }
  }
  memory = db;
}

/** Runs tasks one after another so two requests never overwrite each other's changes. */
let chain: Promise<unknown> = Promise.resolve();
export function serial<T>(task: () => Promise<T>): Promise<T> {
  if (driver) return driver.serial(task);
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
}
