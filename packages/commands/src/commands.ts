import type { Actor, InstrumentPresetId, MidiNote, TrackType } from '@reeldemo/core';

export type CommandName =
  | 'create_project'
  | 'create_track'
  | 'delete_track'
  | 'add_clip'
  | 'delete_clip'
  | 'write_notes'
  | 'add_note'
  | 'update_notes'
  | 'delete_notes'
  | 'quantize_clip'
  | 'set_tempo'
  | 'set_time_signature'
  | 'set_track_mute'
  | 'set_track_volume'
  | 'set_track_instrument'
  | 'set_track_pan'
  | 'rename_project'
  | 'set_session_slot'
  | 'set_session_quantize'
  | 'launch_clip'
  | 'launch_scene'
  | 'stop_session_clip'
  | 'stop_all_session'
  | 'record_session_to_arrangement'
  | 'export_project';

export interface CommandEnvelope<T extends CommandName = CommandName> {
  type: T;
  actor: Actor;
  payload: CommandPayloadMap[T];
}

export interface CreateProjectPayload {
  name: string;
}

export interface CreateTrackPayload {
  trackId?: string;
  name: string;
  color?: string;
  type?: TrackType;
}

export interface DeleteTrackPayload {
  trackId: string;
}

export interface AddClipPayload {
  clipId?: string;
  trackId: string;
  name: string;
  kind?: 'midi' | 'audio';
  startBeat: number;
  lengthBeats: number;
}

export interface DeleteClipPayload {
  clipId: string;
}

export interface WriteNotesPayload {
  clipId: string;
  notes: (Omit<MidiNote, 'id'> & { id?: string })[];
  mode?: 'replace' | 'append';
}

export interface AddNotePayload {
  clipId: string;
  note: Omit<MidiNote, 'id'> & { id?: string };
}

export interface NotePatch {
  id: string;
  pitch?: number;
  startBeat?: number;
  durationBeats?: number;
  velocity?: number;
}

export interface UpdateNotesPayload {
  clipId: string;
  updates: NotePatch[];
}

export interface DeleteNotesPayload {
  clipId: string;
  noteIds: string[];
}

export interface QuantizeClipPayload {
  clipId: string;
  gridBeats: number;
}

export interface SetTempoPayload {
  tempo: number;
}

export interface SetTimeSignaturePayload {
  numerator: number;
  denominator: number;
}

export interface SetTrackMutePayload {
  trackId: string;
  muted: boolean;
}

export interface SetTrackVolumePayload {
  trackId: string;
  volume: number;
}

export interface SetTrackInstrumentPayload {
  trackId: string;
  presetId: InstrumentPresetId;
  params?: Record<string, number>;
}

export interface SetTrackPanPayload {
  trackId: string;
  pan: number;
}

export interface RenameProjectPayload {
  name: string;
}

export interface SetSessionSlotPayload {
  trackId: string;
  slotIndex: number;
  clipId: string | null;
}

export interface SetSessionQuantizePayload {
  quantizeBeats: number;
  globalQuantize?: boolean;
}

export interface LaunchClipPayload {
  trackId: string;
  slotIndex: number;
}

export interface LaunchScenePayload {
  sceneIndex: number;
}

export interface StopSessionClipPayload {
  trackId: string;
  slotIndex?: number;
}

export interface RecordSessionToArrangementPayload {
  startBeat?: number;
}

export interface ExportProjectPayload {
  format: 'wav';
}

export interface CommandPayloadMap {
  create_project: CreateProjectPayload;
  create_track: CreateTrackPayload;
  delete_track: DeleteTrackPayload;
  add_clip: AddClipPayload;
  delete_clip: DeleteClipPayload;
  write_notes: WriteNotesPayload;
  add_note: AddNotePayload;
  update_notes: UpdateNotesPayload;
  delete_notes: DeleteNotesPayload;
  quantize_clip: QuantizeClipPayload;
  set_tempo: SetTempoPayload;
  set_time_signature: SetTimeSignaturePayload;
  set_track_mute: SetTrackMutePayload;
  set_track_volume: SetTrackVolumePayload;
  set_track_instrument: SetTrackInstrumentPayload;
  set_track_pan: SetTrackPanPayload;
  rename_project: RenameProjectPayload;
  set_session_slot: SetSessionSlotPayload;
  set_session_quantize: SetSessionQuantizePayload;
  launch_clip: LaunchClipPayload;
  launch_scene: LaunchScenePayload;
  stop_session_clip: StopSessionClipPayload;
  stop_all_session: Record<string, never>;
  record_session_to_arrangement: RecordSessionToArrangementPayload;
  export_project: ExportProjectPayload;
}

export type Command = {
  [K in CommandName]: CommandEnvelope<K>;
}[CommandName];

export function isCommandName(value: string): value is CommandName {
  const names: CommandName[] = [
    'create_project',
    'create_track',
    'delete_track',
    'add_clip',
    'delete_clip',
    'write_notes',
    'add_note',
    'update_notes',
    'delete_notes',
    'quantize_clip',
    'set_tempo',
    'set_time_signature',
    'set_track_mute',
    'set_track_volume',
    'set_track_instrument',
    'set_track_pan',
    'rename_project',
    'set_session_slot',
    'set_session_quantize',
    'launch_clip',
    'launch_scene',
    'stop_session_clip',
    'stop_all_session',
    'record_session_to_arrangement',
    'export_project',
  ];
  return names.includes(value as CommandName);
}