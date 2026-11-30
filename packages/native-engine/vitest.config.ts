import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'native-engine',
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
  },
});