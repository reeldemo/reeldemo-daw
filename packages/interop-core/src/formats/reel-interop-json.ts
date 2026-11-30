import { createImportReport, reportMapped, reportWarning } from '../report.js';
import type { ImportFileResult, ExportFileResult, InteropImporter, InteropExporter } from '../registry.js';
import type {
  InteropMarker,
  InteropProject,
  InteropTempoEvent,
  InteropTimeSignatureEvent,
} from '../types.js';

const FORMAT_ID = 'reel-interop-json';
const EXTENSIONS = ['reelinterop', 'interop.json'] as const;

function normalizeTempoEvent(raw: Record<string, unknown>): InteropTempoEvent {
  const positionBeat =
    typeof raw.positionBeat === 'number'
      ? raw.positionBeat
      : typeof raw.beat === 'number'
        ? raw.beat
        : 0;
  const bpm = typeof raw.bpm === 'number' ? raw.bpm : 120;
  return { positionBeat, bpm };
}

function normalizeTimeSignatureEvent(raw: Record<string, unknown>): InteropTimeSignatureEvent {
  const positionBar =
    typeof raw.positionBar === 'number'
      ? raw.positionBar
      : typeof raw.beat === 'number'
        ? Math.floor(raw.beat)
        : 0;
  return {
    positionBar,
    numerator: typeof raw.numerator === 'number' ? raw.numerator : 4,
    denominator: typeof raw.denominator === 'number' ? raw.denominator : 4,
  };
}

function normalizeMarker(raw: Record<string, unknown>): InteropMarker {
  const positionBeat =
    typeof raw.positionBeat === 'number'
      ? raw.positionBeat
      : typeof raw.beat === 'number'
        ? raw.beat
        : 0;
  return {
    positionBeat,
    name: typeof raw.name === 'string' ? raw.name : 'Marker',
    color: typeof raw.color === 'string' ? raw.color : undefined,
  };
}

function parseInteropProject(json: unknown): InteropProject {
  if (!json || typeof json !== 'object') {
    throw new Error('Interop JSON root must be an object');
  }
  const root = json as Record<string, unknown>;
  const tempoRaw = Array.isArray(root.tempoEvents) ? root.tempoEvents : [];
  const tsRaw = Array.isArray(root.timeSignatureEvents) ? root.timeSignatureEvents : [];
  const markerRaw = Array.isArray(root.markers) ? root.markers : [];
  return {
    name: typeof root.name === 'string' ? root.name : undefined,
    tempoEvents:
      tempoRaw.length > 0
        ? tempoRaw.map((e) => normalizeTempoEvent(e as Record<string, unknown>))
        : [{ positionBeat: 0, bpm: 120 }],
    timeSignatureEvents:
      tsRaw.length > 0
        ? tsRaw.map((e) => normalizeTimeSignatureEvent(e as Record<string, unknown>))
        : [{ positionBar: 0, numerator: 4, denominator: 4 }],
    markers: markerRaw.map((m) => normalizeMarker(m as Record<string, unknown>)),
    tracks: Array.isArray(root.tracks) ? (root.tracks as InteropProject['tracks']) : [],
  };
}

export const reelInteropJsonImporter: InteropImporter = {
  formatId: FORMAT_ID,
  extensions: EXTENSIONS,
  importFile(fileName, data): ImportFileResult {
    const report = createImportReport(fileName, FORMAT_ID);
    const text = new TextDecoder().decode(data);
    const parsed = parseInteropProject(JSON.parse(text));
    reportMapped(report, `${parsed.tracks.length} track(s)`);
    reportWarning(
      report,
      'fixture',
      'reel-interop-json is an internal test interchange format only',
    );
    return { project: parsed, report };
  },
};

export const reelInteropJsonExporter: InteropExporter = {
  formatId: FORMAT_ID,
  extensions: EXTENSIONS,
  exportFile(fileName, project): ExportFileResult {
    const report = createImportReport(fileName, FORMAT_ID);
    const payload = JSON.stringify(project, null, 2);
    reportMapped(report, 'serialized InteropProject JSON');
    return { data: new TextEncoder().encode(payload), report };
  },
};