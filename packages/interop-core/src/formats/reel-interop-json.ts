import { createImportReport, reportMapped, reportWarning } from '../report.js';
import type { ImportFileResult, ExportFileResult, InteropImporter, InteropExporter } from '../registry.js';
import type { InteropProject } from '../types.js';

const FORMAT_ID = 'reel-interop-json';
const EXTENSIONS = ['reelinterop', 'interop.json'] as const;

function parseInteropProject(json: unknown): InteropProject {
  if (!json || typeof json !== 'object') {
    throw new Error('Interop JSON root must be an object');
  }
  const root = json as Partial<InteropProject>;
  return {
    name: typeof root.name === 'string' ? root.name : undefined,
    tempoEvents: Array.isArray(root.tempoEvents) ? root.tempoEvents : [{ beat: 0, bpm: 120 }],
    timeSignatureEvents: Array.isArray(root.timeSignatureEvents)
      ? root.timeSignatureEvents
      : [{ beat: 0, numerator: 4, denominator: 4 }],
    markers: Array.isArray(root.markers) ? root.markers : [],
    tracks: Array.isArray(root.tracks) ? root.tracks : [],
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