/** Strict OpenAI `json_schema` shape for symbolic sketch completions (no extra keys). */
export const SYMBOLIC_SKETCH_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'tracks', 'clips'],
  properties: {
    summary: { type: 'string' },
    tempo: { type: 'number', exclusiveMinimum: 0 },
    key: { type: 'string' },
    mode: { type: 'string' },
    tracks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'name', 'color'],
        properties: {
          id: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1 },
          color: { type: 'string', minLength: 1 },
          type: { type: 'string', enum: ['synth', 'drums', 'bass', 'audio'] },
          presetId: { type: 'string', enum: ['synth.basic', 'drums.basic', 'bass.basic'] },
        },
      },
    },
    clips: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'name', 'kind', 'trackId', 'startBeat', 'lengthBeats', 'notes'],
        properties: {
          id: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1 },
          kind: { type: 'string', enum: ['midi', 'audio'] },
          trackId: { type: 'string', minLength: 1 },
          startBeat: { type: 'number', minimum: 0 },
          lengthBeats: { type: 'number', exclusiveMinimum: 0 },
          notes: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['pitch', 'startBeat', 'durationBeats', 'velocity'],
              properties: {
                pitch: { type: 'integer', minimum: 0, maximum: 127 },
                startBeat: { type: 'number', minimum: 0 },
                durationBeats: { type: 'number', exclusiveMinimum: 0 },
                velocity: { type: 'integer', minimum: 1, maximum: 127 },
              },
            },
          },
        },
      },
    },
    notes: { type: 'string' },
  },
} as const;