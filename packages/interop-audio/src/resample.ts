import libSamplerate from '@alexanderolsen/libsamplerate-js';

const { ConverterType, create } = libSamplerate;

import { deinterleave, interleavePlanar } from './pcm.js';
import type { PlanarPcm } from './pcm.js';

/** Resample planar PCM to target rate (libsamplerate, medium quality). */
export async function resamplePlanar(pcm: PlanarPcm, targetSampleRate: number): Promise<PlanarPcm> {
  if (pcm.sampleRate === targetSampleRate) {
    return pcm;
  }
  const channels = pcm.channelData.length;
  if (channels === 0) {
    return { channelData: [], sampleRate: targetSampleRate };
  }
  const interleaved = interleavePlanar(pcm.channelData);
  const src = await create(channels, pcm.sampleRate, targetSampleRate, {
    converterType: ConverterType.SRC_SINC_MEDIUM_QUALITY,
  });
  try {
    const out = src.simple(interleaved);
    const channelData = deinterleave(out, channels);
    return { channelData, sampleRate: targetSampleRate };
  } finally {
    src.destroy();
  }
}