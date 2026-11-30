import { parseMidi, type MidiData, type MidiEvent } from 'midi-file';
import {
  createImportReport,
  reportDropped,
  reportMapped,
  reportWarning,
  type ImportReport,
} from '@reeldemo/interop-core';
import type { InteropClip, InteropProject, InteropTrack, InteropTrackKind } from '@reeldemo/interop-core';

import { mapGmToTrack } from './gm-map.js';
import {
  bpmFromSmfTempo,
  DEFAULT_MICROSECONDS_PER_BEAT,
  microsecondsToBpm,
  smfBeatToPositionBar,
  tickToBeat,
  type SmfRawTimeSignature,
} from './timing.js';

export interface ReadSmfResult {
  interop: InteropProject;
  report: ImportReport;
}

export function readSmfToInterop(fileName: string, bytes: Uint8Array): ReadSmfResult {
  const report = createImportReport(fileName, 'midi');
  const data = parseMidi(bytes);
  if (data.header.format === 2) {
    throw new Error('SMF type 2 is not supported');
  }
  const ppq = data.header.ticksPerBeat;
  if (!ppq || ppq <= 0) {
    throw new Error('Unsupported MIDI time division (SMPTE) — only PPQ division is supported');
  }

  const globalMeta = collectGlobalMeta(data, data.header.format as 0 | 1, ppq, report);
  const tracks: InteropTrack[] = [];
  const trackIndices =
    data.header.format === 1
      ? data.tracks.map((_, i) => i).filter((i) => !isConductorOnlyTrack(data.tracks[i]))
      : data.tracks.map((_, i) => i);

  for (const trackIndex of trackIndices) {
    const events = data.tracks[trackIndex];
    if (!events) continue;
    const parsed = parseNoteTrack(events, ppq, report);
    if (parsed.notes.length === 0 && !parsed.name) continue;

    const channel = parsed.primaryChannel ?? parsed.notes[0]?.channel ?? 0;
    const gm = mapGmToTrack(channel, parsed.programNumber);
    reportMapped(report, gm.label);

    const noteBeats = parsed.notes.map((n) => ({
      pitch: n.pitch,
      startBeat: tickToBeat(n.tick, ppq),
      durationBeats: tickToBeat(n.durationTicks, ppq),
      velocity: n.velocity,
      channel: n.channel,
    }));
    const startBeat = Math.min(...noteBeats.map((n) => n.startBeat));
    const endBeat = Math.max(...noteBeats.map((n) => n.startBeat + n.durationBeats));
    const lengthBeats = Math.max(1 / 32, endBeat - startBeat);
    const relativeNotes = noteBeats.map((n) => ({
      pitch: n.pitch,
      startBeat: n.startBeat - startBeat,
      durationBeats: n.durationBeats,
      velocity: n.velocity,
      channel: n.channel,
    }));

    const clip: InteropClip = {
      kind: 'midi',
      clip: {
        name: parsed.name || `Track ${tracks.length + 1}`,
        startBeat,
        lengthBeats,
        notes: relativeNotes,
      },
    };

    tracks.push({
      name: parsed.name || `Track ${tracks.length + 1}`,
      kind: gm.trackType as InteropTrackKind,
      clips: [clip],
    });
    reportMapped(report, `track "${parsed.name ?? clip.clip.name}" (${relativeNotes.length} notes)`);
  }

  if (tracks.length === 0) {
    reportWarning(report, 'tracks', 'No note data found in MIDI file');
  }

  const interop: InteropProject = {
    tempoEvents: globalMeta.tempoEvents,
    timeSignatureEvents: globalMeta.timeSignatureEvents,
    markers: globalMeta.markers,
    tracks,
  };

  return { interop, report };
}

function collectGlobalMeta(
  data: MidiData,
  smfType: 0 | 1,
  ppq: number,
  report: ImportReport,
): {
  tempoEvents: InteropProject['tempoEvents'];
  timeSignatureEvents: InteropProject['timeSignatureEvents'];
  markers: InteropProject['markers'];
} {
  const tempoEvents: InteropProject['tempoEvents'] = [];
  const markers: InteropProject['markers'] = [];
  const rawTimeSignatures: SmfRawTimeSignature[] = [];
  const sources = smfType === 1 ? [data.tracks[0]].filter(Boolean) : data.tracks;

  for (const track of sources) {
    let tick = 0;
    for (const event of track) {
      tick += event.deltaTime;
      const beat = tickToBeat(tick, ppq);
      if (event.type === 'setTempo' && 'microsecondsPerBeat' in event) {
        tempoEvents.push({ positionBeat: beat, bpm: bpmFromSmfTempo(event.microsecondsPerBeat) });
      } else if (event.type === 'timeSignature' && 'numerator' in event) {
        // midi-file >=1.2 exposes the real denominator (4 for 4/4), not the SMF power-of-two byte.
        const denominator = event.denominator;
        rawTimeSignatures.push({ beat, numerator: event.numerator, denominator });
      } else if (event.type === 'marker' && 'text' in event) {
        markers.push({ positionBeat: beat, name: event.text });
        reportMapped(report, `marker "${event.text}" @ beat ${beat.toFixed(3)}`);
      } else if (event.type === 'cuePoint' && 'text' in event) {
        markers.push({ positionBeat: beat, name: event.text });
        reportMapped(report, `cue "${event.text}"`);
      }
    }
  }

  if (tempoEvents.length === 0) {
    tempoEvents.push({ positionBeat: 0, bpm: microsecondsToBpm(DEFAULT_MICROSECONDS_PER_BEAT) });
  }
  tempoEvents.sort((a, b) => a.positionBeat - b.positionBeat);
  if (tempoEvents[0].positionBeat !== 0) {
    reportWarning(report, 'tempoMap', 'No tempo at tick 0 — prepending 120 BPM at beat 0');
    tempoEvents.unshift({ positionBeat: 0, bpm: 120 });
  }
  if (tempoEvents.length > 1) {
    reportMapped(report, `tempo map ${tempoEvents.length} events`);
  }

  const timeSignatureEvents: InteropProject['timeSignatureEvents'] =
    rawTimeSignatures.length === 0
      ? [{ positionBar: 0, numerator: 4, denominator: 4 }]
      : rawTimeSignatures
          .map((raw) => ({
            positionBar: smfBeatToPositionBar(rawTimeSignatures, raw.beat),
            numerator: raw.numerator,
            denominator: raw.denominator,
          }))
          .sort((a, b) => a.positionBar - b.positionBar);

  return { tempoEvents, timeSignatureEvents, markers };
}

function isConductorOnlyTrack(events: MidiEvent[]): boolean {
  for (const event of events) {
    if (event.type === 'noteOn' && event.velocity > 0) return false;
  }
  return true;
}

interface SmfNote {
  tick: number;
  durationTicks: number;
  pitch: number;
  velocity: number;
  channel: number;
}

interface ParsedNoteTrack {
  name?: string;
  programNumber?: number;
  primaryChannel?: number;
  notes: SmfNote[];
}

function parseNoteTrack(events: MidiEvent[], ppq: number, report: ImportReport): ParsedNoteTrack {
  let tick = 0;
  let name: string | undefined;
  let programNumber: number | undefined;
  const pending = new Map<string, Array<{ pitch: number; velocity: number; startTick: number }>>();
  const notes: SmfNote[] = [];
  let primaryChannel: number | undefined;

  for (const event of events) {
    tick += event.deltaTime;

    if (event.type === 'trackName' && 'text' in event) {
      name = event.text;
      continue;
    }
    if (event.type === 'instrumentName' && 'text' in event && !name) {
      name = event.text;
      continue;
    }
    if (event.type === 'programChange' && 'channel' in event) {
      programNumber = event.programNumber;
      primaryChannel = event.channel;
      continue;
    }
    if (event.type === 'sysEx' || event.type === 'endSysEx') {
      reportDropped(report, 'sysEx', 'SysEx event skipped');
      continue;
    }
    if (event.type === 'controller' || event.type === 'pitchBend' || event.type === 'channelAftertouch') {
      reportDropped(report, 'midiCC', `MIDI ${event.type}`);
      continue;
    }

    if (event.type === 'noteOn' && 'channel' in event) {
      const channel = event.channel;
      primaryChannel ??= channel;
      if (event.velocity === 0) {
        closeNote(pending, channel, event.noteNumber, tick, notes);
      } else {
        const key = noteKey(channel, event.noteNumber);
        const list = pending.get(key) ?? [];
        list.push({ pitch: event.noteNumber, velocity: event.velocity, startTick: tick });
        pending.set(key, list);
      }
      continue;
    }

    if (event.type === 'noteOff' && 'channel' in event) {
      closeNote(pending, event.channel, event.noteNumber, tick, notes);
    }
  }

  for (const [key, list] of pending) {
    for (const open of list) {
      reportWarning(report, 'noteOn', `Unmatched noteOn pitch ${open.pitch} (${key})`);
      notes.push({
        tick: open.startTick,
        durationTicks: 1,
        pitch: open.pitch,
        velocity: open.velocity,
        channel: Number(key.split(':')[0]),
      });
    }
  }

  void ppq;
  notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
  return { name, programNumber, primaryChannel, notes };
}

function noteKey(channel: number, pitch: number): string {
  return `${channel}:${pitch}`;
}

function closeNote(
  pending: Map<string, Array<{ pitch: number; velocity: number; startTick: number }>>,
  channel: number,
  pitch: number,
  endTick: number,
  out: SmfNote[],
): void {
  const key = noteKey(channel, pitch);
  const list = pending.get(key);
  if (!list?.length) return;
  const open = list.shift()!;
  if (!list.length) pending.delete(key);
  out.push({
    tick: open.startTick,
    durationTicks: Math.max(1, endTick - open.startTick),
    pitch: open.pitch,
    velocity: open.velocity,
    channel,
  });
}