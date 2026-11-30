import path from 'node:path';
import { chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { DEFAULT_NATIVE_ENGINE_CONFIG } from './config.js';
import { EngineFileRenderError } from './errors.js';
import { renderRequestViaFileMode } from './file-render.js';

const fakesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'fakes');

function fakePath(name: string): string {
  const resolved = path.join(fakesDir, name);
  chmodSync(resolved, 0o755);
  return resolved;
}

const sampleRequest = {
  sampleRate: 44_100,
  lengthSamples: 512,
  tracks: [
    {
      instrumentId: 0,
      params: [0, 0, 0, 0] as [number, number, number, number],
      gainMilli: 1000,
      panMilli: 0,
      mute: 0,
      solo: 0,
      notes: [{ startSample: 0, lengthSamples: 512, pitch: 60, velocity: 100 }],
    },
  ],
};

describe('renderRequestViaFileMode', () => {
  it('renders raw stereo PCM via fake --render-file binary', async () => {
    const out = await renderRequestViaFileMode(
      fakePath('fake-file-raw-success.mjs'),
      { ...DEFAULT_NATIVE_ENGINE_CONFIG, renderTimeoutMs: 10_000, engineDir: fakesDir },
      sampleRequest,
    );
    expect(out.sampleRate).toBe(44_100);
    expect(out.channels).toBe(2);
    expect(out.pcm16.length).toBe(512 * 2);
  });

  it('renders WAV via fake --render-file success binary', async () => {
    const out = await renderRequestViaFileMode(
      fakePath('fake-file-success'),
      { ...DEFAULT_NATIVE_ENGINE_CONFIG, renderTimeoutMs: 10_000, engineDir: fakesDir },
      sampleRequest,
    );
    expect(out.sampleRate).toBe(44_100);
    expect(out.channels).toBe(2);
    expect(out.pcm16.length).toBe(512 * 2);
    const energy = out.pcm16.reduce((acc, s) => acc + Math.abs(s), 0);
    expect(energy).toBeGreaterThan(0);
  });

  it('maps Error frame and exit code from fake failure binary', async () => {
    await expect(
      renderRequestViaFileMode(
        fakePath('fake-file-error'),
        { ...DEFAULT_NATIVE_ENGINE_CONFIG, renderTimeoutMs: 5_000, engineDir: fakesDir },
        sampleRequest,
      ),
    ).rejects.toMatchObject({
      name: 'EngineFileRenderError',
      kind: 'error_frame',
      engineError: { code: 42, message: 'synthetic render failure' },
    });
  });

  it('times out when the fake binary hangs', async () => {
    await expect(
      renderRequestViaFileMode(
        fakePath('fake-file-hang'),
        { ...DEFAULT_NATIVE_ENGINE_CONFIG, renderTimeoutMs: 200, engineDir: fakesDir },
        sampleRequest,
      ),
    ).rejects.toMatchObject({
      name: 'EngineFileRenderError',
      kind: 'timeout',
    });
  });

  it('rejects malformed WAV on exit 0', async () => {
    await expect(
      renderRequestViaFileMode(
        fakePath('fake-file-malformed'),
        { ...DEFAULT_NATIVE_ENGINE_CONFIG, renderTimeoutMs: 5_000, engineDir: fakesDir },
        sampleRequest,
      ),
    ).rejects.toBeInstanceOf(EngineFileRenderError);
  });
});