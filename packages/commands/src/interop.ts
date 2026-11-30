import '@reeldemo/interop-core/init';
import '@reeldemo/interop-midi/register';
import '@reeldemo/interop-dawproject/register';

import { cloneProject, type Project } from '@reeldemo/core';
import {
  buildImportPreview,
  formatImportReportSummary,
  getInteropRegistry,
  projectToInterop,
  type ImportReport,
} from '@reeldemo/interop-core';
import { registerMidiInterop } from '@reeldemo/interop-midi';

import { computeAiDiff, type AiDiff } from './ai-diff.js';
import type { CommandBusState } from './bus.js';
import { getProject } from './bus.js';
import { createActivityEntry } from './activity.js';
import type { Command } from './commands.js';

registerMidiInterop(getInteropRegistry());

export interface InteropFileExportResult {
  fileName: string;
  data: Uint8Array;
  report: ImportReport;
}

export function stageImportFromBytes(
  state: CommandBusState,
  fileName: string,
  data: Uint8Array,
  actor: Command['actor'],
): { project: Project; pendingAiDiff: AiDiff } {
  const base = getProject(state);
  const registry = getInteropRegistry();
  const importResult = registry.importBytes(fileName, data);
  const preview = buildImportPreview(base, importResult, fileName);
  const diff = computeAiDiff(base, preview.stagedProject, preview.label);
  diff.importReport = preview.report;
  state.pendingAiDiff = diff;
  state.activity.push(
    createActivityEntry(
      actor,
      'import_file',
      `import preview ${fileName} (${formatImportReportSummary(preview.report)})`,
    ),
  );
  return { project: base, pendingAiDiff: diff };
}

export function exportProjectToInteropFile(
  project: Project,
  fileName: string,
): InteropFileExportResult {
  const registry = getInteropRegistry();
  const interop = registry.projectToInterop(project);
  const result = registry.exportBytes(fileName, interop);
  return { fileName, data: result.data, report: result.report };
}

export function dispatchImportFileCommand(
  state: CommandBusState,
  cmd: Extract<Command, { type: 'import_file' }>,
): { project: Project; pendingAiDiff: AiDiff | null } {
  if (!cmd.payload.data || cmd.payload.data.length === 0) {
    throw new Error('import_file requires payload.data (Uint8Array)');
  }
  const { project, pendingAiDiff } = stageImportFromBytes(
    state,
    cmd.payload.fileName,
    cmd.payload.data,
    cmd.actor,
  );
  return { project, pendingAiDiff };
}

/** Used by tests / MCP: map-only without staging. */
export function interopProjectFromCore(project: Project) {
  return projectToInterop(project);
}

export function cloneProjectSnapshot(project: Project): Project {
  return cloneProject(project);
}