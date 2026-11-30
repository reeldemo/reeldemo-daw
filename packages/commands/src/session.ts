import type { LicenseGate } from '@reeldemo/core';
import { StubLicenseGate, serializeProject, type Project } from '@reeldemo/core';
import type { ExportWavResult } from '@reeldemo/python-engine';
import type { PythonEngineSidecar } from '@reeldemo/python-engine';
import { StubPythonEngineSidecar } from '@reeldemo/python-engine';

import type { AiDiff } from './ai-diff.js';
import { createActivityEntry, type ActivityEntry } from './activity.js';
import type { BusConfig } from './config.js';
import { DEFAULT_BUS_CONFIG } from './config.js';
import type { Command } from './commands.js';
import {
  acceptPendingAiDiff,
  applyPendingAiDiffItem,
  applyPendingAiDiffItems,
  createCommandBus,
  discardPendingAiDiffItem,
  discardPendingAiDiffItems,
  dispatch,
  dispatchBatch,
  getProject,
  redo,
  rejectPendingAiDiff,
  undo,
  type CommandBusState,
} from './bus.js';
import type { GenerateSketchOptions, SketchContext } from '@reeldemo/ai-provider';

import { startAiGeneration, type AiGenerationOptions } from './ai-generation.js';
import { getAiProviderInfo } from './ai-provider-info.js';
import { startAiSketchJob as enqueueAiSketchJob, type AiSketchJobRequest } from './ai-provider-jobs.js';
import type { JobRecord } from './jobs.js';
import { stubAiCommandBatch } from './stub-ai-generator.js';

export interface DawSessionOptions {
  config?: BusConfig;
  license?: LicenseGate;
  pythonEngine?: PythonEngineSidecar;
}

export class DawSession {
  private readonly state: CommandBusState;
  readonly license: LicenseGate;
  readonly pythonEngine: PythonEngineSidecar;

  constructor(initial?: Project, options: DawSessionOptions = {}) {
    this.license = options.license ?? new StubLicenseGate();
    this.pythonEngine = options.pythonEngine ?? new StubPythonEngineSidecar();
    const config = { ...DEFAULT_BUS_CONFIG, ...options.config };
    this.state = createCommandBus(initial, config);
  }

  getConfig(): BusConfig {
    return this.state.config;
  }

  setAiApplyMode(mode: BusConfig['aiApplyMode']): void {
    this.state.config.aiApplyMode = mode;
  }

  getProject(): Project {
    return getProject(this.state);
  }

  getPendingAiDiff(): AiDiff | null {
    return this.state.pendingAiDiff;
  }

  getActivity(): ActivityEntry[] {
    return [...this.state.activity];
  }

  dispatch(cmd: Command): void {
    this.assertAiAllowed(cmd);
    if (cmd.type === 'export_project') {
      this.assertExportAllowed();
    }
    dispatch(this.state, cmd);
    if (cmd.type === 'export_project') {
      this.state.activity.push(
        createActivityEntry(cmd.actor, 'export_project', 'export WAV (stub)'),
      );
    }
  }

  dispatchBatch(commands: Command[]): void {
    for (const cmd of commands) {
      this.assertAiAllowed(cmd);
    }
    dispatchBatch(this.state, commands);
  }

  acceptAiDiff(): Project | null {
    return acceptPendingAiDiff(this.state);
  }

  rejectAiDiff(): Project | null {
    return rejectPendingAiDiff(this.state);
  }

  applyAiDiffItems(indices: number[]): Project | null {
    return applyPendingAiDiffItems(this.state, indices);
  }

  applyAiDiffItem(index: number): Project | null {
    return applyPendingAiDiffItem(this.state, index);
  }

  discardAiDiffItems(indices: number[]): Project | null {
    return discardPendingAiDiffItems(this.state, indices);
  }

  discardAiDiffItem(index: number): Project | null {
    return discardPendingAiDiffItem(this.state, index);
  }

  undo(): Project | null {
    return undo(this.state);
  }

  redo(): Project | null {
    return redo(this.state);
  }

  /** Stub AI generator → command batch (honours license + AI Diff mode). */
  runStubAiGeneration(prompt: string, actor: Command['actor']): {
    commands: Command[];
    blocked?: boolean;
  } {
    if (!this.license.canUseAiGeneration()) {
      return { commands: [], blocked: true };
    }
    const commands = stubAiCommandBatch(prompt, actor);
    dispatchBatch(this.state, commands);
    return { commands, blocked: false };
  }

  createJob(kind: string): JobRecord {
    return this.state.jobs.createJob(kind);
  }

  getJob(id: string): JobRecord | undefined {
    return this.state.jobs.getJob(id);
  }

  updateJob(id: string, patch: Partial<JobRecord>): JobRecord | undefined {
    return this.state.jobs.updateJob(id, patch);
  }

  cancelJob(id: string): JobRecord | undefined {
    return this.state.jobs.cancelJob(id);
  }

  getJobStore() {
    return this.state.jobs;
  }

  getAiProviderInfo(env?: Record<string, string | undefined>) {
    return getAiProviderInfo(env);
  }

  /**
   * Long-running AI sketch job (A1 provider). Does not replace `runStubAiGeneration`.
   */
  startAiSketchJob(
    prompt: string,
    context?: SketchContext,
    generateOptions?: GenerateSketchOptions,
  ): JobRecord {
    if (!this.license.canUseAiGeneration()) {
      throw new Error('AI generation is locked after trial');
    }
    const request: AiSketchJobRequest = { prompt, context, generateOptions: generateOptions ?? { mode: 'stub' } };
    return enqueueAiSketchJob(this, request);
  }

  /** Real symbolic AI generation with optional offline fallback → AI Diff. */
  runAiGeneration(prompt: string, actor: Command['actor'], options?: AiGenerationOptions) {
    if (!this.license.canUseAiGeneration()) {
      throw new Error('AI generation is locked after trial');
    }
    return startAiGeneration(this, prompt, actor, options);
  }

  async exportProject(): Promise<ExportWavResult & { data: string }> {
    this.assertExportAllowed();
    const json = serializeProject(this.getProject());
    const result = await this.pythonEngine.exportWav(json);
    if (!result.data) throw new Error('Export produced no data');
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_project',
        `exported WAV (${result.byteLength} bytes, stub)`,
      ),
    );
    return { ...result, data: result.data };
  }

  private assertExportAllowed(): void {
    if (!this.license.canExport()) {
      throw new Error('Export is locked after trial');
    }
  }

  private assertAiAllowed(cmd: Command): void {
    if (cmd.actor.kind === 'ai' || cmd.actor.kind === 'agent') {
      if (!this.license.canUseAiGeneration()) {
        throw new Error('AI generation is locked after trial');
      }
    }
  }
}