import { createId } from './ids.js';
import type {
  Marker,
  Project,
  TempoEvent,
  TimeSignature,
  TimeSignatureEvent,
} from './types.js';
import { sortTempoEvents } from './tempo-map.js';

export function defaultTempoMap(tempo: number): TempoEvent[] {
  return [{ id: createId('tmap'), positionBeat: 0, bpm: tempo }];
}

export function defaultTimeSignatureMap(ts: TimeSignature): TimeSignatureEvent[] {
  return [
    {
      id: createId('tsig'),
      positionBar: 0,
      numerator: ts.numerator,
      denominator: ts.denominator,
    },
  ];
}

export function syncTempoFromMap(project: Project): void {
  const atZero = project.tempoMap.find((e) => e.positionBeat === 0);
  if (atZero) project.tempo = atZero.bpm;
}

export function syncTimeSignatureFromMap(project: Project): void {
  const atZero = project.timeSignatureMap.find((e) => e.positionBar === 0);
  if (atZero) {
    project.timeSignature = {
      numerator: atZero.numerator,
      denominator: atZero.denominator,
    };
  }
}

export function setProjectTempo(project: Project, tempo: number): void {
  if (tempo <= 0) throw new Error('tempo must be positive');
  const idx = project.tempoMap.findIndex((e) => e.positionBeat === 0);
  if (idx >= 0) {
    project.tempoMap[idx] = { ...project.tempoMap[idx], bpm: tempo };
  } else {
    project.tempoMap.unshift({ id: createId('tmap'), positionBeat: 0, bpm: tempo });
  }
  project.tempoMap = sortTempoEvents(project.tempoMap);
  project.tempo = tempo;
}

export function setProjectTimeSignature(project: Project, ts: TimeSignature): void {
  const idx = project.timeSignatureMap.findIndex((e) => e.positionBar === 0);
  const next: TimeSignatureEvent = {
    id: idx >= 0 ? project.timeSignatureMap[idx].id : createId('tsig'),
    positionBar: 0,
    numerator: ts.numerator,
    denominator: ts.denominator,
  };
  if (idx >= 0) project.timeSignatureMap[idx] = next;
  else project.timeSignatureMap.unshift(next);
  project.timeSignatureMap.sort((a, b) => a.positionBar - b.positionBar);
  project.timeSignature = { ...ts };
}

export function addTempoEvent(project: Project, event: Omit<TempoEvent, 'id'> & { id?: string }): TempoEvent {
  const full: TempoEvent = {
    id: event.id ?? createId('tmap'),
    positionBeat: event.positionBeat,
    bpm: event.bpm,
  };
  if (full.bpm <= 0) throw new Error('tempo bpm must be positive');
  if (full.positionBeat === 0) {
    setProjectTempo(project, full.bpm);
    return project.tempoMap.find((e) => e.positionBeat === 0)!;
  }
  project.tempoMap.push(full);
  project.tempoMap = sortTempoEvents(project.tempoMap);
  return full;
}

export function moveTempoEvent(project: Project, eventId: string, positionBeat: number): void {
  const ev = project.tempoMap.find((e) => e.id === eventId);
  if (!ev) throw new Error(`Tempo event not found: ${eventId}`);
  if (positionBeat === 0 && ev.positionBeat !== 0) {
    throw new Error('Cannot move another tempo event to beat 0; use set_tempo');
  }
  ev.positionBeat = positionBeat;
  project.tempoMap = sortTempoEvents(project.tempoMap);
}

export function removeTempoEvent(project: Project, eventId: string): void {
  const ev = project.tempoMap.find((e) => e.id === eventId);
  if (!ev) return;
  if (ev.positionBeat === 0) throw new Error('Cannot remove tempo event at beat 0');
  project.tempoMap = project.tempoMap.filter((e) => e.id !== eventId);
}

export function addTimeSignatureEvent(
  project: Project,
  event: Omit<TimeSignatureEvent, 'id'> & { id?: string },
): TimeSignatureEvent {
  const full: TimeSignatureEvent = {
    id: event.id ?? createId('tsig'),
    positionBar: event.positionBar,
    numerator: event.numerator,
    denominator: event.denominator,
  };
  if (full.positionBar === 0) {
    setProjectTimeSignature(project, {
      numerator: full.numerator,
      denominator: full.denominator,
    });
    return project.timeSignatureMap.find((e) => e.positionBar === 0)!;
  }
  project.timeSignatureMap.push(full);
  project.timeSignatureMap.sort((a, b) => a.positionBar - b.positionBar);
  return full;
}

export function moveTimeSignatureEvent(project: Project, eventId: string, positionBar: number): void {
  const ev = project.timeSignatureMap.find((e) => e.id === eventId);
  if (!ev) throw new Error(`Time signature event not found: ${eventId}`);
  if (positionBar === 0 && ev.positionBar !== 0) {
    throw new Error('Cannot move another time signature event to bar 0; use set_time_signature');
  }
  ev.positionBar = positionBar;
  project.timeSignatureMap.sort((a, b) => a.positionBar - b.positionBar);
}

export function removeTimeSignatureEvent(project: Project, eventId: string): void {
  const ev = project.timeSignatureMap.find((e) => e.id === eventId);
  if (!ev) return;
  if (ev.positionBar === 0) throw new Error('Cannot remove time signature event at bar 0');
  project.timeSignatureMap = project.timeSignatureMap.filter((e) => e.id !== eventId);
}

export function addMarker(project: Project, marker: Omit<Marker, 'id'> & { id?: string }): Marker {
  const full: Marker = {
    id: marker.id ?? createId('mrk'),
    name: marker.name,
    positionBeat: marker.positionBeat,
    color: marker.color,
  };
  project.markers.push(full);
  project.markers.sort((a, b) => a.positionBeat - b.positionBeat);
  return full;
}

export function renameMarker(project: Project, markerId: string, name: string): void {
  const m = project.markers.find((x) => x.id === markerId);
  if (!m) throw new Error(`Marker not found: ${markerId}`);
  m.name = name;
}

export function moveMarker(project: Project, markerId: string, positionBeat: number): void {
  const m = project.markers.find((x) => x.id === markerId);
  if (!m) throw new Error(`Marker not found: ${markerId}`);
  m.positionBeat = positionBeat;
  project.markers.sort((a, b) => a.positionBeat - b.positionBeat);
}

export function removeMarker(project: Project, markerId: string): void {
  project.markers = project.markers.filter((m) => m.id !== markerId);
}

export function beatsPerBar(ts: TimeSignature): number {
  return ts.numerator * (4 / ts.denominator);
}

export function timeSignatureAtBar(project: Project, bar: number): TimeSignature {
  let ts = project.timeSignature;
  for (const ev of [...project.timeSignatureMap].sort((a, b) => a.positionBar - b.positionBar)) {
    if (ev.positionBar > bar) break;
    ts = { numerator: ev.numerator, denominator: ev.denominator };
  }
  return ts;
}

export function barAtBeat(project: Project, beat: number): { bar: number; beatInBar: number } {
  let cursorBeat = 0;
  let bar = 0;
  while (cursorBeat < beat) {
    const ts = timeSignatureAtBar(project, bar);
    const barLen = beatsPerBar(ts);
    const nextBarStart = cursorBeat + barLen;
    if (beat < nextBarStart) {
      return { bar, beatInBar: beat - cursorBeat };
    }
    cursorBeat = nextBarStart;
    bar += 1;
  }
  return { bar, beatInBar: beat - cursorBeat };
}