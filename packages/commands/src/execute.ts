import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  removeClip,
  removeTrack,
  setTempo,
  writeNotes,
  type Clip,
  type Project,
  type Track,
} from '@reeldemo/core';

import type { Command } from './commands.js';

export interface ExecuteResult {
  project: Project;
  createdIds: string[];
}

function applyOne(project: Project, cmd: Command): string[] {
  const created: string[] = [];

  switch (cmd.type) {
    case 'create_project': {
      const next = createEmptyProject(cmd.payload.name);
      Object.assign(project, next);
      return created;
    }
    case 'create_track': {
      const trackId = cmd.payload.trackId ?? createId('trk');
      const track: Track = {
        id: trackId,
        name: cmd.payload.name,
        color: cmd.payload.color ?? '#3f595b',
        muted: false,
        solo: false,
        volume: 0.8,
        clipIds: [],
      };
      addTrack(project, track);
      created.push(trackId);
      return created;
    }
    case 'delete_track':
      removeTrack(project, cmd.payload.trackId);
      return created;
    case 'add_clip': {
      const clipId = cmd.payload.clipId ?? createId('clp');
      const clip: Clip = {
        id: clipId,
        name: cmd.payload.name,
        kind: cmd.payload.kind ?? 'midi',
        trackId: cmd.payload.trackId,
        startBeat: cmd.payload.startBeat,
        lengthBeats: cmd.payload.lengthBeats,
        notes: [],
      };
      addClip(project, clip);
      created.push(clipId);
      return created;
    }
    case 'delete_clip':
      removeClip(project, cmd.payload.clipId);
      return created;
    case 'write_notes': {
      const notes = cmd.payload.notes.map((n) => ({
        id: n.id ?? createId('note'),
        pitch: n.pitch,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: n.velocity,
      }));
      const clip = project.clips[cmd.payload.clipId];
      if (!clip) throw new Error(`Clip not found: ${cmd.payload.clipId}`);
      if (cmd.payload.mode === 'append') {
        writeNotes(project, cmd.payload.clipId, [...clip.notes, ...notes]);
      } else {
        writeNotes(project, cmd.payload.clipId, notes);
      }
      return created;
    }
    case 'set_tempo':
      setTempo(project, cmd.payload.tempo);
      return created;
    case 'set_time_signature':
      project.timeSignature = {
        numerator: cmd.payload.numerator,
        denominator: cmd.payload.denominator,
      };
      project.updatedAt = new Date().toISOString();
      return created;
    case 'set_track_mute': {
      const track = project.tracks.find((t) => t.id === cmd.payload.trackId);
      if (!track) throw new Error(`Track not found: ${cmd.payload.trackId}`);
      track.muted = cmd.payload.muted;
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'set_track_volume': {
      const track = project.tracks.find((t) => t.id === cmd.payload.trackId);
      if (!track) throw new Error(`Track not found: ${cmd.payload.trackId}`);
      track.volume = cmd.payload.volume;
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'rename_project':
      project.name = cmd.payload.name;
      project.updatedAt = new Date().toISOString();
      return created;
    default: {
      const _exhaustive: never = cmd;
      throw new Error(`Unknown command: ${(_exhaustive as Command).type}`);
    }
  }
}

export function executeCommand(project: Project, cmd: Command): ExecuteResult {
  const createdIds = applyOne(project, cmd);
  return { project, createdIds };
}

export function executeBatch(project: Project, commands: Command[]): ExecuteResult {
  const allCreated: string[] = [];
  for (const cmd of commands) {
    const { createdIds } = executeCommand(project, cmd);
    allCreated.push(...createdIds);
  }
  return { project, createdIds: allCreated };
}