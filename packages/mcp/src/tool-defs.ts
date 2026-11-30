import type { CommandName } from '@reeldemo/commands';
import { COMMAND_NAMES } from '@reeldemo/commands';

export interface McpToolDef {
  name: string;
  description: string;
  command: CommandName;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

const SCHEMAS: Record<CommandName, McpToolDef['inputSchema']> = {
  create_project: {
    type: 'object',
    properties: { name: { type: 'string' } },
    required: ['name'],
  },
  create_track: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      trackId: { type: 'string' },
      color: { type: 'string' },
      type: { type: 'string', enum: ['synth', 'drums', 'bass', 'audio'] },
    },
    required: ['name'],
  },
  delete_track: {
    type: 'object',
    properties: { trackId: { type: 'string' } },
    required: ['trackId'],
  },
  add_clip: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      name: { type: 'string' },
      clipId: { type: 'string' },
      kind: { type: 'string', enum: ['midi', 'audio'] },
      startBeat: { type: 'number' },
      lengthBeats: { type: 'number' },
    },
    required: ['trackId', 'name', 'startBeat', 'lengthBeats'],
  },
  delete_clip: {
    type: 'object',
    properties: { clipId: { type: 'string' } },
    required: ['clipId'],
  },
  write_notes: {
    type: 'object',
    properties: {
      clipId: { type: 'string' },
      mode: { type: 'string', enum: ['replace', 'append'] },
      notes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            pitch: { type: 'number' },
            startBeat: { type: 'number' },
            durationBeats: { type: 'number' },
            velocity: { type: 'number' },
          },
        },
      },
    },
    required: ['clipId', 'notes'],
  },
  add_note: {
    type: 'object',
    properties: {
      clipId: { type: 'string' },
      note: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          pitch: { type: 'number' },
          startBeat: { type: 'number' },
          durationBeats: { type: 'number' },
          velocity: { type: 'number' },
        },
        required: ['pitch', 'startBeat', 'durationBeats', 'velocity'],
      },
    },
    required: ['clipId', 'note'],
  },
  update_notes: {
    type: 'object',
    properties: {
      clipId: { type: 'string' },
      updates: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            pitch: { type: 'number' },
            startBeat: { type: 'number' },
            durationBeats: { type: 'number' },
            velocity: { type: 'number' },
          },
          required: ['id'],
        },
      },
    },
    required: ['clipId', 'updates'],
  },
  delete_notes: {
    type: 'object',
    properties: {
      clipId: { type: 'string' },
      noteIds: { type: 'array', items: { type: 'string' } },
    },
    required: ['clipId', 'noteIds'],
  },
  quantize_clip: {
    type: 'object',
    properties: {
      clipId: { type: 'string' },
      gridBeats: { type: 'number', description: 'Grid size in beats (e.g. 0.25 = 16th)' },
    },
    required: ['clipId', 'gridBeats'],
  },
  set_tempo: {
    type: 'object',
    properties: { tempo: { type: 'number' } },
    required: ['tempo'],
  },
  set_time_signature: {
    type: 'object',
    properties: {
      numerator: { type: 'number' },
      denominator: { type: 'number' },
    },
    required: ['numerator', 'denominator'],
  },
  add_tempo_event: {
    type: 'object',
    properties: {
      eventId: { type: 'string' },
      positionBeat: { type: 'number' },
      bpm: { type: 'number' },
    },
    required: ['positionBeat', 'bpm'],
  },
  move_tempo_event: {
    type: 'object',
    properties: {
      eventId: { type: 'string' },
      positionBeat: { type: 'number' },
    },
    required: ['eventId', 'positionBeat'],
  },
  remove_tempo_event: {
    type: 'object',
    properties: { eventId: { type: 'string' } },
    required: ['eventId'],
  },
  add_time_signature_event: {
    type: 'object',
    properties: {
      eventId: { type: 'string' },
      positionBar: { type: 'number' },
      numerator: { type: 'number' },
      denominator: { type: 'number' },
    },
    required: ['positionBar', 'numerator', 'denominator'],
  },
  move_time_signature_event: {
    type: 'object',
    properties: {
      eventId: { type: 'string' },
      positionBar: { type: 'number' },
    },
    required: ['eventId', 'positionBar'],
  },
  remove_time_signature_event: {
    type: 'object',
    properties: { eventId: { type: 'string' } },
    required: ['eventId'],
  },
  add_marker: {
    type: 'object',
    properties: {
      markerId: { type: 'string' },
      name: { type: 'string' },
      positionBeat: { type: 'number' },
      color: { type: 'string' },
    },
    required: ['name', 'positionBeat'],
  },
  rename_marker: {
    type: 'object',
    properties: { markerId: { type: 'string' }, name: { type: 'string' } },
    required: ['markerId', 'name'],
  },
  move_marker: {
    type: 'object',
    properties: { markerId: { type: 'string' }, positionBeat: { type: 'number' } },
    required: ['markerId', 'positionBeat'],
  },
  remove_marker: {
    type: 'object',
    properties: { markerId: { type: 'string' } },
    required: ['markerId'],
  },
  create_audio_track: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      name: { type: 'string' },
      color: { type: 'string' },
    },
    required: ['name'],
  },
  set_track_mute: {
    type: 'object',
    properties: { trackId: { type: 'string' }, muted: { type: 'boolean' } },
    required: ['trackId', 'muted'],
  },
  set_track_volume: {
    type: 'object',
    properties: { trackId: { type: 'string' }, volume: { type: 'number' } },
    required: ['trackId', 'volume'],
  },
  set_track_instrument: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      presetId: { type: 'string', enum: ['synth.basic', 'drums.basic', 'bass.basic'] },
      params: {
        type: 'object',
        additionalProperties: { type: 'number' },
      },
    },
    required: ['trackId', 'presetId'],
  },
  set_track_pan: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      pan: { type: 'number', minimum: -1, maximum: 1 },
    },
    required: ['trackId', 'pan'],
  },
  rename_project: {
    type: 'object',
    properties: { name: { type: 'string' } },
    required: ['name'],
  },
  set_session_slot: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      slotIndex: { type: 'number' },
      clipId: { type: ['string', 'null'] },
    },
    required: ['trackId', 'slotIndex', 'clipId'],
  },
  set_session_quantize: {
    type: 'object',
    properties: {
      quantizeBeats: { type: 'number' },
      globalQuantize: { type: 'boolean' },
    },
    required: ['quantizeBeats'],
  },
  launch_clip: {
    type: 'object',
    properties: { trackId: { type: 'string' }, slotIndex: { type: 'number' } },
    required: ['trackId', 'slotIndex'],
  },
  launch_scene: {
    type: 'object',
    properties: { sceneIndex: { type: 'number' } },
    required: ['sceneIndex'],
  },
  stop_session_clip: {
    type: 'object',
    properties: {
      trackId: { type: 'string' },
      slotIndex: { type: 'number' },
    },
    required: ['trackId'],
  },
  stop_all_session: {
    type: 'object',
    properties: {},
  },
  record_session_to_arrangement: {
    type: 'object',
    properties: { startBeat: { type: 'number' } },
  },
  export_project: {
    type: 'object',
    properties: { format: { type: 'string', enum: ['wav'] } },
    required: ['format'],
  },
  import_file: {
    type: 'object',
    properties: {
      fileName: { type: 'string' },
      data_base64: { type: 'string' },
    },
    required: ['fileName', 'data_base64'],
  },
  export_file: {
    type: 'object',
    properties: { fileName: { type: 'string' } },
    required: ['fileName'],
  },
  import_midi: {
    type: 'object',
    properties: {
      dataBase64: { type: 'string', description: 'Raw .mid file bytes, base64-encoded' },
      fileName: { type: 'string' },
    },
    required: ['dataBase64'],
  },
  export_midi: {
    type: 'object',
    properties: {
      trackIds: { type: 'array', items: { type: 'string' } },
      smfType: { type: 'number', enum: [0, 1] },
    },
  },
  export_dawproject: {
    type: 'object',
    properties: {
      embedAudio: {
        type: 'boolean',
        description: 'When true, embed audio clip media if the host can resolve files.',
      },
    },
  },
  export_stems: {
    type: 'object',
    properties: {
      format: { type: 'string', enum: ['wav', 'flac'] },
      bitDepth: { type: 'integer', enum: [16, 24] },
      tailSeconds: { type: 'number' },
      includeMidi: {
        type: 'boolean',
        description: 'Also write a type-0 .mid beside each stem',
      },
    },
  },
  export_mixdown: {
    type: 'object',
    properties: {
      format: { type: 'string', enum: ['wav', 'flac'] },
      bitDepth: { type: 'integer', enum: [16, 24] },
      tailSeconds: { type: 'number' },
    },
  },
  import_audio: {
    type: 'object',
    properties: {
      fileName: { type: 'string' },
      fileDataBase64: { type: 'string' },
      trackId: { type: 'string' },
      trackName: { type: 'string' },
      clipName: { type: 'string' },
      startBeat: { type: 'number' },
    },
    required: ['fileName', 'fileDataBase64'],
  },
};

const DESCRIPTIONS: Record<CommandName, string> = {
  create_project: 'Create a new empty project document.',
  create_track: 'Add an arrangement track.',
  delete_track: 'Remove a track and its clips.',
  add_clip: 'Place a clip on a track.',
  delete_clip: 'Remove a clip.',
  write_notes: 'Replace or append MIDI notes on a clip (batch).',
  add_note: 'Add a single MIDI note to a clip.',
  update_notes: 'Patch pitch, timing or velocity on existing notes.',
  delete_notes: 'Remove notes by id from a clip.',
  quantize_clip: 'Snap all notes in a clip to a beat grid.',
  set_tempo: 'Set project tempo in BPM.',
  set_time_signature: 'Set project time signature.',
  add_tempo_event: 'Add a tempo map event (beat position).',
  move_tempo_event: 'Move a tempo map event.',
  remove_tempo_event: 'Remove a tempo map event (not beat 0).',
  add_time_signature_event: 'Add a time signature map event (bar position).',
  move_time_signature_event: 'Move a time signature map event.',
  remove_time_signature_event: 'Remove a time signature map event (not bar 0).',
  add_marker: 'Add an arrangement marker / locator.',
  rename_marker: 'Rename a marker.',
  move_marker: 'Move a marker in beats.',
  remove_marker: 'Remove a marker.',
  create_audio_track: 'Add an audio arrangement track (type audio).',
  set_track_mute: 'Mute or unmute a track.',
  set_track_volume: 'Set track volume 0–1.',
  set_track_instrument: 'Set track instrument preset and optional parameter map.',
  set_track_pan: 'Set track panning -1 (left) to 1 (right).',
  rename_project: 'Rename the project.',
  set_session_slot: 'Assign a clip to a session slot (or clear).',
  set_session_quantize: 'Set session launch quantize grid in beats.',
  launch_clip: 'Launch a clip in a session slot (quantized).',
  launch_scene: 'Launch all clips in a scene row across tracks.',
  stop_session_clip: 'Stop a playing session slot (or all on track).',
  stop_all_session: 'Stop every launched session clip.',
  record_session_to_arrangement: 'Record playing session clips to the arrangement.',
  export_project: 'Export mixdown as WAV (trial gated; stub renderer in M1).',
  import_file:
    'Import a foreign file via the interop registry; stages an AI Diff preview with ImportReport.',
  export_file: 'Export the current project to a registered interop file format.',
  import_midi:
    'Import a Standard MIDI File (type 0 or 1) as an AI-Diff preview — accept all, review each, or discard.',
  export_midi:
    'Export project (or selected tracks) as SMF type 0/1 with tempo, time signature, and markers. Always available (not trial-gated).',
  export_dawproject: 'Export project as DAWproject (.dawproject ZIP, Bitwig open exchange format).',
  export_stems:
    'Export per-track stems WAV 16/24 or FLAC via solo render (trial gated; skips muted tracks).',
  export_mixdown:
    'Export master mixdown WAV 16/24 or FLAC (trial gated; uses NativeRenderEngine or stub).',
  import_audio:
    'Import WAV/AIFF/FLAC audio; decodes to PCM24 and stages an AI Diff preview on an audio track.',
};

export function listMcpToolDefs(): McpToolDef[] {
  return COMMAND_NAMES.map((command) => ({
    name: command,
    command,
    description: DESCRIPTIONS[command],
    inputSchema: SCHEMAS[command],
  }));
}

export const QUERY_TOOLS: McpToolDef[] = [
  {
    name: 'read_notes',
    command: 'write_notes',
    description: 'Read MIDI notes from a clip (no mutation).',
    inputSchema: {
      type: 'object',
      properties: { clipId: { type: 'string' } },
      required: ['clipId'],
    },
  },
];

export const JOB_TOOLS: McpToolDef[] = [
  {
    name: 'generate',
    command: 'create_track',
    description:
      'Long-running symbolic AI generation (same as UI Generate). Returns job_id; poll get_job.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        selected_track_id: { type: 'string' },
        selected_clip_id: { type: 'string' },
        selection_start_beat: { type: 'number' },
        selection_end_beat: { type: 'number' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'get_job',
    command: 'create_track',
    description: 'Get long-running job status by job_id (stub).',
    inputSchema: {
      type: 'object',
      properties: { job_id: { type: 'string' } },
      required: ['job_id'],
    },
  },
  {
    name: 'cancel_job',
    command: 'create_track',
    description: 'Cancel a long-running job by job_id (stub).',
    inputSchema: {
      type: 'object',
      properties: { job_id: { type: 'string' } },
      required: ['job_id'],
    },
  },
];