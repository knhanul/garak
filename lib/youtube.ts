import { env } from './env.ts';
import { one, q, tx } from './db.ts';
import { isVideoId } from './format.ts';
import { loadKeys } from './keys.ts';
import { getSecret } from './seal.ts';
import { settings } from './settings.ts';
import { spend } from './usage.ts';

/** 공식 YouTube Data API v3만 쓴다. 화면을 긁어 오지 않고, 받은 정보는 30일 안에 다시 확인하거나 지운다. */
export class YouTubeError extends Error { reason: string; status: number; constructor(status: number, reason: string, message: string) { super(message); this.status = status; this.reason = reason; } }
const KO: Record<string, string> = { quotaExceeded: '오늘 쓸 수 있는 YouTube API 사용량을 넘었습니다', rateLimitExceeded: 'YouTube 요청이 잠시 제한됐습니다', playlistNotFound: '재생목록이 없거나 비공개입니다', playlistItemsNotAccessible: '재생목록을 볼 권한이 없습니다', forbidden: '이 작업의 권한이 없습니다', budget: '오늘 쓰기로 정한 YouTube API 예산을 다 썼습니다' };
/** 사용량이 바닥났는지. 다시 부르지 않고 다음 날로 미룬다. */
export const spent = (e: unknown) => ['quotaExceeded', 'dailyLimitExceeded', 'budget'].includes((e as YouTubeError)?.reason);
type Json = Record<string, unknown>;
export async function call<T>(path: string, params: Record<string, string>, o: { token?: string; method?: string; body?: Json } = {}): Promise<T> {
  await loadKeys(); const u = new URL(`${env.youtubeApiBase}/${path}`); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const h: Record<string, string> = o.token ? { Authorization: `Bearer ${o.token}` } : { 'X-goog-api-key': env.youtubeApiKey }; if (o.body) h['Content-Type'] = 'application/json';
  for (let n = 0; ; n++) {
    if (!await spend(path === 'search' ? 'search' : 'units', o.method ? 50 : 1)) throw new YouTubeError(0, 'budget', KO.budget);
    const r = await fetch(u, { method: o.method ?? 'GET', headers: h, body: o.body && JSON.stringify(o.body), signal: AbortSignal.timeout(15_000), cache: 'no-store' }).catch(e => e as Error);
    if (r instanceof Response && r.ok) return r.status === 204 ? undefined as T : await r.json() as T;
    // 쓰기는 반영됐는지 모르는 채로 되풀이하지 않는다. 읽기만 다시 시도한다.
    const retry = !o.method && n < 3 && (!(r instanceof Response) || r.status >= 500); if (retry) { await new Promise(f => setTimeout(f, 400 * 2 ** n)); continue; }
    if (!(r instanceof Response)) throw new YouTubeError(0, 'network', 'YouTube에 연결하지 못했습니다');
    const e = (await r.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null, reason = e?.error?.errors?.[0]?.reason ?? String(r.status);
    throw new YouTubeError(r.status, reason, KO[reason] ?? `YouTube 응답 오류 (${reason})`);
  }
}
export interface Item { id: string; snippet: { title: string; position: number; resourceId: { videoId: string }; videoOwnerChannelTitle?: string }; contentDetails?: { videoPublishedAt?: string } }
export async function allItems(playlistId: string, token?: string, max = 5000): Promise<Item[]> {
  const out: Item[] = []; let page: string | undefined;
  do { const r = await call<{ items: Item[]; nextPageToken?: string }>('playlistItems', { part: 'snippet', playlistId, maxResults: '50', ...(page ? { pageToken: page } : {}) }, { token }); out.push(...r.items); page = r.nextPageToken; } while (page && out.length < max);
  return out;
}
/** 채널 업로드 목록을 앞에서부터, 이미 본 자리를 만날 때까지만 읽는다. 목록 한 쪽에 1씩 쓴다. */
export async function newUploads(playlistId: string, seen: (i: Item) => boolean, maxPages: number): Promise<{ items: Item[]; reached: boolean }> {
  const items: Item[] = []; let page: string | undefined;
  for (let n = 0; n < maxPages; n++) { const r = await call<{ items: Item[]; nextPageToken?: string }>('playlistItems', { part: 'snippet,contentDetails', playlistId, maxResults: '50', ...(page ? { pageToken: page } : {}) }); for (const i of r.items) { if (seen(i)) return { items, reached: true }; items.push(i); } if (!r.nextPageToken) return { items, reached: true }; page = r.nextPageToken; }
  return { items, reached: false };
}
export const isoSec = (s: string) => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s); return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : null; };

/** 재생목록 하나의 공개 상태와 곡 정보를 새로 읽는다. 실패하면 마지막 정상 정보를 그대로 두고 이유만 적는다. */
export async function refreshPlaylist(slug: string) {
  const p = await one('select slug,youtube_id from playlists where slug=$1', [slug]); if (!p) throw new Error('등록하지 않은 목록입니다');
  if (!env.youtubeApiKey) throw new Error('YOUTUBE_API_KEY가 없어 확인하지 못했습니다');
  try {
    const head = (await call<{ items: { snippet: { title: string; channelTitle: string; channelId: string }; contentDetails: { itemCount: number } }[] }>('playlists', { part: 'snippet,contentDetails,status', id: p.youtube_id })).items[0];
    if (!head) throw new YouTubeError(404, 'playlistNotFound', KO.playlistNotFound);
    const items = await allItems(p.youtube_id), ids = [...new Set(items.map(i => i.snippet.resourceId.videoId))], info = new Map<string, { status: { privacyStatus: string; embeddable: boolean }; contentDetails: { duration: string; regionRestriction?: { blocked?: string[]; allowed?: string[] } } }>();
    for (let i = 0; i < ids.length; i += 50) for (const v of (await call<{ items: { id: string; status: { privacyStatus: string; embeddable: boolean }; contentDetails: { duration: string } }[] }>('videos', { part: 'status,contentDetails', id: ids.slice(i, i + 50).join(','), maxResults: '50' })).items) info.set(v.id, v);
    const state = (id: string, title: string) => { const v = info.get(id); if (!v) return title === 'Private video' ? 'private' : 'deleted'; if (v.status.privacyStatus === 'private') return 'private'; const r = v.contentDetails.regionRestriction; return r?.blocked?.includes('KR') || (r?.allowed && !r.allowed.includes('KR')) ? 'blocked' : 'ok'; };
    await tx(async c => {
      const keep = new Map((await c.query('select video_id,title_edit,note,featured,title from playlist_items where playlist_slug=$1', [slug])).rows.map(r => [r.video_id, r]));
      await c.query('delete from playlist_items where playlist_slug=$1', [slug]);
      for (const [n, i] of items.entries()) { const id = i.snippet.resourceId.videoId, v = info.get(id), k = keep.get(id), st = state(id, i.snippet.title);
        await c.query(`insert into playlist_items(playlist_slug,position,video_id,youtube_item_id,title,title_edit,channel_title,duration_sec,availability,embeddable,note,featured,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now())`,
          [slug, n, id, i.id, st === 'ok' ? i.snippet.title : k?.title || i.snippet.title, k?.title_edit ?? null, i.snippet.videoOwnerChannelTitle ?? null, v ? isoSec(v.contentDetails.duration) : null, st, v?.status.embeddable ?? false, k?.note ?? null, k?.featured ?? false]); }
      await c.query(`update playlists set source_title=$2,channel_title=$3,channel_url=$4,item_count=$5,checked_at=now(),verify_method='YouTube Data API v3',last_error=null,updated_at=now() where slug=$1`, [slug, head.snippet.title, head.snippet.channelTitle, `https://www.youtube.com/channel/${head.snippet.channelId}`, items.length]);
    });
    return { slug, items: items.length, unavailable: items.filter(i => state(i.snippet.resourceId.videoId, i.snippet.title) !== 'ok').length };
  } catch (e) { await q('update playlists set last_error=$2,updated_at=now() where slug=$1', [slug, (e as Error).message]); throw e; }
}
/** 30일 넘게 다시 확인하지 못한 외부 정보는 지운다. 운영자가 쓴 제목과 메모, 목록 주소는 남긴다. */
export const expireStale = () => q(`update playlist_items set title='',channel_title=null,duration_sec=null,availability='unknown',embeddable=null,checked_at=null where checked_at<now()-interval '30 days' returning video_id`).then(async r => {
  await q(`update videos set title='',channel_title=null,duration_sec=null,availability='unknown',checked_at=null where state in('candidate','excluded','withdrawn') and checked_at<now()-interval '30 days'`);
  await q(`delete from video_refs where used_at<now()-interval '90 days'`); await q(`update video_refs set title=null,channel_title=null,duration_sec=null,availability='unknown',checked_at=null where checked_at<now()-interval '30 days'`); return r;
});
export async function refreshAll() {
  const r = { refreshed: [] as unknown[], failed: [] as { slug: string; error: string }[], expired: 0 };
  for (const p of await q(`select slug from playlists where state<>'withdrawn' order by checked_at nulls first`)) try { r.refreshed.push(await refreshPlaylist(p.slug)); } catch (e) { r.failed.push({ slug: p.slug, error: (e as Error).message }); if (spent(e) || !env.youtubeApiKey) break; }
  r.expired = (await expireStale()).length; return r;
}

/* ── 누니 국악이 관리하는 채널의 목록을 편집 순서에 맞추는 동기화 ── */
export type Op = { op: 'delete'; itemId: string; videoId: string } | { op: 'move'; itemId: string; videoId: string; to: number } | { op: 'insert'; videoId: string; to: number };
type Cell = { id: string | null; v: string };
/** 지금 목록을 원하는 순서로 바꾸는 최소에 가까운 작업 목록. */
export function planOps(before: { id: string; v: string }[], want: string[]): Op[] {
  const ops: Op[] = [], cur: Cell[] = [], left = new Map<string, number>(); for (const v of want) left.set(v, (left.get(v) ?? 0) + 1);
  for (const c of before) { const n = left.get(c.v) ?? 0; if (n > 0) { left.set(c.v, n - 1); cur.push(c); } else ops.push({ op: 'delete', itemId: c.id, videoId: c.v }); }
  want.forEach((v, i) => { if (cur[i]?.v === v) return; const j = cur.findIndex((c, k) => k > i && c.v === v); if (j > 0) { const [c] = cur.splice(j, 1); cur.splice(i, 0, c); ops.push({ op: 'move', itemId: c.id!, videoId: v, to: i }); } else { cur.splice(i, 0, { id: null, v }); ops.push({ op: 'insert', videoId: v, to: i }); } });
  return ops;
}
export function applyOps(before: string[], ops: Op[], ids?: string[]): string[] {
  const cur = before.map((v, i) => ({ v, id: ids?.[i] ?? null as string | null }));
  for (const o of ops) { if (o.op === 'insert') { cur.splice(o.to, 0, { v: o.videoId, id: null }); continue; } const j = cur.findIndex(c => c.id ? c.id === o.itemId : c.v === o.videoId); if (j < 0) continue; const [c] = cur.splice(j, 1); if (o.op === 'move') cur.splice(o.to, 0, c); }
  return cur.map(c => c.v);
}
export const canWrite = async () => (await loadKeys(), !!env.youtubeOAuth || (!!env.youtubeOAuthClient && !!(await one(`select 1 from secrets where name='youtube'`))));
export async function token(): Promise<string> {
  await loadKeys(); const c = env.youtubeOAuthClient, refresh = env.youtubeOAuth?.refresh ?? (c ? await getSecret('youtube') : null), o = c && refresh ? { ...c, refresh } : null; if (!o) throw new YouTubeError(0, 'auth', '관리 채널이 연결되지 않았습니다. 관리 > YouTube에서 연결해 주세요');
  const r = await fetch(env.youtubeTokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: o.refresh, client_id: o.id, client_secret: o.secret }), signal: AbortSignal.timeout(10_000), cache: 'no-store' });
  if (!r.ok) throw new YouTubeError(r.status, 'auth', '관리 채널 연결이 만료됐습니다. 다시 연결해 주세요'); return (await r.json() as { access_token: string }).access_token;
}
/** 연결된 계정의 채널. 정해 둔 공식 채널과 다르면 여기서 멈춘다. */
export async function myChannel(t: string): Promise<string> {
  const mine = (await call<{ items: { id: string }[] }>('channels', { part: 'id', mine: 'true' }, { token: t })).items?.[0]?.id; if (!mine) throw new YouTubeError(404, 'auth', '연결한 계정에 YouTube 채널이 없습니다');
  if (env.youtubeChannelId && mine !== env.youtubeChannelId) throw new YouTubeError(0, 'auth', '연결한 계정의 채널이 누니 국악 공식 채널과 다릅니다. 쓰지 않고 멈췄습니다'); return mine;
}
/** 새 공식 목록은 언제나 비공개로 만든다. 답을 못 받고 끊겼을 수 있으니, 만들기 전에 표시가 같은 목록이 이미 있는지 먼저 본다. */
export async function createList(mark: string, title: string, description: string): Promise<{ id: string; found: boolean }> {
  const t = await token(); await myChannel(t); const tag = `[${mark}]`; let page: string | undefined;
  do { const r = await call<{ items: { id: string; snippet: { description?: string } }[]; nextPageToken?: string }>('playlists', { part: 'snippet', mine: 'true', maxResults: '50', ...(page ? { pageToken: page } : {}) }, { token: t }), x = r.items.find(i => i.snippet.description?.includes(tag)); if (x) return { id: x.id, found: true }; page = r.nextPageToken; } while (page);
  return { id: (await call<{ id: string }>('playlists', { part: 'snippet,status' }, { token: t, method: 'POST', body: { snippet: { title, description: `${description}\n${tag}`.trim(), defaultLanguage: 'ko' }, status: { privacyStatus: 'private' } } })).id, found: false };
}
/** 공개 범위만 바꾼다. 제목과 설명은 지금 값을 그대로 다시 보낸다. */
export async function setListPrivacy(youtubeId: string, to: 'public' | 'unlisted' | 'private') {
  const t = await token(), mine = await myChannel(t), l = (await call<{ items: { snippet: { title: string; description?: string; channelId: string } }[] }>('playlists', { part: 'snippet,status', id: youtubeId }, { token: t })).items[0]; if (!l) throw new YouTubeError(404, 'playlistNotFound', KO.playlistNotFound); if (l.snippet.channelId !== mine) throw new Error('연결한 채널의 목록이 아닙니다');
  await call('playlists', { part: 'snippet,status' }, { token: t, method: 'PUT', body: { id: youtubeId, snippet: { title: l.snippet.title, description: l.snippet.description ?? '' }, status: { privacyStatus: to } } });
}
/** 1단계. 바뀔 내용만 계산한다. 이 단계에서는 YouTube에 아무것도 쓰지 않는다. */
export async function planSync(slug: string, want: string[], origin = 'manual') {
  const p = await one('select youtube_id,managed from playlists where slug=$1', [slug]); if (!p) throw new Error('등록하지 않은 목록입니다'); if (!p.managed) throw new Error('관리 채널의 목록으로 지정하지 않았습니다. 다른 채널의 목록은 바꿀 수 없습니다');
  if ((!want.length && origin !== 'restore') || want.some(v => !isVideoId(v))) throw new Error('영상 번호를 확인해 주세요');
  const t = await token(), head = (await call<{ items: { snippet: { title: string; channelTitle: string; channelId: string }; status: { privacyStatus: string } }[] }>('playlists', { part: 'snippet,status', id: p.youtube_id }, { token: t })).items[0]; if (!head) throw new YouTubeError(404, 'playlistNotFound', KO.playlistNotFound);
  const mine = await myChannel(t); if (mine !== head.snippet.channelId) throw new Error('연결한 채널의 목록이 아닙니다');
  const now = (await allItems(p.youtube_id, t)).map(i => ({ id: i.id, v: i.snippet.resourceId.videoId })), ops = planOps(now, want);
  await q(`update sync_runs set state='cancelled',updated_at=now() where playlist_slug=$1 and state='planned'`, [slug]);
  return (await one(`insert into sync_runs(playlist_slug,direction,state,plan,before_ids,after_ids,origin) values($1,'push','planned',$2,$3,$4,$5) returning id`, [slug, JSON.stringify({ ops, itemIds: now.map(c => c.id), channel: head.snippet.channelTitle, title: head.snippet.title, privacy: head.status.privacyStatus }), now.map(c => c.v), want, origin]))!.id as number;
}
/** 2단계. 승인된 계획만 실행한다. 중간에 멈추면 실제 상태를 다시 읽어 이어 가고, 누가 먼저 바꿨으면 멈춘다. */
export async function runSync(id: number) {
  if (!(await settings()).youtubeWrite.on) throw new Error('공식 채널 쓰기가 꺼져 있습니다. 관리 > 자동화에서 켠 뒤 다시 실행해 주세요');
  const r = await one(`update sync_runs set state='running',updated_at=now(),error=null where id=$1 and (state='approved' or (state='paused' and coalesce(resume_at,now())<=now()) or (state='running' and updated_at<now()-interval '5 minutes')) returning *`, [id]); if (!r) throw new Error('승인된 계획이 아니거나 아직 이어 갈 시각이 아닙니다');
  const { ops, itemIds } = r.plan as { ops: Op[]; itemIds: string[] }, p = await one('select youtube_id from playlists where slug=$1', [r.playlist_slug]); let n: number = r.cursor;
  const stop = async (state: string, error: string, resume: string | null = null) => { await q('update sync_runs set state=$2,error=$3,resume_at=$4::timestamptz,cursor=$5,updated_at=now() where id=$1', [id, state, error, resume, n]); return { state, done: n, total: ops.length, error }; };
  try {
    const t = await token(); await myChannel(t); const read = async () => (await allItems(p.youtube_id, t)).map(i => i.snippet.resourceId.videoId), same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]), now = await read();
    if (n < ops.length && same(now, applyOps(r.before_ids, ops.slice(0, n + 1), itemIds)) && !same(now, applyOps(r.before_ids, ops.slice(0, n), itemIds))) n++; // 답을 못 받았지만 반영된 작업
    else if (!same(now, applyOps(r.before_ids, ops.slice(0, n), itemIds))) return await stop('conflict', '계획을 세운 뒤 YouTube에서 목록이 바뀌었습니다. 다시 비교해 주세요');
    for (; n < ops.length;) {
      const o = ops[n], snippet = (to: number) => ({ playlistId: p.youtube_id, position: to, resourceId: { kind: 'youtube#video', videoId: o.videoId } });
      if (o.op === 'delete') await call('playlistItems', { id: o.itemId }, { token: t, method: 'DELETE' });
      else if (o.op === 'move') await call('playlistItems', { part: 'snippet' }, { token: t, method: 'PUT', body: { id: o.itemId, snippet: snippet(o.to) } });
      else await call('playlistItems', { part: 'snippet' }, { token: t, method: 'POST', body: { snippet: snippet(o.to) } });
      n++; await q('update sync_runs set cursor=$2,updated_at=now() where id=$1', [id, n]);
    }
    if (!same(await read(), r.after_ids)) return await stop('conflict', '작업은 끝났지만 결과 순서가 계획과 다릅니다');
    await q(`update sync_runs set state='done',cursor=$2,error=null,updated_at=now() where id=$1`, [id, n]); return { state: 'done', done: n, total: ops.length, error: '' };
  } catch (e) {
    const y = e as YouTubeError, quota = spent(y);
    // 사용량은 태평양 시간 자정에 돌아온다. 그전에는 다시 부르지 않는다.
    return stop('paused', y.message, quota ? nextPacificMidnight(new Date()).toISOString() : new Date(Date.now() + 60_000).toISOString());
  }
}
export function nextPacificMidnight(d: Date): Date {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(d), g = (t: string) => Number(f.find(x => x.type === t)!.value);
  return new Date(d.getTime() + (86_400 - (g('hour') * 3600 + g('minute') * 60 + g('second'))) * 1000 + 300_000);
}
export async function resumeDue() { for (const r of await q(`select id from sync_runs where state='approved' or (state='paused' and resume_at<=now()) order by id`)) await runSync(r.id).catch(() => {}); }
