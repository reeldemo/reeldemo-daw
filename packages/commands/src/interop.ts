import '@reeldemo/interop-audio/init';
import '@reeldemo/interop-core/init';
import '@reeldemo/interop-dawproject/register';

import { isAudioClip, cloneProject, type Project } from '@reeldemo/core';
import {
  buildImportPreview,
  formatImportReportSummary,
  getInteropRegistry,
  projectToInterop,
  type ImportReport,
} from '@reeldemo/interop-core';
import { takePendingAudioMedia, takePendingAudioUiMeta } from '@reeldemo/interop-audio';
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

function attachAudioImportSideEffects(state: CommandBusState, staged: Project): void {
  for (const clip of Object.values(staged.clips)) {
    if (!isAudioClip(clip)) continue;
    const meta = takePendingAudioUiMeta(clip.sourcePath);
    if (meta) {
      clip.waveformPeaks = meta.waveformPeaks;
      clip.originalFileName = meta.originalFileName;
    }
    const bytes = takePendingAudioMedia(clip.sourcePath);
    if (bytes) {
      state.pendingImportMedia = { relativePath: clip.sourcePath, bytes };
    }
  }
}

export async function stageImportFromBytesAsync(
  state: CommandBusState,
  fileName: string,
  data: Uint8Array,
  actor: Command['actor'],
): Promise<{ project: Project; pendingAiDiff: AiDiff }> {
  const base = getProject(state);
  const registry = getInteropRegistry();
  const importResult = await Promise.resolve(registry.importBytes(fileName, data));
  const preview = buildImportPreview(base, importResult, fileName);
  attachAudioImportSideEffects(state, preview.stagedProject);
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

export function stageImportFromBytes(
  state: CommandBusState,
  fileName: string,
  data: Uint8Array,
  actor: Command['actor'],
): { project: Project; pendingAiDiff: AiDiff } {
  const registry = getInteropRegistry();
  const raw = registry.importBytes(fileName, data);
  if (raw instanceof Promise) {
    throw new Error('Async interop import requires DawSession.importFileFromBytes');
  }
  const base = getProject(state);
  const preview = buildImportPreview(base, raw, fileName);
  attachAudioImportSideEffects(state, preview.stagedProject);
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

export function interopProjectFromCore(project: Project) {
  return projectToInterop(project);
}

export function cloneProjectSnapshot(project: Project): Project {
  return cloneProject(project);
}