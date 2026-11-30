/** Wire protocol version for the native AI render engine (stdio frames). */
export const ENGINE_PROTOCOL_VERSION = 1;

/** Maximum bytes in a single frame (length field + body). */
export const MAX_FRAME_BYTES = 16 * 1024 * 1024;

/** Default offline render sample rate when the project does not specify one. */
export const DEFAULT_SAMPLE_RATE = 44_100;

export const MessageType = {
  Ping: 1,
  Pong: 2,
  RenderRequest: 3,
  RenderChunk: 4,
  RenderDone: 5,
  Error: 6,
} as const;

export type MessageTypeId = (typeof MessageType)[keyof typeof MessageType];

export const TRACK_PARAM_COUNT = 4;