import { createRequire } from 'node:module';

import type { PlanarPcm } from './pcm.js';

type FlacInstance = {
  on(event: 'ready' | 'error', handler: (err?: unknown) => void): void;
};

const require = createRequire(import.meta.url);

let flacReady: Promise<FlacInstance> | null = null;

function loadFlacModule(): Promise<FlacInstance> {
  if (!flacReady) {
    flacReady = new Promise<FlacInstance>((resolve, reject) => {
      const factory = require('libflacjs') as (variant?: string) => FlacInstance;
      // asm.js variant: works in Node/vitest/CI without WASM init races.
      const variant = 'release';
      const Flac = factory(variant);
      const onReady = () => resolve(Flac);
      if (typeof Flac.on === 'function') {
        Flac.on('ready', onReady);
        Flac.on('error', (err: unknown) =>
          reject(err instanceof Error ? err : new Error(String(err))),
        );
      } else {
        onReady();
      }
    });
  }
  return flacReady;
}

function pcmChannelToFloat32(channel: Uint8Array, bitsPerSample: number): Float32Array {
  const bytesPerSample = bitsPerSample / 8;
  const frameCount = Math.floor(channel.byteLength / bytesPerSample);
  const out = new Float32Array(frameCount);
  const view = new DataView(channel.buffer, channel.byteOffset, channel.byteLength);
  const scale =
    bitsPerSample === 8
      ? 128
      : bitsPerSample === 16
        ? 32_768
        : bitsPerSample === 24
          ? 8_388_608
          : 2_147_483_648;
  for (let i = 0; i < frameCount; i++) {
    let sample = 0;
    if (bitsPerSample === 8) {
      sample = view.getUint8(i) - 128;
    } else if (bitsPerSample === 16) {
      sample = view.getInt16(i * 2, true);
    } else if (bitsPerSample === 24) {
      const b0 = channel[i * 3]!;
      const b1 = channel[i * 3 + 1]!;
      const b2 = channel[i * 3 + 2]!;
      let v = b0 | (b1 << 8) | (b2 << 16);
      if (v & 0x80_00_00) v |= ~0xff_ff_ff;
      sample = v;
    } else if (bitsPerSample === 32) {
      sample = view.getInt32(i * 4, true);
    } else {
      throw new Error(`Unsupported FLAC bits per sample: ${bitsPerSample}`);
    }
    out[i] = sample / scale;
  }
  return out;
}

export async function decodeFlacFile(bytes: Uint8Array): Promise<PlanarPcm> {
  const Flac = await loadFlacModule();
  // libflacjs ships a CJS Decoder wrapper; load via createRequire for ESM package.
  const { Decoder } = require('libflacjs/lib/decoder') as {
    Decoder: new (flac: FlacInstance) => {
      decode(flacData: Uint8Array): boolean;
      metadata?: { sampleRate: number; channels: number; bitsPerSample: number };
      getSamples(isInterleaved: false): Uint8Array[];
      destroy(): void;
    };
  };
  const decoder = new Decoder(Flac);
  try {
    if (!decoder.decode(bytes)) {
      throw new Error('FLAC decode failed');
    }
    const meta = decoder.metadata;
    if (!meta) throw new Error('FLAC metadata missing after decode');
    const rawChannels = decoder.getSamples(false);
    const channelData = rawChannels.map((ch) => pcmChannelToFloat32(ch, meta.bitsPerSample));
    return { channelData, sampleRate: meta.sampleRate };
  } finally {
    decoder.destroy();
  }
}