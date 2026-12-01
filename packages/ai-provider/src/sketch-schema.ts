import { z } from 'zod';

export const sketchNoteSchema = z.object({
  pitch: z.number().int().min(0).max(127),
  startBeat: z.number().nonnegative(),
  durationBeats: z.number().positive(),
  velocity: z.number().int().min(1).max(127),
});

export const sketchClipSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['midi', 'audio']),
  trackId: z.string().min(1),
  startBeat: z.number().nonnegative(),
  lengthBeats: z.number().positive(),
  notes: z.array(sketchNoteSchema).default([]),
});

export const sketchTrackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
  type: z.enum(['synth', 'drums', 'bass', 'audio']).optional(),
  presetId: z.enum(['synth.basic', 'drums.basic', 'bass.basic']).optional(),
});

export const sketchResultSchema = z.object({
  summary: z.string(),
  tempo: z.number().positive().optional(),
  key: z.string().optional(),
  mode: z.string().optional(),
  tracks: z.array(sketchTrackSchema),
  clips: z.array(sketchClipSchema),
  notes: z.string().optional(),
});

export type SketchNote = z.infer<typeof sketchNoteSchema>;
export type SketchClip = z.infer<typeof sketchClipSchema>;
export type SketchTrack = z.infer<typeof sketchTrackSchema>;
export type SketchResult = z.infer<typeof sketchResultSchema>;

export const sketchContextSchema = z.object({
  projectName: z.string().optional(),
  tempo: z.number().positive().optional(),
  key: z.string().optional(),
  mode: z.string().optional(),
  timeSignature: z
    .object({
      numerator: z.number().int().positive(),
      denominator: z.number().int().positive(),
    })
    .optional(),
  trackNames: z.array(z.string()).optional(),
  existingTracks: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.enum(['synth', 'drums', 'bass', 'audio']).optional(),
      }),
    )
    .optional(),
  selectedTrackId: z.string().optional(),
  selectedClipId: z.string().optional(),
  selectionStartBeat: z.number().nonnegative().optional(),
  selectionEndBeat: z.number().nonnegative().optional(),
  extendFromBeat: z.number().nonnegative().optional(),
  /** Arrangement length in bars for compact generation context. */
  bars: z.number().int().positive().optional(),
  /** Per-bar chord tones (MIDI pitches) for compact generation context. */
  chordBars: z.array(z.array(z.number().int().min(0).max(127))).optional(),
});

export type SketchContext = z.infer<typeof sketchContextSchema>;

export function parseSketchResult(data: unknown): SketchResult {
  return sketchResultSchema.parse(data);
}

export class SketchValidationError extends Error {
  constructor(
    message: string,
    readonly zodMessage: string,
  ) {
    super(message);
    this.name = 'SketchValidationError';
  }
}