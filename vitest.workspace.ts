import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'packages/core/vitest.config.ts',
  'packages/music-theory/vitest.config.ts',
  'packages/ai-provider/vitest.config.ts',
  'packages/engine-protocol/vitest.config.ts',
  'packages/native-engine/vitest.config.ts',
  'packages/audio/vitest.config.ts',
  'packages/interop-core/vitest.config.ts',
  'packages/commands/vitest.config.ts',
  'packages/interop-dawproject/vitest.config.ts',
  'packages/python-engine/vitest.config.ts',
  'packages/interop-core/vitest.config.ts',
  'packages/interop-midi/vitest.config.ts',
  'packages/mcp/vitest.config.ts',
  'packages/interop-audio/vitest.config.ts',
  'packages/app/vitest.config.ts',
  'packages/interop-stems/vitest.config.ts',
  'packages/desktop/vitest.config.ts',
]);