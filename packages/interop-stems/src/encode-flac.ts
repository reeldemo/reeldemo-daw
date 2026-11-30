import type { RenderResult, WavBitDepth } from '@reeldemo/audio';

import libflacFactory from 'libflacjs';
import { Encoder } from 'libflacjs/lib/encoder.js';

type FlacInstance = ReturnType<typeof libflacFactory>;

let flacPromise: Promise<FlacInstance> | null = null;

async function getFlac(): Promise<FlacInstance> {
  if (!flacPromise) {
    flacPromise = Promise.resolve().then(() => libflacFactory('min.wasm'));
  }
  return flacPromise;
}

function renderToInt32Interleaved(render: RenderResult, bitDepth: WavBitDepth): Int32Array {
  const { channels } = render;
  const frameCount =
    render.format === 'int16'
      ? (render.samples as Int16Array).length / channels
      : (render.samples as Float32Array).length / channels;
  const scale = bitDepth === 16 ? 32_767 : 8_388_607;
  const interleaved = new Int32Array(frameCount * channels);
  for (let f = 0; f < frameCount; f++) {
    for (let c = 0; c < channels; c++) {
      const idx = f * channels + c;
      let normalized: number;
      if (render.format === 'int16') {
        normalized = (render.samples as Int16Array)[idx]! / 32_767;
      } else {
        normalized = (render.samples as Float32Array)[idx]!;
      }
      normalized = Math.max(-1, Math.min(1, normalized));
      interleaved[idx] = Math.round(normalized * scale);
    }
  }
  return interleaved;
}

/** Encode a rendered buffer as FLAC (MIT libflacjs). */
export async function encodeFlac(
  render: RenderResult,
  bitDepth: WavBitDepth = 16,
): Promise<Uint8Array> {
  const Flac = await getFlac();
  const { sampleRate, channels } = render;
  const data = renderToInt32Interleaved(render, bitDepth);
  const frameCount = data.length / channels;

  const encoder = new Encoder(Flac, {
    sampleRate,
    channels,
    bitsPerSample: bitDepth,
    compression: 5,
    autoOnReady: true,
  });

  encoder.encode(data as Int32Array<ArrayBuffer>, frameCount, true);
  encoder.encode();
  const out = encoder.getSamples();
  encoder.destroy();
  return new Uint8Array(out);
}