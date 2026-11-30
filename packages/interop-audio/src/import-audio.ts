import { DEFAULT_SAMPLE_RATE } from '@reeldemo/core';
import {
  createEmptyInteropProject,
  createImportReport,
  reportDropped,
  reportMapped,
  reportWarning,
  type ImportFileResult,
  type ImportReport,
} from '@reeldemo/interop-core';

import { decodeAudioFile } from './decode-file.js';
import { mediaFileNameFromImport, mediaRelativePath } from './media-name.js';
import { normalizeToPcm24Wav } from './normalize.js';
import { stagePendingAudioMedia } from './pending-media.js';
import { stagePendingAudioUiMeta } from './pending-metadata.js';
import { computeWaveformPeaks } from './waveform.js';

export interface AudioImportContext {
  tempo?: number;
  startBeat?: number;
  trackName?: string;
  clipName?: string;
}

export interface ProcessedAudioImport {
  report: ImportReport;
  mediaFileName: string;
  mediaRelativePath: string;
  pcm24Wav: Uint8Array;
  lengthSamples: number;
  lengthBeats: number;
  sampleRate: number;
  clipName: string;
  trackName: string;
  waveformPeaks: number[];
  originalFileName: string;
  sourceFormat: string;
}

export function beatsFromSamples(samples: number, sampleRate: number, tempo: number): number {
  return (samples / sampleRate) * (tempo / 60);
}

export async function processAudioImport(
  fileName: string,
  bytes: Uint8Array,
  tempo: number,
  options: AudioImportContext = {},
): Promise<ProcessedAudioImport> {
  const report = createImportReport(fileName, 'audio');
  const targetRate = DEFAULT_SAMPLE_RATE;
  const { format, pcm } = await decodeAudioFile(fileName, bytes);
  report.sourceFormat = format;

  reportMapped(report, `Decoded ${format.toUpperCase()} (${pcm.sampleRate} Hz, ${pcm.channelData.length} ch)`);

  if (pcm.channelData.length > 2) {
    reportDropped(report, 'channels', `Ignored ${pcm.channelData.length - 2} extra channel(s); kept stereo`);
    pcm.channelData = pcm.channelData.slice(0, 2);
  }

  const normalized = await normalizeToPcm24Wav(pcm, {
    targetSampleRate: targetRate,
    report,
  });

  const mediaFileName = mediaFileNameFromImport(fileName);
  const relativePath = mediaRelativePath(mediaFileName);
  reportMapped(report, `Normalized to PCM24 WAV at ${targetRate} Hz → ${relativePath}`);

  const lengthBeats = beatsFromSamples(normalized.frameCount, targetRate, tempo);
  const clipName = options.clipName ?? (fileName.replace(/\.[^.]+$/, '') || 'Audio');
  const trackName = options.trackName ?? clipName;

  stagePendingAudioMedia(relativePath, normalized.pcm24Wav);
  stagePendingAudioUiMeta(relativePath, {
    waveformPeaks: computeWaveformPeaks(normalized.planar),
    originalFileName: fileName,
  });

  return {
    report,
    mediaFileName,
    mediaRelativePath: relativePath,
    pcm24Wav: normalized.pcm24Wav,
    lengthSamples: normalized.frameCount,
    lengthBeats,
    sampleRate: targetRate,
    clipName,
    trackName,
    waveformPeaks: computeWaveformPeaks(normalized.planar),
    originalFileName: fileName,
    sourceFormat: format,
  };
}

/** Build registry `ImportFileResult` (default tempo 120 BPM, start at beat 0). */
export async function audioToInteropImport(
  fileName: string,
  bytes: Uint8Array,
  ctx: AudioImportContext = {},
): Promise<ImportFileResult> {
  const tempo = ctx.tempo ?? 120;
  const processed = await processAudioImport(fileName, bytes, tempo, ctx);
  const startBeat = ctx.startBeat ?? 0;
  const interop = createEmptyInteropProject();
  interop.tracks.push({
    name: processed.trackName,
    kind: 'audio',
    clips: [
      {
        kind: 'audio',
        clip: {
          name: processed.clipName,
          startBeat,
          lengthBeats: processed.lengthBeats,
          sourcePath: processed.mediaRelativePath,
          offsetSamples: 0,
          lengthSamples: processed.lengthSamples,
          gain: 1,
          sampleRate: processed.sampleRate,
        },
      },
    ],
  });
  if (tempo !== 120 && !ctx.tempo) {
    reportWarning(
      processed.report,
      'tempo',
      'lengthBeats computed at 120 BPM; merge may not match project tempo until adjusted',
    );
  }
  return { project: interop, report: processed.report };
}

export type { ImportReport };