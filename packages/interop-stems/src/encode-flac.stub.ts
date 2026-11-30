import type { RenderResult, WavBitDepth } from '@reeldemo/audio';

/** Browser bundle stub — FLAC encoding runs in Electron main (libflacjs). */
export async function encodeFlac(_render: RenderResult, _bitDepth?: WavBitDepth): Promise<Uint8Array> {
  void _render;
  void _bitDepth;
  throw new Error('FLAC export is not available in the browser build. Use WAV.');
}