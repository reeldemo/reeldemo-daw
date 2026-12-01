import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  flattenNestedSketchPayload,
  normalizeSymbolicSketchPayload,
  parseAndNormalizeSketchCompletion,
  parseSketchModelContent,
} from './normalize-sketch-json.js';
import { sketchResultSchema } from './sketch-schema.js';
import { validateSketchMusicalContent } from './sketch-content-validation.js';

const dir = dirname(fileURLToPath(import.meta.url));
const fixtures = join(dir, '..', 'test', 'fixtures');
const fixture = JSON.parse(readFileSync(join(fixtures, 'tribal-sketch.json'), 'utf8'));
const nestedTracks = JSON.parse(
  readFileSync(join(fixtures, 'nested-tracks-sketch.json'), 'utf8'),
);

describe('normalizeSymbolicSketchPayload', () => {
  it('accepts top-level array of clips without a placeholder summary', () => {
    const normalized = normalizeSymbolicSketchPayload(fixture.clips);
    const parsed = sketchResultSchema.parse(normalized);
    expect(parsed.clips).toHaveLength(fixture.clips.length);
    expect(parsed.summary).toBe('');
    expect(validateSketchMusicalContent(parsed)).toBeNull();
  });

  it('lifts nested clips and track-level notes from a top-level track array', () => {
    const normalized = normalizeSymbolicSketchPayload(nestedTracks);
    const parsed = sketchResultSchema.parse(normalized);
    expect(parsed.tracks).toHaveLength(2);
    expect(parsed.clips).toHaveLength(2);
    expect(parsed.clips.reduce((n, c) => n + c.notes.length, 0)).toBe(4);
    expect(parsed.summary).toBe('');
    expect(validateSketchMusicalContent(parsed)).toBeNull();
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

  it('rejects zero-note sketches after flatten', () => {
    const normalized = flattenNestedSketchPayload({
      summary: '',
      tracks: [{ id: 't1', name: 'Empty', color: '#000' }],
      clips: [],
    });
    const parsed = sketchResultSchema.parse(normalized);
    expect(validateSketchMusicalContent(parsed)).toMatch(/at least one MIDI note/);
  });

  it('fails cleanly on garbage', () => {
    expect(() => parseSketchModelContent('not json')).toThrow();
    const bad = normalizeSymbolicSketchPayload([1, 2, 3]);
    const result = sketchResultSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });
});