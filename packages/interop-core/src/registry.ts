import type { Project } from '@reeldemo/core';

import type { ImportReport } from './report.js';
import type { InteropProject } from './types.js';

export interface ImportFileResult {
  project: InteropProject;
  report: ImportReport;
}

export interface ExportFileResult {
  data: Uint8Array;
  report: ImportReport;
}

export interface InteropImporter {
  /** Human-readable format id (e.g. `midi`, `reel-interop-json`). */
  formatId: string;
  /** File extensions without a dot, lower case. */
  extensions: readonly string[];
  importFile(fileName: string, data: Uint8Array): ImportFileResult | Promise<ImportFileResult>;
}

export interface InteropExporter {
  formatId: string;
  extensions: readonly string[];
  exportFile(fileName: string, project: InteropProject): ExportFileResult;
}

export interface InteropRegistry {
  registerImporter(importer: InteropImporter): void;
  registerExporter(exporter: InteropExporter): void;
  listImporters(): InteropImporter[];
  listExporters(): InteropExporter[];
  findImporterForFileName(fileName: string): InteropImporter | undefined;
  findExporterForFileName(fileName: string): InteropExporter | undefined;
  importBytes(
    fileName: string,
    data: Uint8Array,
  ): ImportFileResult | Promise<ImportFileResult>;
  exportBytes(fileName: string, interop: InteropProject): ExportFileResult;
  /** Map core project → interop for exporters that register later. */
  projectToInterop(project: Project): InteropProject;
}

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return '';
  return fileName.slice(dot + 1).toLowerCase();
}

export function createInteropRegistry(deps: {
  projectToInterop: (project: Project) => InteropProject;
}): InteropRegistry {
  const importers: InteropImporter[] = [];
  const exporters: InteropExporter[] = [];

  function byExtension<T extends { extensions: readonly string[] }>(
    list: T[],
    ext: string,
  ): T | undefined {
    if (!ext) return undefined;
    return list.find((entry) => entry.extensions.includes(ext));
  }

  return {
    registerImporter(importer) {
      importers.push(importer);
    },
    registerExporter(exporter) {
      exporters.push(exporter);
    },
    listImporters() {
      return [...importers];
    },
    listExporters() {
      return [...exporters];
    },
    findImporterForFileName(fileName) {
      return byExtension(importers, extensionOf(fileName));
    },
    findExporterForFileName(fileName) {
      return byExtension(exporters, extensionOf(fileName));
    },
    importBytes(fileName, data) {
      const importer = byExtension(importers, extensionOf(fileName));
      if (!importer) {
        throw new Error(`No interop importer registered for file: ${fileName}`);
      }
      return importer.importFile(fileName, data);
    },
    exportBytes(fileName, interop) {
      const exporter = byExtension(exporters, extensionOf(fileName));
      if (!exporter) {
        throw new Error(`No interop exporter registered for file: ${fileName}`);
      }
      return exporter.exportFile(fileName, interop);
    },
    projectToInterop: deps.projectToInterop,
  };
}

let globalRegistry: InteropRegistry | null = null;

export function setInteropRegistry(registry: InteropRegistry): void {
  globalRegistry = registry;
}

export function getInteropRegistry(): InteropRegistry {
  if (!globalRegistry) {
    throw new Error('Interop registry not initialized — import @reeldemo/interop-core/init');
  }
  return globalRegistry;
}