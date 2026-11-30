import { XMLParser } from 'fast-xml-parser';

import type {
  InteropAudioClip,
  InteropClip,
  InteropMarker,
  InteropMidiClip,
  InteropMidiNote,
  InteropProject,
  InteropTempoEvent,
  InteropTimeSignatureEvent,
  InteropTrack,
  InteropTrackKind,
  ImportReport,
} from '@reeldemo/interop-core';
import { reportDropped, reportMapped, reportWarning } from '@reeldemo/interop-core';

import { barAtBeatFromInterop } from './beat-bar.js';

type XmlNode = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseAttributeValue: true,
  trimValues: true,
});

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function attr(node: XmlNode | undefined, name: string): string | undefined {
  if (!node) return undefined;
  const v = node[`@_${name}`];
  if (v === undefined || v === null) return undefined;
  return String(v);
}

function attrNumber(node: XmlNode | undefined, name: string, fallback = 0): number {
  const raw = attr(node, name);
  if (raw === undefined) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function builtinToKind(deviceName: string | undefined, contentType: string | undefined): InteropTrackKind {
  if (deviceName === 'Reeldemo Drums') return 'drums';
  if (deviceName === 'Reeldemo Bass') return 'bass';
  if (deviceName === 'Reeldemo Synth') return 'synth';
  if (contentType?.includes('audio') && !contentType.includes('notes')) return 'audio';
  if (contentType?.includes('notes')) return 'synth';
  return 'midi';
}

function parseMidiClip(clipNode: XmlNode): InteropMidiClip | null {
  const name = attr(clipNode, 'name') ?? 'Clip';
  const startBeat = attrNumber(clipNode, 'time');
  const lengthBeats = attrNumber(clipNode, 'duration');
  const notesBlock = clipNode.Notes as XmlNode | undefined;
  const noteNodes = asArray(notesBlock?.Note as XmlNode | XmlNode[] | undefined);
  const notes: InteropMidiNote[] = noteNodes.map((n) => ({
    pitch: attrNumber(n, 'key'),
    startBeat: attrNumber(n, 'time'),
    durationBeats: attrNumber(n, 'duration'),
    velocity: Math.round(attrNumber(n, 'vel', 0.8) * 127),
  }));
  return { name, startBeat, lengthBeats, notes };
}

function parseAudioClip(clipNode: XmlNode, report: ImportReport): InteropAudioClip | null {
  const name = attr(clipNode, 'name') ?? 'Audio';
  const startBeat = attrNumber(clipNode, 'time');
  const lengthBeats = attrNumber(clipNode, 'duration');
  const audio = clipNode.Audio as XmlNode | undefined;
  const file = audio?.File as XmlNode | undefined;
  const sourcePath = attr(file, 'path') ?? '';
  const external = attr(file, 'external') !== 'false';
  if (external) {
    reportWarning(report, 'audio', `Clip "${name}" references external file "${sourcePath}"`);
  }
  const sampleRate = attrNumber(audio, 'sampleRate', 44100);
  const durationSec = attrNumber(audio, 'duration', lengthBeats);
  const lengthSamples = Math.round(durationSec * sampleRate);
  const offsetSamples = Math.round(attrNumber(clipNode, 'playStart', 0) * sampleRate);
  return {
    name,
    startBeat,
    lengthBeats,
    sourcePath,
    offsetSamples,
    lengthSamples,
    gain: 1,
    sampleRate,
  };
}

function clipsForLanes(lanes: XmlNode): XmlNode[] {
  const clipsParent = lanes.Clips as XmlNode | undefined;
  return asArray(clipsParent?.Clip as XmlNode | XmlNode[] | undefined);
}

function clipsByTrackRef(arrangement: XmlNode): Map<string, XmlNode[]> {
  const map = new Map<string, XmlNode[]>();
  const outer = arrangement.Lanes as XmlNode | undefined;
  for (const lanes of asArray(outer?.Lanes as XmlNode | XmlNode[] | undefined)) {
    const trackRef = attr(lanes, 'track');
    if (!trackRef) continue;
    const clipNodes = clipsForLanes(lanes);
    const existing = map.get(trackRef) ?? [];
    map.set(trackRef, [...existing, ...clipNodes]);
  }
  return map;
}

export function readProjectXml(xml: string, report: ImportReport, projectName?: string): InteropProject {
  const doc = parser.parse(xml) as XmlNode;
  const project = doc.Project as XmlNode | undefined;
  if (!project) throw new Error('DAWproject XML missing <Project> root');

  const tempoEvents: InteropTempoEvent[] = [];
  const arrangement = project.Arrangement as XmlNode | undefined;
  const tempoAuto = arrangement?.TempoAutomation as XmlNode | undefined;
  for (const point of asArray(tempoAuto?.RealPoint as XmlNode | XmlNode[] | undefined)) {
    tempoEvents.push({
      positionBeat: attrNumber(point, 'time'),
      bpm: attrNumber(point, 'value', 120),
    });
  }
  if (tempoEvents.length === 0) {
    const transport = project.Transport as XmlNode | undefined;
    const tempo = transport?.Tempo as XmlNode | undefined;
    tempoEvents.push({ positionBeat: 0, bpm: attrNumber(tempo, 'value', 120) });
  }

  const timeSignatureEvents: InteropTimeSignatureEvent[] = [];
  const tsAuto = arrangement?.TimeSignatureAutomation as XmlNode | undefined;
  const tsPoints = asArray(tsAuto?.TimeSignaturePoint as XmlNode | XmlNode[] | undefined).sort(
    (a, b) => attrNumber(a, 'time') - attrNumber(b, 'time'),
  );
  for (const point of tsPoints) {
    const beat = attrNumber(point, 'time');
    const positionBar = barAtBeatFromInterop(timeSignatureEvents, beat);
    timeSignatureEvents.push({
      positionBar,
      numerator: attrNumber(point, 'numerator', 4),
      denominator: attrNumber(point, 'denominator', 4),
    });
  }
  if (timeSignatureEvents.length === 0) {
    const transport = project.Transport as XmlNode | undefined;
    const ts = transport?.TimeSignature as XmlNode | undefined;
    timeSignatureEvents.push({
      positionBar: 0,
      numerator: attrNumber(ts, 'numerator', 4),
      denominator: attrNumber(ts, 'denominator', 4),
    });
  }

  const markers: InteropMarker[] = [];
  const markersBlock = arrangement?.Markers as XmlNode | undefined;
  for (const m of asArray(markersBlock?.Marker as XmlNode | XmlNode[] | undefined)) {
    markers.push({
      positionBeat: attrNumber(m, 'time'),
      name: attr(m, 'name') ?? 'Marker',
    });
  }

  const trackClips = clipsByTrackRef(arrangement ?? {});
  const tracks: InteropTrack[] = [];
  const structure = project.Structure as XmlNode | undefined;
  for (const trackNode of asArray(structure?.Track as XmlNode | XmlNode[] | undefined)) {
    const name = attr(trackNode, 'name');
    if (!name || name === 'Master') continue;
    const trackId = attr(trackNode, 'id');
    const contentType = attr(trackNode, 'contentType');
    const channel = trackNode.Channel as XmlNode | undefined;
    const devices = channel?.Devices as XmlNode | undefined;
    const builtin = devices?.BuiltinDevice as XmlNode | undefined;
    const deviceName = attr(builtin, 'deviceName');
    const kind = builtinToKind(deviceName, contentType);

    const volumeNode = channel?.Volume as XmlNode | undefined;
    const panNode = channel?.Pan as XmlNode | undefined;
    const muteNode = channel?.Mute as XmlNode | undefined;

    const clips: InteropClip[] = [];
    const rawClips = trackId ? trackClips.get(trackId) ?? [] : [];
    for (const clipNode of rawClips) {
      if (clipNode.Notes) {
        const midi = parseMidiClip(clipNode);
        if (midi) clips.push({ kind: 'midi', clip: midi });
      } else if (clipNode.Audio) {
        const audio = parseAudioClip(clipNode, report);
        if (audio) clips.push({ kind: 'audio', clip: audio });
      } else {
        reportDropped(report, 'clip', `Unsupported clip "${attr(clipNode, 'name') ?? '?'}"`);
      }
    }

    tracks.push({
      name,
      kind,
      color: attr(trackNode, 'color'),
      volume: volumeNode ? attrNumber(volumeNode, 'value', 0.8) : undefined,
      pan: panNode ? attrNumber(panNode, 'value', 0.5) * 2 - 1 : undefined,
      muted: muteNode ? attr(muteNode, 'value') === 'true' : undefined,
      clips,
    });
    reportMapped(report, `track "${name}" (${clips.length} clip(s))`);
  }

  reportMapped(
    report,
    `${tempoEvents.length} tempo, ${timeSignatureEvents.length} TS, ${markers.length} marker(s)`,
  );

  return {
    name: projectName,
    tempoEvents,
    timeSignatureEvents,
    markers,
    tracks,
  };
}