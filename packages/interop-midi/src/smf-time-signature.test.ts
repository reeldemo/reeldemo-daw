import { describe, expect, it } from 'vitest';

import { readSmfToInterop } from './smf-read.js';

/** Minimal SMF type 0 with time-signature meta `ff 58 04 04 02 18 08` at tick 0. */
function minimalSmf44(): Uint8Array {
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x60,
    0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x0b,
    0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    0x00, 0xff, 0x2f, 0x00,
  ]);
}

describe('readSmf time signature', () => {
  it('imports 4/4 when wire meta is ff580404021808', () => {
    const { interop } = readSmfToInterop('44.smf', minimalSmf44());
    expect(interop.timeSignatureEvents[0]).toEqual({
      positionBar: 0,
      numerator: 4,
      denominator: 4,
    });
  });
});