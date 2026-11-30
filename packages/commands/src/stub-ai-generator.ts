import type { Actor, MidiNote } from '@reeldemo/core';

import type { Command } from './commands.js';

const DRUM_PITCHES = { kick: 36, snare: 38, hat: 42 } as const;

/** Deterministic 4-bar drum + bass sketch from prompt text (M1 stub). */
export function stubAiCommandBatch(prompt: string, actor: Actor): Command[] {
  const normalized = prompt.trim().toLowerCase() || 'sketch';
  const seed = hashString(normalized);
  const bpm = 120 + (seed % 15);
  const bars = 4;
  const beatsPerBar = 4;
  const lengthBeats = bars * beatsPerBar;

  const drumTrackId = `trk_drums_${seed % 1000}`;
  const bassTrackId = `trk_bass_${seed % 1000}`;
  const drumClipId = `clp_drums_${seed % 1000}`;
  const bassClipId = `clp_bass_${seed % 1000}`;

  const drumMidi: Omit<MidiNote, 'id'>[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * beatsPerBar;
    drumMidi.push({
      pitch: DRUM_PITCHES.kick,
      startBeat: barStart,
      durationBeats: 0.25,
      velocity: 100,
    });
    drumMidi.push({
      pitch: DRUM_PITCHES.kick,
      startBeat: barStart + 2,
      durationBeats: 0.25,
      velocity: 100,
    });
    for (let eighth = 0; eighth < 8; eighth++) {
      drumMidi.push({
        pitch: DRUM_PITCHES.hat,
        startBeat: barStart + eighth * 0.5,
        durationBeats: 0.1,
        velocity: 70,
      });
    }
    if (bar % 2 === 1) {
      drumMidi.push({
        pitch: DRUM_PITCHES.snare,
        startBeat: barStart + 2,
        durationBeats: 0.25,
        velocity: 95,
      });
    }
  }

  const bassRoot = 36 + (seed % 5);
  const bassMidi: Omit<MidiNote, 'id'>[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * beatsPerBar;
    bassMidi.push(
      {
        pitch: bassRoot,
        startBeat: barStart,
        durationBeats: 2,
        velocity: 90,
      },
      {
        pitch: bassRoot + 7,
        startBeat: barStart + 2,
        durationBeats: 1.5,
        velocity: 85,
      },
    );
  }

  return [
    { type: 'set_tempo', actor, payload: { tempo: bpm } },
    { type: 'rename_project', actor, payload: { name: titleFromPrompt(normalized) } },
    {
      type: 'create_track',
      actor,
      payload: { trackId: drumTrackId, name: 'Drums', color: '#3f595b', type: 'drums' },
    },
    {
      type: 'create_track',
      actor,
      payload: { trackId: bassTrackId, name: 'Bass', color: '#a1a1aa', type: 'bass' },
    },
    {
      type: 'add_clip',
      actor,
      payload: {
        clipId: drumClipId,
        trackId: drumTrackId,
        name: 'Drum sketch',
        kind: 'midi',
        startBeat: 0,
        lengthBeats,
      },
    },
    {
      type: 'add_clip',
      actor,
      payload: {
        clipId: bassClipId,
        trackId: bassTrackId,
        name: 'Bass sketch',
        kind: 'midi',
        startBeat: 0,
        lengthBeats,
      },
    },
    {
      type: 'write_notes',
      actor,
      payload: { clipId: drumClipId, mode: 'replace', notes: drumMidi },
    },
    {
      type: 'write_notes',
      actor,
      payload: { clipId: bassClipId, mode: 'replace', notes: bassMidi },
    },
  ];
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function titleFromPrompt(prompt: string): string {
  const words = prompt.split(/\s+/).slice(0, 4);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'AI Sketch';
}