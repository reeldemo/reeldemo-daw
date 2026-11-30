import {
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
  computeAiDiff,
  rejectAiDiff,
  type AiDiff,
} from './ai-diff.js';
import { createActivityEntry, type ActivityEntry } from './activity.js';
import type { BusConfig } from './config.js';
import type { Command, CommandName } from './commands.js';
import { executeBatch } from './execute.js';
import { JobStore } from './jobs.js';

export interface CommandBusState {
  config: BusConfig;
  history: ReturnType<typeof createHistory>;
  pendingAiDiff: AiDiff | null;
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
    case 'set_tempo':
      return `set tempo ${cmd.payload.tempo}`;
    case 'set_time_signature':
      return `set time signature ${cmd.payload.numerator}/${cmd.payload.denominator}`;
    case 'create_project':
      return `create project "${cmd.payload.name}"`;
    case 'rename_project':
      return `rename project "${cmd.payload.name}"`;
    case 'set_track_mute':
      return `mute track ${cmd.payload.trackId}=${cmd.payload.muted}`;
    case 'set_track_volume':
      return `volume track ${cmd.payload.trackId}=${cmd.payload.volume}`;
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
  return dispatchBatch(state, [cmd]);
}

export function dispatchBatch(state: CommandBusState, commands: Command[]): DispatchResult {
  const base = getProject(state);
  const isAiActor = commands.some((c) => c.actor.kind === 'ai' || c.actor.kind === 'agent');

  if (isAiActor && state.config.aiApplyMode === 'ai-diff') {
    const staged = cloneProject(base);
    executeBatch(staged, commands);
    const diff = computeAiDiff(base, staged, 'AI generation');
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

export function acceptPendingAiDiff(state: CommandBusState): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff) return null;
  const next = acceptAiDiff(diff);
  historyPush(state.history, next);
  state.pendingAiDiff = null;
  state.activity.push(
    createActivityEntry(
      { kind: 'user', id: 'user', displayName: 'You' },
      'create_track',
      `accepted AI Diff (${diff.items.length} changes)`,
    ),
  );
  return next;
}

export function rejectPendingAiDiff(state: CommandBusState): Project | null {
  const diff = state.pendingAiDiff;
  if (!diff) return null;
  rejectAiDiff(diff);
  state.pendingAiDiff = null;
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
  'set_tempo',
  'set_time_signature',
  'set_track_mute',
  'set_track_volume',
  'rename_project',
];