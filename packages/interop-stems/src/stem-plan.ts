import type { Project, Track } from '@reeldemo/core';

export interface PlannedStem {
  track: Track;
  index: number;
  fileBaseName: string;
}

export interface SkippedAudioStemTrack {
  trackId: string;
  trackName: string;
}

const MAX_NAME_LEN = 80;

export function sanitizeStemFileLabel(name: string): string {
  const trimmed = name.trim() || 'Track';
  return trimmed
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_NAME_LEN);
}

export function stemWavFileName(index: number, trackName: string, bitDepth?: 16 | 24): string {
  const num = String(index + 1).padStart(2, '0');
  const label = sanitizeStemFileLabel(trackName);
  const base = `${num} ${label}`;
  if (bitDepth === 24) return `${base}-24bit.wav`;
  return `${base}.wav`;
}

export function stemFlacFileName(index: number, trackName: string): string {
  const num = String(index + 1).padStart(2, '0');
  return `${num} ${sanitizeStemFileLabel(trackName)}.flac`;
}

export function stemMidFileName(index: number, trackName: string): string {
  const num = String(index + 1).padStart(2, '0');
  return `${num} ${sanitizeStemFileLabel(trackName)}.mid`;
}

export function planStems(project: Project): {
  stems: PlannedStem[];
  skippedMutedTrackIds: string[];
  skippedAudioTrackIds: string[];
  skippedAudioTracks: SkippedAudioStemTrack[];
} {
  const stems: PlannedStem[] = [];
  const skippedMutedTrackIds: string[] = [];
  const skippedAudioTrackIds: string[] = [];
  const skippedAudioTracks: SkippedAudioStemTrack[] = [];
  let index = 0;
  for (const track of project.tracks) {
    if (track.muted) {
      skippedMutedTrackIds.push(track.id);
      continue;
    }
    if (track.type === 'audio') {
      skippedAudioTrackIds.push(track.id);
      skippedAudioTracks.push({ trackId: track.id, trackName: track.name });
      continue;
    }
    stems.push({
      track,
      index: index++,
      fileBaseName: sanitizeStemFileLabel(track.name),
    });
  }
  return { stems, skippedMutedTrackIds, skippedAudioTrackIds, skippedAudioTracks };
}