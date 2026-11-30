import { base64ToUint8Array, mixdownFilename, uint8ArrayToBase64 } from './bytes.js';
import { describe, expect, it } from 'vitest';

describe('bytes', () => {
  it('round-trips base64 without Buffer', () => {
    const input = new Uint8Array([0, 1, 2, 250, 255]);
    const encoded = uint8ArrayToBase64(input);
    const decoded = base64ToUint8Array(encoded);
    expect([...decoded]).toEqual([...input]);
  });

  it('builds safe mixdown filenames', () => {
    expect(mixdownFilename('Dark Tribal!')).toBe('Dark-Tribal.wav');
  });
});