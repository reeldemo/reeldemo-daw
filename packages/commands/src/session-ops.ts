import {
  addClip,
  createId,
  findClip,
  getSession,
  setSlotLaunchState,
  stopAllSessionSlots,
  type Clip,
  type Project,
} from '@reeldemo/core';

export function applyLaunchClip(
  project: Project,
  trackId: string,
  slotIndex: number,
  transportBeat = 0,
): void {
  const session = getSession(project);
  const row = session.rows.find((r) => r.trackId === trackId);
  if (!row) throw new Error(`Track not in session: ${trackId}`);
  const slot = row.slots[slotIndex];
  if (!slot?.clipId) throw new Error('Empty slot');
  const quantize = session.quantizeBeats;
  const nextBar =
    Math.ceil((transportBeat + 0.001) / quantize) * quantize;
  const useQuantize = session.globalQuantize && transportBeat < nextBar - 0.001;
  for (const s of row.slots) {
    if (s.launchState === 'playing') {
      s.launchState = 'empty';
    }
  }
  setSlotLaunchState(project, trackId, slotIndex, useQuantize ? 'queued' : 'playing');
  if (!useQuantize) {
    return;
  }
  void nextBar;
  setSlotLaunchState(project, trackId, slotIndex, 'playing');
}

export function applyLaunchScene(project: Project, sceneIndex: number, transportBeat = 0): void {
  const session = getSession(project);
  for (const row of session.rows) {
    const slot = row.slots[sceneIndex];
    if (slot?.clipId) {
      try {
        applyLaunchClip(project, row.trackId, sceneIndex, transportBeat);
      } catch {
        /* skip empty */
      }
    }
  }
}

export function applyStopSessionClip(
  project: Project,
  trackId: string,
  slotIndex?: number,
): void {
  const session = getSession(project);
  const row = session.rows.find((r) => r.trackId === trackId);
  if (!row) return;
  if (slotIndex === undefined) {
    for (let i = 0; i < row.slots.length; i++) {
      setSlotLaunchState(project, trackId, i, 'empty');
    }
    return;
  }
  setSlotLaunchState(project, trackId, slotIndex, 'empty');
}

export function applyRecordSessionToArrangement(project: Project, startBeat = 0): string[] {
  const session = getSession(project);
  const created: string[] = [];
  let cursor = startBeat;
  for (const row of session.rows) {
    for (const slot of row.slots) {
      if (slot.launchState !== 'playing' || !slot.clipId) continue;
      const source = findClip(project, slot.clipId);
      if (!source) continue;
      const clipId = createId('clp');
      const arranged: Clip = {
        ...structuredClone(source),
        id: clipId,
        trackId: row.trackId,
        startBeat: cursor,
      };
      addClip(project, arranged);
      created.push(clipId);
      cursor += arranged.lengthBeats;
    }
  }
  stopAllSessionSlots(project);
  return created;
}