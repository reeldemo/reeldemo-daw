import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  quantizeMidiNotes,
  assignSessionSlot,
  getSession,
  ensureSessionRows,
  removeClip,
  removeTrack,
  setTempo,
  stopAllSessionSlots,
  writeNotes,
  type Clip,
  type Project,
  type Track,
} from '@reeldemo/core';

import {
  applyLaunchClip,
  applyLaunchScene,
  applyRecordSessionToArrangement,
  applyStopSessionClip,
} from './session-ops.js';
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
    case 'add_note': {
      const noteId = cmd.payload.note.id ?? createId('note');
      const clip = project.clips[cmd.payload.clipId];
      if (!clip) throw new Error(`Clip not found: ${cmd.payload.clipId}`);
      const note = {
        id: noteId,
        pitch: cmd.payload.note.pitch,
        startBeat: cmd.payload.note.startBeat,
        durationBeats: cmd.payload.note.durationBeats,
        velocity: cmd.payload.note.velocity,
      };
      writeNotes(project, cmd.payload.clipId, [...clip.notes, note]);
      created.push(noteId);
      return created;
    }
    case 'update_notes': {
      const clip = project.clips[cmd.payload.clipId];
      if (!clip) throw new Error(`Clip not found: ${cmd.payload.clipId}`);
      const patchById = new Map(cmd.payload.updates.map((u) => [u.id, u]));
      const nextNotes = clip.notes.map((n) => {
        const patch = patchById.get(n.id);
        if (!patch) return n;
        return {
          ...n,
          pitch: patch.pitch ?? n.pitch,
          startBeat: patch.startBeat ?? n.startBeat,
          durationBeats: patch.durationBeats ?? n.durationBeats,
          velocity: patch.velocity ?? n.velocity,
        };
      });
      writeNotes(project, cmd.payload.clipId, nextNotes);
      return created;
    }
    case 'delete_notes': {
      const clip = project.clips[cmd.payload.clipId];
      if (!clip) throw new Error(`Clip not found: ${cmd.payload.clipId}`);
      const drop = new Set(cmd.payload.noteIds);
      writeNotes(
        project,
        cmd.payload.clipId,
        clip.notes.filter((n) => !drop.has(n.id)),
      );
      return created;
    }
    case 'quantize_clip': {
      const clip = project.clips[cmd.payload.clipId];
      if (!clip) throw new Error(`Clip not found: ${cmd.payload.clipId}`);
      const quantized = quantizeMidiNotes(clip.notes, cmd.payload.gridBeats);
      writeNotes(project, cmd.payload.clipId, quantized);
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
    case 'set_session_slot':
      ensureSessionRows(project);
      assignSessionSlot(project, cmd.payload.trackId, cmd.payload.slotIndex, cmd.payload.clipId);
      return created;
    case 'set_session_quantize': {
      const session = getSession(project);
      session.quantizeBeats = cmd.payload.quantizeBeats;
      if (cmd.payload.globalQuantize !== undefined) {
        session.globalQuantize = cmd.payload.globalQuantize;
      }
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'launch_clip':
      applyLaunchClip(project, cmd.payload.trackId, cmd.payload.slotIndex);
      return created;
    case 'launch_scene':
      applyLaunchScene(project, cmd.payload.sceneIndex);
      return created;
    case 'stop_session_clip':
      applyStopSessionClip(project, cmd.payload.trackId, cmd.payload.slotIndex);
      return created;
    case 'stop_all_session':
      stopAllSessionSlots(project);
      return created;
    case 'record_session_to_arrangement': {
      const ids = applyRecordSessionToArrangement(project, cmd.payload.startBeat ?? 0);
      created.push(...ids);
      return created;
    }
    case 'export_project':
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