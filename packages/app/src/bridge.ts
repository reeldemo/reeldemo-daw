import { renderResultToPcmPayload } from '@reeldemo/audio';
import { DawSession, exportProjectToInteropFile } from '@reeldemo/commands';
import type { AiDiff, ActivityEntry, BusConfig, Command, JobRecord } from '@reeldemo/commands';
import { base64ToUint8Array, type LicenseGateSnapshot, type Project } from '@reeldemo/core';
import { StubLicenseGate } from '@reeldemo/core';
import { formatImportReportSummary } from '@reeldemo/interop-core';
import type { IpcApi, RenderPlaybackBufferOptions } from '@reeldemo/ipc';
import type { PythonEngineHealth } from '@reeldemo/python-engine';

declare global {
  interface Window {
    reeldemoDaw?: IpcApi & { isElectron: true };
  }
}

export type DawBridge = IpcApi & {
  isElectron: boolean;
};

const AI_ACTOR = {
  kind: 'ai' as const,
  id: 'reeldemo-ai',
  displayName: 'AI',
};

const USER_ACTOR = {
  kind: 'user' as const,
  id: 'user',
  displayName: 'You',
};

let browserSession: DawSession | null = null;

function browserAiEnv(): Record<string, string | undefined> {
  const env = import.meta.env as Record<string, string | undefined>;
  return {
    REELDEMO_AI_BASE_URL: env.VITE_REELDEMO_AI_BASE_URL,
    REELDEMO_AI_MODEL: env.VITE_REELDEMO_AI_MODEL,
    REELDEMO_AI_API_KEY: env.VITE_REELDEMO_AI_API_KEY,
  };
}

function getBrowserSession(): DawSession {
  if (!browserSession) {
    browserSession = new DawSession(undefined, { license: new StubLicenseGate() });
  }
  return browserSession;
}

function wrapSession(session: DawSession, isElectron: boolean): DawBridge {
  return {
    isElectron,
    getProject: () => Promise.resolve(session.getProject()),
    dispatch: async (cmd) => {
      session.dispatch(cmd);
      return {
        project: session.getProject(),
        pendingAiDiff: session.getPendingAiDiff(),
      };
    },
    dispatchBatch: async (commands) => {
      session.dispatchBatch(commands);
      return {
        project: session.getProject(),
        pendingAiDiff: session.getPendingAiDiff(),
      };
    },
    undo: () => Promise.resolve(session.undo()),
    redo: () => Promise.resolve(session.redo()),
    getPendingAiDiff: () => Promise.resolve(session.getPendingAiDiff()),
    acceptAiDiff: () => Promise.resolve(session.acceptAiDiff()),
    applyAiDiffItems: (indices) => Promise.resolve(session.applyAiDiffItems(indices)),
    discardAiDiffItems: (indices) => Promise.resolve(session.discardAiDiffItems(indices)),
    rejectAiDiff: () => Promise.resolve(session.rejectAiDiff()),
    getActivity: () => Promise.resolve(session.getActivity()),
    runStubAiGeneration: async (prompt) => {
      const result = session.runStubAiGeneration(prompt, AI_ACTOR);
      return {
        project: session.getProject(),
        pendingAiDiff: session.getPendingAiDiff(),
        blocked: result.blocked ?? false,
      };
    },
    runAiGeneration: async (prompt, options) => {
      const start = session.runAiGeneration(prompt, AI_ACTOR, { ...options, env: browserAiEnv() });
      return { jobId: start.job.id, mode: start.mode === 'client' ? 'client' : 'offline' };
    },
    getAiProviderInfo: () => Promise.resolve(session.getAiProviderInfo(browserAiEnv())),
    getConfig: () => Promise.resolve(session.getConfig()),
    setAiApplyMode: async (mode) => {
      session.setAiApplyMode(mode);
    },
    getLicense: () =>
      Promise.resolve({
        ...session.license.snapshot(),
        canUseAiGeneration: session.license.canUseAiGeneration(),
        canExport: session.license.canExport(),
      }),
    getPythonHealth: () => session.pythonEngine.getHealth(),
    createJob: (kind) => Promise.resolve(session.createJob(kind)),
    getJob: (id) => Promise.resolve(session.getJob(id)),
    cancelJob: (id) => Promise.resolve(session.cancelJob(id)),
    exportProject: (options) => session.exportProject(options),
    exportDawproject: (options) => session.exportDawproject(options),
    saveMixdown: () => Promise.resolve({ saved: false }),
    saveDawproject: () => Promise.resolve({ saved: false }),
    renderPlaybackBuffer: async (options?: RenderPlaybackBufferOptions) => {
      const { render, stub } = await session.renderPlaybackBuffer(options);
      const payload = renderResultToPcmPayload(render);
      return {
        sampleRate: payload.sampleRate,
        channels: payload.channels,
        frameLength: payload.frameLength,
        pcm: payload.pcm,
        stub,
        engineAvailable: false,
      };
    },
    getRenderEngineInfo: () =>
      Promise.resolve({
        engineAvailable: false,
        stub: true,
        mock: false,
        backend: 'wav-stub',
        statusMessage: 'WAV stub fallback (browser shell).',
        kind: session.renderEngine.kind,
      }),
    importMidiPreview: async (payload) => {
      const fileName = payload.fileName ?? 'import.mid';
      const bytes = base64ToUint8Array(payload.dataBase64);
      session.importMidiPreview(bytes, USER_ACTOR, fileName);
      const diff = session.getPendingAiDiff();
      const report = diff?.importReport;
      return {
        pendingAiDiffId: diff?.id ?? null,
        fileName,
        reportSummary: report
          ? `${report.mapped.length} mapped, ${report.warnings.length} warning(s)`
          : '',
        dropped: report?.dropped.length ?? 0,
        warnings: report?.warnings.length ?? 0,
      };
    },
    exportMidi: (options) => Promise.resolve(session.exportMidi(options)),
    pickMidiFile: () => Promise.resolve(null),
    saveMidiFile: () => Promise.resolve({ saved: false }),
    interopPickAndImport: async () => ({ canceled: true as const }),
    interopImportBytes: async (payload) => {
      const data = base64ToUint8Array(payload.dataBase64);
      await session.importFileFromBytes(payload.fileName, data, USER_ACTOR);
      const diff = session.getPendingAiDiff();
      const report = diff?.importReport;
      return {
        pendingAiDiffId: diff?.id ?? null,
        fileName: payload.fileName,
        reportSummary: report ? formatImportReportSummary(report) : '',
        dropped: report?.dropped.length ?? 0,
        warnings: report?.warnings.length ?? 0,
      };
    },
    interopImportPath: async () => {
      throw new Error('interopImportPath requires Electron');
    },
    interopPickAndExport: async (payload) => {
      const exported = exportProjectToInteropFile(session.getProject(), payload.suggestedName);
      downloadInteropBlob(exported.data, payload.suggestedName);
      return { saved: true, fileName: payload.suggestedName };
    },
    exportStems: (options) => session.exportStems(options),
    exportMixdown: (options) => session.exportMixdownFile(options),
    saveStemsBundle: () => Promise.resolve({ saved: false, written: [] }),
  };
}

function downloadInteropBlob(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([Uint8Array.from(bytes)]);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function getDawBridge(): DawBridge {
  if (window.reeldemoDaw) {
    return { ...window.reeldemoDaw, isElectron: true };
  }
  return wrapSession(getBrowserSession(), false);
}

export type { Project, AiDiff, ActivityEntry, BusConfig, Command, JobRecord, PythonEngineHealth, LicenseGateSnapshot };