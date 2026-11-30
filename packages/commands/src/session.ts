import { exportWav, type ProjectRenderEngine, type WavBitDepth } from '@reeldemo/audio';
import {
  exportMixdown,
  exportStems,
  type MixdownExportOptions,
  type StemExportOptions,
} from '@reeldemo/interop-stems';
import type { LicenseGate, Project } from '@reeldemo/core';
import {
  StubLicenseGate,
  base64ToUint8Array,
  cloneProject,
  uint8ArrayToBase64,
} from '@reeldemo/core';
import {
  formatImportReportSummary,
  getInteropRegistry,
  type ImportReport,
} from '@reeldemo/interop-core';
import {
  defaultDawprojectFilename,
  exportDawproject,
  type AudioFileResolver,
} from '@reeldemo/interop-dawproject';
import { writeSmf } from '@reeldemo/interop-midi';
import type { ExportWavResult } from '@reeldemo/python-engine';
import type { PythonEngineSidecar } from '@reeldemo/python-engine';
import { StubPythonEngineSidecar } from '@reeldemo/python-engine';

import { buildAiDiffAudibleProject, type AiDiff } from './ai-diff.js';
import { projectForPlayback } from './playback-project.js';
import { StubRenderEngine } from './stub-render-engine.js';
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
  setPendingAudioImport,
  takePendingImportMedia,
  undo,
  type CommandBusState,
  type PendingImportMedia,
} from './bus.js';
import {
  stageAudioImportPreview,
  type StageAudioImportOptions,
} from './audio-import.js';
import type { GenerateSketchOptions, SketchContext } from '@reeldemo/ai-provider';

import { startAiGeneration, type AiGenerationOptions } from './ai-generation.js';
import { getAiProviderInfo } from './ai-provider-info.js';
import { startAiSketchJob as enqueueAiSketchJob, type AiSketchJobRequest } from './ai-provider-jobs.js';
import type { JobRecord } from './jobs.js';
import {
  exportProjectToInteropFile,
  stageImportFromBytes,
  stageImportFromBytesAsync,
} from './interop.js';
import { stubAiCommandBatch } from './stub-ai-generator.js';

export interface DawSessionOptions {
  config?: BusConfig;
  license?: LicenseGate;
  pythonEngine?: PythonEngineSidecar;
  renderEngine?: ProjectRenderEngine;
}

export class DawSession {
  private readonly state: CommandBusState;
  readonly license: LicenseGate;
  readonly pythonEngine: PythonEngineSidecar;
  readonly renderEngine: ProjectRenderEngine;

  constructor(initial?: Project, options: DawSessionOptions = {}) {
    this.license = options.license ?? new StubLicenseGate();
    this.pythonEngine = options.pythonEngine ?? new StubPythonEngineSidecar();
    this.renderEngine = options.renderEngine ?? new StubRenderEngine();
    const config = { ...DEFAULT_BUS_CONFIG, ...options.config };
    this.state = createCommandBus(initial, config);
  }

  getPlaybackProject(): Project {
    return projectForPlayback(this.getProject(), this.getPendingAiDiff());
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
    if (
      cmd.type === 'export_project' ||
      cmd.type === 'export_dawproject' ||
      cmd.type === 'export_stems' ||
      cmd.type === 'export_mixdown'
    ) {
      this.assertExportAllowed();
    }
    dispatch(this.state, cmd);
    if (cmd.type === 'export_project') {
      this.state.activity.push(
        createActivityEntry(cmd.actor, 'export_project', 'export WAV (stub)'),
      );
    }
    if (cmd.type === 'export_dawproject') {
      this.state.activity.push(
        createActivityEntry(cmd.actor, 'export_dawproject', 'export DAWproject'),
      );
    }
    if (cmd.type === 'export_stems') {
      this.state.activity.push(createActivityEntry(cmd.actor, 'export_stems', 'export stems'));
    }
    if (cmd.type === 'export_mixdown') {
      this.state.activity.push(createActivityEntry(cmd.actor, 'export_mixdown', 'export mixdown'));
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

  takePendingImportMedia(): PendingImportMedia | null {
    return takePendingImportMedia(this.state);
  }

  async previewAudioImport(
    options: StageAudioImportOptions,
  ): Promise<{ report: ImportReport; pendingAiDiff: AiDiff; mediaRelativePath: string }> {
    const result = await stageAudioImportPreview(this.getProject(), options);
    setPendingAudioImport(this.state, result.diff, {
      relativePath: result.mediaRelativePath,
      bytes: result.pcm24Wav,
    });
    this.state.activity.push(
      createActivityEntry(
        { kind: 'agent', id: 'interop-audio', displayName: 'Audio import' },
        'import_audio',
        `staged audio import (${formatImportReportSummary(result.report)})`,
      ),
    );
    return {
      report: result.report,
      pendingAiDiff: result.diff,
      mediaRelativePath: result.mediaRelativePath,
    };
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

  importMidiPreview(bytes: Uint8Array, actor: Command['actor'], fileName = 'import.mid'): {
    report: ImportReport;
    pendingAiDiff: AiDiff | null;
  } {
    const { pendingAiDiff } = stageImportFromBytes(this.state, fileName, bytes, actor);
    if (!pendingAiDiff?.importReport) {
      throw new Error('MIDI import produced no preview');
    }
    return { report: pendingAiDiff.importReport, pendingAiDiff };
  }

  /** MIDI export is always available (not trial-gated). */
  exportMidi(options?: { trackIds?: string[]; smfType?: 0 | 1 }): {
    data: string;
    byteLength: number;
    format: 'mid';
    smfType: 0 | 1;
  } {
    let project = this.getProject();
    if (options?.trackIds?.length) {
      const keep = new Set(options.trackIds);
      project = cloneProject(project);
      project.tracks = project.tracks.filter((t) => keep.has(t.id));
      const clipIds = new Set(project.tracks.flatMap((t) => t.clipIds));
      project.clips = Object.fromEntries(
        Object.entries(project.clips).filter(([id]) => clipIds.has(id)),
      );
    }
    const smfType = options?.smfType ?? (project.tracks.length <= 1 ? 0 : 1);
    const interop = getInteropRegistry().projectToInterop(project);
    const midi = writeSmf(interop, { smfType });
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_midi',
        `exported MIDI (${midi.byteLength} bytes, type ${smfType})`,
      ),
    );
    return {
      format: 'mid',
      byteLength: midi.byteLength,
      smfType,
      data: uint8ArrayToBase64(midi),
    };
  }

  importMidiFromCommand(cmd: Extract<Command, { type: 'import_midi' }>): {
    report: ImportReport;
    pendingAiDiff: AiDiff | null;
  } {
    const bytes = base64ToUint8Array(cmd.payload.dataBase64);
    return this.importMidiPreview(bytes, cmd.actor, cmd.payload.fileName ?? 'import.mid');
  }

  async exportDawproject(options?: {
    embedAudio?: boolean;
    resolveAudioFile?: AudioFileResolver;
  }): Promise<{
    format: 'dawproject';
    byteLength: number;
    data: string;
    report: ImportReport;
    suggestedFilename: string;
  }> {
    this.assertExportAllowed();
    const project = this.getProject();
    const resolver = options?.embedAudio ? options.resolveAudioFile : undefined;
    const { bytes, report } = await exportDawproject({
      project,
      resolveAudioFile: resolver,
    });
    const data = uint8ArrayToBase64(bytes);
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_dawproject',
        `exported DAWproject (${bytes.byteLength} bytes)`,
      ),
    );
    return {
      format: 'dawproject',
      byteLength: bytes.byteLength,
      data,
      report,
      suggestedFilename: defaultDawprojectFilename(project.name),
    };
  }

  async exportStems(options?: StemExportOptions): Promise<{
    files: {
      fileName: string;
      mimeType: string;
      data: string;
      byteLength: number;
      trackId: string;
      trackName: string;
    }[];
    stub: boolean;
    sampleRate: number;
    frameLength: number;
    skippedMutedTrackIds: string[];
    skippedAudioTrackIds: string[];
    skippedAudioTracks: { trackId: string; trackName: string }[];
  }> {
    this.assertExportAllowed();
    const project = this.getProject();
    const result = await exportStems(this.renderEngine, project, options ?? {});
    const stubLabel = result.stub
      ? 'stub'
      : this.renderEngine.isMockRender()
        ? 'mock engine'
        : 'native engine';
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_stems',
        `exported ${result.files.length} stem(s) (${stubLabel})`,
      ),
    );
    return {
      files: result.files.map((f) => ({
        ...f,
        data: uint8ArrayToBase64(f.data),
      })),
      stub: result.stub,
      sampleRate: result.sampleRate,
      frameLength: result.frameLength,
      skippedMutedTrackIds: result.skippedMutedTrackIds,
      skippedAudioTrackIds: result.skippedAudioTrackIds,
      skippedAudioTracks: result.skippedAudioTracks,
    };
  }

  async exportMixdownFile(
    options?: MixdownExportOptions,
  ): Promise<{
    format: 'wav' | 'flac';
    fileName: string;
    mimeType: string;
    data: string;
    byteLength: number;
    stub: boolean;
    sampleRate: number;
    bitDepth: WavBitDepth;
    frameLength: number;
  }> {
    this.assertExportAllowed();
    const project = this.getProject();
    const result = await exportMixdown(this.renderEngine, project, options ?? {});
    const stubLabel = result.stub
      ? 'stub'
      : this.renderEngine.isMockRender()
        ? 'mock engine'
        : 'native engine';
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_mixdown',
        `exported mixdown ${result.fileName} (${stubLabel})`,
      ),
    );
    return {
      ...result,
      data: uint8ArrayToBase64(result.data),
    };
  }

  async exportProject(options?: {
    bitDepth?: WavBitDepth;
  }): Promise<ExportWavResult & { data: string }> {
    this.assertExportAllowed();
    const project = this.getProject();
    const rendered = await exportWav(this.renderEngine, project, {
      bitDepth: options?.bitDepth ?? 16,
    });
    const stubLabel = rendered.stub
      ? 'stub'
      : this.renderEngine.isMockRender()
        ? 'mock engine'
        : 'native engine';
    const data = uint8ArrayToBase64(rendered.wav);
    this.state.activity.push(
      createActivityEntry(
        { kind: 'user', id: 'user', displayName: 'You' },
        'export_project',
        `exported WAV (${rendered.wav.byteLength} bytes, ${stubLabel})`,
      ),
    );
    return {
      format: 'wav',
      byteLength: rendered.wav.byteLength,
      stub: rendered.stub,
      message: rendered.stub
        ? 'Stub WAV fallback (no native engine binary).'
        : this.renderEngine.isMockRender()
          ? 'WAV rendered via mock stdio engine (not li wavetable).'
          : 'WAV rendered via native li engine (file transport).',
      sampleRate: rendered.sampleRate,
      bitDepth: rendered.bitDepth,
      data,
    };
  }

  async renderPlaybackBuffer(options?: {
    aiDiffIncludeExisting?: boolean;
  }): Promise<{
    render: import('@reeldemo/audio').RenderResult;
    stub: boolean;
  }> {
    let project: Project;
    if (options && 'aiDiffIncludeExisting' in options) {
      const diff = this.getPendingAiDiff();
      if (!diff) {
        throw new Error('No pending AI Diff to preview');
      }
      project = buildAiDiffAudibleProject(diff, options.aiDiffIncludeExisting ?? true);
    } else {
      project = this.getPlaybackProject();
    }
    const render = await this.renderEngine.renderProjectOffline(project, 'int16');
    return { render, stub: this.renderEngine.isStubRender() };
  }

  async connectRenderEngine(): Promise<void> {
    await this.renderEngine.connect();
  }

  async disconnectRenderEngine(): Promise<void> {
    await this.renderEngine.disconnect();
  }

  async importFileFromBytes(
    fileName: string,
    data: Uint8Array,
    actor: Command['actor'],
  ): Promise<AiDiff | null> {
    const { pendingAiDiff } = await stageImportFromBytesAsync(
      this.state,
      fileName,
      data,
      actor,
    );
    return pendingAiDiff;
  }

  exportInteropFile(fileName: string) {
    return exportProjectToInteropFile(this.getProject(), fileName);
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