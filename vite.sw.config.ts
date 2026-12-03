import { defineConfig } from 'vite';

// Builds the service worker (the simulated backend) as one classic script at dist/sw.js.
export default defineConfig({
  build: {
    emptyOutDir: false,
    outDir: 'dist',
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'BankOfBugsApi', fileName: () => 'sw.js' },
  },
});
