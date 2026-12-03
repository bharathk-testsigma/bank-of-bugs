import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the build works from any path: Vercel, Netlify, a sub-folder or a plain file host.
export default defineConfig({ plugins: [react()], base: './' });
