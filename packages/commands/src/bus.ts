import {
  assignClipsToFirstFreeScene,
  cloneProject,
  createEmptyProject,
  createHistory,
  historyPush,
  historyRedo,
  historySnapshot,
  historyUndo,
  type Project,
} from '@reeldemo/core';

import {
  acceptAiDiff,
  aiDiffWithoutItems,
  applyDiffItemsToProject,
  computeAiDiff,
  expandDiffItemIndices,
  formatAppliedDiffActivityMessage,
  formatDiscardedDiffActivityMessage,
  rejectAiDiff,
  type AiDiff,
} from './ai-diff.js';
import { createActivityEntry, type ActivityEntry } from './activity.js';
import type { BusConfig } from './config.js';
import type { Command, CommandName } from './commands.js';
import { executeBatch } from './execute.js';
import { dispatchImportFileCommand } from './interop.js';
import { JobStore } from './jobs.js';

export interface PendingImportMedia {
  relativePath: string;
  bytes: Uint8Array;
}

export interface CommandBusState {
  config: BusConfig;
  history: ReturnType<typeof createHistory>;
  pendingAiDiff: AiDiff | null;
  pendingImportMedia: PendingImportMedia | null;
  activity: ActivityEntry[];
  jobs: JobStore;
}

export function createCommandBus(
  initial?: Project,
  config: BusConfig = { aiApplyMode: 'ai-diff' },
): CommandBusState {
  const project = initial ?? createEmptyProject();
  return {
    config,
    history: createHistory(project),
    pendingAiDiff: null,
    pendingImportMedia: null,
    activity: [],
    jobs: new JobStore(),
  };
}

function summarizeCommand(cmd: Command): string {
  switch (cmd.type) {
    case 'create_track':
      return `create track "${cmd.payload.name}"`;
    case 'delete_track':
      return `delete track ${cmd.payload.trackId}`;
    case 'add_clip':
      return `add clip "${cmd.payload.name}"`;
    case 'delete_clip':
      return `delete clip ${cmd.payload.clipId}`;
    case 'write_notes':
      return `write ${cmd.payload.notes.length} notes`;
    case 'add_note':
      return `add note pitch ${cmd.payload.note.pitch}`;
    case 'update_notes':
      return `update ${cmd.payload.updates.length} note(s)`;
    case 'delete_notes':
      return `delete ${cmd.payload.noteIds.length} note(s)`;
    case 'quantize_clip':
      return `quantize clip ${cmd.payload.clipId} grid ${cmd.payload.gridBeats}`;
    case 'set_tempo':
      return `set tempo ${cmd.payload.tempo}`;
    case 'set_time_signature':
      return `set time signature ${cmd.payload.numerator}/${cmd.payload.denominator}`;
    case 'add_tempo_event':
      return `add tempo ${cmd.payload.bpm} at beat ${cmd.payload.positionBeat}`;
    case 'move_tempo_event':
      return `move tempo ${cmd.payload.eventId} to beat ${cmd.payload.positionBeat}`;
    case 'remove_tempo_event':
      return `remove tempo ${cmd.payload.eventId}`;
    case 'add_time_signature_event':
      return `add time sig ${cmd.payload.numerator}/${cmd.payload.denominator} at bar ${cmd.payload.positionBar}`;
    case 'move_time_signature_event':
      return `move time sig ${cmd.payload.eventId} to bar ${cmd.payload.positionBar}`;
    case 'remove_time_signature_event':
      return `remove time sig ${cmd.payload.eventId}`;
    case 'add_marker':
      return `add marker "${cmd.payload.name}"`;
    case 'rename_marker':
      return `rename marker ${cmd.payload.markerId}`;
    case 'move_marker':
      return `move marker ${cmd.payload.markerId}`;
    case 'remove_marker':
      return `remove marker ${cmd.payload.markerId}`;
    case 'create_audio_track':
      return `create audio track "${cmd.payload.name}"`;
    case 'create_project':
      return `create project "${cmd.payload.name}"`;
    case 'rename_project':
      return `rename project "${cmd.payload.name}"`;
    case 'export_project':
      return 'export project WAV';
    case 'import_file':
      return `import file ${cmd.payload.fileName}`;
    case 'export_file':
      return `export file ${cmd.payload.fileName}`;
    case 'import_midi':
      return 'import MIDI (preview)';
    case 'export_midi':
      return 'export MIDI';
    case 'export_dawproject':
      return 'export DAWproject';
    case 'export_stems':
      return 'export stems';
    case 'export_mixdown':
      return 'export mixdown';
    case 'set_track_mute':
      return `mute track ${cmd.payload.trackId}=${cmd.payload.muted}`;
    case 'set_track_volume':
      return `volume track ${cmd.payload.trackId}=${cmd.payload.volume}`;
    case 'set_track_instrument':
      return `instrument track ${cmd.payload.trackId}=${cmd.payload.presetId}`;
    case 'set_track_pan':
      return `pan track ${cmd.payload.trackId}=${cmd.payload.pan}`;
    case 'set_session_slot':
      return `session slot ${cmd.payload.trackId}[${cmd.payload.slotIndex}]`;
    case 'set_session_quantize':
      return `session quantize ${cmd.payload.quantizeBeats}`;
    case 'launch_clip':
      return `launch clip ${cmd.payload.trackId} slot ${cmd.payload.slotIndex}`;
    case 'launch_scene':
      return `launch scene ${cmd.payload.sceneIndex}`;
    case 'stop_session_clip':
      return `stop session ${cmd.payload.trackId}`;
    case 'stop_all_session':
      return 'stop all session clips';
    case 'record_session_to_arrangement':
      return 'record session to arrangement';
    case 'import_audio':
      return `import audio clip "${cmd.payload.name}"`;
    default: {
      const _exhaustive: never = cmd;
      return String((_exhaustive as Command).type);
    }
  }
}

export interface DispatchResult {
  project: Project;
  pendingAiDiff: AiDiff | null;
}

export function getProject(state: CommandBusState): Project {
  return historySnapshot(state.history);
}

export function dispatch(state: CommandBusState, cmd: Command): DispatchResult {
  if (cmd.type === 'import_file') {
    return dispatchImportFileCommand(state, cmd);
  }
  if (cmd.type === 'export_file') {
    state.activity.push(createActivityEntry(cmd.actor, cmd.type, summarizeCommand(cmd)));
    return { project: getProject(state), pendingAiDiff: state.pendingAiDiff };
  }
  return dispatchBatch(state, [cmd]);
}

export function dispatchBatch(state: CommandBusState, commands: Command[]): DispatchResult {
  const importCmd = commands.find((c) => c.type === 'import_file');
  if (importCmd && importCmd.type === 'import_file') {
    if (commands.length !== 1) {
      throw new Error('import_file must be dispatched alone');
    }
    return dispatchImportFileCommand(state, importCmd);
  }
  const base = getProject(state);
  const isImportPreview = commands.some((c) => c.type === 'import_audio');
  const isAiActor =
    isImportPreview ||
    commands.some((c) => c.actor.kind === 'ai' || c.actor.kind === 'agent');

  if (isAiActor && state.config.aiApplyMode === 'ai-diff') {
    const staged = cloneProject(base);
    executeBatch(staged, commands);
    const label = isImportPreview ? 'Audio import' : 'AI generation';
    const diff = computeAiDiff(base, staged, label);
    state.pendingAiDiff = diff;
    for (const cmd of commands) {
      state.activity.push(
        createActivityEntry(cmd.actor, cmd.type, summarizeCommand(cmd)),
      );
    }
    return { project: base, pendingAiDiff: diff };
  }

  const next = cloneProject(base);
  executeBatch(next, commands);
  historyPush(state.history, next);
  state.pendingAiDiff = null;
  for (const cmd of commands) {
    state.activity.push(createActivityEntry(cmd.actor, cmd.type, summarizeCommand(cmd)));
  }
  return { project: next, pendingAiDiff: null };
}

function collectAddedClipIds(diff: AiDiff, indices?: number[]): string[] {
  const pick = indices ? new Set(indices) : null;
  return diff.items
    .filter((item, i) => {
      if (pick && !pick.has(i)) return false;
      return item.entity === 'clip' && item.kind === 'added';
    })
    .map((item) => (item as { clipId: string }).clipId);
}

export function setPendingAudioImport(
  state: CommandBusState,
  diff: AiDiff,
  media: PendingImportMedia | null,
): void {
  state.pendingAiDiff = diff;
  state.pendingImportMedia = media;
}

export function takePendingImportMedia(state: CommandBusState): PendingImportMedia | null {
  const media = state.pendingImportMedia;
  state.pendingImportMedia = null;
  return media;
}

export function acceptPendingAiDiff(state: CommandBusState): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff) return null;
  const next = acceptAiDiff(diff);
  assignClipsToFirstFreeScene(next, collectAddedClipIds(diff));
  historyPush(state.history, next);
  state.pendingAiDiff = null;
  state.pendingImportMedia = null;
  state.activity.push(
    createActivityEntry(
      { kind: 'user', id: 'user', displayName: 'You' },
      'create_track',
      `accepted AI Diff (${diff.items.length} changes)`,
    ),
  );
  return next;
}

export function applyPendingAiDiffItems(state: CommandBusState, indices: number[]): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff || indices.length === 0) return null;
  const expanded = expandDiffItemIndices(diff, indices);
  const base = getProject(state);
  const next = applyDiffItemsToProject(base, diff, indices);
  assignClipsToFirstFreeScene(next, collectAddedClipIds(diff, expanded));
  historyPush(state.history, next);
  const remaining = aiDiffWithoutItems(diff, expanded);
  state.pendingAiDiff = remaining;
  state.activity.push(
    createActivityEntry(
      { kind: 'user', id: 'user', displayName: 'You' },
      'update_notes',
      formatAppliedDiffActivityMessage(diff, expanded, indices),
    ),
  );
  return next;
}

export function discardPendingAiDiffItems(state: CommandBusState, indices: number[]): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff || indices.length === 0) return null;
  const expanded = expandDiffItemIndices(diff, indices);
  const remaining = aiDiffWithoutItems(diff, expanded);
  state.pendingAiDiff = remaining;
  state.activity.push(
    createActivityEntry(
      { kind: 'user', id: 'user', displayName: 'You' },
      'delete_notes',
      formatDiscardedDiffActivityMessage(diff, expanded, indices),
    ),
  );
  return getProject(state);
}

/** Apply a single diff item as user commands (one undo step). */
export function applyPendingAiDiffItem(state: CommandBusState, index: number): Project | null {
  return applyPendingAiDiffItems(state, [index]);
}

export function discardPendingAiDiffItem(state: CommandBusState, index: number): Project | null {
  return discardPendingAiDiffItems(state, [index]);
}

export function rejectPendingAiDiff(state: CommandBusState): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff) return null;
  rejectAiDiff(diff);
  state.pendingAiDiff = null;
  state.pendingImportMedia = null;
  state.activity.push(
    createActivityEntry(
      { kind: 'user', id: 'user', displayName: 'You' },
      'delete_track',
      'rejected AI Diff',
    ),
  );
  return getProject(state);
}

export function undo(state: CommandBusState): Project | null {
  const p = historyUndo(state.history);
  return p;
}

export function redo(state: CommandBusState): Project | null {
  return historyRedo(state.history);
}

export const COMMAND_NAMES: CommandName[] = [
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
  'add_tempo_event',
  'move_tempo_event',
  'remove_tempo_event',
  'add_time_signature_event',
  'move_time_signature_event',
  'remove_time_signature_event',
  'add_marker',
  'rename_marker',
  'move_marker',
  'remove_marker',
  'create_audio_track',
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
  'import_file',
  'export_file',
  'import_midi',
  'export_midi',
  'export_dawproject',
  'export_stems',
  'export_mixdown',
  'import_audio',
];