import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import { E2E } from './env.ts';
/** 시험 DB를 새로 만들고 합성 음원을 반입한 뒤, 모의 서버와 운영 빌드를 띄운다. */
export default async function setup() {
  await fs.rm(E2E.DIR, { recursive: true, force: true }); Object.assign(process.env, E2E.ENV);
  const { resetDb, loadFixture } = await import('../helpers/fixture.ts'), { pool } = await import('../../lib/db.ts'); await resetDb(); await loadFixture(`${E2E.DIR}/in`); await fs.cp(E2E.ENV.NAS_ROOT, `${E2E.DIR}/nas-copy`, { recursive: true });
  const { startMock } = await import('../mock/server.ts'), mock = await startMock(E2E.MOCK); await pool.end(); void fs;
  const kids: ChildProcess[] = [spawn('node_modules/.bin/next', ['start', '-p', String(E2E.PORT)], { env: { ...process.env, ...E2E.ENV, NODE_ENV: 'production' }, stdio: ['ignore', 'ignore', 'inherit'] })];
  for (let i = 0; i < 60; i++) { if (await fetch(`${E2E.URL}/api/health`).then(r => r.ok).catch(() => false)) break; await new Promise(r => setTimeout(r, 250)); }
  return async () => { kids.forEach(k => k.kill()); await mock.close(); };
}
