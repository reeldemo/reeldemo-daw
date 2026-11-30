import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  decodeMessage,
  encodeRenderRequest,
  MessageType,
  type RenderRequest,
} from '@reeldemo/engine-protocol';

import type { NativeEngineConfig } from './config.js';
import { resolveEngineWorkingDirectory } from './config.js';
import { describeEngineExitCode, EngineFileRenderError } from './errors.js';

export type FileRenderPcm = {
  sampleRate: number;
  channels: number;
  pcm16: Int16Array;
};

const FILE_RENDER_CHANNELS = 2;

function rawPcmFromBuffer(output: Buffer, request: RenderRequest): FileRenderPcm {
  const expectedBytes = request.lengthSamples * FILE_RENDER_CHANNELS * 2;
  if (output.byteLength !== expectedBytes) {
    throw new EngineFileRenderError(
      `engine raw PCM size ${output.byteLength} != expected ${expectedBytes}`,
      'malformed_output',
    );
  }
  const pcm16 = new Int16Array(
    output.buffer,
    output.byteOffset,
    output.byteLength / 2,
  );
  if (pcm16.length === 0) {
    throw new EngineFileRenderError('PCM contains no samples', 'empty_output');
  }
  return { sampleRate: request.sampleRate, channels: FILE_RENDER_CHANNELS, pcm16 };
}

function pcmFromEngineOutput(output: Buffer, request: RenderRequest): FileRenderPcm {
  if (
    output.byteLength >= 44 &&
    output.toString('ascii', 0, 4) === 'RIFF' &&
    output.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return wavPcmFromBuffer(output);
  }
  return rawPcmFromBuffer(output, request);
}

function wavPcmFromBuffer(wav: Buffer): FileRenderPcm {
  if (wav.byteLength < 44) {
    throw new EngineFileRenderError('WAV output shorter than 44-byte header', 'malformed_output');
  }
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new EngineFileRenderError('output is not a RIFF/WAVE file', 'malformed_output');
  }
  const sampleRate = wav.readUInt32LE(24);
  const channels = wav.readUInt16LE(22);
  const bitsPerSample = wav.readUInt16LE(34);
  if (bitsPerSample !== 16) {
    throw new EngineFileRenderError(`expected 16-bit PCM, got ${bitsPerSample}`, 'malformed_output');
  }
  const pcm16 = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.byteLength - 44) / 2);
  if (pcm16.length === 0) {
    throw new EngineFileRenderError('WAV contains no PCM samples', 'empty_output');
  }
  return { sampleRate, channels, pcm16 };
}

function tryDecodeErrorFrame(bytes: Buffer): { engineError?: { code: number; message: string } } {
  try {
    const message = decodeMessage(new Uint8Array(bytes));
    if (message.type === MessageType.Error) {
      return { engineError: message.error };
    }
  } catch {
    /* not a protocol frame */
  }
  return {};
}

async function runBinaryRender(
  binaryPath: string,
  engineDir: string,
  requestPath: string,
  outputPath: string,
  timeoutMs: number,
): Promise<{ exitCode: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, ['--render-file', requestPath, outputPath], {
      cwd: engineDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new EngineFileRenderError(`file render timed out after ${timeoutMs}ms`, 'timeout'));
    }, timeoutMs);
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(
        new EngineFileRenderError(`failed to spawn engine: ${String(error)}`, 'spawn_failed', {
          cause: error,
        }),
      );
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, stderr });
    });
  });
}

export async function renderRequestViaFileMode(
  binaryPath: string,
  config: NativeEngineConfig,
  request: RenderRequest,
): Promise<FileRenderPcm> {
  await access(binaryPath, fsConstants.X_OK).catch(() => {
    throw new EngineFileRenderError(`engine binary not executable: ${binaryPath}`, 'binary_missing');
  });
  const engineDir = resolveEngineWorkingDirectory(binaryPath, config);
  await access(engineDir, fsConstants.R_OK).catch(() => {
    throw new EngineFileRenderError(`engine working directory not readable: ${engineDir}`, 'spawn_failed');
  });

  const workDir = await mkdtemp(join(tmpdir(), 'reeldemo-engine-file-'));
  const requestPath = join(workDir, 'request.bin');
  const outputPath = join(workDir, 'render.wav');
  try {
    await writeFile(requestPath, encodeRenderRequest(request));
    const { exitCode, stderr } = await runBinaryRender(
      binaryPath,
      engineDir,
      requestPath,
      outputPath,
      config.renderTimeoutMs,
    );
    let output: Buffer;
    try {
      output = await readFile(outputPath);
    } catch {
      output = Buffer.alloc(0);
    }

    if (exitCode !== 0) {
      const { engineError } = tryDecodeErrorFrame(output);
      const hint = exitCode != null ? describeEngineExitCode(exitCode) : 'engine failed';
      const detail = engineError?.message?.trim() || stderr.trim() || hint;
      throw new EngineFileRenderError(detail, engineError ? 'error_frame' : 'process_exit', {
        exitCode,
        engineError,
      });
    }

    if (output.byteLength === 0) {
      throw new EngineFileRenderError('engine wrote no output on success', 'empty_output', {
        exitCode: 0,
      });
    }

  try {
      return pcmFromEngineOutput(output, request);
    } catch (error) {
      if (error instanceof EngineFileRenderError) throw error;
      throw new EngineFileRenderError(String(error), 'malformed_output', { exitCode: 0 });
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}