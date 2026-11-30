import decodeAiff from '@audio/decode-aiff';
import decodeWav from '@audio/decode-wav';

import type { AudioFileFormat } from './detect-format.js';
import { detectAudioFormat } from './detect-format.js';
import type { PlanarPcm } from './pcm.js';

export async function decodeAudioFile(
  fileName: string,
  bytes: Uint8Array,
): Promise<{ format: AudioFileFormat; pcm: PlanarPcm }> {
  const format = detectAudioFormat(fileName, bytes);
  switch (format) {
    case 'wav': {
      const pcm = decodeWav(bytes);
      return { format, pcm };
    }
    case 'aiff':
    case 'aifc': {
      const pcm = await decodeAiff(bytes);
      return { format, pcm };
    }
    case 'flac': {
      const { decodeFlacFile } = await import('./flac-runtime.js');
      const pcm = await decodeFlacFile(bytes);
      return { format, pcm };
    }
    default:
      throw new Error(`Unsupported or unknown audio format for file: ${fileName}`);
  }
}