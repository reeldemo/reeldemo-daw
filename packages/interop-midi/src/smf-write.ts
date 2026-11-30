import { writeMidi, type MidiData, type MidiEvent } from 'midi-file';
import type { InteropProject } from '@reeldemo/interop-core';

import { readSmfToInterop } from './smf-read.js';
import { bpmToMicroseconds, beatToTick, positionBarToSmfBeat } from './timing.js';

export const EXPORT_PPQ = 960;

export interface WriteSmfOptions {
  smfType?: 0 | 1;
}

export function writeSmf(interop: InteropProject, options: WriteSmfOptions = {}): Uint8Array {
  const smfType = options.smfType ?? (interop.tracks.length <= 1 ? 0 : 1);
  const scaled = scaleInteropForPpq(interop, EXPORT_PPQ);
  const midi = interopToMidiData(scaled, smfType);
  return Uint8Array.from(writeMidi(midi, { running: true, useByte9ForNoteOff: true }));
}

function scaleInteropForPpq(interop: InteropProject, targetPpq: number): InteropProject & { ppq: number } {
  const sourcePpq = EXPORT_PPQ;
  if (sourcePpq === targetPpq) {
    return { ...interop, ppq: targetPpq };
  }
  const scaleBeat = (beat: number) => Math.round(beat * targetPpq) / targetPpq;
  return {
    ...interop,
    ppq: targetPpq,
    tempoEvents: interop.tempoEvents.map((e) => ({ ...e, positionBeat: scaleBeat(e.positionBeat) })),
    timeSignatureEvents: interop.timeSignatureEvents,
    markers: interop.markers.map((m) => ({ ...m, positionBeat: scaleBeat(m.positionBeat) })),
    tracks: interop.tracks.map((t) => ({
      ...t,
      clips: t.clips.map((c) => {
        if (c.kind !== 'midi') return c;
        return {
          ...c,
          clip: {
            ...c.clip,
            startBeat: scaleBeat(c.clip.startBeat),
            lengthBeats: scaleBeat(c.clip.lengthBeats),
            notes: c.clip.notes.map((n) => ({
              ...n,
              startBeat: scaleBeat(n.startBeat),
              durationBeats: Math.max(1 / targetPpq, scaleBeat(n.durationBeats)),
            })),
          },
        };
      }),
    })),
  };
}

function interopToMidiData(interop: InteropProject, smfType: 0 | 1): MidiData {
  const ppq = EXPORT_PPQ;

  const allNotes: Array<{ tick: number; channel: number; pitch: number; velocity: number; durationTicks: number; program?: number }> = [];

  for (const track of interop.tracks) {
    let program: number | undefined =
      track.kind === 'drums' ? undefined : track.kind === 'bass' ? 33 : 0;
    const channel = track.kind === 'drums' ? 9 : 0;
    for (const entry of track.clips) {
      if (entry.kind !== 'midi') continue;
      const c = entry.clip;
      for (const note of c.notes) {
        const startBeat = c.startBeat + note.startBeat;
        allNotes.push({
          tick: beatToTick(startBeat, ppq),
          durationTicks: Math.max(1, beatToTick(note.durationBeats, ppq)),
          pitch: note.pitch,
          velocity: note.velocity,
          channel: note.channel ?? channel,
          program,
        });
      }
      program = undefined;
    }
  }

  if (smfType === 0) {
    const track = buildMetaEvents(interop, ppq).concat(
      buildNoteEvents(allNotes),
      [{ deltaTime: 0, type: 'endOfTrack' as const, meta: true as const }],
    );
    return { header: { format: 0, numTracks: 1, ticksPerBeat: ppq }, tracks: [track] };
  }

  const conductor = buildMetaEvents(interop, ppq);
  conductor.push({ deltaTime: 0, type: 'endOfTrack', meta: true });
  const tracks: MidiEvent[][] = [conductor];

  for (const tr of interop.tracks) {
    const events: MidiEvent[] = [];
    if (tr.name) {
      events.push({ deltaTime: 0, type: 'trackName', text: tr.name, meta: true });
    }
    const notes: typeof allNotes = [];
    const channel = tr.kind === 'drums' ? 9 : 0;
    const program = tr.kind === 'drums' ? undefined : tr.kind === 'bass' ? 33 : 0;
    for (const entry of tr.clips) {
      if (entry.kind !== 'midi') continue;
      for (const note of entry.clip.notes) {
        notes.push({
          tick: beatToTick(entry.clip.startBeat + note.startBeat, ppq),
          durationTicks: Math.max(1, beatToTick(note.durationBeats, ppq)),
          pitch: note.pitch,
          velocity: note.velocity,
          channel: note.channel ?? channel,
          program: notes.length === 0 ? program : undefined,
        });
      }
    }
    events.push(...buildNoteEvents(notes));
    events.push({ deltaTime: 0, type: 'endOfTrack', meta: true });
    tracks.push(events);
  }

  return { header: { format: 1, numTracks: tracks.length, ticksPerBeat: ppq }, tracks };
}

function buildMetaEvents(interop: InteropProject, ppq: number): MidiEvent[] {
  type TimedMeta = MidiEvent & { absTick: number };
  const timed: TimedMeta[] = [];
  for (const tempo of interop.tempoEvents) {
    timed.push({
      absTick: beatToTick(tempo.positionBeat, ppq),
      deltaTime: 0,
      type: 'setTempo',
      meta: true,
      microsecondsPerBeat: bpmToMicroseconds(tempo.bpm),
    });
  }
  for (const ts of interop.timeSignatureEvents) {
    const denomPower = Math.log2(ts.denominator);
    timed.push({
      absTick: beatToTick(positionBarToSmfBeat(interop, ts.positionBar), ppq),
      deltaTime: 0,
      type: 'timeSignature',
      meta: true,
      numerator: ts.numerator,
      denominator: Number.isFinite(denomPower) ? denomPower : 2,
      metronome: 24,
      thirtyseconds: 8,
    });
  }
  for (const marker of interop.markers) {
    timed.push({
      absTick: beatToTick(marker.positionBeat, ppq),
      deltaTime: 0,
      type: 'marker',
      meta: true,
      text: marker.name,
    });
  }
  timed.sort((a, b) => a.absTick - b.absTick);
  let prev = 0;
  const out: MidiEvent[] = [];
  for (const e of timed) {
    const { absTick, ...rest } = e;
    rest.deltaTime = absTick - prev;
    prev = absTick;
    out.push(rest);
  }
  return out;
}

function buildNoteEvents(
  notes: Array<{
    tick: number;
    durationTicks: number;
    pitch: number;
    velocity: number;
    channel: number;
    program?: number;
  }>,
): MidiEvent[] {
  type Timed = { tick: number; event: MidiEvent };
  const timed: Timed[] = [];
  const sorted = [...notes].sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
  if (sorted[0]?.program !== undefined) {
    timed.push({
      tick: sorted[0].tick,
      event: {
        deltaTime: 0,
        type: 'programChange',
        channel: sorted[0].channel,
        programNumber: sorted[0].program,
      },
    });
  }
  for (const note of sorted) {
    timed.push({
      tick: note.tick,
      event: {
        deltaTime: 0,
        type: 'noteOn',
        channel: note.channel,
        noteNumber: note.pitch,
        velocity: Math.max(1, Math.min(127, note.velocity)),
      },
    });
    timed.push({
      tick: note.tick + note.durationTicks,
      event: {
        deltaTime: 0,
        type: 'noteOff',
        channel: note.channel,
        noteNumber: note.pitch,
        velocity: 0,
      },
    });
  }
  timed.sort((a, b) => a.tick - b.tick);
  let prevTick = 0;
  const out: MidiEvent[] = [];
  for (const item of timed) {
    out.push({ ...item.event, deltaTime: item.tick - prevTick });
    prevTick = item.tick;
  }
  return out;
}

/** Fingerprint note material for golden tests (beat grid at EXPORT_PPQ). */
export function interopMapsFingerprint(interop: InteropProject): string {
  const lines: string[] = [];
  for (const t of interop.tempoEvents) {
    lines.push(`tempo@${t.positionBeat}:${t.bpm}`);
  }
  for (const t of interop.timeSignatureEvents) {
    lines.push(`ts@${t.positionBar}:${t.numerator}/${t.denominator}`);
  }
  for (const m of interop.markers) {
    lines.push(`mk@${m.positionBeat}:${m.name}`);
  }
  for (const tr of interop.tracks) {
    for (const entry of tr.clips) {
      if (entry.kind !== 'midi') continue;
      for (const n of entry.clip.notes) {
        const abs = entry.clip.startBeat + n.startBeat;
        lines.push(
          `${tr.name}|${n.pitch}|${abs.toFixed(4)}|${n.durationBeats.toFixed(4)}|${n.velocity}`,
        );
      }
    }
  }
  lines.sort();
  return lines.join('\n');
}

export function readSmfFingerprint(bytes: Uint8Array): string {
  const { interop } = readSmfToInterop('roundtrip.mid', bytes);
  return interopMapsFingerprint(interop);
}