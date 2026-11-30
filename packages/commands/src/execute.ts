import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
  isMidiClip,
  quantizeMidiNotes,
  setTrackInstrument,
  setTrackPan,
  assignSessionSlot,
  getSession,
  ensureSessionRows,
  removeClip,
  removeTrack,
  setTempo,
  setTimeSignature,
  addTempoEvent,
  moveTempoEvent,
  removeTempoEvent,
  addTimeSignatureEvent,
  moveTimeSignatureEvent,
  removeTimeSignatureEvent,
  addMarker,
  renameMarker,
  moveMarker,
  removeMarker,
  stopAllSessionSlots,
  writeNotes,
  type AudioClip,
  type Clip,
  type MidiClip,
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
        ...defaultTrackFields(cmd.payload.name, cmd.payload.type),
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
      const kind = cmd.payload.kind ?? 'midi';
      const clip: Clip =
        kind === 'audio'
          ? ({
              id: clipId,
              name: cmd.payload.name,
              kind: 'audio',
              trackId: cmd.payload.trackId,
              startBeat: cmd.payload.startBeat,
              lengthBeats: cmd.payload.lengthBeats,
              sourcePath: '',
              offsetSamples: 0,
              lengthSamples: 0,
              gain: 1,
            } satisfies AudioClip)
          : ({
              id: clipId,
              name: cmd.payload.name,
              kind: 'midi',
              trackId: cmd.payload.trackId,
              startBeat: cmd.payload.startBeat,
              lengthBeats: cmd.payload.lengthBeats,
              notes: [],
            } satisfies MidiClip);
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
      if (!isMidiClip(clip)) throw new Error('Cannot write MIDI notes to non-MIDI clip');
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
      if (!isMidiClip(clip)) throw new Error('Cannot write MIDI notes to non-MIDI clip');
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
      if (!isMidiClip(clip)) throw new Error('Cannot write MIDI notes to non-MIDI clip');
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
      if (!isMidiClip(clip)) throw new Error('Cannot write MIDI notes to non-MIDI clip');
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
      if (!isMidiClip(clip)) throw new Error('Cannot quantize a non-MIDI clip');
      const quantized = quantizeMidiNotes(clip.notes, cmd.payload.gridBeats);
      writeNotes(project, cmd.payload.clipId, quantized);
      return created;
    }
    case 'set_tempo':
      setTempo(project, cmd.payload.tempo);
      return created;
    case 'set_time_signature':
      setTimeSignature(project, {
        numerator: cmd.payload.numerator,
        denominator: cmd.payload.denominator,
      });
      return created;
    case 'add_tempo_event': {
      const ev = addTempoEvent(project, {
        id: cmd.payload.eventId,
        positionBeat: cmd.payload.positionBeat,
        bpm: cmd.payload.bpm,
      });
      created.push(ev.id);
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'move_tempo_event':
      moveTempoEvent(project, cmd.payload.eventId, cmd.payload.positionBeat);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'remove_tempo_event':
      removeTempoEvent(project, cmd.payload.eventId);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'add_time_signature_event': {
      const ev = addTimeSignatureEvent(project, {
        id: cmd.payload.eventId,
        positionBar: cmd.payload.positionBar,
        numerator: cmd.payload.numerator,
        denominator: cmd.payload.denominator,
      });
      created.push(ev.id);
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'move_time_signature_event':
      moveTimeSignatureEvent(project, cmd.payload.eventId, cmd.payload.positionBar);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'remove_time_signature_event':
      removeTimeSignatureEvent(project, cmd.payload.eventId);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'add_marker': {
      const m = addMarker(project, {
        id: cmd.payload.markerId,
        name: cmd.payload.name,
        positionBeat: cmd.payload.positionBeat,
        color: cmd.payload.color,
      });
      created.push(m.id);
      project.updatedAt = new Date().toISOString();
      return created;
    }
    case 'rename_marker':
      renameMarker(project, cmd.payload.markerId, cmd.payload.name);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'move_marker':
      moveMarker(project, cmd.payload.markerId, cmd.payload.positionBeat);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'remove_marker':
      removeMarker(project, cmd.payload.markerId);
      project.updatedAt = new Date().toISOString();
      return created;
    case 'create_audio_track': {
      const trackId = cmd.payload.trackId ?? createId('trk');
      const track: Track = {
        id: trackId,
        name: cmd.payload.name,
        type: 'audio',
        color: cmd.payload.color ?? '#5a6a78',
        muted: false,
        solo: false,
        volume: 0.8,
        pan: 0,
        instrument: defaultTrackFields(cmd.payload.name, 'audio').instrument,
        clipIds: [],
      };
      addTrack(project, track);
      created.push(trackId);
      return created;
    }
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
    case 'set_track_instrument': {
      const track = project.tracks.find((t) => t.id === cmd.payload.trackId);
      if (!track) throw new Error(`Track not found: ${cmd.payload.trackId}`);
      setTrackInstrument(project, track.id, {
        presetId: cmd.payload.presetId,
        params: { ...track.instrument.params, ...cmd.payload.params },
      });
      return created;
    }
    case 'set_track_pan':
      setTrackPan(project, cmd.payload.trackId, cmd.payload.pan);
      return created;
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
    case 'import_midi':
    case 'export_midi':
    case 'export_dawproject':
    case 'export_stems':
    case 'export_mixdown':
      return created;
    case 'import_file':
    case 'export_file':
      return created;
    case 'import_audio': {
      const clipId = cmd.payload.clipId ?? createId('clp');
      const clip: AudioClip = {
        id: clipId,
        name: cmd.payload.name,
        kind: 'audio',
        trackId: cmd.payload.trackId,
        startBeat: cmd.payload.startBeat,
        lengthBeats: cmd.payload.lengthBeats,
        sourcePath: cmd.payload.sourcePath,
        offsetSamples: cmd.payload.offsetSamples,
        lengthSamples: cmd.payload.lengthSamples,
        gain: cmd.payload.gain ?? 1,
        waveformPeaks: cmd.payload.waveformPeaks,
        originalFileName: cmd.payload.originalFileName,
      };
      addClip(project, clip);
      created.push(clipId);
      return created;
    }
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