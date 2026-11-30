import type { Clip, Project } from '@reeldemo/core';

import { DEFAULT_SAMPLE_RATE, TRACK_PARAM_COUNT } from './constants.js';
import type { RenderNote, RenderRequest, RenderTrack } from './messages.js';
import { beatsToSamples } from './timing.js';

const DEFAULT_RENDER_BEATS = 16;
const DEFAULT_INSTRUMENT_ID = 0;

function projectLengthBeats(project: Project): number {
  let end = DEFAULT_RENDER_BEATS;
  for (const clip of Object.values(project.clips)) {
    end = Math.max(end, clip.startBeat + clip.lengthBeats);
  }
  return end;
}

function trackShouldMute(project: Project, trackId: string, trackMuted: boolean): boolean {
  const anySolo = project.tracks.some((t) => t.solo);
  if (!anySolo) return trackMuted;
  const track = project.tracks.find((t) => t.id === trackId);
  return track ? !track.solo : true;
}

function collectNotesForTrack(
  project: Project,
  trackId: string,
  tempo: number,
  sampleRate: number,
): RenderNote[] {
  const notes: RenderNote[] = [];
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return notes;

  for (const clipId of track.clipIds) {
    const clip = project.clips[clipId];
    if (!clip || clip.kind !== 'midi') continue;
    for (const note of clip.notes) {
      const startBeat = clip.startBeat + note.startBeat;
      notes.push({
        startSample: beatsToSamples(startBeat, tempo, sampleRate),
        lengthSamples: Math.max(1, beatsToSamples(note.durationBeats, tempo, sampleRate)),
        pitch: note.pitch,
        velocity: note.velocity,
      });
    }
  }
  notes.sort((a, b) => a.startSample - b.startSample);
  return notes;
}

function volumeToGainMilli(volume: number): number {
  return Math.round(Math.max(0, Math.min(1, volume)) * 1000);
}

/**
 * Maps the core {@link Project} document into a flat {@link RenderRequest} for the native engine.
 */
export function projectToRenderRequest(
  project: Project,
  options?: { sampleRate?: number },
): RenderRequest {
  const sampleRate = options?.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const lengthSamples = beatsToSamples(projectLengthBeats(project), project.tempo, sampleRate);

  const tracks: RenderTrack[] = project.tracks.map((track) => {
    const mute = trackShouldMute(project, track.id, track.muted) ? 1 : 0;
    const params = Array.from({ length: TRACK_PARAM_COUNT }, () => 0) as [
      number,
      number,
      number,
      number,
    ];
    return {
      instrumentId: DEFAULT_INSTRUMENT_ID,
      params,
      gainMilli: volumeToGainMilli(track.volume),
      panMilli: 0,
      mute,
      solo: track.solo ? 1 : 0,
      notes: collectNotesForTrack(project, track.id, project.tempo, sampleRate),
    };
  });

  return { sampleRate, lengthSamples, tracks };
}

/** Exported for tests that need clip-boundary beat→sample behaviour. */
export function midiClipLengthSamples(clip: Clip, tempo: number, sampleRate: number): number {
  return beatsToSamples(clip.lengthBeats, tempo, sampleRate);
}