import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { renderProjectWavStub } from './render-wav-stub.js';

describe('renderProjectWavStub', () => {
  it('writes a valid RIFF header', () => {
    const wav = renderProjectWavStub(createEmptyProject());
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE');
    expect(wav.byteLength).toBeGreaterThan(44);
  });
});