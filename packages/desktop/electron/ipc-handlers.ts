import { writeFile } from 'node:fs/promises';

import { renderResultToPcmPayload } from '@reeldemo/audio';
import type { Command } from '@reeldemo/commands';
import { DawSession } from '@reeldemo/commands';
import type { RenderPlaybackBufferOptions } from '@reeldemo/ipc';
import { IPC_CHANNELS } from '@reeldemo/ipc';
import { dialog, ipcMain } from 'electron';

const AI_ACTOR = {
  kind: 'ai' as const,
  id: 'reeldemo-ai',
  displayName: 'AI',
};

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
  ipcMain.handle(IPC_CHANNELS.acceptAiDiff, () => session.acceptAiDiff());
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

  ipcMain.handle(IPC_CHANNELS.getRenderEngineInfo, () => ({
    engineAvailable: !session.renderEngine.isStubRender(),
    stub: session.renderEngine.isStubRender(),
    kind: session.renderEngine.kind,
  }));
}