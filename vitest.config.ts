import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/core',
      'packages/commands',
      'packages/mcp',
      'packages/python-engine',
    ],
  },
});