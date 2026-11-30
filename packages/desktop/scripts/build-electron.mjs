#!/usr/bin/env node
/**
 * Bundle Electron main + preload so workspace ESM packages are inlined (no require() of export-only deps).
 * libflacjs stays external (CJS layout breaks when bundled).
 */
import * as esbuild from 'esbuild';
import { mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(pkgRoot, '..');
const outDir = path.join(desktopRoot, 'dist-electron');
const electronDir = path.join(desktopRoot, 'electron');
const repoRoot = path.resolve(desktopRoot, '../..');

const bundleWorkspacePlugin = {
  name: 'electron-main-bundle',
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.path.startsWith('node:')) {
        return { path: args.path, external: true };
      }
      return null;
    });
  },
};

await mkdir(outDir, { recursive: true });

const keep = new Set(['main.js', 'main.js.map', 'preload.js', 'preload.js.map']);
for (const name of await readdir(outDir)) {
  if (!keep.has(name)) {
    await unlink(path.join(outDir, name));
  }
}

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  sourcemap: true,
  logLevel: 'info',
  external: ['electron', 'libflacjs'],
  plugins: [bundleWorkspacePlugin],
  absWorkingDir: repoRoot,
};

await esbuild.build({
  ...shared,
  format: 'esm',
  entryPoints: [path.join(electronDir, 'main.ts')],
  outfile: path.join(outDir, 'main.js'),
});

await esbuild.build({
  ...shared,
  format: 'cjs',
  entryPoints: [path.join(electronDir, 'preload.ts')],
  outfile: path.join(outDir, 'preload.js'),
});