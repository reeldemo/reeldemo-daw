import { reelInteropJsonExporter, reelInteropJsonImporter } from './formats/reel-interop-json.js';
import { projectToInterop } from './map-from-project.js';
import { createInteropRegistry, setInteropRegistry } from './registry.js';

export function initInteropRegistry(): void {
  const registry = createInteropRegistry({ projectToInterop });
  registry.registerImporter(reelInteropJsonImporter);
  registry.registerExporter(reelInteropJsonExporter);
  setInteropRegistry(registry);
}

initInteropRegistry();