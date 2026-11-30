export { dawprojectExporter } from './format.js';
export { writeProjectXml, audioClipEmbedKey, type AudioClipEmbedIndex } from './write-project-xml.js';
export { writeMetadataXml } from './write-metadata-xml.js';
export {
  exportDawproject,
  exportDawprojectFromInterop,
  defaultDawprojectFilename,
  type ExportDawprojectOptions,
  type ExportDawprojectFromInteropOptions,
  type ExportDawprojectResult,
  type AudioFileResolver,
  type ResolvedAudioFile,
} from './export-dawproject.js';
export { buildDawprojectZip } from './zip-dawproject.js';
export { validateXmlAgainstXsd } from './validate-xsd.js';