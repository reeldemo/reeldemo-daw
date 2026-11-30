import type { PlanarPcm } from './pcm.js';

/** Web bundle stub — FLAC decode runs in Electron main / Node (libflacjs). */
export async function decodeFlacFile(_bytes: Uint8Array): Promise<PlanarPcm> {
  void _bytes;
  throw new Error(
    'FLAC import is not available in the browser build. Use Electron, or import WAV/AIFF instead.',
  );
}