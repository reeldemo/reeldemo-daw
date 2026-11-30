import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const flacRuntimeStub = path.resolve(appDir, '../interop-audio/src/flac-runtime.stub.ts');
const flacRuntimeDist = path.resolve(appDir, '../interop-audio/dist/flac-runtime.js');
const flacRuntimeSrc = path.resolve(appDir, '../interop-audio/src/flac-runtime.ts');
const encodeFlacStub = path.resolve(appDir, '../interop-stems/src/encode-flac.stub.ts');
const encodeFlacDist = path.resolve(appDir, '../interop-stems/dist/encode-flac.js');
const encodeFlacSrc = path.resolve(appDir, '../interop-stems/src/encode-flac.ts');

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'stub-interop-audio-flac-runtime',
      enforce: 'pre',
      resolveId(source, importer) {
        const fromInteropAudio =
          importer?.includes(`${path.sep}interop-audio${path.sep}`) ||
          importer?.includes('/interop-audio/');
        const fromInteropStems =
          importer?.includes(`${path.sep}interop-stems${path.sep}`) ||
          importer?.includes('/interop-stems/');
        if (
          fromInteropAudio &&
          (source === './flac-runtime.js' ||
            source === './flac-runtime.ts' ||
            source.endsWith('/flac-runtime.js') ||
            source.endsWith('/flac-runtime.ts'))
        ) {
          return flacRuntimeStub;
        }
        if (
          fromInteropStems &&
          (source === './encode-flac.js' ||
            source === './encode-flac.ts' ||
            source.endsWith('/encode-flac.js') ||
            source.endsWith('/encode-flac.ts'))
        ) {
          return encodeFlacStub;
        }
        if (
          source === flacRuntimeDist ||
          source === flacRuntimeSrc ||
          source.endsWith('/interop-audio/dist/flac-runtime.js') ||
          source.endsWith('/interop-audio/src/flac-runtime.ts') ||
          source.endsWith('/interop-audio/src/flac-runtime.js')
        ) {
          return flacRuntimeStub;
        }
        if (
          source === encodeFlacDist ||
          source === encodeFlacSrc ||
          source.endsWith('/interop-stems/dist/encode-flac.js') ||
          source.endsWith('/interop-stems/src/encode-flac.ts') ||
          source.endsWith('/interop-stems/src/encode-flac.js')
        ) {
          return encodeFlacStub;
        }
        return null;
      },
    },
  ],
  server: { port: 5173, strictPort: true },
  optimizeDeps: {
    include: ['@alexanderolsen/libsamplerate-js'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    rollupOptions: {
      external: (id) => id.startsWith('node:'),
    },
  },
  resolve: {
    alias: [
      { find: flacRuntimeDist, replacement: flacRuntimeStub },
      { find: flacRuntimeSrc, replacement: flacRuntimeStub },
      { find: encodeFlacDist, replacement: encodeFlacStub },
      { find: encodeFlacSrc, replacement: encodeFlacStub },
    ],
  },
});