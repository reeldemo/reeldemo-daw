import { encodeWav } from '@reeldemo/audio';
import type { ImportReport } from '@reeldemo/interop-core';
import { reportWarning } from '@reeldemo/interop-core';

import { peakAbs, interleavePlanar, type PlanarPcm } from './pcm.js';
import { resamplePlanar } from './resample.js';

export interface NormalizedAudio {
  pcm24Wav: Uint8Array;
  channelCount: number;
  sampleRate: number;
  frameCount: number;
  planar: PlanarPcm;
}

export interface NormalizeOptions {
  targetSampleRate: number;
  report: ImportReport;
  normalizeHeadroomDb?: number;
}

export async function normalizeToPcm24Wav(
  pcm: PlanarPcm,
  options: NormalizeOptions,
): Promise<NormalizedAudio> {
  let working = pcm;
  if (working.sampleRate !== options.targetSampleRate) {
    working = await resamplePlanar(working, options.targetSampleRate);
    options.report.mapped.push(
      `Resampled from ${pcm.sampleRate} Hz to ${options.targetSampleRate} Hz`,
    );
  }

  const channels = working.channelData.length;
  const frameCount = channels > 0 ? working.channelData[0]!.length : 0;
  const interleaved = interleavePlanar(working.channelData);

  const peak = peakAbs(interleaved);
  if (peak > 1) {
    reportWarning(
      options.report,
      'clipping',
      `Peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS; samples clamped to PCM24`,
    );
  }

  const headroomDb = options.normalizeHeadroomDb;
  let gain = 1;
  if (headroomDb !== undefined && peak > 0 && peak > Math.pow(10, -headroomDb / 20)) {
    gain = Math.pow(10, -headroomDb / 20) / peak;
    reportWarning(
      options.report,
      'normalize',
      `Applied ${headroomDb} dB headroom (gain ×${gain.toFixed(3)})`,
    );
  }

  const scaled = new Float32Array(interleaved.length);
  for (let i = 0; i < interleaved.length; i++) {
    scaled[i] = Math.max(-1, Math.min(1, interleaved[i]! * gain));
  }

  const pcm24Wav = encodeWav(
    {
      sampleRate: options.targetSampleRate,
      channels,
      format: 'float32',
      samples: scaled,
    },
    24,
  );

  return {
    pcm24Wav,
    channelCount: channels,
    sampleRate: options.targetSampleRate,
    frameCount,
    planar: working,
  };
}