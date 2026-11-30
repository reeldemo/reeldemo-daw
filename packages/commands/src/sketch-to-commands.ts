import type { Actor } from '@reeldemo/core';
import { inferTrackTypeFromName, presetIdForTrackType } from '@reeldemo/core';
import type { SketchContext, SketchResult } from '@reeldemo/ai-provider';

import type { Command } from './commands.js';

export function buildSketchContextFromProject(
  project: import('@reeldemo/core').Project,
  extras?: Partial<SketchContext>,
): SketchContext {
  const endBeat = extras?.selectionEndBeat;
  let extendFromBeat = extras?.extendFromBeat;
  if (extendFromBeat === undefined && endBeat !== undefined) {
    extendFromBeat = endBeat;
  }

  return {
    projectName: project.name,
    tempo: project.tempo,
    timeSignature: project.timeSignature,
    trackNames: project.tracks.map((t) => t.name),
    existingTracks: project.tracks.map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
    })),
  extendFromBeat,
    ...extras,
  };
}

export function sketchToCommandBatch(sketch: SketchResult, actor: Actor, context?: SketchContext): Command[] {
  const commands: Command[] = [];
  const existingTrackIds = new Set(context?.existingTracks?.map((t) => t.id) ?? []);

  if (sketch.tempo) {
    commands.push({ type: 'set_tempo', actor, payload: { tempo: sketch.tempo } });
  }

  for (const track of sketch.tracks) {
    if (existingTrackIds.has(track.id)) continue;
    const type = track.type ?? inferTrackTypeFromName(track.name);
    commands.push({
      type: 'create_track',
      actor,
      payload: {
        trackId: track.id,
        name: track.name,
        color: track.color,
        type,
      },
    });
    const preset = track.presetId ?? presetIdForTrackType(type);
    commands.push({
      type: 'set_track_instrument',
      actor,
      payload: { trackId: track.id, presetId: preset, params: {} },
    });
  }

  for (const clip of sketch.clips) {
    if (clip.kind !== 'midi') continue;
    commands.push({
      type: 'add_clip',
      actor,
      payload: {
        clipId: clip.id,
        trackId: clip.trackId,
        name: clip.name,
        kind: 'midi',
        startBeat: clip.startBeat,
        lengthBeats: clip.lengthBeats,
      },
    });
    if (clip.notes.length) {
      commands.push({
        type: 'write_notes',
        actor,
        payload: {
          clipId: clip.id,
          mode: 'replace',
          notes: clip.notes,
        },
      });
    }
  }

  if (sketch.summary) {
    const title = sketch.summary.slice(0, 48);
    commands.push({ type: 'rename_project', actor, payload: { name: title } });
  }

  return commands;
}