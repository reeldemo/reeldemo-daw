import {
  EnvApiKeyProvider,
  OpenAiCompatibleClient,
  resolveAiProviderFromEnv,
  type GenerateSketchMode,
  type SketchContext,
} from '@reeldemo/ai-provider';
import type { Actor, Project } from '@reeldemo/core';

import { startAiSketchJob } from './ai-provider-jobs.js';
import type { JobRecord } from './jobs.js';
import { buildSketchContextFromProject, sketchToCommandBatch } from './sketch-to-commands.js';
import type { DawSession } from './session.js';

export interface AiGenerationOptions {
  selectedTrackId?: string;
  selectedClipId?: string;
  selectionStartBeat?: number;
  selectionEndBeat?: number;
  /** Inject env for tests */
  env?: Record<string, string | undefined>;
}

export interface AiGenerationStart {
  job: JobRecord;
  mode: GenerateSketchMode | 'offline';
}

function resolveMode(env: Record<string, string | undefined>): {
  mode: GenerateSketchMode;
  client?: OpenAiCompatibleClient;
} {
  const resolved = resolveAiProviderFromEnv(env);
  if (!resolved.configured || !resolved.config) {
    return { mode: 'offline' };
  }
  const client = new OpenAiCompatibleClient({
    config: resolved.config,
    keyProvider: new EnvApiKeyProvider(resolved.config.apiKeyEnvVar),
  });
  return { mode: 'client', client };
}

export function startAiGeneration(
  session: DawSession,
  prompt: string,
  actor: Actor,
  options: AiGenerationOptions = {},
): AiGenerationStart {
  const project = session.getProject();
  const env = options.env ?? (process.env as Record<string, string | undefined>);
  const { mode, client } = resolveMode(env);

  const context = buildSketchContextFromProject(project, {
    selectedTrackId: options.selectedTrackId,
    selectedClipId: options.selectedClipId,
    selectionStartBeat: options.selectionStartBeat,
    selectionEndBeat: options.selectionEndBeat,
  });

  const generateMode: GenerateSketchMode = mode === 'client' ? 'client' : 'offline';

  const job = startAiSketchJob(session, {
    prompt,
    context,
    generateOptions: {
      mode: generateMode,
      client,
    },
    onComplete: (sketch, error) => {
      if (error || !sketch) return;
      try {
        const commands = sketchToCommandBatch(sketch, actor, context);
        session.dispatchBatch(commands);
      } catch (dispatchErr) {
        const msg = dispatchErr instanceof Error ? dispatchErr.message : String(dispatchErr);
        session.updateJob(job.id, {
          status: 'failed',
          error: msg,
          message: 'Failed to apply sketch',
        });
      }
    },
  });

  return { job, mode: generateMode === 'client' ? 'client' : 'offline' };
}

/** Test helper: apply a finished sketch to the session as an AI Diff. */
export function applySketchToSession(
  session: DawSession,
  sketch: import('@reeldemo/ai-provider').SketchResult,
  actor: Actor,
  project?: Project,
  context?: SketchContext,
): void {
  const ctx =
    context ??
    buildSketchContextFromProject(project ?? session.getProject(), {});
  session.dispatchBatch(sketchToCommandBatch(sketch, actor, ctx));
}