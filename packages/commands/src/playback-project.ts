import { cloneProject, type Project } from '@reeldemo/core';

import type { AiDiff } from './ai-diff.js';

/** Mix buffer preview includes pending AI Diff staging when present. */
export function projectForPlayback(project: Project, pendingAiDiff: AiDiff | null): Project {
  if (pendingAiDiff) {
    return cloneProject(pendingAiDiff.stagedProject);
  }
  return project;
}