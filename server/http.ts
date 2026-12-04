// Web-standard Request -> Response wrapper around the bank's handler, used by both the
// Netlify Function (production) and the local test server, so tests exercise the shipped path.
import { handle } from '../src/backend/server';
import { setStorageDriver } from '../src/backend/storage';
import { pgDriver, setSandbox, cleanupStale } from './pg-storage';

setStorageDriver(pgDriver);

export async function handleHttp(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const m = url.pathname.match(/\/api(\/.*)$/);
  if (!m) return json(404, { error: { code: 'NOT_FOUND', message: 'This page or action doesn’t exist.' } });
  const path = m[1];

  setSandbox(req.headers.get('x-sandbox') || 'default');

  let body: unknown = undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const text = await req.text();
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }
  }
  const auth = req.headers.get('authorization');

  if (req.method === 'POST' && path === '/playground/reset') void cleanupStale();

  let res;
  try {
    res = await handle({
      method: req.method,
      path,
      query: Object.fromEntries(url.searchParams.entries()),
      body,
      token: auth && auth.startsWith('Bearer ') ? auth.slice(7) : null,
    });
  } catch (e) {
    // Never let the function itself crash into a bare 502: the app gets a real error envelope.
    console.error('backend error', e);
    return json(500, { error: { code: 'SERVER_ERROR', message: 'Something went wrong on our side. Please try again.' } });
  }

  // A simulated network failure can't abort a real connection from a function, so it travels
  // as a marked 502 that the remote client turns into the same NETWORK error testers assert on.
  if (res.networkError) {
    return new Response(null, { status: 502, headers: { 'X-Simulated': 'network', 'Cache-Control': 'no-store' } });
  }
  return json(res.status, res.body);
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Served-By': 'bug-syndicate-server' },
  });
}
