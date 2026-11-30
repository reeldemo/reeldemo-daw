import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { basename } from 'node:path';

import { renderResultToPcmPayload } from '@reeldemo/audio';
import type { Command } from '@reeldemo/commands';
import { DawSession } from '@reeldemo/commands';
import { base64ToUint8Array } from '@reeldemo/core';
import type { AudioFileResolver } from '@reeldemo/interop-dawproject';
import { formatImportReportSummary } from '@reeldemo/interop-core';
import type { RenderPlaybackBufferOptions } from '@reeldemo/ipc';
import { IPC_CHANNELS } from '@reeldemo/ipc';
import { dialog, ipcMain } from 'electron';

import { writeProjectMediaFile } from './project-media.js';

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

function interopImportResponse(
  session: DawSession,
  fileName: string,
): import('@reeldemo/ipc').InteropImportResult {
  const diff = session.getPendingAiDiff();
  const report = diff?.importReport;
  return {
    pendingAiDiffId: diff?.id ?? null,
    fileName,
    reportSummary: report ? formatImportReportSummary(report) : 'no report',
    dropped: report?.dropped.length ?? 0,
    warnings: report?.warnings.length ?? 0,
  };
}

export function registerIpcHandlers(session: DawSession): void {
  ipcMain.handle(IPC_CHANNELS.getProject, () => session.getProject());

  ipcMain.handle(IPC_CHANNELS.dispatch, (_e, cmd: Command) => {
    session.dispatch(cmd);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.dispatchBatch, (_e, commands: Command[]) => {
    session.dispatchBatch(commands);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.undo, () => session.undo());
  ipcMain.handle(IPC_CHANNELS.redo, () => session.redo());
  ipcMain.handle(IPC_CHANNELS.getPendingAiDiff, () => session.getPendingAiDiff());
  ipcMain.handle(IPC_CHANNELS.acceptAiDiff, async () => {
    const media = session.takePendingImportMedia();
    if (media) {
      await writeProjectMediaFile(media.relativePath, media.bytes);
    }
    return session.acceptAiDiff();
  });
  ipcMain.handle(IPC_CHANNELS.applyAiDiffItems, (_e, indices: number[]) =>
    session.applyAiDiffItems(indices),
  );
  ipcMain.handle(IPC_CHANNELS.discardAiDiffItems, (_e, indices: number[]) =>
    session.discardAiDiffItems(indices),
  );
  ipcMain.handle(IPC_CHANNELS.rejectAiDiff, () => session.rejectAiDiff());
  ipcMain.handle(IPC_CHANNELS.getActivity, () => session.getActivity());
  ipcMain.handle(IPC_CHANNELS.getConfig, () => session.getConfig());
  ipcMain.handle(IPC_CHANNELS.setAiApplyMode, (_e, mode) => {
    session.setAiApplyMode(mode);
  });

  ipcMain.handle(IPC_CHANNELS.runStubAiGeneration, (_e, prompt: string) => {
    const result = session.runStubAiGeneration(prompt, AI_ACTOR);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
      blocked: result.blocked ?? false,
    };
  });

  ipcMain.handle(
    IPC_CHANNELS.runAiGeneration,
    (_e, prompt: string, options?: Parameters<DawSession['runAiGeneration']>[2]) => {
      const start = session.runAiGeneration(prompt, AI_ACTOR, options);
      return { jobId: start.job.id, mode: start.mode === 'client' ? 'client' : 'offline' };
    },
  );

  ipcMain.handle(IPC_CHANNELS.getAiProviderInfo, () => session.getAiProviderInfo());

  ipcMain.handle(IPC_CHANNELS.getLicense, () => {
    const snap = session.license.snapshot();
    return {
      ...snap,
      canUseAiGeneration: session.license.canUseAiGeneration(),
      canExport: session.license.canExport(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.getPythonHealth, () => session.pythonEngine.getHealth());
  ipcMain.handle(IPC_CHANNELS.createJob, (_e, kind: string) => session.createJob(kind));
  ipcMain.handle(IPC_CHANNELS.getJob, (_e, id: string) => session.getJob(id));
  ipcMain.handle(IPC_CHANNELS.cancelJob, (_e, id: string) => session.cancelJob(id));

  ipcMain.handle(IPC_CHANNELS.exportProject, (_e, options?: { bitDepth?: 16 | 24 }) =>
    session.exportProject(options),
  );

  ipcMain.handle(IPC_CHANNELS.importMidiPreview, (_e, payload: { dataBase64: string; fileName?: string }) => {
    const fileName = payload.fileName ?? 'import.mid';
    const bytes = base64ToUint8Array(payload.dataBase64);
    session.importMidiPreview(bytes, USER_ACTOR, fileName);
    return interopImportResponse(session, fileName);
  });

  ipcMain.handle(IPC_CHANNELS.exportMidi, (_e, options?: { trackIds?: string[]; smfType?: 0 | 1 }) =>
    session.exportMidi(options),
  );

  ipcMain.handle(IPC_CHANNELS.pickMidiFile, async () => {
    const result = await dialog.showOpenDialog({
      filters: [{ name: 'MIDI', extensions: ['mid', 'midi'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const fs = await import('node:fs/promises');
    const buf = await fs.readFile(result.filePaths[0]);
    const fileName = result.filePaths[0].split(/[/\\]/).pop() ?? 'import.mid';
    return { dataBase64: buf.toString('base64'), fileName };
  });

  ipcMain.handle(
    IPC_CHANNELS.saveMidiFile,
    async (_e, payload: { dataBase64: string; suggestedName: string }) => {
      const result = await dialog.showSaveDialog({
        defaultPath: payload.suggestedName,
        filters: [{ name: 'MIDI', extensions: ['mid'] }],
      });
      if (result.canceled || !result.filePath) {
        return { saved: false };
      }
      const buf = Buffer.from(payload.dataBase64, 'base64');
      await writeFile(result.filePath, buf);
      const fileName = result.filePath.split(/[/\\]/).pop() ?? payload.suggestedName;
      return { saved: true, filePath: result.filePath, fileName };
    },
  );

  const embedAudioResolver: AudioFileResolver = async (sourcePath) => {
    try {
      const buf = await readFile(sourcePath);
      const bytes = new Uint8Array(buf);
      const zipPath = `media/${basename(sourcePath)}`;
      const sampleRate = 44100;
      const channels = 2;
      const durationSeconds =
        bytes.byteLength > 44 ? (bytes.byteLength - 44) / (sampleRate * channels * 2) : 0;
      return { zipPath, bytes, sampleRate, channels, durationSeconds };
    } catch {
      return null;
    }
  };

  ipcMain.handle(
    IPC_CHANNELS.exportDawproject,
    (_e, options?: { embedAudio?: boolean }) =>
      session.exportDawproject({
        embedAudio: options?.embedAudio ?? true,
        resolveAudioFile: options?.embedAudio === false ? undefined : embedAudioResolver,
      }),
  );

  ipcMain.handle(
    IPC_CHANNELS.saveDawproject,
    async (_e, payload: { dataBase64: string; suggestedName: string }) => {
      const result = await dialog.showSaveDialog({
        defaultPath: payload.suggestedName,
        filters: [{ name: 'DAWproject', extensions: ['dawproject'] }],
      });
      if (result.canceled || !result.filePath) {
        return { saved: false };
      }
      const buf = Buffer.from(payload.dataBase64, 'base64');
      await writeFile(result.filePath, buf);
      const fileName = result.filePath.split(/[/\\]/).pop() ?? payload.suggestedName;
      return { saved: true, filePath: result.filePath, fileName };
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.saveMixdown,
    async (_e, payload: { dataBase64: string; suggestedName: string }) => {
      const result = await dialog.showSaveDialog({
        defaultPath: payload.suggestedName,
        filters: [{ name: 'WAV', extensions: ['wav'] }],
      });
      if (result.canceled || !result.filePath) {
        return { saved: false };
      }
      const buf = Buffer.from(payload.dataBase64, 'base64');
      await writeFile(result.filePath, buf);
      const fileName = result.filePath.split(/[/\\]/).pop() ?? payload.suggestedName;
      return { saved: true, filePath: result.filePath, fileName };
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.renderPlaybackBuffer,
    async (_e, options?: RenderPlaybackBufferOptions) => {
      const { render, stub } = await session.renderPlaybackBuffer(options);
      const payload = renderResultToPcmPayload(render);
      return {
        sampleRate: payload.sampleRate,
        channels: payload.channels,
        frameLength: payload.frameLength,
        pcm: Buffer.from(payload.pcm),
        stub,
        engineAvailable: !session.renderEngine.isStubRender(),
      };
    },
  );

  ipcMain.handle(IPC_CHANNELS.getRenderEngineInfo, () => {
    const renderEngine = session.renderEngine;
    const stub = renderEngine.isStubRender();
    const mock =
      'isMockRender' in renderEngine && typeof renderEngine.isMockRender === 'function'
        ? renderEngine.isMockRender()
        : false;
    const statusMessage =
      'getEngineStatusMessage' in renderEngine &&
      typeof renderEngine.getEngineStatusMessage === 'function'
        ? renderEngine.getEngineStatusMessage()
        : stub
          ? 'WAV stub fallback.'
          : 'Native render engine.';
    const backend =
      'getNativeBackend' in renderEngine && typeof renderEngine.getNativeBackend === 'function'
        ? renderEngine.getNativeBackend()
        : mock
          ? 'mock-stdio'
          : stub
            ? 'wav-stub'
            : 'native-file';
    return {
      engineAvailable: !stub,
      stub,
      mock,
      backend,
      statusMessage,
      kind: renderEngine.kind,
    };
  });

  ipcMain.handle(IPC_CHANNELS.interopPickAndImport, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        {
          name: 'Import',
          extensions: ['reelinterop', 'interop', 'mid', 'midi', 'wav', 'aiff', 'aif', 'aifc', 'flac', 'json'],
        },
      ],
    });
    if (result.canceled || !result.filePaths[0]) {
      return { canceled: true as const };
    }
    const filePath = result.filePaths[0];
    const fileName = filePath.split(/[/\\]/).pop() ?? 'import';
    const data = await readFile(filePath);
    await session.importFileFromBytes(fileName, new Uint8Array(data), USER_ACTOR);
    return interopImportResponse(session, fileName);
  });

  ipcMain.handle(
    IPC_CHANNELS.interopImportBytes,
    async (_e, payload: { fileName: string; dataBase64: string }) => {
      const data = base64ToUint8Array(payload.dataBase64);
      await session.importFileFromBytes(payload.fileName, data, USER_ACTOR);
      return interopImportResponse(session, payload.fileName);
    },
  );

  ipcMain.handle(IPC_CHANNELS.interopImportPath, async (_e, payload: { filePath: string }) => {
    const fileName = payload.filePath.split(/[/\\]/).pop() ?? 'import';
    const data = await readFile(payload.filePath);
    await session.importFileFromBytes(fileName, new Uint8Array(data), USER_ACTOR);
    return interopImportResponse(session, fileName);
  });

  ipcMain.handle(
    IPC_CHANNELS.interopPickAndExport,
    async (_e, payload: { suggestedName: string }) => {
      const pick = await dialog.showSaveDialog({
        defaultPath: payload.suggestedName,
        filters: [{ name: 'Interop', extensions: ['reelinterop', 'json'] }],
      });
      if (pick.canceled || !pick.filePath) {
        return { canceled: true as const };
      }
      const fileName = pick.filePath.split(/[/\\]/).pop() ?? payload.suggestedName;
      const exported = session.exportInteropFile(fileName);
      await writeFile(pick.filePath, exported.data);
      return { saved: true, filePath: pick.filePath, fileName };
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.exportStems,
    (
      _e,
      options?: {
        format?: 'wav' | 'flac';
        bitDepth?: 16 | 24;
        tailSeconds?: number;
      },
    ) => session.exportStems(options),
  );

  ipcMain.handle(
    IPC_CHANNELS.exportMixdown,
    (
      _e,
      options?: {
        format?: 'wav' | 'flac';
        bitDepth?: 16 | 24;
        tailSeconds?: number;
      },
    ) => session.exportMixdownFile(options),
  );

  ipcMain.handle(
    IPC_CHANNELS.saveStemsBundle,
    async (
      _e,
      payload: { directoryName?: string; files: { fileName: string; dataBase64: string }[] },
    ) => {
      const pick = await dialog.showOpenDialog({
        title: 'Choose folder for stems',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (pick.canceled || !pick.filePaths[0]) {
        return { saved: false, written: [] };
      }
      const root = pick.filePaths[0];
      const folder =
        payload.directoryName?.trim()
          ? path.join(root, payload.directoryName.trim())
          : root;
      await mkdir(folder, { recursive: true });
      const written: string[] = [];
      for (const file of payload.files) {
        const dest = path.join(folder, file.fileName);
        await writeFile(dest, Buffer.from(file.dataBase64, 'base64'));
        written.push(dest);
      }
      return { saved: true, directory: folder, written };
    },
  );
}