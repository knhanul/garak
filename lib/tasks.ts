import { randomUUID } from 'node:crypto';
import { findAlerts, runAlerts } from './alerts.ts';
import { runAuto } from './ai.ts';
import { one, q } from './db.ts';
import { proposeAll } from './editions.ts';
import { env } from './env.ts';
import { loadKeys } from './keys.ts';
import { renewPush } from './push.ts';
import { beat } from './settings.ts';
import { syncShows } from './shows.ts';
import { nextRun, type When } from './time.ts';
import { makeDay } from './today.ts';
import { checkVideos, classify, collectAll, discover } from './videos.ts';
import { canWrite, expireStale, nextPacificMidnight, refreshAll, resumeDue, spent } from './youtube.ts';

/** 예약 작업. NAS를 쓰지 않는 일만 여기서 돈다. 음원 변환은 따로 도는 일꾼이 맡는다. */
export interface TaskRow { name: string; enabled: boolean; next_at: Date | null; lease_until: Date | null; last_run_at: Date | null; last_ok_at: Date | null; last_stats: Record<string, unknown> | null; last_error: string | null; fails: number; asked_by: string | null }
type Stats = Record<string, unknown>; type Task = { title: string; when: When; label: string; onFail: string; quiet?: boolean; run: () => Promise<Stats> };
const H = 3_600_000, M = 60_000;
export const TASKS: Record<string, Task> = {
  videos: { title: '새 영상 수집', when: { every: 3 * H }, label: '3시간마다', onFail: '마지막으로 읽은 자리부터 다시 읽습니다', run: async () => { const r = await collectAll(); if (!r.channels && r.failed.length) throw Object.assign(new Error(r.failed[0]), { reason: r.stopped ? 'budget' : undefined }); const c = r.found ? await classify() : null; return { ...r, ...(c ? { published: c.published, held: c.held } : {}) }; } },
  shows: { title: '전국 공연 확인', when: { at: '02:00' }, label: '매일 02시', onFail: '지금 일정을 그대로 두고 확인 시각을 보여 줍니다', run: syncShows },
  check: { title: '영상과 목록 점검', when: { at: '03:00' }, label: '매일 03시', onFail: '없어진 것이 확실해질 때까지 지우지 않습니다', run: async () => { const v = await checkVideos(), l = env.youtubeApiKey ? await refreshAll() : null, e = l ? l.expired : (await expireStale()).length; if (v.error && !v.checked && !l?.refreshed.length) throw new Error(v.error); return { ...v, lists: l?.refreshed.length ?? 0, ...(l?.failed.length ? { failed: l.failed.map(f => `${f.slug}: ${f.error}`) } : {}), expired: e }; } },
  music: { title: '국립국악원 음원 확인', when: { at: '04:00' }, label: '매일 04시', onFail: '이미 공개한 음원은 그대로입니다', run: async () => { await q('delete from sessions where expires_at<now()'); await q('delete from admin_links where expires_at<now()'); await q(`delete from task_runs where started_at<now()-interval '90 days'`); if (!env.gugakApiKey) return { skipped: '음원 API 키가 없어 공개 파일 목록만 씁니다. 관리 > 연결에서 등록할 수 있습니다' }; return await (await import('../worker/gugak-api.ts')).syncApi() as unknown as Stats; } },
  push: { title: '업로드 알림 갱신', when: { at: '04:30' }, label: '매일 04시 30분', onFail: '정기 수집이 대신합니다', quiet: true, run: renewPush },
  classify: { title: '후보 분류와 자동 게시', when: { at: '05:00' }, label: '매일 05시', onFail: '기본 규칙으로 분류합니다', run: async () => { const ai = await runAuto().catch(e => ({ error: (e as Error).message })); return { ...await classify(), ai }; } },
  today: { title: '오늘의 가락', when: { at: '06:00' }, label: '매일 06시', onFail: '이미 공개한 영상에서 고릅니다', run: async () => { const d = await makeDay(); if (!d.items.length) throw new Error('고를 수 있는 공개 영상이 없습니다'); return { picked: d.items.length, mode: d.mode, made: d.made }; } },
  lists: { title: '편성 목록 변경안', when: { at: '07:00', dow: 1 }, label: '월요일 07시', onFail: '지금 목록을 그대로 둡니다', run: proposeAll },
  discover: { title: '새 채널 찾기', when: { at: '07:00', dow: 3 }, label: '수요일 07시', onFail: '사용량이 모자라면 다음 주에 잇습니다', run: async () => env.youtubeApiKey ? await discover() : { skipped: 'YOUTUBE_API_KEY가 없어 새 채널을 찾지 못합니다' } },
  sync: { title: '공식 목록 이어서 반영', when: { every: 5 * M }, label: '5분마다', onFail: '마지막으로 성공한 항목부터 잇습니다', quiet: true, run: async () => { if (!await canWrite()) return { skipped: '공식 채널이 연결되지 않음' }; await resumeDue(); return {}; } },
  alerts: { title: '이상 확인', when: { every: 10 * M }, label: '10분마다', onFail: '다음 확인에서 다시 봅니다', quiet: true, run: async () => await runAlerts(await findAlerts(await taskRows(), Object.fromEntries(Object.entries(TASKS).map(([k, t]) => [k, t.title])), late)) },
};
/** 오래 성공하지 못했는지. 사이 간격의 두 배에 한 시간을 더해 본다. */
export const late = (t: TaskRow) => { const w = TASKS[t.name]?.when, gap = !w ? 0 : 'every' in w ? w.every : w.dow === undefined ? 24 * H : 7 * 24 * H; return !!t.last_ok_at && Date.now() - t.last_ok_at.getTime() > 2 * gap + H; };
export const taskRows = () => q<TaskRow>('select name,enabled,next_at,lease_until,last_run_at,last_ok_at,last_stats,last_error,fails,asked_by from tasks order by name');
/** 처음 켜면 하루 안에 모든 작업이 한 번씩 돌게 한다. 이미 있는 예약은 건드리지 않는다. */
export async function ensureTasks() { let n = 0; for (const [k, t] of Object.entries(TASKS)) await q('insert into tasks(name,next_at) values($1,$2) on conflict do nothing', [k, 'every' in t.when || t.when.dow === undefined ? new Date(Date.now() + n++ * 20_000) : nextRun(t.when, new Date())]); }
export const askRun = (name: string, by: string) => q('update tasks set next_at=now(),asked_by=$2 where name=$1 and enabled returning name', [name, by]);
const LEASE = `interval '15 minutes'`;
/** 때가 된 작업 하나를 잡아 돈다. 두 곳에서 동시에 불러도 하나만 잡는다. 할 일이 없으면 null. */
export async function runNext(only?: string): Promise<{ name: string; state: 'ok' | 'failed'; stats?: Stats; error?: string } | null> {
  await loadKeys();
  const id = randomUUID(), t = await one(`update tasks set lease_until=now()+${LEASE},lease_id=$1 where name=(select name from tasks where enabled and next_at<=now() and (lease_until is null or lease_until<now()) and name=any($2) order by next_at limit 1 for update skip locked) returning *`, [id, only ? [only] : Object.keys(TASKS)]); if (!t) return null;
  await q(`update task_runs set state='lost',ended_at=now(),error='실행 중에 멈춰 다시 시작했습니다' where task=$1 and state='running'`, [t.name]); await q(`insert into task_runs(id,task,trigger,state) values($1,$2,$3,'running')`, [id, t.name, t.asked_by ?? '예약']);
  const def = TASKS[t.name], hold = setInterval(() => void q(`update tasks set lease_until=now()+${LEASE} where name=$1 and lease_id=$2`, [t.name, id]).catch(() => {}), 60_000);
  try { const stats = await def.run(); clearInterval(hold); await done(t.name, id, { ok: true, stats, next: nextRun(def.when, new Date()) }); return { name: t.name, state: 'ok', stats }; }
  catch (e) { clearInterval(hold); const fails = t.fails + 1, regular = nextRun(def.when, new Date()), soon = new Date(Date.now() + 5 * M * 3 ** (fails - 1)), next = spent(e) ? new Date(Math.max(nextPacificMidnight(new Date()).getTime(), 0)) : fails <= 3 && soon < regular ? soon : regular; await done(t.name, id, { ok: false, error: (e as Error).message.slice(0, 500), next }); return { name: t.name, state: 'failed', error: (e as Error).message }; }
}
async function done(name: string, id: string, r: { ok: boolean; stats?: Stats; error?: string; next: Date }) {
  // 잠금을 잃었으면(다른 곳에서 다시 잡았으면) 예약을 바꾸지 않는다.
  await q(`update tasks set lease_until=null,lease_id=null,asked_by=null,last_run_at=now(),next_at=$3,last_error=$4,fails=case when $5 then 0 else fails+1 end,last_ok_at=case when $5 then now() else last_ok_at end,last_stats=case when $5 then $6::jsonb else last_stats end where name=$1 and lease_id=$2`, [name, id, r.next, r.error ?? null, r.ok, r.stats ? JSON.stringify(r.stats) : null]);
  await q(`update task_runs set state=$2,stats=$3,error=$4,ended_at=now() where id=$1`, [id, r.ok ? 'ok' : 'failed', r.stats ? JSON.stringify(r.stats) : null, r.error ?? null]);
  if (TASKS[name]?.quiet && r.ok) await q(`delete from task_runs where task=$1 and state='ok' and id<>$2`, [name, id]);
}
export async function tick(max = 20) { await beat(); const out: NonNullable<Awaited<ReturnType<typeof runNext>>>[] = []; for (let n = 0; n < max; n++) { const r = await runNext(); if (!r) break; out.push(r); } return out; }
