import { cloneProject } from './project.js';
import type { Project } from './types.js';

export interface HistoryState {
  past: Project[];
  present: Project;
  future: Project[];
  maxDepth: number;
}

export function createHistory(project: Project, maxDepth = 100): HistoryState {
  return {
    past: [],
    present: cloneProject(project),
    future: [],
    maxDepth,
  };
}

export function historyCanUndo(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function historyCanRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}

export function historySnapshot(state: HistoryState): Project {
  return state.present;
}

export function historyPush(state: HistoryState, next: Project): void {
  state.past.push(cloneProject(state.present));
  if (state.past.length > state.maxDepth) {
    state.past.shift();
  }
  state.future = [];
  state.present = cloneProject(next);
}

export function historyUndo(state: HistoryState): Project | null {
  if (!historyCanUndo(state)) return null;
  const previous = state.past.pop()!;
  state.future.unshift(cloneProject(state.present));
  state.present = previous;
  return cloneProject(state.present);
}

export function historyRedo(state: HistoryState): Project | null {
  if (!historyCanRedo(state)) return null;
  const next = state.future.shift()!;
  state.past.push(cloneProject(state.present));
  state.present = next;
  return cloneProject(state.present);
}