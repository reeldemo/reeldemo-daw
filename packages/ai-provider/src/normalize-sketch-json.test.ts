import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  normalizeSymbolicSketchPayload,
  parseAndNormalizeSketchCompletion,
  parseSketchModelContent,
} from './normalize-sketch-json.js';
import { sketchResultSchema } from './sketch-schema.js';

const fixture = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'test/fixtures/tribal-sketch.json'), 'utf8'),
);

describe('normalizeSymbolicSketchPayload', () => {
  it('accepts top-level array of clips', () => {
    const normalized = normalizeSymbolicSketchPayload(fixture.clips);
    const parsed = sketchResultSchema.parse(normalized);
    expect(parsed.clips).toHaveLength(fixture.clips.length);
    expect(parsed.tracks).toEqual([]);
    expect(parsed.summary).toBe('AI sketch');
  });

  it('parses fenced JSON and wrapped result object', () => {
    const fenced = '```json\n' + JSON.stringify(fixture) + '\n```';
    const fromFence = parseAndNormalizeSketchCompletion(fenced);
    expect(sketchResultSchema.parse(fromFence).summary).toBe(fixture.summary);

    const wrapped = { result: fixture };
    const fromWrap = normalizeSymbolicSketchPayload(wrapped);
    expect(sketchResultSchema.parse(fromWrap).tracks.length).toBe(fixture.tracks.length);
  });

  it('unwraps single-element array holding the sketch object', () => {
    const normalized = normalizeSymbolicSketchPayload([fixture]);
    expect(sketchResultSchema.parse(normalized).clips.length).toBeGreaterThan(0);
  });

  it('fails cleanly on garbage', () => {
    expect(() => parseSketchModelContent('not json')).toThrow();
    const bad = normalizeSymbolicSketchPayload([1, 2, 3]);
    const result = sketchResultSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });
});