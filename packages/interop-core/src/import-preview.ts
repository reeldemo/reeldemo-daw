import type { Project } from '@reeldemo/core';

import { mergeInteropIntoProject } from './map-to-project.js';
import type { ImportReport } from './report.js';
import type { ImportFileResult } from './registry.js';

export interface ImportPreviewBundle {
  stagedProject: Project;
  report: ImportReport;
  label: string;
}

/** Build a staged core project for AI-Diff-style import review (does not mutate `base`). */
export function buildImportPreview(
  base: Project,
  result: ImportFileResult,
  fileName?: string,
): ImportPreviewBundle {
  const report: ImportReport = {
    ...result.report,
    fileName: fileName ?? result.report.fileName,
  };
  const stagedProject = mergeInteropIntoProject(base, result.project, report);
  const label = `Import preview: ${report.fileName}`;
  return { stagedProject, report, label };
}