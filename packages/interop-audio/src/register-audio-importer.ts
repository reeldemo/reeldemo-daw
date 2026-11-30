import type { InteropImporter } from '@reeldemo/interop-core';
import { getInteropRegistry } from '@reeldemo/interop-core';

import { audioToInteropImport } from './import-audio.js';

export const audioInteropImporter: InteropImporter = {
  formatId: 'audio',
  extensions: ['wav', 'wave', 'aiff', 'aif', 'aifc', 'flac'] as const,
  importFile(fileName, data) {
    return audioToInteropImport(fileName, data);
  },
};

export function registerAudioInteropImporter(): void {
  getInteropRegistry().registerImporter(audioInteropImporter);
}