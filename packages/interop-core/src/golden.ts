import type { InteropProject } from './types.js';
import type { ExportFileResult, ImportFileResult, InteropRegistry } from './registry.js';

export interface GoldenRoundTripCase {
  name: string;
  fileName: string;
  input: Uint8Array;
  /** Structural equality for loss-aware round trips. */
  assertInteropEqual: (a: InteropProject, b: InteropProject) => void;
}

export interface GoldenRoundTripResult {
  name: string;
  importReport: ImportFileResult['report'];
  exportReport: ExportFileResult['report'];
  roundTripBytesLength: number;
}

/**
 * Shared harness for format packages: import bytes → export bytes → re-import → assert.
 * Importer/exporter come from the shared registry (format package registers before running).
 */
export async function runGoldenRoundTrip(
  registry: InteropRegistry,
  testCase: GoldenRoundTripCase,
): Promise<GoldenRoundTripResult> {
  const firstImport = await Promise.resolve(registry.importBytes(testCase.fileName, testCase.input));
  const exported = registry.exportBytes(testCase.fileName, firstImport.project);
  const secondImport = await Promise.resolve(registry.importBytes(testCase.fileName, exported.data));
  testCase.assertInteropEqual(firstImport.project, secondImport.project);
  return {
    name: testCase.name,
    importReport: firstImport.report,
    exportReport: exported.report,
    roundTripBytesLength: exported.data.length,
  };
}