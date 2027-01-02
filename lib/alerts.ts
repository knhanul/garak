import { one, q } from './db.ts';
import { env } from './env.ts';
import { settings } from './settings.ts';
import type { TaskRow } from './tasks.ts';
/** 살펴볼 일이 생기면 한 번, 풀리면 한 번만 적는다. 켜 두었을 때만 텔레그램으로 보낸다. */
export async function findAlerts(tasks: TaskRow[], names: Record<string, string>, late: (t: TaskRow) => boolean): Promise<Map<string, string>> {
  const m = new Map<string, string>(); for (const t of tasks) { if (!t.enabled) continue; if (t.fails >= 3) m.set(`task:${t.name}`, `${names[t.name] ?? t.name} 작업이 ${t.fails}번 거푸 실패했습니다. ${t.last_error ?? ''}`.trim()); else if (late(t)) m.set(`late:${t.name}`, `${names[t.name] ?? t.name} 작업이 오래 성공하지 못했습니다`); }
  const auth = await one(`select error from sync_runs where state='paused' and error like '%만료%' order by id desc limit 1`); if (auth) m.set('auth:youtube', auth.error);
  const old = (await one(`select count(*) n from videos where state='published' and checked_at<now()-interval '24 days'`))!.n; if (old > 0) m.set('stale:videos', `공개 영상 ${old}편이 30일 확인 기한에 가까워졌습니다`);
  const mute = (await one(`select string_agg(title,', ' order by title) t from channels where enabled and last_error is not null and coalesce(ok_at,created_at)<now()-interval '2 days'`))!.t; if (mute) m.set('mute:channels', `이틀 넘게 새 영상을 읽지 못한 채널이 있습니다: ${mute}`);
  const shows = (await one(`select count(*) n from performances where state='published' and status='scheduled' and dup_of is null and starts_at>now()`))!.n; if (!shows) m.set('empty:shows', '다가오는 공연이 한 건도 없습니다'); return m;
}
async function send(text: string) { const t = env.telegram; if (!t) return false; const r = await fetch(`${t.base}/bot${t.token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: t.chat, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(10_000) }).catch(() => null); return !!r?.ok; }
export async function runAlerts(now: Map<string, string>) {
  const on = (await settings()).alerts.on && !!env.telegram, r = { open: now.size, sent: 0, recovered: 0 };
  for (const [k, msg] of now) await q(`insert into alerts(key,message) values($1,$2) on conflict(key) do update set message=$2,opened_at=case when alerts.closed_at is null then alerts.opened_at else now() end,sent_at=case when alerts.closed_at is null then alerts.sent_at end,closed_sent_at=null,closed_at=null`, [k, msg]);
  await q('update alerts set closed_at=now() where closed_at is null and not (key=any($1))', [[...now.keys()]]); if (!on) return r;
  for (const a of await q(`select * from alerts where (closed_at is null and sent_at is null) or (closed_at is not null and sent_at is not null and closed_sent_at is null)`)) { const back = !!a.closed_at; if (!await send(`[누니 국악] ${back ? '해결됨: ' : ''}${a.message}\n${env.siteUrl}/admin`)) continue; await q(`update alerts set ${back ? 'closed_sent_at' : 'sent_at'}=now() where key=$1`, [a.key]); if (back) r.recovered++; else r.sent++; }
  return r;
}
