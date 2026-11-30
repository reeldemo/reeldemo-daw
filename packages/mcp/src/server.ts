import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { base64ToUint8Array, uint8ArrayToBase64, isMidiClip } from '@reeldemo/core';
import type { Command } from '@reeldemo/commands';
import { DawSession, isCommandName } from '@reeldemo/commands';

import { JOB_TOOLS, QUERY_TOOLS, listMcpToolDefs } from './tool-defs.js';

export function createMcpServer(session: DawSession): Server {
  const tools = [...listMcpToolDefs(), ...QUERY_TOOLS, ...JOB_TOOLS];
  const server = new Server(
    { name: 'reeldemo-daw', version: '0.0.1' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const agentId = typeof args.agent_id === 'string' ? args.agent_id : 'mcp-agent';

    if (name === 'read_notes') {
      const clipId = String(args.clipId);
      const clip = session.getProject().clips[clipId];
      if (!clip) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'clip_not_found' }) }],
          isError: true,
        };
      }
      if (!isMidiClip(clip)) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'not_a_midi_clip' }) }],
          isError: true,
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              clipId,
              notes: clip.notes,
            }),
          },
        ],
      };
    }

    if (name === 'generate') {
      const prompt = String(args.prompt ?? '');
      if (!prompt.trim()) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'prompt_required' }) }],
          isError: true,
        };
      }
      try {
        const start = session.runAiGeneration(
          prompt,
          {
            kind: 'agent',
            id: agentId,
            displayName: agentId,
          },
          {
            selectedTrackId: typeof args.selected_track_id === 'string' ? args.selected_track_id : undefined,
            selectedClipId: typeof args.selected_clip_id === 'string' ? args.selected_clip_id : undefined,
            selectionStartBeat:
              typeof args.selection_start_beat === 'number' ? args.selection_start_beat : undefined,
            selectionEndBeat:
              typeof args.selection_end_beat === 'number' ? args.selection_end_beat : undefined,
          },
        );
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                job_id: start.job.id,
                mode: start.mode,
                pendingAiDiff: session.getPendingAiDiff()?.id ?? null,
              }),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_job') {
      const job = session.getJob(String(args.job_id));
      return {
        content: [{ type: 'text', text: JSON.stringify(job ?? { error: 'not_found' }) }],
      };
    }
    if (name === 'cancel_job') {
      const job = session.cancelJob(String(args.job_id));
      return {
        content: [{ type: 'text', text: JSON.stringify(job ?? { error: 'not_found' }) }],
      };
    }

    if (!isCommandName(name)) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: 'unknown_tool' }) }],
        isError: true,
      };
    }

    const actor = {
      kind: 'agent' as const,
      id: agentId,
      displayName: agentId,
    };
    const cmd = {
      type: name,
      actor,
      payload: stripMetaArgs(args),
    } as unknown as Command;

    try {
      if (name === 'import_audio') {
        const fileName = String(args.fileName ?? 'import.wav');
        const fileDataBase64 = String(args.fileDataBase64 ?? '');
        if (!fileDataBase64) {
          return {
            content: [{ type: 'text', text: JSON.stringify({ error: 'fileDataBase64_required' }) }],
            isError: true,
          };
        }
        const fileBytes = base64ToUint8Array(fileDataBase64);
        const preview = await session.previewAudioImport({
          fileName,
          fileBytes,
          startBeat: typeof args.startBeat === 'number' ? args.startBeat : 0,
          trackId: typeof args.trackId === 'string' ? args.trackId : undefined,
          trackName: typeof args.trackName === 'string' ? args.trackName : undefined,
          clipName: typeof args.clipName === 'string' ? args.clipName : undefined,
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                pendingAiDiff: preview.pendingAiDiff.id,
                mediaRelativePath: preview.mediaRelativePath,
                report: preview.report,
              }),
            },
          ],
        };
      }
      if (name === 'export_project') {
        const result = await session.exportProject();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                format: result.format,
                byteLength: result.byteLength,
                stub: result.stub,
                message: result.message,
              }),
            },
          ],
        };
      }
      if (name === 'import_file') {
        const fileName = String(args.fileName ?? args.file_name ?? 'import');
        const dataB64 = String(args.data_base64 ?? '');
        const data = base64ToUint8Array(dataB64);
        await session.importFileFromBytes(fileName, data, actor);
        const pending = session.getPendingAiDiff();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                pendingAiDiff: pending?.id ?? null,
                importReport: pending?.importReport ?? null,
              }),
            },
          ],
        };
      }
      if (name === 'export_stems') {
        const result = await session.exportStems({
          format: args.format as 'wav' | 'flac' | undefined,
          bitDepth: args.bitDepth as 16 | 24 | undefined,
          tailSeconds: args.tailSeconds as number | undefined,
          includeMidi: args.includeMidi as boolean | undefined,
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                stemCount: result.files.length,
                stub: result.stub,
                sampleRate: result.sampleRate,
                frameLength: result.frameLength,
                skippedMutedTrackIds: result.skippedMutedTrackIds,
                skippedAudioTrackIds: result.skippedAudioTrackIds,
                skippedAudioTracks: result.skippedAudioTracks,
                fileNames: result.files.map((f) => f.fileName),
              }),
            },
          ],
        };
      }
      if (name === 'export_file') {
        const fileName = String(args.fileName ?? 'export.reelinterop');
        const result = session.exportInteropFile(fileName);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                fileName: result.fileName,
                byteLength: result.data.byteLength,
                data_base64: uint8ArrayToBase64(result.data),
                report: result.report,
              }),
            },
          ],
        };
      }
      if (name === 'import_midi') {
        const importCmd = cmd as Extract<Command, { type: 'import_midi' }>;
        const result = session.importMidiFromCommand(importCmd);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                pendingAiDiff: result.pendingAiDiff?.id ?? null,
                importReport: result.report,
              }),
            },
          ],
        };
      }
      if (name === 'export_midi') {
        const payload = cmd.payload as { trackIds?: string[]; smfType?: 0 | 1 };
        const result = session.exportMidi({
          trackIds: payload.trackIds,
          smfType: payload.smfType,
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                format: result.format,
                smfType: result.smfType,
                byteLength: result.byteLength,
                dataBase64: result.data,
              }),
            },
          ],
        };
      }
      if (name === 'export_dawproject') {
        const embedAudio = args.embedAudio === true;
        const result = await session.exportDawproject({ embedAudio });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                format: result.format,
                byteLength: result.byteLength,
                suggestedFilename: result.suggestedFilename,
                report: result.report,
              }),
            },
          ],
        };
      }
      if (name === 'export_mixdown') {
        const result = await session.exportMixdownFile({
          format: args.format as 'wav' | 'flac' | undefined,
          bitDepth: args.bitDepth as 16 | 24 | undefined,
          tailSeconds: args.tailSeconds as number | undefined,
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                format: result.format,
                fileName: result.fileName,
                byteLength: result.byteLength,
                stub: result.stub,
                sampleRate: result.sampleRate,
                bitDepth: result.bitDepth,
              }),
            },
          ],
        };
      }
      session.dispatchBatch([cmd]);
      const project = session.getProject();
      const pending = session.getPendingAiDiff();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              ok: true,
              projectName: project.name,
              trackCount: project.tracks.length,
              pendingAiDiff: pending?.id ?? null,
            }),
          },
        ],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
        isError: true,
      };
    }
  });

  return server;
}

function stripMetaArgs(args: Record<string, unknown>): Record<string, unknown> {
  const { agent_id: _agentId, ...rest } = args;
  void _agentId;
  return rest;
}

export async function startMcpStdio(session: DawSession): Promise<Server> {
  const server = createMcpServer(session);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  return server;
}