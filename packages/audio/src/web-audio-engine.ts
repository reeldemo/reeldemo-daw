import type { MidiClip, Project } from '@reeldemo/core';

import type { AudioEngine, PlayOptions } from './types.js';

const MIDI_A4 = 69;
const A4_FREQ = 440;

function midiToFreq(midi: number): number {
  return A4_FREQ * Math.pow(2, (midi - MIDI_A4) / 12);
}

function beatToSeconds(beat: number, tempo: number): number {
  return (beat * 60) / tempo;
}

function midiClipsInProject(project: Project): MidiClip[] {
  const clips: MidiClip[] = [];
  for (const clipId of Object.keys(project.clips)) {
    const clip = project.clips[clipId];
    if (clip.kind === 'midi') {
      clips.push(clip);
    }
  }
  return clips;
}

export class WebAudioPreviewEngine implements AudioEngine {
  readonly kind = 'web-audio-preview';
  private ctx: AudioContext | null = null;
  private scheduled: AudioScheduledSourceNode[] = [];

  async connect(): Promise<void> {
    if (typeof globalThis.AudioContext === 'undefined') {
      throw new Error('Web Audio API not available');
    }
    this.ctx = new AudioContext();
  }

  async disconnect(): Promise<void> {
    await this.stop();
    if (this.ctx) {
      await this.ctx.close();
      this.ctx = null;
    }
  }

  async playProject(project: Project, options?: PlayOptions): Promise<void> {
    if (!this.ctx) await this.connect();
    const ctx = this.ctx!;
    await this.stop();
    const startBeat = options?.startBeat ?? 0;
    const now = ctx.currentTime + 0.05;

    const clips = midiClipsInProject(project);
    for (const clip of clips) {
      for (const note of clip.notes) {
        const noteStart = clip.startBeat + note.startBeat;
        if (noteStart < startBeat) continue;
        const when =
          now + beatToSeconds(noteStart - startBeat, project.tempo);
        const dur = beatToSeconds(note.durationBeats, project.tempo);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = note.pitch < 40 ? 'sine' : 'triangle';
        osc.frequency.value = midiToFreq(note.pitch);
        const vel = note.velocity / 127;
        gain.gain.setValueAtTime(0.001, when);
        gain.gain.exponentialRampToValueAtTime(vel * 0.3, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + dur + 0.05);
        this.scheduled.push(osc);
      }
    }
  }

  async stop(): Promise<void> {
    for (const node of this.scheduled) {
      try {
        node.stop();
      } catch {
        /* already stopped */
      }
    }
    this.scheduled = [];
  }
}