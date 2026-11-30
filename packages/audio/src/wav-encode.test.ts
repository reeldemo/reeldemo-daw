import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { renderProjectWavStub } from './render-wav-stub.js';
import { encodeWav, readWavDataByteLength, readWavSampleRate, wavIsRiff } from './wav-encode.js';
import type { RenderResult } from './types.js';

function stubRender(project: ReturnType<typeof createEmptyProject>): RenderResult {
  const wav = renderProjectWavStub(project);
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const sampleRate = view.getUint32(24, true);
  const channels = view.getUint16(22, true);
  const pcm16 = new Int16Array(wav.buffer, wav.byteOffset + 44);
  return { sampleRate, channels, format: 'int16', samples: pcm16 };
}

describe('encodeWav', () => {
  it('writes valid 16-bit RIFF', () => {
    const project = createEmptyProject();
    const wav = encodeWav(stubRender(project), 16);
    expect(wavIsRiff(wav)).toBe(true);
    expect(readWavSampleRate(wav)).toBe(44_100);
    expect(readWavDataByteLength(wav)).toBeGreaterThan(0);
  });

  it('writes valid 24-bit RIFF', () => {
    const project = createEmptyProject();
    const wav = encodeWav(stubRender(project), 24);
    expect(wavIsRiff(wav)).toBe(true);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint16(34, true)).toBe(24);
  });
});