import { ENGINE_PROTOCOL_VERSION, MAX_FRAME_BYTES } from './constants.js';
import { decodeMessage, type DecodedMessage } from './messages.js';

export interface FrameReader {
  push(chunk: Uint8Array): DecodedMessage[];
  reset(): void;
}

export function createFrameReader(): FrameReader {
  let buffer = new Uint8Array(0);

  const reset = () => {
    buffer = new Uint8Array(0);
  };

  const push = (chunk: Uint8Array): DecodedMessage[] => {
    if (chunk.byteLength === 0) return [];
    const merged = new Uint8Array(buffer.byteLength + chunk.byteLength);
    merged.set(buffer, 0);
    merged.set(chunk, buffer.byteLength);
    buffer = merged;

    const messages: DecodedMessage[] = [];
    while (buffer.byteLength >= 4) {
      const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
      const bodyLength = view.getInt32(0, true);
      const frameLength = 4 + bodyLength;
      if (bodyLength < 8) {
        throw new Error('invalid body length');
      }
      if (frameLength > MAX_FRAME_BYTES) {
        throw new Error('frame exceeds MAX_FRAME_BYTES');
      }
      if (buffer.byteLength < frameLength) break;

      const frame = buffer.subarray(0, frameLength);
      const version = view.getInt32(4, true);
      if (version !== ENGINE_PROTOCOL_VERSION) {
        throw new Error(`unsupported protocol version ${version}`);
      }
      messages.push(decodeMessage(frame));
      buffer = buffer.subarray(frameLength);
    }
    return messages;
  };

  return { push, reset };
}

/** Extract complete frames from a byte stream without decoding bodies (for golden tests). */
export function readFrameBytes(buffer: Uint8Array): { frames: Uint8Array[]; rest: Uint8Array } {
  const reader = createFrameReader();
  const frames: Uint8Array[] = [];
  const messages = reader.push(buffer);
  void messages;
  let offset = 0;
  while (offset + 4 <= buffer.byteLength) {
    const view = new DataView(buffer.buffer, buffer.byteOffset + offset, buffer.byteLength - offset);
    const bodyLength = view.getInt32(0, true);
    const frameLength = 4 + bodyLength;
    if (buffer.byteLength - offset < frameLength) break;
    frames.push(buffer.subarray(offset, offset + frameLength));
    offset += frameLength;
  }
  return { frames, rest: buffer.subarray(offset) };
}