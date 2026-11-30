import type { MidiClip, Project } from '@reeldemo/core';

const SAMPLE_RATE = 44_100;
const MIDI_A4 = 69;
const A4_FREQ = 440;

function midiToFreq(midi: number): number {
  return A4_FREQ * Math.pow(2, (midi - MIDI_A4) / 12);
}

function beatToSample(beat: number, tempo: number): number {
  return Math.round((beat * 60 * SAMPLE_RATE) / tempo);
}

function projectLengthBeats(project: Project): number {
  let end = 16;
  for (const clip of Object.values(project.clips)) {
    end = Math.max(end, clip.startBeat + clip.lengthBeats);
  }
  return end;
}

/** Minimal offline sine preview mix (M1 stub — not production audio). */
export function renderProjectWavStub(project: Project): Uint8Array {
  const totalBeats = projectLengthBeats(project);
  const totalSamples = beatToSample(totalBeats, project.tempo);
  const samples = new Float32Array(totalSamples);

  const clips = Object.values(project.clips).filter((c): c is MidiClip => c.kind === 'midi');
  for (const clip of clips) {
    for (const note of clip.notes) {
      const start = beatToSample(clip.startBeat + note.startBeat, project.tempo);
      const len = Math.max(1, beatToSample(note.durationBeats, project.tempo));
      const freq = midiToFreq(note.pitch);
      const amp = (note.velocity / 127) * 0.2;
      for (let i = 0; i < len && start + i < samples.length; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.exp(-3 * t);
        samples[start + i] += Math.sin(2 * Math.PI * freq * t) * amp * env;
      }
    }
  }

  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = Math.round(s * 32_767);
  }

  const header = buildWavHeader(pcm.byteLength);
  const out = new Uint8Array(header.byteLength + pcm.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(new Uint8Array(pcm.buffer), header.byteLength);
  return out;
}

function buildWavHeader(dataLength: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);
  return buffer;
}