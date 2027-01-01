import { defineConfig } from '@playwright/test';
import { E2E } from './tests/e2e/env.ts';
const m = (width: number, height: number) => ({ viewport: { width, height }, isMobile: true, hasTouch: true });
/** 상태를 바꾸는 관리 시험은 마지막에 따로 돈다. */
export default defineConfig({
  testDir: 'tests/e2e', globalSetup: './tests/e2e/setup.ts', outputDir: 'test-results', timeout: 30_000, workers: 4, fullyParallel: true, reporter: [['list']], use: { baseURL: E2E.URL, locale: 'ko-KR', trace: 'off', launchOptions: { args: ['--autoplay-policy=user-gesture-required'] } },
  projects: [{ name: 'phone', testMatch: 'user.spec.ts', use: m(390, 844) }, { name: 'pc', testMatch: 'user.spec.ts', use: { viewport: { width: 1440, height: 900 } } }, { name: 'layout', testMatch: 'layout.spec.ts' }, { name: 'account', testMatch: 'account.spec.ts', fullyParallel: false }, { name: 'admin', testMatch: 'admin.spec.ts', dependencies: ['phone', 'pc', 'layout', 'account'], fullyParallel: false, use: { viewport: { width: 1366, height: 900 } } }],
});
