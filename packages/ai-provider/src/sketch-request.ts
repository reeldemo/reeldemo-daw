import type { SketchContext } from './sketch-schema.js';
import {
  buildSketchRepairUserMessage,
  buildSketchUserPayloadCompact,
  SYMBOLIC_SKETCH_SYSTEM_PROMPT,
} from '@reeldemo/music-theory';

import type { AiResponseFormatMode } from './config.js';
import { SYMBOLIC_SKETCH_JSON_SCHEMA } from './sketch-json-schema.js';
import type { ChatMessage } from './client.js';

export const SKETCH_GENERATION_TEMPERATURE = 0.4;

export function resolveChatResponseFormat(mode: AiResponseFormatMode | undefined):
  | { type: 'json_object' }
  | {
      type: 'json_schema';
      json_schema: { name: string; schema: Record<string, unknown>; strict?: boolean };
    }
  | undefined {
  const effective = mode ?? 'json_object';
  if (effective === 'none') return undefined;
  if (effective === 'json_schema') {
    return {
      type: 'json_schema',
      json_schema: {
        name: 'symbolic_sketch',
        schema: SYMBOLIC_SKETCH_JSON_SCHEMA as Record<string, unknown>,
        strict: true,
      },
    };
  }
  return { type: 'json_object' };
}

export function buildSketchGenerationMessages(options: {
  prompt: string;
  context: SketchContext;
  attempt: number;
  lastError?: string;
  previousModelOutput?: string;
}): ChatMessage[] {
  const userPayload = buildSketchUserPayloadCompact(options.prompt, options.context);
  if (options.attempt === 0) {
    return [
      { role: 'system', content: SYMBOLIC_SKETCH_SYSTEM_PROMPT },
      { role: 'user', content: userPayload },
    ];
  }
  const repair = buildSketchRepairUserMessage(options.lastError ?? 'unknown', options.previousModelOutput);
  return [
    { role: 'system', content: SYMBOLIC_SKETCH_SYSTEM_PROMPT },
    { role: 'user', content: userPayload },
    { role: 'user', content: repair },
  ];
}