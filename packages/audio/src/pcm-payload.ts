import type { RenderResult } from './types.js';
import type { RenderedPcmPayload } from './rendered-buffer-player.js';

export function renderResultToPcmPayload(result: RenderResult): RenderedPcmPayload {
  const { sampleRate, channels, format, samples } = result;
  const interleavedLength =
    format === 'int16'
      ? (samples as Int16Array).length
      : (samples as Float32Array).length;
  const frameLength = interleavedLength / channels;
  let pcm: ArrayBuffer;
  if (format === 'int16') {
    const src = samples as Int16Array;
    const copy = new Int16Array(src.length);
    copy.set(src);
    pcm = copy.buffer;
  } else {
    const floats = samples as Float32Array;
    const int16 = new Int16Array(floats.length);
    for (let i = 0; i < floats.length; i++) {
      const s = Math.max(-1, Math.min(1, floats[i]!));
      int16[i] = Math.round(s * 32_767);
    }
    pcm = int16.buffer;
  }
  return { sampleRate, channels, frameLength, pcm };
}