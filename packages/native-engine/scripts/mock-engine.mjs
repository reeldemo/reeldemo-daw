#!/usr/bin/env node
/**
 * Mock reeldemo-engine for CI: speaks the stdio frame protocol and renders sine previews.
 */

const ENGINE_PROTOCOL_VERSION = 1;
const MessageType = { Ping: 1, Pong: 2, RenderRequest: 3, RenderChunk: 4, RenderDone: 5, Error: 6 };

let buffer = Buffer.alloc(0);

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  drain();
});

function drain() {
  while (buffer.length >= 4) {
    const bodyLength = buffer.readInt32LE(0);
    const frameLength = 4 + bodyLength;
    if (bodyLength < 8 || frameLength > 16 * 1024 * 1024) {
      emitError(1, 'invalid frame');
      return;
    }
    if (buffer.length < frameLength) return;
    const frame = buffer.subarray(0, frameLength);
    buffer = buffer.subarray(frameLength);
    handleFrame(frame);
  }
}

function handleFrame(frame) {
  const version = frame.readInt32LE(4);
  if (version !== ENGINE_PROTOCOL_VERSION) {
    emitError(2, `bad version ${version}`);
    return;
  }
  const type = frame.readInt32LE(8);
  const bodyInts = [];
  const intCount = (frame.readInt32LE(0) - 8) / 4;
  for (let i = 0; i < intCount; i++) {
    bodyInts.push(frame.readInt32LE(12 + i * 4));
  }
  switch (type) {
    case MessageType.Ping:
      writeFrame(MessageType.Pong, [bodyInts[0] ?? 0]);
      break;
    case MessageType.RenderRequest:
      renderRequest(decodeRenderRequest(bodyInts));
      break;
    default:
      emitError(3, `unexpected type ${type}`);
  }
}

function decodeRenderRequest(ints) {
  let i = 0;
  const sampleRate = ints[i++] ?? 44_100;
  const lengthSamples = ints[i++] ?? 0;
  const trackCount = ints[i++] ?? 0;
  const tracks = [];
  for (let t = 0; t < trackCount; t++) {
    const instrumentId = ints[i++] ?? 0;
    const params = [ints[i++] ?? 0, ints[i++] ?? 0, ints[i++] ?? 0, ints[i++] ?? 0];
    const gainMilli = ints[i++] ?? 1000;
    const panMilli = ints[i++] ?? 0;
    const mute = ints[i++] ?? 0;
    const solo = ints[i++] ?? 0;
    const noteCount = ints[i++] ?? 0;
    const notes = [];
    for (let n = 0; n < noteCount; n++) {
      notes.push({
        startSample: ints[i++] ?? 0,
        lengthSamples: ints[i++] ?? 0,
        pitch: ints[i++] ?? 60,
        velocity: ints[i++] ?? 100,
      });
    }
    tracks.push({ instrumentId, params, gainMilli, panMilli, mute, solo, notes });
  }
  return { sampleRate, lengthSamples, tracks };
}

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function renderRequest(request) {
  const channels = 2;
  const { sampleRate, lengthSamples, tracks } = request;
  const mono = new Float32Array(lengthSamples);
  for (const track of tracks) {
    if (track.mute) continue;
    const gain = track.gainMilli / 1000;
    for (const note of track.notes) {
      const freq = midiToFreq(note.pitch);
      const amp = (note.velocity / 127) * 0.2 * gain;
      for (let i = 0; i < note.lengthSamples; i++) {
        const idx = note.startSample + i;
        if (idx >= mono.length) break;
        const t = i / sampleRate;
        mono[idx] += Math.sin(2 * Math.PI * freq * t) * amp * Math.exp(-3 * t);
      }
    }
  }
  const interleaved = new Int16Array(lengthSamples * channels);
  for (let f = 0; f < lengthSamples; f++) {
    const s = Math.max(-1, Math.min(1, mono[f]));
    const pcm = Math.round(s * 32_767);
    interleaved[f * 2] = pcm;
    interleaved[f * 2 + 1] = pcm;
  }
  const chunkSize = 4096;
  for (let offset = 0; offset < interleaved.length; offset += chunkSize) {
    const slice = interleaved.subarray(offset, offset + chunkSize);
    writeRenderChunk(Math.floor(offset / channels), channels, slice);
  }
  writeFrame(MessageType.RenderDone, [lengthSamples, channels]);
}

function writeRenderChunk(offsetSamples, channels, pcm16) {
  const ints = [offsetSamples, channels, pcm16.length];
  const bodyLength = 8 + ints.length * 4 + pcm16.byteLength;
  const frame = Buffer.alloc(4 + bodyLength);
  frame.writeInt32LE(bodyLength, 0);
  frame.writeInt32LE(ENGINE_PROTOCOL_VERSION, 4);
  frame.writeInt32LE(MessageType.RenderChunk, 8);
  let o = 12;
  for (const v of ints) {
    frame.writeInt32LE(v, o);
    o += 4;
  }
  Buffer.from(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength).copy(frame, o);
  process.stdout.write(frame);
}

function writeFrame(messageType, bodyInts) {
  const bodyLength = 8 + bodyInts.length * 4;
  const frame = Buffer.alloc(4 + bodyLength);
  frame.writeInt32LE(bodyLength, 0);
  frame.writeInt32LE(ENGINE_PROTOCOL_VERSION, 4);
  frame.writeInt32LE(messageType, 8);
  let offset = 12;
  for (const value of bodyInts) {
    frame.writeInt32LE(value, offset);
    offset += 4;
  }
  process.stdout.write(frame);
}

function emitError(code, message) {
  const chars = [...message].map((c) => c.charCodeAt(0));
  writeFrame(MessageType.Error, [code, chars.length, ...chars]);
}