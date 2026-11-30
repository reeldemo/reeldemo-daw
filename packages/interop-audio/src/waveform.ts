import { mixDownToMono } from './pcm.js';
import type { PlanarPcm } from './pcm.js';

/** Build normalized peak buckets for timeline display. */
export function computeWaveformPeaks(pcm: PlanarPcm, bucketCount = 64): number[] {
  const mono = mixDownToMono(pcm.channelData);
  if (mono.length === 0) return [];
  const buckets = Math.max(1, Math.min(bucketCount, mono.length));
  const block = mono.length / buckets;
  const peaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * block);
    const end = Math.min(mono.length, Math.floor((b + 1) * block));
    let peak = 0;
    for (let i = start; i < end; i++) {
      peak = Math.max(peak, Math.abs(mono[i]!));
    }
    peaks.push(Math.min(1, peak));
  }
  return peaks;
}