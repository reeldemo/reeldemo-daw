import { useCallback, useEffect, useMemo, useState } from 'react';

import { WebAudioPreviewEngine } from '@reeldemo/audio';
import {
  buildAiDiffAudibleProject,
  expandDiffItemIndices,
  formatAppliedDiffActivityMessage,
  type ActivityEntry,
  type AiDiff,
  type BusConfig,
} from '@reeldemo/commands';
import { mixdownFilename, uint8ArrayToBase64, type Project } from '@reeldemo/core';

import { base64ToUint8Array } from '@reeldemo/core';

import { getDawBridge, type DawBridge } from '../bridge.js';
import type { StemsExportSettings } from '../components/StemsExportDialog.js';
import {
  downloadBinaryBlob,
  downloadBlob,
  downloadWavBlob,
  wavBytesFromExportData,
} from '../lib/mixdown-save.js';
import { useRenderedPlayback } from './useRenderedPlayback.js';
import { useWebPreviewPlayback } from './useWebPreviewPlayback.js';

export type ModeRung = 'sketch' | 'beat' | 'arrange' | 'produce';

export interface LicenseUi {
  trialEndsAt: string;
  canUseAiGeneration: boolean;
  canExport: boolean;
  trialDaysRemaining: number;
}

export interface AiProviderUi {
  configured: boolean;
  model?: string;
  showMinimaxCredit: boolean;
}

async function waitForJob(
  bridge: DawBridge,
  jobId: string,
  onProgress?: (message: string, progress?: number) => void,
): Promise<'completed' | 'failed' | 'cancelled'> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const job = await bridge.getJob(jobId);
    if (!job) return 'failed';
    if (job.message) onProgress?.(job.message, job.progress);
    if (job.status === 'completed') return 'completed';
    if (job.status === 'failed') return 'failed';
    if (job.status === 'cancelled') return 'cancelled';
    await new Promise((r) => setTimeout(r, 80));
  }
  return 'failed';
}

export function useDawSession() {
  const bridge = useMemo(() => getDawBridge(), []);
  const [project, setProject] = useState<Project | null>(null);
  const [pendingAiDiff, setPendingAiDiff] = useState<AiDiff | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [license, setLicense] = useState<LicenseUi | null>(null);
  const [config, setConfig] = useState<BusConfig | null>(null);
  const [status, setStatus] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [modeRung, setModeRung] = useState<ModeRung>('arrange');
  const [aiProvider, setAiProvider] = useState<AiProviderUi | null>(null);
  const [aiJobMessage, setAiJobMessage] = useState<string | undefined>();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [p, diff, act, lic, cfg, provider] = await Promise.all([
      bridge.getProject(),
      bridge.getPendingAiDiff(),
      bridge.getActivity(),
      bridge.getLicense(),
      bridge.getConfig(),
      bridge.getAiProviderInfo(),
    ]);
    setProject(p);
    setPendingAiDiff(diff);
    setActivity(act);
    setConfig(cfg);
    setAiProvider(provider);
    const ends = new Date(lic.trialEndsAt);
    const days = Math.max(0, Math.ceil((ends.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
    setLicense({
      trialEndsAt: lic.trialEndsAt,
      canUseAiGeneration: lic.canUseAiGeneration,
      canExport: lic.canExport,
      trialDaysRemaining: days,
    });
  }, [bridge]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const runAiGeneration = useCallback(
    async (prompt: string) => {
      if (!license?.canUseAiGeneration) {
        setStatus('AI generation is not available.');
        return;
      }

      const engineLabel = aiProvider?.configured
        ? `OpenAI-compatible · ${aiProvider.model}`
        : 'Offline demo';

      setStatus(
        aiProvider?.configured
          ? 'AI is composing editable clips…'
          : 'Offline demo — composing deterministic sketch…',
      );
      const jobStartedAt = Date.now();
      setAiJobMessage(`Generating… (${engineLabel}) · 0s`);

      const { jobId } = await bridge.runAiGeneration(prompt, {
        selectedClipId: undefined,
      });
      setActiveJobId(jobId);

      const outcome = await waitForJob(bridge, jobId, (message, progress) => {
        const elapsedSec = Math.floor((Date.now() - jobStartedAt) / 1000);
        const pct = progress !== undefined ? ` (${Math.round(progress * 100)}%)` : '';
        setAiJobMessage(`${message}${pct} · ${elapsedSec}s`);
      });

      await refresh();
      setActiveJobId(null);

      if (outcome === 'completed') {
        setStatus('Review AI Diff — Accept all, review each item, or discard.');
        setAiJobMessage('Sketch ready — staged as AI Diff.');
      } else if (outcome === 'cancelled') {
        setStatus('AI generation cancelled.');
        setAiJobMessage(undefined);
      } else {
        const job = await bridge.getJob(jobId);
        setStatus(job?.error ?? 'AI generation failed.');
        setAiJobMessage(undefined);
      }

    },
    [aiProvider?.configured, aiProvider?.model, bridge, license?.canUseAiGeneration, refresh],
  );

  const cancelActiveJob = useCallback(async () => {
    if (!activeJobId) return;
    await bridge.cancelJob(activeJobId);
    setStatus('Cancelling AI job…');
  }, [activeJobId, bridge]);

  const acceptAiDiff = useCallback(async () => {
    await bridge.acceptAiDiff();
    await refresh();
    setStatus('Accepted all AI Diff changes.');
  }, [bridge, refresh]);

  const applyAiDiffItems = useCallback(
    async (indices: number[]) => {
      const prior = pendingAiDiff;
      await bridge.applyAiDiffItems(indices);
      await refresh();
      if (prior) {
        const expanded = expandDiffItemIndices(prior, indices);
        const message = formatAppliedDiffActivityMessage(prior, expanded, indices);
        setStatus(message.charAt(0).toUpperCase() + message.slice(1));
      } else {
        setStatus(`Applied ${indices.length} AI Diff change(s).`);
      }
    },
    [bridge, pendingAiDiff, refresh],
  );

  const discardAiDiffItems = useCallback(
    async (indices: number[]) => {
      await bridge.discardAiDiffItems(indices);
      await refresh();
      setStatus(`Discarded ${indices.length} AI Diff change(s).`);
    },
    [bridge, refresh],
  );

  const rejectAiDiff = useCallback(async () => {
    await bridge.rejectAiDiff();
    await refresh();
    setStatus('Discarded AI proposal.');
  }, [bridge, refresh]);

  const dispatch = useCallback(
    async (cmd: Parameters<DawBridge['dispatch']>[0]) => {
      await bridge.dispatch(cmd);
      await refresh();
    },
    [bridge, refresh],
  );

  const setDirectApply = useCallback(
    async (enabled: boolean) => {
      await bridge.setAiApplyMode(enabled ? 'direct' : 'ai-diff');
      await refresh();
    },
    [bridge, refresh],
  );

  const nativePlayback = useRenderedPlayback(bridge, project, pendingAiDiff);
  const webPlayback = useWebPreviewPlayback(project);

  const importMidi = useCallback(
    async (payload: { dataBase64: string; fileName: string }) => {
      try {
        const result = await bridge.importMidiPreview(payload);
        await refresh();
        const warnSuffix =
          result.warnings > 0 ? ` (${result.warnings} warning${result.warnings === 1 ? '' : 's'})` : '';
        setStatus(`MIDI import staged as preview: ${result.reportSummary}${warnSuffix}`);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : 'MIDI import failed');
      }
    },
    [bridge, refresh],
  );

  const importMidiFromFile = useCallback(
    async (file: File) => {
      const { readFileAsBase64 } = await import('../lib/midi-io.js');
      const data = await readFileAsBase64(file);
      await importMidi(data);
    },
    [importMidi],
  );

  const pickAndImportMidi = useCallback(async () => {
    if (bridge.isElectron && bridge.pickMidiFile) {
      const picked = await bridge.pickMidiFile();
      if (!picked) return;
      await importMidi({ dataBase64: picked.dataBase64, fileName: picked.fileName });
      return;
    }
    return new Promise<void>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.mid,.midi,audio/midi';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve();
          return;
        }
        const { readFileAsBase64 } = await import('../lib/midi-io.js');
        const data = await readFileAsBase64(file);
        await importMidi(data);
        resolve();
      };
      input.click();
    });
  }, [bridge, importMidi]);

  const exportMidi = useCallback(async () => {
    if (!project) return;
    try {
      setExportStatus('Exporting MIDI…');
      const result = await bridge.exportMidi({ smfType: project.tracks.length <= 1 ? 0 : 1 });
      const fileName = `${project.name.replace(/[^\w.-]+/g, '_') || 'project'}.mid`;
      if (bridge.isElectron && bridge.saveMidiFile) {
        const saved = await bridge.saveMidiFile({ dataBase64: result.data, suggestedName: fileName });
        if (saved.saved && saved.fileName) {
          setExportStatus(`Saved MIDI: ${saved.fileName}`);
        } else {
          setExportStatus('MIDI export cancelled.');
        }
      } else {
        const { downloadMidiBlob } = await import('../lib/midi-io.js');
        downloadMidiBlob(result.data, fileName);
        setExportStatus(`Downloaded MIDI: ${fileName}`);
      }
    } catch (e) {
      setExportStatus(e instanceof Error ? e.message : 'MIDI export failed');
    }
  }, [bridge, project]);

  const exportDawproject = useCallback(async () => {
    if (!license?.canExport) {
      setExportStatus('Export is not available.');
      return;
    }
    if (!project) {
      setExportStatus('No project loaded.');
      return;
    }
    try {
      setExportStatus('Building DAWproject…');
      const result = await bridge.exportDawproject({ embedAudio: bridge.isElectron });
      await refresh();
      if (bridge.isElectron) {
        const saved = await bridge.saveDawproject({
          dataBase64: result.data,
          suggestedName: result.suggestedFilename,
        });
        if (saved.saved && saved.fileName) {
          setExportStatus(`Saved DAWproject: ${saved.fileName}`);
        } else {
          setExportStatus('DAWproject export cancelled.');
        }
      } else {
        const bytes = base64ToUint8Array(result.data);
        downloadBinaryBlob(bytes, result.suggestedFilename, 'application/zip');
        setExportStatus(`Downloaded: ${result.suggestedFilename}`);
      }
    } catch (e) {
      setExportStatus(e instanceof Error ? e.message : 'DAWproject export failed');
    }
  }, [bridge, license?.canExport, project, refresh]);

  const exportStems = useCallback(
    async (settings: StemsExportSettings) => {
      if (!license?.canExport) {
        setExportStatus('Export is not available.');
        return;
      }
      if (!project) {
        setExportStatus('No project loaded.');
        return;
      }
      try {
        setExportStatus('Rendering stems…');
        const result = await bridge.exportStems({
          format: settings.format,
          bitDepth: settings.bitDepth,
          tailSeconds: settings.tailSeconds,
          includeMidi: settings.includeMidi,
        });
        await refresh();
        const folderName = `${project.name} stems`;
        if (bridge.isElectron) {
          const saved = await bridge.saveStemsBundle({
            directoryName: folderName,
            files: result.files.map((f) => ({
              fileName: f.fileName,
              dataBase64: f.data,
            })),
          });
          if (saved.saved) {
            const skippedParts: string[] = [];
            if (result.skippedMutedTrackIds.length) {
              skippedParts.push(`${result.skippedMutedTrackIds.length} muted`);
            }
            if (result.skippedAudioTrackIds.length) {
              skippedParts.push(`${result.skippedAudioTrackIds.length} audio (L4)`);
            }
            const skippedNote = skippedParts.length ? ` (skipped ${skippedParts.join(', ')})` : '';
            setExportStatus(
              `Saved ${result.files.length} stem(s) to ${saved.directory ?? 'folder'}${skippedNote}`,
            );
          } else {
            setExportStatus('Stems export cancelled.');
          }
        } else {
          for (const file of result.files) {
            downloadBlob(wavBytesFromExportData(file.data), file.fileName, file.mimeType);
          }
          setExportStatus(`Downloaded ${result.files.length} stem file(s).`);
        }
      } catch (e) {
        setExportStatus(e instanceof Error ? e.message : 'Stems export failed');
      }
    },
    [bridge, license?.canExport, project, refresh],
  );

  const exportMixdown = useCallback(
    async (bitDepth: 16 | 24 = 16) => {
      if (!license?.canExport) {
        setExportStatus('Export is not available.');
        return;
      }
      if (!project) {
        setExportStatus('No project loaded.');
        return;
      }
      try {
        setExportStatus('Rendering WAV…');
        const result = await bridge.exportProject({ bitDepth });
        await refresh();
        const fileName =
          bitDepth === 16
            ? mixdownFilename(project.name)
            : mixdownFilename(project.name).replace(/\.wav$/i, `-24bit.wav`);
        if (bridge.isElectron) {
          const saved = await bridge.saveMixdown({
            dataBase64: result.data,
            suggestedName: fileName,
          });
          if (saved.saved && saved.fileName) {
            setExportStatus(`Saved mixdown: ${saved.fileName}`);
          } else {
            setExportStatus('Mixdown export cancelled.');
          }
        } else {
          const bytes = wavBytesFromExportData(result.data);
          downloadWavBlob(bytes, fileName);
          setExportStatus(`Downloaded mixdown: ${fileName}`);
        }
      } catch (e) {
        setExportStatus(e instanceof Error ? e.message : 'Export failed');
      }
    },
    [bridge, license?.canExport, project, refresh],
  );

  const playPreview = useCallback(async () => {
    if (bridge.isElectron) {
      await nativePlayback.play();
      setStatus('Playing rendered mix buffer.');
    } else {
      await webPlayback.play();
      setStatus('Playing Web Audio preview.');
    }
  }, [bridge.isElectron, nativePlayback, webPlayback]);

  const stopPreview = useCallback(async () => {
    if (bridge.isElectron) {
      await nativePlayback.stop();
    } else {
      await webPlayback.stop();
    }
    setStatus('Stopped.');
  }, [bridge.isElectron, nativePlayback, webPlayback]);

  const playAiDiffPreview = useCallback(
    async (includeExisting: boolean) => {
      if (!pendingAiDiff) return;
      if (bridge.isElectron) {
        await nativePlayback.playAiDiffPreview(includeExisting);
        setStatus(
          includeExisting
            ? 'Playing AI Diff preview with arrangement.'
            : 'Playing pending AI clips only.',
        );
      } else {
        const previewProject = buildAiDiffAudibleProject(pendingAiDiff, includeExisting);
        const engine = new WebAudioPreviewEngine();
        await engine.playProject(previewProject);
        setStatus(
          includeExisting
            ? 'Playing AI Diff preview with arrangement.'
            : 'Playing pending AI clips only.',
        );
      }
    },
    [bridge.isElectron, nativePlayback, pendingAiDiff],
  );

  const undoLast = useCallback(async () => {
    await bridge.undo();
    await refresh();
  }, [bridge, refresh]);

  const pickAndImportFile = useCallback(async () => {
    if (bridge.isElectron) {
      const result = await bridge.interopPickAndImport();
      if ('canceled' in result && result.canceled) return;
      await refresh();
      setStatus(
        `Import staged — ${'reportSummary' in result ? result.reportSummary : 'ok'}. Review AI Diff before Accept.`,
      );
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.reelinterop,.mid,.midi,.wav,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const buf = await file.arrayBuffer();
      const res = await bridge.interopImportBytes({
        fileName: file.name,
        dataBase64: uint8ArrayToBase64(new Uint8Array(buf)),
      });
      await refresh();
      setStatus(`Import staged — ${res.reportSummary}. Review AI Diff before Accept.`);
    };
    input.click();
  }, [bridge, refresh]);

  const importDroppedFiles = useCallback(
    async (files: FileList) => {
      const file = files[0];
      if (!file) return;
      const path = (file as File & { path?: string }).path;
      if (bridge.isElectron && path) {
        const res = await bridge.interopImportPath({ filePath: path });
        await refresh();
        setStatus(`Import staged — ${res.reportSummary}. Review AI Diff before Accept.`);
        return;
      }
      const buf = await file.arrayBuffer();
      const res = await bridge.interopImportBytes({
        fileName: file.name,
        dataBase64: uint8ArrayToBase64(new Uint8Array(buf)),
      });
      await refresh();
      setStatus(`Import staged — ${res.reportSummary}. Review AI Diff before Accept.`);
    },
    [bridge, refresh],
  );

  const engineLabel = aiProvider?.configured
    ? `OpenAI-compatible · ${aiProvider.model}`
    : 'Offline demo';

  return {
    bridge: bridge as DawBridge,
    project,
    pendingAiDiff,
    activity,
    license,
    config,
    aiProvider,
    aiJobMessage,
    engineLabel,
    status,
    setStatus,
    exportStatus,
    exportMixdown,
    exportMidi,
    pickAndImportMidi,
    importMidi,
    importMidiFromFile,
    exportDawproject,
    exportStems,
    modeRung,
    setModeRung,
    refresh,
    runAiGeneration,
    cancelActiveJob,
    activeJobId,
    acceptAiDiff,
    applyAiDiffItems,
    discardAiDiffItems,
    rejectAiDiff,
    dispatch,
    setDirectApply,
    playPreview,
    playAiDiffPreview,
    stopPreview,
    playback: bridge.isElectron ? nativePlayback : null,
    webPlaybackLabel: bridge.isElectron
      ? nativePlayback.enginePlaybackLabel
      : webPlayback.engineLabel,
    undoLast,
    pickAndImportFile,
    importDroppedFiles,
  };
}