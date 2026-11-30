import { createImportReport, type InteropRegistry } from '@reeldemo/interop-core';

import { readSmfToInterop } from './smf-read.js';
import { writeSmf } from './smf-write.js';

export function registerMidiInterop(registry: InteropRegistry): void {
  registry.registerImporter({
    formatId: 'midi',
    extensions: ['mid', 'midi'] as const,
    importFile(fileName, data) {
      const { interop, report } = readSmfToInterop(fileName, data);
      return { project: interop, report };
    },
  });

  registry.registerExporter({
    formatId: 'midi',
    extensions: ['mid', 'midi'] as const,
    exportFile(fileName, interop) {
      const data = writeSmf(interop, { smfType: interop.tracks.length <= 1 ? 0 : 1 });
      return { data, report: createImportReport(fileName, 'midi') };
    },
  });
}