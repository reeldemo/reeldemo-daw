import type {
  InteropAudioClip,
  InteropMidiClip,
  InteropProject,
  InteropTrack,
  InteropTrackKind,
} from '@reeldemo/interop-core';

import { beatAtBarFromInterop } from './beat-bar.js';
import { XmlIdAllocator } from './id-allocator.js';
import { escapeXml, formatDouble } from './xml-escape.js';

const APP_NAME = 'Reeldemo';
const APP_VERSION = '0.0.1';

type BuiltinDeviceName = 'Reeldemo Synth' | 'Reeldemo Drums' | 'Reeldemo Bass';

export interface AudioClipEmbedMeta {
  embeddedPath?: string;
  sampleRate?: number;
  channels?: number;
  durationSeconds?: number;
}

/** Key from {@link audioClipEmbedKey}. */
export type AudioClipEmbedIndex = Map<string, AudioClipEmbedMeta>;

export function audioClipEmbedKey(trackName: string, clipName: string): string {
  return `${trackName}\u0000${clipName}`;
}

interface TrackIds {
  trackRef: string;
  channelRef: string;
}

function builtinForKind(kind: InteropTrackKind): BuiltinDeviceName | undefined {
  switch (kind) {
    case 'drums':
      return 'Reeldemo Drums';
    case 'bass':
      return 'Reeldemo Bass';
    case 'synth':
    case 'midi':
      return 'Reeldemo Synth';
    case 'audio':
      return undefined;
  }
}

function contentTypeAttr(track: InteropTrack): string {
  const hasNotes = track.clips.some((c) => c.kind === 'midi');
  const hasAudio = track.clips.some((c) => c.kind === 'audio');
  if (track.kind === 'audio' && !hasNotes) return 'audio';
  const parts: string[] = [];
  if (hasNotes || track.kind !== 'audio') parts.push('notes');
  if (hasAudio) parts.push('audio');
  return parts.join(' ') || 'notes';
}

function velocityNormalized(velocity: number): string {
  const v = Math.max(0, Math.min(127, velocity)) / 127;
  return formatDouble(v);
}

function renderMasterTrack(ids: XmlIdAllocator): { xml: string; masterChannelId: string } {
  const trackId = ids.next('trk');
  const channelId = ids.next('chn');
  return {
    masterChannelId: channelId,
    xml: `    <Track id="${trackId}" name="Master" contentType="tracks" loaded="true">
      <Channel id="${channelId}" role="master" audioChannels="2" solo="false">
        <Mute value="false" />
        <Pan unit="normalized" value="${formatDouble(0.5)}" />
        <Volume unit="linear" value="${formatDouble(1)}" />
      </Channel>
    </Track>`,
  };
}

function renderTrack(
  track: InteropTrack,
  ids: XmlIdAllocator,
  masterChannelId: string,
): { xml: string; ids: TrackIds } {
  const trackRef = ids.next('trk');
  const channelRef = ids.next('chn');
  const volumeId = ids.next('prm');
  const panId = ids.next('prm');
  const muteId = ids.next('prm');

  const volume = track.volume ?? 0.8;
  const pan = track.pan ?? 0;
  const muted = track.muted ?? false;

  const builtin = builtinForKind(track.kind);
  const deviceRef = builtin ? ids.next('dev') : undefined;
  const devicesXml = builtin
    ? `        <Devices>
          <BuiltinDevice id="${deviceRef}" deviceName="${escapeXml(builtin)}" deviceRole="instrument" loaded="true" />
        </Devices>
`
    : '';

  const color = track.color ? ` color="${escapeXml(track.color)}"` : '';
  const xml = `    <Track id="${trackRef}" name="${escapeXml(track.name)}" contentType="${contentTypeAttr(track)}" loaded="true"${color}>
      <Channel id="${channelRef}" role="regular" audioChannels="2" destination="${masterChannelId}" solo="false">
${devicesXml}        <Mute id="${muteId}" value="${muted ? 'true' : 'false'}" />
        <Pan id="${panId}" unit="normalized" value="${formatDouble((pan + 1) / 2)}" />
        <Volume id="${volumeId}" unit="linear" value="${formatDouble(volume)}" />
      </Channel>
    </Track>`;

  return {
    xml,
    ids: { trackRef, channelRef },
  };
}

function renderMidiClip(clip: InteropMidiClip, midiChannel: number): string {
  const noteLines = clip.notes
    .map((n) => {
      return `            <Note time="${formatDouble(n.startBeat)}" duration="${formatDouble(n.durationBeats)}" channel="${midiChannel}" key="${n.pitch}" vel="${velocityNormalized(n.velocity)}" />`;
    })
    .join('\n');

  return `          <Clip name="${escapeXml(clip.name)}" time="${formatDouble(clip.startBeat)}" duration="${formatDouble(clip.lengthBeats)}" contentTimeUnit="beats">
            <Notes timeUnit="beats">
${noteLines}
            </Notes>
          </Clip>`;
}

function renderAudioClip(clip: InteropAudioClip, embed?: AudioClipEmbedMeta): string {
  const path = embed?.embeddedPath ?? clip.sourcePath;
  const external = embed?.embeddedPath ? 'false' : 'true';
  const sampleRate = embed?.sampleRate ?? 44100;
  const channels = embed?.channels ?? 2;
  const durationSec =
    embed?.durationSeconds ?? clip.lengthSamples / sampleRate;
  const playStop = Math.max(0, durationSec - clip.offsetSamples / sampleRate);

  return `          <Clip name="${escapeXml(clip.name)}" time="${formatDouble(clip.startBeat)}" duration="${formatDouble(clip.lengthBeats)}" contentTimeUnit="beats" playStart="${formatDouble(clip.offsetSamples / sampleRate)}" playStop="${formatDouble(playStop)}">
            <Audio timeUnit="seconds" duration="${formatDouble(durationSec)}" sampleRate="${sampleRate}" channels="${channels}">
              <File path="${escapeXml(path)}" external="${external}" />
            </Audio>
          </Clip>`;
}

function renderTrackLanes(
  track: InteropTrack,
  trackRef: string,
  audioEmbed: AudioClipEmbedIndex,
): string {
  if (track.clips.length === 0) return '';

  const midiChannel = track.kind === 'drums' ? 10 : 1;
  const clipXml = track.clips
    .map((entry) => {
      if (entry.kind === 'midi') return renderMidiClip(entry.clip, midiChannel);
      const key = audioClipEmbedKey(track.name, entry.clip.name);
      return renderAudioClip(entry.clip, audioEmbed.get(key));
    })
    .join('\n');

  return `      <Lanes timeUnit="beats" track="${trackRef}">
        <Clips timeUnit="beats" track="${trackRef}">
${clipXml}
        </Clips>
      </Lanes>`;
}

export function writeProjectXml(
  project: InteropProject,
  audioEmbed: AudioClipEmbedIndex = new Map(),
): string {
  const ids = new XmlIdAllocator();

  const arrangementId = ids.next('arr');
  const tempoParamId = ids.next('prm');
  const tsParamId = ids.next('prm');

  const { xml: masterXml, masterChannelId } = renderMasterTrack(ids);

  const trackIdMap = new Map<string, string>();
  const structureParts: string[] = [masterXml];

  for (const track of project.tracks) {
    const { xml, ids: tids } = renderTrack(track, ids, masterChannelId);
    structureParts.push(xml);
    trackIdMap.set(track.name, tids.trackRef);
  }

  const tempoPoints = project.tempoEvents
    .map(
      (e) =>
        `        <RealPoint time="${formatDouble(e.positionBeat)}" value="${formatDouble(e.bpm)}" interpolation="hold" />`,
    )
    .join('\n');

  const tsPoints = project.timeSignatureEvents
    .map((e) => {
      const beat = beatAtBarFromInterop(project.timeSignatureEvents, e.positionBar);
      return `        <TimeSignaturePoint time="${formatDouble(beat)}" numerator="${e.numerator}" denominator="${e.denominator}" />`;
    })
    .join('\n');

  const markerXml =
    project.markers.length > 0
      ? `      <Markers timeUnit="beats">
${project.markers.map((m) => `        <Marker name="${escapeXml(m.name)}" time="${formatDouble(m.positionBeat)}" />`).join('\n')}
      </Markers>`
      : '';

  const laneParts: string[] = [];
  const baseTempo = project.tempoEvents[0]?.bpm ?? 120;

  for (const track of project.tracks) {
    const trackRef = trackIdMap.get(track.name);
    if (!trackRef) continue;
    const lanes = renderTrackLanes(track, trackRef, audioEmbed);
    if (lanes) laneParts.push(lanes);
  }

  const arrangementLanes =
    laneParts.length > 0
      ? `      <Lanes timeUnit="beats">
${laneParts.join('\n')}
      </Lanes>`
      : `      <Lanes timeUnit="beats" />`;

  const ts0 = project.timeSignatureEvents[0];

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project version="1.0">
  <Application name="${APP_NAME}" version="${APP_VERSION}" />
  <Transport>
    <Tempo id="${tempoParamId}" unit="bpm" value="${formatDouble(baseTempo)}" min="20" max="999" />
    <TimeSignature id="${tsParamId}" numerator="${ts0?.numerator ?? 4}" denominator="${ts0?.denominator ?? 4}" />
  </Transport>
  <Structure>
${structureParts.join('\n')}
  </Structure>
  <Arrangement id="${arrangementId}">
${arrangementLanes}
${markerXml}
    <TempoAutomation unit="bpm" timeUnit="beats">
      <Target parameter="${tempoParamId}" />
${tempoPoints}
    </TempoAutomation>
    <TimeSignatureAutomation timeUnit="beats">
      <Target parameter="${tsParamId}" />
${tsPoints}
    </TimeSignatureAutomation>
  </Arrangement>
</Project>
`;
}