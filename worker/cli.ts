import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { pool, q } from '../lib/db.ts';
import { env } from '../lib/env.ts';
import { migrate } from './migrate.ts';
import { importList, ingestFolder, ingestPackage, log, regrade, runJobs } from './ingest.ts';
import { fileSource, httpSource } from './zip.ts';
import { sha256 } from './files.ts';

const [cmd, ...rest] = process.argv.slice(2);
const { values: o, positionals: p } = parseArgs({ args: rest, allowPositionals: true, options: { only: { type: 'string' }, limit: { type: 'string' }, 'labels-only': { type: 'boolean' }, concurrency: { type: 'string' }, by: { type: 'string', default: '운영자' } } });
const actions: Record<string, [string, () => Promise<unknown>]> = {
  migrate: ['DB 마이그레이션 적용', () => migrate()],
  seed: ['악기·표현·글·목록 기본 편집 자료 반영', async () => (await import('./seed.ts')).seed()],
  list: ['<목록 CSV> 전체 메타데이터와 이용조건 반영', () => importList(p[0], o.by)],
  package: ['<ZIP 경로|https 주소> [--only 목록파일] [--limit N] [--labels-only]', async () => {
    const src = /^https:/.test(p[0]) ? await httpSource(p[0]) : await fileSource(p[0]);
    const set = o.only ? new Set((await fs.readFile(o.only, 'utf8')).split(/\s+/).filter(Boolean)) : null;
    try { return await ingestPackage(src, { only: set ? n => set.has(n) : undefined, limit: o.limit ? Number(o.limit) : undefined, labelsOnly: o['labels-only'], concurrency: Number(o.concurrency ?? 1), onProgress: n => { if (n % 100 === 0) log(`${n}건`); } }); }
    finally { await src.close?.(); }
  }],
  folder: ['<폴더> 운영자가 올린 manifest.csv·JSON·WAV 반입', () => ingestFolder(path.resolve(p[0]), o.by!)],
  jobs: ['변환 대기열 처리', () => runJobs(o.concurrency ? Number(o.concurrency) : undefined, o.limit ? Number(o.limit) : undefined)],
  regrade: ['저장된 음높이 요약과 구간 또렷함 다시 계산', () => regrade()],
  publish: ['이용조건이 확인되고 재생 준비가 끝난 음원을 공개', async () => {
    const r = await q(`update audio a set publish_state='published',updated_at=now() from rights r where r.id=a.right_id and a.publish_state='held' and a.media_state='ready' and r.allow_play and r.checked_at is not null and a.instrument_slug is not null returning a.audio_no`);
    await q(`insert into audit_log(actor,action,target,detail) values($1,'publish-verified','audio',$2)`, [o.by, { count: r.length }]); return { published: r.length };
  }],
  'sync-api': ['공식 음원 API 증분 수집 (GUGAK_API_KEY 필요)', async () => (await import('./gugak-api.ts')).syncApi()],
  youtube: ['공개 재생목록 정보 갱신 (YOUTUBE_API_KEY 필요)', async () => (await import('../lib/youtube.ts')).refreshAll()],
  videos: ['공식 채널의 새 영상을 후보로 모으고, 공개한 영상이 아직 열리는지 확인', async () => { const v = await import('../lib/videos.ts'); return { channels: await v.collectAll(), ...await v.checkVideos() }; }],
  'admin-link': ['관리자 1회용 로그인 주소 발급 (서버 셸 권한 필요)', async () => {
    const t = randomBytes(32).toString('base64url'); await q(`insert into admin_links(token_hash,expires_at) values($1,now()+interval '10 minutes')`, [sha256(Buffer.from(t))]);
    return `${env.siteUrl}/auth/admin-link?token=${t}`;
  }],
  task: ['<이름> 예약 작업 하나를 지금 실행. 이름이 없으면 목록', async () => { const t = await import('../lib/tasks.ts'); await t.ensureTasks(); if (!p[0]) return Object.entries(t.TASKS).map(([k, x]) => `${k.padEnd(10)}${x.label.padEnd(12)}${x.title}`).join('\n'); if (!(await t.askRun(p[0], o.by!)).length) throw new Error('없거나 꺼 둔 작업입니다'); return await t.runNext(p[0]) ?? '다른 곳에서 이미 실행하고 있습니다'; }],
  scheduler: ['예약 작업을 계속 실행 (NAS를 쓰지 않음)', async () => {
    const t = await import('../lib/tasks.ts'); let stop = false; process.on('SIGTERM', () => { stop = true; }); await t.ensureTasks(); log('예약 실행기를 시작했습니다');
    while (!stop) { for (const r of await t.tick().catch(e => { log('예약', (e as Error).message); return []; })) if (!t.TASKS[r.name].quiet || r.state === 'failed') log(r.name, r.state, JSON.stringify(r.stats ?? r.error)); for (let n = 0; n < 15 && !stop; n++) await new Promise(f => setTimeout(f, 1000)); }
  }],
  daemon: ['음원 변환 대기열을 계속 처리 (NAS 쓰기 필요)', async () => {
    let stop = false; process.on('SIGTERM', () => { stop = true; });
    while (!stop) { await runJobs().catch(e => log('변환', (e as Error).message)); for (let n = 0; n < 15 && !stop; n++) await new Promise(r => setTimeout(r, 1000)); }
  }],
};
if (!cmd || !actions[cmd]) { console.log('사용법: npm run worker -- <명령>\n' + Object.entries(actions).map(([k, [d]]) => `  ${k.padEnd(12)}${d}`).join('\n')); process.exitCode = cmd ? 1 : 0; }
else try { const r = await actions[cmd][1]() as { failed?: unknown } | string | undefined;
  if (r && typeof r === 'object' && Array.isArray(r.failed) && r.failed.length > 10) r.failed = { count: r.failed.length, first: r.failed.slice(0, 10) };
  if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 2)); } catch (e) { console.error(`실패: ${(e as Error).message}`); process.exitCode = 1; }
await pool.end();
