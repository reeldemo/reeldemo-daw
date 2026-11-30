import type { OpenAiCompatibleClient } from './client.js';
import { sketchContextSchema, sketchResultSchema, type SketchContext, type SketchResult } from './sketch-schema.js';

export type GenerateSketchMode = 'stub' | 'client';

export interface GenerateSketchOptions {
  mode?: GenerateSketchMode;
  client?: OpenAiCompatibleClient;
  signal?: AbortSignal;
}

/**
 * Stub sketch generator (A1). Validates output with zod; does not replace `stubAiCommandBatch`.
 * In `stub` mode returns deterministic data; in `client` mode calls chat-completions JSON output.
 */
export async function generateSketch(
  prompt: string,
  context: SketchContext = {},
  options: GenerateSketchOptions = {},
): Promise<SketchResult> {
  const ctx = sketchContextSchema.parse(context);
  const mode = options.mode ?? 'stub';

  if (mode === 'stub' || !options.client) {
    return stubSketch(prompt, ctx);
  }

  const system = [
    'You produce music arrangement sketches as JSON only.',
    'Include tracks, clips (with notes arrays), and a short summary.',
  ].join(' ');

  const userPayload = {
    prompt,
    context: ctx,
  };

  const raw = await options.client.chatCompletionJson<unknown>(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: JSON.stringify(userPayload) },
      ],
      response_format: { type: 'json_object' },
    },
    options.signal,
  );

  return sketchResultSchema.parse(raw);
}

function stubSketch(prompt: string, context: SketchContext): SketchResult {
  const seed = hashString(prompt.trim().toLowerCase() || 'sketch');
  const trackId = `trk_stub_${seed % 10_000}`;
  const clipId = `clp_stub_${seed % 10_000}`;
  const tempo = context.tempo ?? 120 + (seed % 10);

  return sketchResultSchema.parse({
    summary: `Stub AI sketch for: ${prompt.slice(0, 80)}`,
    tempo,
    tracks: [
      {
        id: trackId,
        name: 'Sketch Drums',
        color: '#3f595b',
      },
    ],
    clips: [
      {
        id: clipId,
        name: 'Drum pattern',
        kind: 'midi',
        trackId,
        startBeat: 0,
        lengthBeats: 16,
        notes: [
          { pitch: 36, startBeat: 0, durationBeats: 0.25, velocity: 100 },
          { pitch: 36, startBeat: 2, durationBeats: 0.25, velocity: 100 },
          { pitch: 42, startBeat: 0.5, durationBeats: 0.1, velocity: 70 },
        ],
      },
    ],
    notes: 'A1 stub — wire to AI Diff in a follow-up PR.',
  });
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}