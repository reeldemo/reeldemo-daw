import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'packages/core/vitest.config.ts',
  'packages/commands/vitest.config.ts',
  'packages/mcp/vitest.config.ts',
  'packages/app/vitest.config.ts',
]);