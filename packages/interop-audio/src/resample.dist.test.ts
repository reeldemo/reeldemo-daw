import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const packageRoot = path.dirname(fileURLToPath(import.meta.url));

describe('resample built dist (Node ESM)', () => {
  it('imports dist/resample.js without named-export errors', async () => {
    const script = `
      import { resamplePlanar } from ${JSON.stringify(path.join(packageRoot, '../dist/resample.js'))};
      const silent = { channelData: [new Float32Array(4)], sampleRate: 44100 };
      const out = await resamplePlanar(silent, 22050);
      if (out.sampleRate !== 22050) process.exit(2);
    `;
    const exit = await new Promise<number>((resolve, reject) => {
      const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
        stdio: 'inherit',
        cwd: packageRoot,
      });
      child.on('error', reject);
      child.on('exit', (code) => resolve(code ?? 1));
    });
    expect(exit).toBe(0);
  });
});