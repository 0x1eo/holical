import { defineConfig } from 'vitest/config';

const TEST_DB =
  process.env.TEST_DATABASE_URL ??
  'postgres://holical:holical@localhost:5432/holical_test';

// Applies to the main process (globalSetup); test.env below covers workers.
process.env.DATABASE_URL = TEST_DB;
process.env.NODE_ENV = 'test';

export default defineConfig({
  test: {
    globals: false,
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DB,
      SESSION_SECRET: 'test-secret',
    },
    globalSetup: ['./test/globalSetup.ts'],
  },
});
