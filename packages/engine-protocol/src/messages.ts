import {
  ENGINE_PROTOCOL_VERSION,
  MessageType,
  TRACK_PARAM_COUNT,
  type MessageTypeId,
} from './constants.js';

export interface RenderNote {
  startSample: number;
  lengthSamples: number;
  pitch: number;
  velocity: number;
}

export interface RenderTrack {
  instrumentId: number;
  params: [number, number, number, number];
  gainMilli: number;
  panMilli: number;
  mute: number;
  solo: number;
  notes: RenderNote[];
}

export interface RenderRequest {
  sampleRate: number;
  lengthSamples: number;
  tracks: RenderTrack[];
}

export interface RenderChunk {
  offsetSamples: number;
  channels: number;
  pcm16: Int16Array;
}

export interface RenderDone {
  totalSamples: number;
  channels: number;
}

export interface EngineError {
  code: number;
  message: string;
}

export type DecodedMessage =
  | { type: typeof MessageType.Ping; correlationId: number }
  | { type: typeof MessageType.Pong; correlationId: number }
  | { type: typeof MessageType.RenderRequest; request: RenderRequest }
  | { type: typeof MessageType.RenderChunk; chunk: RenderChunk }
  | { type: typeof MessageType.RenderDone; done: RenderDone }
  | { type: typeof MessageType.Error; error: EngineError };

export function encodePing(correlationId = 0): Uint8Array {
  return encodeFrame(MessageType.Ping, [correlationId]);
}

export function encodePong(correlationId = 0): Uint8Array {
  return encodeFrame(MessageType.Pong, [correlationId]);
}

export function encodeRenderRequest(request: RenderRequest): Uint8Array {
  const ints: number[] = [
    request.sampleRate,
    request.lengthSamples,
    request.tracks.length,
  ];
  for (const track of request.tracks) {
    ints.push(
      track.instrumentId,
      ...track.params,
      track.gainMilli,
      track.panMilli,
      track.mute,
      track.solo,
      track.notes.length,
    );
    for (const note of track.notes) {
      ints.push(note.startSample, note.lengthSamples, note.pitch, note.velocity);
    }
  }
  return encodeFrame(MessageType.RenderRequest, ints);
}

export function encodeRenderChunk(chunk: RenderChunk): Uint8Array {
  const headerInts = [chunk.offsetSamples, chunk.channels, chunk.pcm16.length];
  const pcmByteLength = chunk.pcm16.byteLength;
  const intsByteLength = headerInts.length * 4;
  const bodyByteLength = 8 + intsByteLength + pcmByteLength;
  const frame = new ArrayBuffer(4 + bodyByteLength);
  const view = new DataView(frame);
  view.setInt32(0, bodyByteLength, true);
  view.setInt32(4, ENGINE_PROTOCOL_VERSION, true);
  view.setInt32(8, MessageType.RenderChunk, true);
  let offset = 12;
  for (const value of headerInts) {
    view.setInt32(offset, value, true);
    offset += 4;
  }
  const pcmBytes = new Uint8Array(chunk.pcm16.buffer, chunk.pcm16.byteOffset, pcmByteLength);
  new Uint8Array(frame).set(pcmBytes, offset);
  return new Uint8Array(frame);
}

export function encodeRenderDone(done: RenderDone): Uint8Array {
  return encodeFrame(MessageType.RenderDone, [done.totalSamples, done.channels]);
}

export function encodeEngineError(error: EngineError): Uint8Array {
  const messageChars = Array.from(error.message.slice(0, 4096), (_, i) => error.message.charCodeAt(i));
  return encodeFrame(MessageType.Error, [error.code, messageChars.length, ...messageChars]);
}

function encodeFrame(messageType: MessageTypeId, bodyInts: number[]): Uint8Array {
  const bodyByteLength = 8 + bodyInts.length * 4;
  const frame = new ArrayBuffer(4 + bodyByteLength);
  const view = new DataView(frame);
  view.setInt32(0, bodyByteLength, true);
  view.setInt32(4, ENGINE_PROTOCOL_VERSION, true);
  view.setInt32(8, messageType, true);
  let offset = 12;
  for (const value of bodyInts) {
    view.setInt32(offset, value, true);
    offset += 4;
  }
  return new Uint8Array(frame);
}

export function decodeMessage(frame: Uint8Array): DecodedMessage {
  if (frame.byteLength < 12) {
    throw new Error('frame too short');
  }
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  const bodyLength = view.getInt32(0, true);
  if (bodyLength < 8 || 4 + bodyLength !== frame.byteLength) {
    throw new Error('invalid frame length');
  }
  const version = view.getInt32(4, true);
  if (version !== ENGINE_PROTOCOL_VERSION) {
    throw new Error(`unsupported protocol version ${version}`);
  }
  const messageType = view.getInt32(8, true) as MessageTypeId;
  if (messageType === MessageType.RenderChunk) {
    return decodeRenderChunkMessage(view);
  }

  const intCount = (bodyLength - 8) / 4;
  const ints: number[] = [];
  for (let i = 0; i < intCount; i++) {
    ints.push(view.getInt32(12 + i * 4, true));
  }

  switch (messageType) {
    case MessageType.Ping:
      return { type: MessageType.Ping, correlationId: ints[0] ?? 0 };
    case MessageType.Pong:
      return { type: MessageType.Pong, correlationId: ints[0] ?? 0 };
    case MessageType.RenderRequest:
      return { type: MessageType.RenderRequest, request: decodeRenderRequest(ints) };
    case MessageType.RenderDone:
      return {
        type: MessageType.RenderDone,
        done: { totalSamples: ints[0] ?? 0, channels: ints[1] ?? 1 },
      };
    case MessageType.Error:
      return { type: MessageType.Error, error: decodeEngineError(ints) };
    default:
      throw new Error(`unknown message type ${messageType}`);
  }
}

function decodeRenderRequest(ints: number[]): RenderRequest {
  let i = 0;
  const sampleRate = ints[i++] ?? 0;
  const lengthSamples = ints[i++] ?? 0;
  const trackCount = ints[i++] ?? 0;
  const tracks: RenderTrack[] = [];
  for (let t = 0; t < trackCount; t++) {
    const instrumentId = ints[i++] ?? 0;
    const params = [
      ints[i++] ?? 0,
      ints[i++] ?? 0,
      ints[i++] ?? 0,
      ints[i++] ?? 0,
    ] as [number, number, number, number];
    if (params.length !== TRACK_PARAM_COUNT) {
      throw new Error('track param count mismatch');
    }
    const gainMilli = ints[i++] ?? 0;
    const panMilli = ints[i++] ?? 0;
    const mute = ints[i++] ?? 0;
    const solo = ints[i++] ?? 0;
    const noteCount = ints[i++] ?? 0;
    const notes: RenderNote[] = [];
    for (let n = 0; n < noteCount; n++) {
      notes.push({
        startSample: ints[i++] ?? 0,
        lengthSamples: ints[i++] ?? 0,
        pitch: ints[i++] ?? 0,
        velocity: ints[i++] ?? 0,
      });
    }
    tracks.push({ instrumentId, params, gainMilli, panMilli, mute, solo, notes });
  }
  return { sampleRate, lengthSamples, tracks };
}

function decodeRenderChunkMessage(view: DataView): DecodedMessage {
  const offsetSamples = view.getInt32(12, true);
  const channels = view.getInt32(16, true);
  const sampleCount = view.getInt32(20, true);
  const pcmStart = 24;
  const pcmByteLength = sampleCount * 2;
  if (pcmStart + pcmByteLength > view.byteLength) {
    throw new Error('RenderChunk PCM truncated');
  }
  const pcm16 = new Int16Array(sampleCount);
  for (let s = 0; s < sampleCount; s++) {
    pcm16[s] = view.getInt16(pcmStart + s * 2, true);
  }
  return {
    type: MessageType.RenderChunk,
    chunk: { offsetSamples, channels, pcm16 },
  };
}

function decodeEngineError(ints: number[]): EngineError {
  const code = ints[0] ?? 0;
  const len = ints[1] ?? 0;
  const chars = ints.slice(2, 2 + len);
  const message = String.fromCharCode(...chars);
  return { code, message };
}