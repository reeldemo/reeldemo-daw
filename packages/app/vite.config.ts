import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const flacRuntimeStub = path.resolve(appDir, '../interop-audio/src/flac-runtime.stub.ts');

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      external: (id) =>
        id.includes('flac-runtime') ||
        id.includes('libflacjs') ||
        id.startsWith('node:'),
    },
  },
  resolve: {
    alias: [
      {
        find: /[\\/]interop-audio[\\/](dist|src)[\\/]flac-runtime\.js$/,
        replacement: flacRuntimeStub,
      },
    ],
  },
});