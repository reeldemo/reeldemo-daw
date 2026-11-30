import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  addClip,
  addMarker,
  addTempoEvent,
  addTrack,
  createEmptyProject,
  defaultTrackFields,
  writeNotes,
} from '@reeldemo/core';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { exportDawproject } from './export-dawproject.js';
import { validateXmlAgainstXsdIfAvailable } from './validate-xsd.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, '..', 'fixtures', 'dawproject-spec');
const PROJECT_XSD = join(fixtureDir, 'Project.xsd');
const METADATA_XSD = join(fixtureDir, 'MetaData.xsd');

function fixtureProject() {
  const project = createEmptyProject('Interop Demo');
  project.tempo = 128;
  project.timeSignature = { numerator: 4, denominator: 4 };

  const drums = addTrack(project, {
    id: 'trk-drums',
    name: 'Drums',
    color: '#4488aa',
    muted: false,
    solo: false,
    volume: 0.85,
    ...defaultTrackFields('Drums', 'drums'),
  });

  const bass = addTrack(project, {
    id: 'trk-bass',
    name: 'Bass',
    color: '#aa8844',
    muted: false,
    solo: false,
    volume: 0.75,
    ...defaultTrackFields('Bass', 'bass'),
  });

  addClip(project, {
    id: 'clp-drums',
    name: 'Beat',
    kind: 'midi',
    trackId: drums.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [],
  });

  writeNotes(project, 'clp-drums', [
    { id: 'n1', pitch: 36, startBeat: 0, durationBeats: 0.5, velocity: 110 },
    { id: 'n2', pitch: 42, startBeat: 1, durationBeats: 0.5, velocity: 95 },
  ]);

  addClip(project, {
    id: 'clp-bass',
    name: 'Bassline',
    kind: 'midi',
    trackId: bass.id,
    startBeat: 0,
    lengthBeats: 8,
    notes: [],
  });

  writeNotes(project, 'clp-bass', [
    { id: 'n3', pitch: 40, startBeat: 0, durationBeats: 2, velocity: 100 },
    { id: 'n4', pitch: 43, startBeat: 2, durationBeats: 2, velocity: 90 },
  ]);

  return project;
}

describe('exportDawproject', () => {
  it('produces a ZIP with project.xml and metadata.xml that validate against official XSD', async () => {
    const result = await exportDawproject({ project: fixtureProject() });

    expect(result.bytes.byteLength).toBeGreaterThan(200);
    await validateXmlAgainstXsdIfAvailable(result.projectXml, PROJECT_XSD);
    await validateXmlAgainstXsdIfAvailable(result.metadataXml, METADATA_XSD);

    const files = unzipSync(result.bytes);
    expect(files['project.xml']).toBeTruthy();
    expect(files['metadata.xml']).toBeTruthy();

    const xmlText = new TextDecoder().decode(files['project.xml']);
    expect(xmlText).toContain('Reeldemo Drums');
    expect(xmlText).toContain('<Note ');
    expect(result.report.mapped.some((m) => m.includes('DAWproject'))).toBe(true);
  });

  it('exports tempo map, markers, and multiple tempo automation points', async () => {
    const project = fixtureProject();
    addTempoEvent(project, { positionBeat: 16, bpm: 140 });
    addMarker(project, { name: 'Drop', positionBeat: 8 });

    const result = await exportDawproject({ project });
    await validateXmlAgainstXsdIfAvailable(result.projectXml, PROJECT_XSD);
    expect(result.projectXml).toContain('value="140"');
    expect(result.projectXml).toContain('name="Drop"');
  });

  it('embeds audio when a resolver is provided', async () => {
    const project = fixtureProject();
    const wavPath = join(fixtureDir, 'white-glasses.wav');
    const wavBytes = readFileSync(wavPath);

    const bass = project.tracks.find((t) => t.name === 'Bass');
    expect(bass).toBeTruthy();

    addClip(project, {
      id: 'clp-audio',
      name: 'Sample',
      kind: 'audio',
      trackId: bass!.id,
      startBeat: 8,
      lengthBeats: 4,
      sourcePath: wavPath,
      offsetSamples: 0,
      lengthSamples: 44100 * 2,
      gain: 1,
    });

    const result = await exportDawproject({
      project,
      resolveAudioFile: async (sourcePath) => {
        if (sourcePath !== wavPath) return null;
        return {
          zipPath: 'media/white-glasses.wav',
          bytes: wavBytes,
          sampleRate: 44100,
          channels: 2,
          durationSeconds: 3.097,
        };
      },
    });

    await validateXmlAgainstXsdIfAvailable(result.projectXml, PROJECT_XSD);
    const files = unzipSync(result.bytes);
    expect(files['media/white-glasses.wav']).toBeTruthy();
    expect(result.report.mapped.some((m) => m.startsWith('embedded audio'))).toBe(true);
  });
});