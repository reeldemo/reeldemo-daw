import '@reeldemo/interop-core/init';

import { getInteropRegistry } from '@reeldemo/interop-core';

import { dawprojectExporter, dawprojectImporter } from './format.js';

const registry = getInteropRegistry();
registry.registerImporter(dawprojectImporter);
registry.registerExporter(dawprojectExporter);