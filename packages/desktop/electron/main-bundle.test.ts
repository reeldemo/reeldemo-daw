import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, beforeAll } from 'vitest';

const desktopRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mainBundle = path.join(desktopRoot, 'dist-electron', 'main.js');
const buildScript = path.join(desktopRoot, 'scripts', 'build-electron.mjs');

function stripQuotedStrings(source: string): string {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '');
}

describe('bundled Electron main (ESM)', () => {
  beforeAll(() => {
    execFileSync(process.execPath, [buildScript], { cwd: desktopRoot, stdio: 'inherit' });
  });

  it('defines __dirname when the bundle references it', () => {
    const main = readFileSync(mainBundle, 'utf8');
    if (!/\b__dirname\b/.test(main)) return;
    expect(main).toMatch(/(?:const|let|var)\s+__dirname\s*=/);
  });

  it('does not call bare require() without createRequire / esbuild helper', () => {
    const main = readFileSync(mainBundle, 'utf8');
    const stripped = stripQuotedStrings(main);
    const offenders = stripped
      .split('\n')
      .map((line) => line.trim())
      .filter(
        (line) =>
          /\brequire\s*\(/.test(line) &&
          !line.includes('__require') &&
          !line.includes('createRequire') &&
          !line.startsWith('//'),
      );
    expect(offenders, offenders.join('\n')).toEqual([]);
  });
});