import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the build works from any path: Vercel, Netlify, a sub-folder or a plain file host.
// The /api proxy lets ?transport=remote work locally: run `npm run serve:api` (needs DATABASE_URL),
// then the dev server and preview forward real API calls to it, like Netlify does in production.
const proxy = { '/api': { target: 'http://localhost:8788', changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy },
  preview: { proxy },
});
