/// <reference lib="webworker" />
// Service worker: serves the simulated banking API at ./api/* so every call is a real HTTP request
// (visible in DevTools > Network, with real status codes and real network failures).
import { handle } from './backend/server';

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope + 'api/')) return;
  event.respondWith((async () => {
    const path = '/' + url.pathname.slice((scope + 'api/').length);
    let body: unknown = undefined;
    if (event.request.method !== 'GET' && event.request.method !== 'HEAD') {
      const text = await event.request.text();
      try { body = text ? JSON.parse(text) : undefined; } catch { body = undefined; }
    }
    const auth = event.request.headers.get('authorization');
    const res = await handle({
      method: event.request.method,
      path,
      query: Object.fromEntries(url.searchParams.entries()),
      body,
      token: auth && auth.startsWith('Bearer ') ? auth.slice(7) : null,
    });
    if (res.networkError) return Response.error();
    return new Response(JSON.stringify(res.body), { status: res.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Served-By': 'bug-syndicate-simulator' } });
  })());
});
