import '@reeldemo/interop-core/init';

import { getInteropRegistry } from '@reeldemo/interop-core';

import { dawprojectExporter } from './format.js';

getInteropRegistry().registerExporter(dawprojectExporter);