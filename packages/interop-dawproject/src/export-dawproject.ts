import type { Project } from '@reeldemo/core';
import {
  createImportReport,
  projectToInterop,
  reportMapped,
  reportWarning,
  type ImportReport,
} from '@reeldemo/interop-core';
import type { InteropProject } from '@reeldemo/interop-core';

import { writeMetadataXml } from './write-metadata-xml.js';
import {
  audioClipEmbedKey,
  writeProjectXml,
  type AudioClipEmbedIndex,
} from './write-project-xml.js';
import { buildDawprojectZip, textEntry, type DawprojectZipEntry } from './zip-dawproject.js';

export interface ResolvedAudioFile {
  zipPath: string;
  bytes: Uint8Array;
  sampleRate: number;
  channels: number;
  durationSeconds: number;
}

export type AudioFileResolver = (sourcePath: string) => Promise<ResolvedAudioFile | null>;

export interface ExportDawprojectOptions {
  project: Project;
  resolveAudioFile?: AudioFileResolver;
  report?: ImportReport;
}

export interface ExportDawprojectFromInteropOptions {
  interop: InteropProject;
  projectTitle?: string;
  resolveAudioFile?: AudioFileResolver;
  report?: ImportReport;
  fileName?: string;
}

export interface ExportDawprojectResult {
  bytes: Uint8Array;
  report: ImportReport;
  projectXml: string;
  metadataXml: string;
}

function sanitizeFileBase(name: string): string {
  const trimmed = name.trim() || 'Untitled';
  return trimmed.replace(/[^\w.-]+/g, '_').replace(/^\.+/, '') || 'Untitled';
}

export async function exportDawprojectFromInterop(
  options: ExportDawprojectFromInteropOptions,
): Promise<ExportDawprojectResult> {
  const fileName = options.fileName ?? defaultDawprojectFilename(options.interop.name ?? 'Untitled');
  const report =
    options.report ?? createImportReport(fileName, 'dawproject');

  const audioEmbed: AudioClipEmbedIndex = new Map();
  const entries: DawprojectZipEntry[] = [];

  if (options.resolveAudioFile) {
    for (const track of options.interop.tracks) {
      for (const entry of track.clips) {
        if (entry.kind !== 'audio') continue;
        const clip = entry.clip;
        const resolved = await options.resolveAudioFile(clip.sourcePath);
        if (!resolved) {
          reportWarning(
            report,
            'audio',
            `Clip "${clip.name}": could not resolve "${clip.sourcePath}" for embedding`,
          );
          continue;
        }
        const key = audioClipEmbedKey(track.name, clip.name);
        audioEmbed.set(key, {
          embeddedPath: resolved.zipPath,
          sampleRate: resolved.sampleRate,
          channels: resolved.channels,
          durationSeconds: resolved.durationSeconds,
        });
        const existing = entries.find((e) => e.path === resolved.zipPath);
        if (!existing) {
          entries.push({ path: resolved.zipPath, data: resolved.bytes });
        }
        reportMapped(report, `embedded audio: ${resolved.zipPath}`);
      }
    }
  } else if (options.interop.tracks.some((t) => t.clips.some((c) => c.kind === 'audio'))) {
    reportWarning(
      report,
      'audio',
      'Audio clips exported with external file references only (no resolver provided)',
    );
  }

  const title = options.projectTitle ?? options.interop.name ?? 'Untitled';
  const projectXml = writeProjectXml(options.interop, audioEmbed);
  const metadataXml = writeMetadataXml(title);

  const zipEntries: DawprojectZipEntry[] = [
    textEntry('project.xml', projectXml),
    textEntry('metadata.xml', metadataXml),
    ...entries,
  ];

  const bytes = buildDawprojectZip(zipEntries);
  reportMapped(report, 'DAWproject ZIP');

  return { bytes, report, projectXml, metadataXml };
}

export async function exportDawproject(
  options: ExportDawprojectOptions,
): Promise<ExportDawprojectResult> {
  const interop = projectToInterop(options.project);
  const fileName = defaultDawprojectFilename(options.project.name);
  return exportDawprojectFromInterop({
    interop,
    projectTitle: options.project.name,
    resolveAudioFile: options.resolveAudioFile,
    report: options.report,
    fileName,
  });
}

export function defaultDawprojectFilename(projectName: string): string {
  return `${sanitizeFileBase(projectName)}.dawproject`;
}