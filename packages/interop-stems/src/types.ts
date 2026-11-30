import type { WavBitDepth } from '@reeldemo/audio';

export type StemExportFormat = 'wav' | 'flac';

export interface StemExportOptions {
  format?: StemExportFormat;
  bitDepth?: WavBitDepth;
  /** Extra silence after the last clip, in seconds (clamped 0–10). */
  tailSeconds?: number;
  /** When true, emit a type-0 SMF per stem beside each audio file. */
  includeMidi?: boolean;
}

export interface StemFilePayload {
  fileName: string;
  mimeType: string;
  data: Uint8Array;
  byteLength: number;
  trackId: string;
  trackName: string;
}

export interface SkippedAudioStemTrack {
  trackId: string;
  trackName: string;
}

export interface StemExportResult {
  files: StemFilePayload[];
  stub: boolean;
  sampleRate: number;
  frameLength: number;
  skippedMutedTrackIds: string[];
  /** Audio arrangement tracks are not rendered until engine L4. */
  skippedAudioTrackIds: string[];
  skippedAudioTracks: SkippedAudioStemTrack[];
}

export interface MixdownExportOptions {
  format?: StemExportFormat;
  bitDepth?: WavBitDepth;
  tailSeconds?: number;
}

export interface MixdownExportResult {
  format: StemExportFormat;
  fileName: string;
  mimeType: string;
  data: Uint8Array;
  byteLength: number;
  stub: boolean;
  sampleRate: number;
  bitDepth: WavBitDepth;
  frameLength: number;
}