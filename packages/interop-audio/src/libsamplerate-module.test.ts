import { describe, expect, it } from 'vitest';

import { ConverterType, create } from './libsamplerate-module.js';

describe('libsamplerate-module', () => {
  it('exposes ConverterType and create (Node ESM namespace/default interop)', () => {
    expect(ConverterType.SRC_SINC_MEDIUM_QUALITY).toBeTypeOf('number');
    expect(typeof create).toBe('function');
  });
});