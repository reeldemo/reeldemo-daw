import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeSymbolicSketchPayload, sketchResultSchema } from '@reeldemo/ai-provider';
import { describe, expect, it } from 'vitest';

import { sketchToCommandBatch } from './sketch-to-commands.js';

const actor = { kind: 'ai' as const, id: 'test', displayName: 'AI' };

describe('sketchToCommandBatch', () => {
  it('maps sketch tracks and notes to commands', () => {
    const cmds = sketchToCommandBatch(
      {
        summary: 'Tribal groove',
        tempo: 128,
        tracks: [
          { id: 't1', name: 'Drums', color: '#000', type: 'drums', presetId: 'drums.basic' },
        ],
        clips: [
          {
            id: 'c1',
            name: 'Groove',
            kind: 'midi',
            trackId: 't1',
            startBeat: 0,
            lengthBeats: 16,
            notes: [{ pitch: 36, startBeat: 0, durationBeats: 0.25, velocity: 100 }],
          },
        ],
      },
      actor,
    );
    expect(cmds.some((c) => c.type === 'create_track')).toBe(true);
    expect(cmds.some((c) => c.type === 'write_notes')).toBe(true);
  });

  it('maps compact warm bass / soft beat fixture to write_notes commands', () => {
    const compact = JSON.parse(
      readFileSync(
        join(
          dirname(fileURLToPath(import.meta.url)),
          '../../ai-provider/test/fixtures/compact-warm-bass-soft-beat.json',
        ),
        'utf8',
      ),
    );
    const sketch = sketchResultSchema.parse(normalizeSymbolicSketchPayload(compact));
    const cmds = sketchToCommandBatch(sketch, actor);
    const writeNotes = cmds.filter((c) => c.type === 'write_notes');
    expect(writeNotes).toHaveLength(2);
    expect(writeNotes.reduce((n, c) => n + (c.type === 'write_notes' ? c.payload.notes.length : 0), 0)).toBe(16);
  });

  it('maps nested track arrays lifted by the normalizer to write_notes commands', () => {
    const nested = JSON.parse(
      readFileSync(
        join(
          dirname(fileURLToPath(import.meta.url)),
          '../../ai-provider/test/fixtures/nested-tracks-sketch.json',
        ),
        'utf8',
      ),
    );
    const sketch = sketchResultSchema.parse(normalizeSymbolicSketchPayload(nested));
    const cmds = sketchToCommandBatch(sketch, actor);
    const writeNotes = cmds.filter((c) => c.type === 'write_notes');
    expect(writeNotes).toHaveLength(2);
    const noteTotal = writeNotes.reduce((sum, cmd) => {
      if (cmd.type !== 'write_notes') return sum;
      return sum + cmd.payload.notes.length;
    }, 0);
    expect(noteTotal).toBe(4);
    expect(cmds.some((c) => c.type === 'rename_project')).toBe(false);
  });
});