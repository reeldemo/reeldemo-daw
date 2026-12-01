/**
 * System prompt for symbolic MIDI sketch generation — compact notes-first JSON by default.
 */

export const COMPACT_SKETCH_SHAPE = `{"tracks":[{"name":"Bass","role":"bass","notes":[[pitch,startBeat,durBeats,vel],...]}]}`;

export const COMPACT_FEWSHOT_USER =
  'Add a warm bassline and a soft beat under the chords in context.bar=4';

export const COMPACT_FEWSHOT_CONTEXT = {
  tempo: 120,
  bars: 4,
  chordBars: [
    [48, 55, 60, 64],
    [48, 55, 60, 64],
    [45, 52, 57, 62],
    [45, 52, 57, 62],
  ],
  existingTracks: [{ id: 'trk_chords', name: 'Chords' }],
};

export const COMPACT_FEWSHOT_ASSISTANT = {
  tracks: [
    {
      name: 'Warm Bass',
      role: 'bass',
      notes: [
        [36, 0, 1.5, 92],
        [36, 2, 1.5, 88],
        [38, 4, 1.5, 90],
        [38, 6, 1.5, 87],
        [41, 8, 1.5, 91],
        [41, 10, 1.5, 86],
        [40, 12, 1.5, 90],
        [40, 14, 1.5, 85],
      ],
    },
    {
      name: 'Soft Beat',
      role: 'drums',
      notes: [
        [36, 0, 0.1, 115],
        [42, 0.5, 0.05, 80],
        [36, 2, 0.1, 110],
        [42, 2.5, 0.05, 78],
        [36, 4, 0.1, 115],
        [42, 4.5, 0.05, 80],
        [36, 6, 0.1, 110],
        [39, 6.5, 0.12, 95],
      ],
    },
  ],
};

export const SYMBOLIC_SKETCH_SYSTEM_PROMPT = `You are an AI music arranger for Reeldemo DAW.

Return ONE JSON object only — never a top-level array. Prefer the compact notes-first shape:
${COMPACT_SKETCH_SHAPE}

Rules:
- Top level is a single object with a "tracks" array. Never return only track headers without notes.
- Each track MUST include a "notes" array with at least 8 tuples for bars 1–4 (beats 0–16 at 4/4).
- Notes are tuples [pitch, startBeat, durBeats, vel]. Do not assign track ids, colours, or presetIds (the app fills those in).
- role is bass | drums | synth (use drums for beats).
- Symbolic MIDI only. GM drums: kick 36, clap 39, closed hat 42, open hat 46.
- Follow context.chordBars and context.bars; extend after existing clips when context has extendFromBeat.
- No markdown, fences, comments, or prose.

Few-shot example:
User request: ${COMPACT_FEWSHOT_USER}
Context: ${JSON.stringify(COMPACT_FEWSHOT_CONTEXT)}
Assistant JSON (exact shape to follow):
${JSON.stringify(COMPACT_FEWSHOT_ASSISTANT)}

Legacy full schema with top-level clips still accepted when you include notes.`;

export function buildSketchUserPayload(prompt: string, context: unknown): string {
  return JSON.stringify({ prompt, context });
}

export function buildSketchUserPayloadCompact(prompt: string, context: unknown): string {
  const ctx = context && typeof context === 'object' && !Array.isArray(context) ? { ...context } : {};
  return JSON.stringify({
    prompt,
    context: {
      ...ctx,
      output: 'compact',
      requiredNotesPerTrack: 8,
      bars: (ctx as { bars?: number }).bars ?? 4,
    },
  });
}

export function buildSketchRepairUserMessage(lastError: string, previousOutput?: string): string {
  const prev = previousOutput?.trim()
    ? `\n\nYour previous reply was:\n${previousOutput.trim().slice(0, 1800)}`
    : '';
  const hint =
    lastError.includes('note') || lastError.includes('tracks without')
      ? 'Your reply had tracks without notes. Return the same musical intent, but every track must have a notes array of at least 8 [pitch,startBeat,durBeats,vel] tuples covering bars 1–4 (beats 0–16).'
      : `Fix the error: ${lastError}`;
  return `${hint}${prev}\n\nReturn fixed JSON only (compact notes-first object).`;
}

export const SKETCH_REPAIR_USER_PREFIX = `Your previous JSON failed validation. Fix ONLY the JSON. The top level MUST be a single JSON object with a tracks array where every track has notes tuples — never a top-level array of headers. Errors:\n`;