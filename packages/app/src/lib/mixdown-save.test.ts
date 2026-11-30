import { uint8ArrayToBase64 } from '@reeldemo/core';
import { describe, expect, it, vi } from 'vitest';

import { downloadWavBlob } from './mixdown-save.js';

describe('mixdown-save', () => {
  it('downloads wav via blob anchor', () => {
    const click = vi.fn();
    const anchor = {
      href: '',
      download: '',
      rel: '',
      click,
      remove: vi.fn(),
    };
    vi.spyOn(document, 'createElement').mockReturnValue(anchor as unknown as HTMLAnchorElement);
    vi.spyOn(document.body, 'appendChild').mockImplementation(() => anchor as unknown as Node);
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:mock',
      revokeObjectURL: vi.fn(),
    });

    downloadWavBlob(new Uint8Array([1, 2, 3]), 'test.wav');
    expect(click).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('encodes export data without Buffer', () => {
    const encoded = uint8ArrayToBase64(new Uint8Array([72, 73]));
    expect(encoded.length).toBeGreaterThan(0);
  });
});