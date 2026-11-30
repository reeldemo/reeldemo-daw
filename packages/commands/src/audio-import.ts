import '@reeldemo/interop-audio/init';

import {
  findTrack,
  isAudioClip,
  type AudioClip,
  type Project,
} from '@reeldemo/core';
import {
  audioToInteropImport,
  peekPendingAudioMedia,
  takePendingAudioUiMeta,
  type ProcessedAudioImport,
} from '@reeldemo/interop-audio';
import {
  buildImportPreview,
  type ImportReport,
} from '@reeldemo/interop-core';

import { computeAiDiff, type AiDiff } from './ai-diff.js';

export interface StageAudioImportOptions {
  fileName: string;
  fileBytes: Uint8Array;
  startBeat?: number;
  trackId?: string;
  trackName?: string;
  clipName?: string;
}

export interface StageAudioImportResult {
  diff: AiDiff;
  report: ImportReport;
  mediaRelativePath: string;
  pcm24Wav: Uint8Array;
}

function applyAudioUiMeta(project: Project): string | undefined {
  let mediaPath: string | undefined;
  for (const clip of Object.values(project.clips)) {
    if (!isAudioClip(clip)) continue;
    const meta = takePendingAudioUiMeta(clip.sourcePath);
    if (meta) {
      (clip as AudioClip).waveformPeaks = meta.waveformPeaks;
      (clip as AudioClip).originalFileName = meta.originalFileName;
    }
    mediaPath = clip.sourcePath;
  }
  return mediaPath;
}

function moveClipToAudioTrack(
  project: Project,
  trackId: string,
  clipId: string,
): void {
  const track = findTrack(project, trackId);
  const clip = project.clips[clipId];
  if (!track || !clip || track.type !== 'audio') return;
  const oldTrack = findTrack(project, clip.trackId);
  if (oldTrack) {
    oldTrack.clipIds = oldTrack.clipIds.filter((id) => id !== clipId);
  }
  clip.trackId = trackId;
  if (!track.clipIds.includes(clipId)) track.clipIds.push(clipId);
}

export async function stageAudioImportPreview(
  project: Project,
  options: StageAudioImportOptions,
): Promise<StageAudioImportResult> {
  const importResult = await audioToInteropImport(options.fileName, options.fileBytes, {
    tempo: project.tempo,
    startBeat: options.startBeat ?? 0,
    trackName: options.trackName,
    clipName: options.clipName,
  });
  const preview = buildImportPreview(project, importResult, options.fileName);
  const mediaRelativePath = applyAudioUiMeta(preview.stagedProject) ?? '';

  if (options.trackId) {
    const addedClips = Object.values(preview.stagedProject.clips).filter(
      (c) => !project.clips[c.id],
    );
    for (const clip of addedClips) {
      moveClipToAudioTrack(preview.stagedProject, options.trackId, clip.id);
    }
  }

  const diff = computeAiDiff(project, preview.stagedProject, 'Audio import');
  diff.importReport = preview.report;

  const pcm24Wav = mediaRelativePath
    ? (peekPendingAudioMedia(mediaRelativePath) ?? new Uint8Array())
    : new Uint8Array();

  return {
    diff,
    report: preview.report,
    mediaRelativePath,
    pcm24Wav,
  };
}

export type { ProcessedAudioImport };