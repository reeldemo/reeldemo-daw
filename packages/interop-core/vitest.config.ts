import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'interop-core',
    environment: 'node',
  },
});