import path from 'node:path';
import { defineConfig } from 'vitest/config';
export default defineConfig({ resolve: { alias: { '@': path.resolve('.') } }, test: { projects: [
  { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
  { extends: true, test: { name: 'integration', include: ['tests/integration/**/*.test.ts'], fileParallelism: false, testTimeout: 30_000, hookTimeout: 60_000, setupFiles: ['tests/helpers/env.ts'] } } ] } });
