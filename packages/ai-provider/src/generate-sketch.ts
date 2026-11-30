import {
  buildGroovesData,
  inferGrooveFromPrompt,
  harmonyPlan,
  postProcessSketch,
} from '@reeldemo/music-theory';
import {
  SKETCH_REPAIR_USER_PREFIX,
  SYMBOLIC_SKETCH_SYSTEM_PROMPT,
  buildSketchUserPayload,
} from '@reeldemo/music-theory';
import { ZodError } from 'zod';

import type { OpenAiCompatibleClient } from './client.js';
import {
  isAiDebugLoggingEnabled,
  parseAndNormalizeSketchCompletion,
  truncateForAiLog,
} from './normalize-sketch-json.js';
import { validateSketchMusicalContent } from './sketch-content-validation.js';
import { SYMBOLIC_SKETCH_JSON_SCHEMA } from './sketch-json-schema.js';
import {
  sketchContextSchema,
  sketchResultSchema,
  type SketchContext,
  type SketchResult,
} from './sketch-schema.js';

export type GenerateSketchMode = 'stub' | 'client' | 'offline';

export interface GenerateSketchOptions {
  mode?: GenerateSketchMode;
  client?: OpenAiCompatibleClient;
  signal?: AbortSignal;
  onProgress?: (progress: number, message: string) => void;
  /** Main-process hook for logging truncated raw model text (no secrets). */
  onValidationFailure?: (rawTruncated: string, zodMessage: string) => void;
}

export class SketchGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SketchGenerationError';
  }
}

function formatZodError(err: ZodError): string {
  return err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
}

export async function generateSketch(
  prompt: string,
  context: SketchContext = {},
  options: GenerateSketchOptions = {},
): Promise<SketchResult> {
  const ctx = sketchContextSchema.parse(context);
  const mode = options.mode ?? 'stub';

  options.onProgress?.(0.05, 'Preparing generation');

  let raw: SketchResult;
  if (mode === 'client' && options.client) {
    raw = await generateFromClient(prompt, ctx, options);
  } else if (mode === 'offline' || mode === 'stub' || !options.client) {
    raw = offlineStubSketch(prompt, ctx, mode === 'offline');
  } else {
    raw = offlineStubSketch(prompt, ctx, false);
  }

  options.onProgress?.(0.85, 'Post-processing sketch');
  const key = raw.key ?? ctx.key ?? harmonyPlan({ keyGuess: prompt }).key;
  const modeName = raw.mode ?? ctx.mode ?? harmonyPlan({ keyGuess: prompt }).mode;

  const processed = postProcessSketch(raw, { key, mode: modeName });
  options.onProgress?.(1, 'Sketch ready');
  return sketchResultSchema.parse(processed);
}

async function generateFromClient(
  prompt: string,
  ctx: SketchContext,
  options: GenerateSketchOptions,
): Promise<SketchResult> {
  const client = options.client!;
  options.onProgress?.(0.15, 'Calling AI model');

  const userPayload = buildSketchUserPayload(prompt, ctx);
  let lastZod = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const messages =
      attempt === 0
        ? [
            { role: 'system' as const, content: SYMBOLIC_SKETCH_SYSTEM_PROMPT },
            { role: 'user' as const, content: userPayload },
          ]
        : [
            { role: 'system' as const, content: SYMBOLIC_SKETCH_SYSTEM_PROMPT },
            { role: 'user' as const, content: userPayload },
            {
              role: 'user' as const,
              content: `${SKETCH_REPAIR_USER_PREFIX}${lastZod}\n\nReturn fixed JSON only.`,
            },
          ];

    const response = await client.chatCompletion(
      {
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'symbolic_sketch',
            schema: SYMBOLIC_SKETCH_JSON_SCHEMA,
            strict: true,
          },
        },
      },
      options.signal,
    );
    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new SketchGenerationError('AI model returned no message content');
    }

    let data: unknown;
    try {
      data = parseAndNormalizeSketchCompletion(content);
    } catch (parseErr) {
      const parseMessage = parseErr instanceof Error ? parseErr.message : String(parseErr);
      lastZod = `parse: ${parseMessage}`;
      const rawTruncated = truncateForAiLog(content);
      options.onValidationFailure?.(rawTruncated, lastZod);
      console.warn(
        `[reeldemo-ai] sketch JSON parse failed (output truncated): ${rawTruncated}`,
      );
      if (attempt === 1) {
        throw new SketchGenerationError(`AI output failed validation: ${lastZod}`);
      }
      options.onProgress?.(0.45, 'Repairing AI JSON');
      continue;
    }

    try {
      const parsed = sketchResultSchema.parse(data);
      const musical = validateSketchMusicalContent(parsed, ctx);
      if (musical) {
        lastZod = musical;
        const rawTruncated = truncateForAiLog(content);
        options.onValidationFailure?.(rawTruncated, lastZod);
        console.warn(
          `[reeldemo-ai] sketch content validation failed (output truncated): ${rawTruncated}`,
        );
        if (attempt === 1) {
          throw new SketchGenerationError(`AI output failed validation: ${lastZod}`);
        }
        options.onProgress?.(0.45, 'Repairing AI JSON');
        continue;
      }
      if (isAiDebugLoggingEnabled()) {
        console.info(
          `[reeldemo-ai] sketch JSON ok (output truncated): ${truncateForAiLog(content)}`,
        );
      }
      return parsed;
    } catch (err) {
      if (!(err instanceof ZodError)) throw err;
      lastZod = formatZodError(err);
      const rawTruncated = truncateForAiLog(content);
      options.onValidationFailure?.(rawTruncated, lastZod);
      console.warn(
        `[reeldemo-ai] sketch JSON validation failed (output truncated): ${rawTruncated}`,
      );
      if (attempt === 1) {
        throw new SketchGenerationError(`AI output failed validation: ${lastZod}`);
      }
      options.onProgress?.(0.45, 'Repairing AI JSON');
    }
  }

  throw new SketchGenerationError('AI generation failed');
}

function offlineStubSketch(prompt: string, context: SketchContext, labeledOffline: boolean): SketchResult {
  const seed = hashString(prompt.trim().toLowerCase() || 'sketch');
  const groove = inferGrooveFromPrompt(prompt);
  const harmony = harmonyPlan({ key: context.key, mode: context.mode, seed: seed % 4, keyGuess: prompt });
  const tempo = context.tempo ?? 120 + (seed % 15);
  const extendAt = context.extendFromBeat ?? context.selectionEndBeat ?? 0;

  const drumTrackId = context.selectedTrackId && context.trackNames?.length ? context.selectedTrackId : `trk_drums_${seed % 1000}`;
  const bassTrackId = `trk_bass_${seed % 1000}`;
  const drumClipId = `clp_drums_${seed % 1000}`;
  const bassClipId = `clp_bass_${seed % 1000}`;

  const drumNotes = buildGrooveNotes(groove, extendAt);
  const bassRoot = harmony.chordRootsMidi[0] ?? 36;
  const bassNotes = [];
  for (let bar = 0; bar < 4; bar++) {
    const barStart = extendAt + bar * 4;
    bassNotes.push(
      { pitch: bassRoot, startBeat: barStart, durationBeats: 2, velocity: 90 },
      { pitch: bassRoot + 7, startBeat: barStart + 2, durationBeats: 1.5, velocity: 85 },
    );
  }

  const summaryPrefix = labeledOffline ? '[Offline demo] ' : '';
  return sketchResultSchema.parse({
    summary: `${summaryPrefix}Stub sketch for: ${prompt.slice(0, 80)}`,
    tempo,
    key: harmony.key,
    mode: harmony.mode,
    tracks: [
      {
        id: drumTrackId,
        name: 'Drums',
        type: 'drums',
        presetId: 'drums.basic',
        color: '#3f595b',
      },
      {
        id: bassTrackId,
        name: 'Bass',
        type: 'bass',
        presetId: 'bass.basic',
        color: '#a1a1aa',
      },
    ],
    clips: [
      {
        id: drumClipId,
        name: 'Drum pattern',
        kind: 'midi',
        trackId: drumTrackId,
        startBeat: extendAt,
        lengthBeats: 16,
        notes: drumNotes,
      },
      {
        id: bassClipId,
        name: 'Bass line',
        kind: 'midi',
        trackId: bassTrackId,
        startBeat: extendAt,
        lengthBeats: 16,
        notes: bassNotes,
      },
    ],
    notes: labeledOffline
      ? 'Offline demo — configure REELDEMO_AI_BASE_URL and REELDEMO_AI_MODEL for live AI.'
      : undefined,
  });
}

function buildGrooveNotes(grooveId: ReturnType<typeof inferGrooveFromPrompt>, offsetBeat: number) {
  const events = buildGroovesData()[grooveId].events;
  return events.map(([start, pitch, dur, vel]) => ({
    pitch,
    startBeat: start + offsetBeat,
    durationBeats: dur,
    velocity: vel,
  }));
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}