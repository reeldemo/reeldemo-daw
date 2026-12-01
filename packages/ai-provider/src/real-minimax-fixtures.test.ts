import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { COMPACT_FEWSHOT_ASSISTANT } from '@reeldemo/music-theory';

import { estimateTokenCount, sanitizeHexColor } from './compact-sketch.js';
import {
  parseAndNormalizeSketchCompletion,
  normalizeSymbolicSketchPayload,
} from './normalize-sketch-json.js';
import { sketchResultSchema } from './sketch-schema.js';
import { validateSketchMusicalContent } from './sketch-content-validation.js';

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures', 'real-minimax');

function readFixture(name: string): string {
  return readFileSync(join(fixtureDir, name), 'utf8');
}

describe('real MiniMax fixtures', () => {
  it('rejects header-only track arrays from production', () => {
    for (const file of ['headers-only-attempt1.json', 'repair-four-track-headers.json']) {
      const raw = readFixture(file);
      const normalized = normalizeSymbolicSketchPayload(JSON.parse(raw));
      const sketch = sketchResultSchema.parse(normalized);
      expect(validateSketchMusicalContent(sketch)).toMatch(/at least one MIDI note/);
    }
  });

  it('passes compact fixture end-to-end to write_notes', () => {
    const compact = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures', 'compact-warm-bass-soft-beat.json'),
      'utf8',
    );
    const sketch = sketchResultSchema.parse(parseAndNormalizeSketchCompletion(compact));
    expect(validateSketchMusicalContent(sketch)).toBeNull();
    const total = sketch.clips.reduce((n, c) => n + c.notes.length, 0);
    expect(sketch.clips).toHaveLength(2);
    expect(total).toBe(16);
  });

  it('parses few-shot assistant example and fits default token budget', () => {
    const json = JSON.stringify(COMPACT_FEWSHOT_ASSISTANT);
    const sketch = sketchResultSchema.parse(normalizeSymbolicSketchPayload(JSON.parse(json)));
    expect(validateSketchMusicalContent(sketch)).toBeNull();
    expect(estimateTokenCount(json)).toBeLessThanOrEqual(1024);
  });

  it('truncates #RRGGBBAA colours', () => {
    expect(sanitizeHexColor('#3C9BE07A')).toBe('#3C9BE0');
  });
});