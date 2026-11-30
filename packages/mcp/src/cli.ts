#!/usr/bin/env node
import { DawSession } from '@reeldemo/commands';

import { startMcpStdio } from './server.js';

startMcpStdio(new DawSession()).catch((error) => {
  console.error(error);
  process.exit(1);
});