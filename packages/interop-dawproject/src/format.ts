import {
  createImportReport,
  reportMapped,
  reportWarning,
  type ExportFileResult,
  type ImportFileResult,
  type InteropExporter,
  type InteropImporter,
} from '@reeldemo/interop-core';

import { importDawprojectBytes } from './import-dawproject.js';

import { writeMetadataXml } from './write-metadata-xml.js';
import { writeProjectXml } from './write-project-xml.js';
import { buildDawprojectZip, textEntry } from './zip-dawproject.js';

const FORMAT_ID = 'dawproject';
const EXTENSIONS = ['dawproject'] as const;

export const dawprojectImporter: InteropImporter = {
  formatId: FORMAT_ID,
  extensions: EXTENSIONS,
  importFile(fileName, data): ImportFileResult {
    return importDawprojectBytes(data, fileName);
  },
};

export const dawprojectExporter: InteropExporter = {
  formatId: FORMAT_ID,
  extensions: EXTENSIONS,
  exportFile(fileName, interop): ExportFileResult {
    const report = createImportReport(fileName, FORMAT_ID);
    const hasAudio = interop.tracks.some((t) => t.clips.some((c) => c.kind === 'audio'));
    if (hasAudio) {
      reportWarning(
        report,
        'audio',
        'Audio uses external paths in export_file; use export_dawproject to embed media',
      );
    }
    const projectXml = writeProjectXml(interop);
    const metadataXml = writeMetadataXml(interop.name ?? 'Untitled');
    const bytes = buildDawprojectZip([
      textEntry('project.xml', projectXml),
      textEntry('metadata.xml', metadataXml),
    ]);
    reportMapped(report, 'DAWproject ZIP');
    return { data: bytes, report };
  },
};