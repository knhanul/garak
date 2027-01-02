import { GENRES } from '../config/genres.ts';
import { one, q } from './db.ts';
import { env } from './env.ts';
import { isVideoId } from './format.ts';
import { guess } from './video.ts';
import { allItems, call, isoSec, YouTubeError } from './youtube.ts';

/** 공식 채널의 새 영상은 후보로만 쌓는다. 공개는 언제나 운영자가 한다.
 *  API 키가 있으면 Data API를, 없으면 누구에게나 열린 채널 피드와 oEmbed를 쓴다. 영상 화면은 긁지 않는다. */
export interface Found { id: string; title: string; channel: string; publishedAt: string | null; short: boolean }
const un = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))));
export function readFeed(xml: string): Found[] {
  const tag = (s: string, t: string) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(s); return m ? un(m[1].trim()) : ''; };
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({ id: tag(e, 'yt:videoId'), title: tag(e, 'title'), channel: tag(e, 'name'), publishedAt: tag(e, 'published') || null, short: /href="[^"]*\/shorts\//.test(e) })).filter(v => isVideoId(v.id) && v.title);
}
const get = (u: string) => fetch(u, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
async function latest(channelId: string): Promise<Found[]> {
  if (env.youtubeApiKey) return (await allItems(`UU${channelId.slice(2)}`, undefined, 50)).map(i => ({ id: i.snippet.resourceId.videoId, title: i.snippet.title, channel: i.snippet.videoOwnerChannelTitle ?? '', publishedAt: (i as unknown as { contentDetails?: { videoPublishedAt?: string } }).contentDetails?.videoPublishedAt ?? null, short: false })).filter(v => !/^(Private|Deleted) video$/.test(v.title));
  const r = await get(`${env.youtubeFeedBase}?channel_id=${channelId}`).catch(() => null); if (!r) throw new YouTubeError(0, 'network', 'YouTube에 연결하지 못했습니다');
  if (!r.ok) throw new YouTubeError(r.status, String(r.status), r.status === 404 ? '채널이 없거나 피드를 열지 않았습니다' : `채널 피드 응답 오류 (${r.status})`); return readFeed(await r.text());
}
/** 이미 공개했거나 제외한 영상은 다시 후보로 올리지 않는다. 새로 찾은 수를 돌려준다. */
export async function collectChannel(id: string): Promise<number> {
  const c = await one('select channel_id,title from channels where channel_id=$1', [id]); if (!c) throw new Error('등록하지 않은 채널입니다');
  try {
    const found = await latest(id), insts = await q<{ slug: string; name: string; aliases: string[] }>('select slug,name,aliases from instruments'); let n = 0;
    for (const v of found) { const g = guess(v.title, insts, GENRES); n += (await q(`insert into videos(video_id,title,channel_id,channel_title,published_at,is_short,instrument_slugs,genre_slugs,source,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) on conflict(video_id) do nothing returning 1`, [v.id, v.title.slice(0, 300), id, v.channel || c.title, v.publishedAt, v.short, g.instruments, g.genres, env.youtubeApiKey ? 'YouTube Data API 채널 업로드' : 'YouTube 채널 피드'])).length; }
    await q('update channels set checked_at=now(),found=found+$2,last_error=null where channel_id=$1', [id, n]); return n;
  } catch (e) { await q('update channels set last_error=$2 where channel_id=$1', [id, (e as Error).message]); throw e; }
}
export async function collectAll() {
  const r = { found: 0, failed: [] as string[] };
  for (const c of await q(`select channel_id,title from channels where enabled order by checked_at nulls first`)) try { r.found += await collectChannel(c.channel_id); } catch (e) { r.failed.push(`${c.title}: ${(e as Error).message}`); if ((e as YouTubeError).reason === 'quotaExceeded') break; }
  return r;
}
interface Look { ok: string; embed: boolean; title?: string; channel?: string; duration?: number | null; publishedAt?: string | null }
/** oEmbed는 공개 영상에만 답한다. 401과 403은 퍼가기를 막은 영상, 400과 404는 없어진 영상이다. */
async function look(ids: string[]): Promise<Map<string, Look>> {
  const out = new Map<string, Look>();
  if (env.youtubeApiKey) { const { items } = await call<{ items: { id: string; snippet?: { title: string; channelTitle: string; publishedAt: string }; status: { privacyStatus: string; embeddable: boolean }; contentDetails: { duration: string; regionRestriction?: { blocked?: string[]; allowed?: string[] } } }[] }>('videos', { part: 'snippet,status,contentDetails', id: ids.join(','), maxResults: '50' });
    for (const id of ids) { const v = items.find(i => i.id === id), x = v?.contentDetails.regionRestriction; out.set(id, !v ? { ok: 'deleted', embed: false } : { ok: v.status.privacyStatus === 'private' ? 'private' : x?.blocked?.includes('KR') || (x?.allowed && !x.allowed.includes('KR')) ? 'blocked' : 'ok', embed: v.status.embeddable, title: v.snippet?.title, channel: v.snippet?.channelTitle, duration: isoSec(v.contentDetails.duration), publishedAt: v.snippet?.publishedAt }); } return out; }
  for (const id of ids) { const r = await get(`${env.youtubeOembedBase}?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`).catch(() => null); if (!r || r.status === 429 || r.status >= 500) throw new YouTubeError(r?.status ?? 0, 'network', r ? `YouTube 응답 오류 (${r.status})` : 'YouTube에 연결하지 못했습니다');
    if (r.ok) { const j = await r.json() as { title?: string; author_name?: string }; out.set(id, { ok: 'ok', embed: true, title: j.title, channel: j.author_name }); } else out.set(id, r.status === 401 || r.status === 403 ? { ok: 'ok', embed: false } : { ok: 'deleted', embed: false }); }
  return out;
}
/** 확인한 지 오래된 영상부터 다시 본다. 연결이 안 되면 지난 상태를 그대로 두고 이유만 적는다. */
export async function checkVideos(ids?: string[]) {
  const rows = ids ?? (await q(`select video_id from videos where state in('published','candidate') and (checked_at is null or availability='unknown' or checked_at<now()-interval '6 days') order by state desc,checked_at nulls first limit 400`)).map(r => r.video_id as string), r = { checked: 0, gone: 0, error: null as string | null };
  for (let i = 0; i < rows.length; i += 50) { const part = rows.slice(i, i + 50); let m: Map<string, Look>;
    try { m = await look(part); } catch (e) { r.error = (e as Error).message; await q('update videos set last_error=$2 where video_id=any($1)', [part, r.error]); break; }
    for (const [id, v] of m) { await q(`update videos set availability=$2,embeddable=$3,title=coalesce($4,title),channel_title=coalesce($5,channel_title),duration_sec=coalesce($6,duration_sec),published_at=coalesce($7,published_at),checked_at=now(),last_error=null,updated_at=now() where video_id=$1`, [id, v.ok, v.embed, v.title ?? null, v.channel ?? null, v.duration ?? null, v.publishedAt ?? null]); r.checked++; if (v.ok !== 'ok') r.gone++; } }
  return r;
}
/** 채널 밖에서 찾은 영상 하나를 주소로 넣는다. 실제로 열리는지 확인한 뒤 후보로 둔다. */
export async function addVideo(id: string) {
  const v = (await look([id])).get(id)!; if (v.ok !== 'ok' || !v.title && v.embed) throw new Error('이 영상은 열리지 않습니다'); const g = guess(v.title ?? '', await q('select slug,name,aliases from instruments'), GENRES);
  const r = await q(`insert into videos(video_id,title,channel_title,published_at,duration_sec,embeddable,availability,instrument_slugs,genre_slugs,source,checked_at) values($1,$2,$3,$4,$5,$6,'ok',$7,$8,'운영자가 주소로 넣음',now()) on conflict do nothing returning 1`, [id, v.title ?? '제목을 적어 주세요', v.channel ?? null, v.publishedAt ?? null, v.duration ?? null, v.embed, g.instruments, g.genres]); if (!r.length) throw new Error('이미 있는 영상입니다');
}
export function parseVideoInput(s: string): string | null { const t = s.trim(); if (isVideoId(t)) return t; try { const u = new URL(t); if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null; const v = u.searchParams.get('v') ?? (u.hostname === 'youtu.be' ? u.pathname.slice(1) : /^\/(shorts|live|embed)\/([\w-]{11})/.exec(u.pathname)?.[2] ?? ''); return isVideoId(v) ? v : null; } catch { return null; } }
