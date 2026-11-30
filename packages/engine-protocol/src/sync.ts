import type { Clip, Project } from '@reeldemo/core';

import { DEFAULT_SAMPLE_RATE, TRACK_PARAM_COUNT } from './constants.js';
import type { RenderNote, RenderRequest, RenderTrack } from './messages.js';
import { beatRangeToSamples, beatsToSamplesWithTempoMap } from './timing.js';

const DEFAULT_RENDER_BEATS = 16;
const DEFAULT_INSTRUMENT_ID = 0;

export function projectLengthBeats(project: Project): number {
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

function collectNotesForTrack(project: Project, trackId: string, sampleRate: number): RenderNote[] {
  const notes: RenderNote[] = [];
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return notes;
  const tempoMap = project.tempoMap;

  for (const clipId of track.clipIds) {
    const clip = project.clips[clipId];
    if (!clip || clip.kind !== 'midi') continue;
    for (const note of clip.notes) {
      const startBeat = clip.startBeat + note.startBeat;
      const { startSample, lengthSamples } = beatRangeToSamples(
        startBeat,
        note.durationBeats,
        tempoMap,
        sampleRate,
      );
      notes.push({
        startSample,
        lengthSamples,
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
  options?: { sampleRate?: number; tailBeats?: number },
): RenderRequest {
  const sampleRate = options?.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const tailBeats = Math.max(0, options?.tailBeats ?? 0);
  const lengthSamples = beatsToSamplesWithTempoMap(
    projectLengthBeats(project) + tailBeats,
    project.tempoMap,
    sampleRate,
  );

  const tracks: RenderTrack[] = project.tracks
    .filter((track) => track.type !== 'audio')
    .map((track) => {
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
      notes: collectNotesForTrack(project, track.id, sampleRate),
    };
  });

  return { sampleRate, lengthSamples, tracks };
}

/** Exported for tests that need clip-boundary beat→sample behaviour. */
export function midiClipLengthSamples(
  clip: Clip,
  tempoMap: Project['tempoMap'],
  sampleRate: number,
): number {
  return beatRangeToSamples(0, clip.lengthBeats, tempoMap, sampleRate).lengthSamples;
}