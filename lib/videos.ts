import { GENRES } from '../config/genres.ts';
import { one, q } from './db.ts';
import { env } from './env.ts';
import { loadKeys } from './keys.ts';
import { isVideoId } from './format.ts';
import { guess } from './video.ts';
import { settings, type Settings } from './settings.ts';
import { call, isoSec, newUploads, spent, YouTubeError, type Item } from './youtube.ts';

/** 공식 채널의 새 영상은 먼저 후보로 쌓는다. 공개는 운영자가 하거나, 운영자가 켜 둔 규칙에 모두 맞을 때만 저절로 된다.
 *  API 키가 있으면 Data API를, 없으면 누구에게나 열린 채널 피드와 oEmbed를 쓴다. 영상 화면은 긁지 않는다. */
export interface Found { id: string; title: string; channel: string; publishedAt: string | null; short: boolean }
const un = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))));
export function readFeed(xml: string): Found[] {
  const tag = (s: string, t: string) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(s); return m ? un(m[1].trim()) : ''; };
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({ id: tag(e, 'yt:videoId'), title: tag(e, 'title'), channel: tag(e, 'name'), publishedAt: tag(e, 'published') || null, short: /href="[^"]*\/shorts\//.test(e) })).filter(v => isVideoId(v.id) && v.title);
}
const get = (u: string) => fetch(u, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
/** 채널의 새 영상. 키가 있으면 마지막으로 빠짐없이 읽은 자리까지 거슬러 읽는다. 처음에는 최근 100편까지만 본다. */
const nothing = async (id: string) => { const c = (await call<{ items?: { statistics?: { videoCount?: string } }[] }>('channels', { part: 'statistics', id })).items?.[0]; return c?.statistics?.videoCount === '0'; };
async function latest(c: { channel_id: string; uploads_id: string | null; synced_id: string | null; synced_pub: Date | null }): Promise<{ found: Found[]; whole: boolean }> {
  if (env.youtubeApiKey) {
    const first = !c.synced_id && !c.synced_pub, at = c.synced_pub?.getTime() ?? 0, pub = (i: Item) => i.contentDetails?.videoPublishedAt ?? null;
    const r = await newUploads(c.uploads_id ?? `UU${c.channel_id.slice(2)}`, i => i.snippet.resourceId.videoId === c.synced_id || (!!at && !!pub(i) && new Date(pub(i)!).getTime() < at - DAY), first ? 2 : 20)
      // 올린 영상이 한 편도 없으면 YouTube는 업로드 목록이 없다고 답한다. 채널이 살아 있고 영상이 0편일 때만 빈 목록으로 본다.
      .catch(async e => { if (first && (e as YouTubeError).reason === 'playlistNotFound' && await nothing(c.channel_id)) return { items: [] as Item[], reached: true }; throw e; });
    return { whole: first || r.reached, found: r.items.map(i => ({ id: i.snippet.resourceId.videoId, title: i.snippet.title, channel: i.snippet.videoOwnerChannelTitle ?? '', publishedAt: pub(i), short: false })).filter(v => !/^(Private|Deleted) video$/.test(v.title)) };
  }
  // 공개 피드는 멀쩡한 채널에도 가끔 503을 준다. 잠깐씩 쉬며 세 번 더 읽는다.
  let r = null as Response | null; for (let n = 0; n < 4; n++) { if (n) await new Promise(f => setTimeout(f, Number(process.env.YOUTUBE_RETRY_MS ?? 1500) * 2 ** (n - 1))); r = await get(`${env.youtubeFeedBase}?channel_id=${c.channel_id}`).catch(() => null); if (r && r.status < 500) break; } if (!r) throw new YouTubeError(0, 'network', 'YouTube에 연결하지 못했습니다');
  if (!r.ok) throw new YouTubeError(r.status, String(r.status), r.status === 404 ? '채널이 없거나 피드를 열지 않았습니다' : `채널 피드 응답 오류 (${r.status})`); return { found: readFeed(await r.text()), whole: true };
}
const DAY = 86_400_000, insts = () => q<{ slug: string; name: string; aliases: string[] }>('select slug,name,aliases from instruments');
type Traits = { instrument_slugs: string[]; genre_slugs: string[] };
/** 제목에서 읽은 분류가 없을 때만 채널의 특성을 쓴다. */
const tags = (title: string, all: Awaited<ReturnType<typeof insts>>, c?: Traits | null) => { const g = guess(title, all, GENRES); return { instruments: g.instruments.length ? g.instruments : c?.instrument_slugs ?? [], genres: g.genres.length ? g.genres : c?.genre_slugs ?? [], clash: !!(g.instruments.length && c?.instrument_slugs.length && !g.instruments.some(i => c.instrument_slugs.includes(i))) }; };
/** 이미 공개했거나 제외한 영상은 다시 후보로 올리지 않는다. 새로 찾은 수를 돌려준다. */
export async function collectChannel(id: string): Promise<number> {
  const c = await one('select channel_id,title,uploads_id,synced_id,synced_pub,instrument_slugs,genre_slugs from channels where channel_id=$1', [id]); if (!c) throw new Error('등록하지 않은 채널입니다');
  try {
    const { found, whole } = await latest(c), all = await insts(); let n = 0;
    for (const v of found) { const g = tags(v.title, all, c); n += (await q(`insert into videos(video_id,title,channel_id,channel_title,published_at,is_short,instrument_slugs,genre_slugs,source,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) on conflict(video_id) do nothing returning 1`, [v.id, v.title.slice(0, 300), id, v.channel || c.title, v.publishedAt, v.short, g.instruments, g.genres, env.youtubeApiKey ? 'YouTube Data API 채널 업로드' : 'YouTube 채널 피드'])).length; }
    // 중간에 끊기면 위에서 오류가 나 이 줄에 오지 않는다. 그때는 읽은 자리가 그대로라 다음에 다시 읽는다.
    const top = found.filter(v => v.publishedAt).sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!))[0];
    await q('update channels set checked_at=now(),ok_at=now(),found=found+$2,last_error=$5,synced_id=coalesce($3,synced_id),synced_pub=coalesce($4,synced_pub) where channel_id=$1', [id, n, found[0]?.id ?? null, top?.publishedAt ?? null, whole ? null : '새 영상이 1,000편을 넘어 그보다 오래된 것은 건너뛰었습니다']); return n;
  } catch (e) { await q('update channels set last_error=$2 where channel_id=$1', [id, (e as Error).message]); throw e; }
}
export async function collectAll() {
  await loadKeys();
  const r = { channels: 0, found: 0, failed: [] as string[], stopped: false };
  for (const c of await q(`select channel_id,title from channels where enabled and role<>'found' order by checked_at nulls first`)) try { r.found += await collectChannel(c.channel_id); r.channels++; } catch (e) { r.failed.push(`${c.title}: ${(e as Error).message}`); if (spent(e)) { r.stopped = true; break; } }
  return r;
}

/* ── 채널 등록과 발굴 ── */
/** 주소나 핸들에서 채널을 찾는다. 추측하지 않고 YouTube가 답한 채널만 쓴다. */
export function parseChannelInput(s: string): { id?: string; handle?: string } | null {
  const t = s.trim(); if (/^UC[\w-]{22}$/.test(t)) return { id: t }; if (/^@[\w.\-가-힣]{2,60}$/.test(t)) return { handle: t };
  try { const u = new URL(t); if (!/(^|\.)youtube\.com$/.test(u.hostname)) return null; const p = decodeURIComponent(u.pathname), id = /^\/channel\/(UC[\w-]{22})/.exec(p)?.[1], h = /^\/(@[\w.\-가-힣]{2,60})/.exec(p)?.[1]; return id ? { id } : h ? { handle: h } : null; } catch { return null; }
}
export async function addChannel(input: string, role: 'own' | 'trusted' | 'watch' = 'watch', title?: string) {
  const p = parseChannelInput(input); if (!p) throw new Error(`채널 주소를 확인해 주세요: ${input.slice(0, 80)}`);
  let id = p.id, name = title, uploads: string | null = null;
  if (env.youtubeApiKey) { const c = (await call<{ items?: { id: string; snippet: { title: string }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }>('channels', { part: 'snippet,contentDetails', ...(p.id ? { id: p.id } : { forHandle: p.handle! }) })).items?.[0]; if (!c) throw new Error(`YouTube에 없는 채널입니다: ${input.slice(0, 80)}`); id = c.id; name = c.snippet.title; uploads = c.contentDetails?.relatedPlaylists?.uploads ?? null; }
  if (!id) throw new Error('YOUTUBE_API_KEY가 없으면 @핸들을 확인할 수 없습니다. UC로 시작하는 채널 번호 주소를 넣어 주세요');
  if (role === 'own' && env.youtubeChannelId && id !== env.youtubeChannelId) throw new Error('서버에 정해 둔 공식 채널(YOUTUBE_CHANNEL_ID)과 다른 채널입니다');
  const r = await q(`insert into channels(channel_id,title,url,role,uploads_id) values($1,$2,$3,$4,$5) on conflict(channel_id) do update set role=case when channels.role='found' then $4 else channels.role end,enabled=true,uploads_id=coalesce($5,channels.uploads_id) returning title,(xmax=0) added`, [id, name || id, `https://www.youtube.com/channel/${id}`, role, uploads]);
  return { id, title: r[0].title as string, added: r[0].added as boolean };
}
/** 검색어를 돌아가며 새 채널을 찾는다. 찾은 채널은 꺼진 채로 두고, 영상도 검토를 기다린다. */
export async function discover(terms = 3) {
  const r = { terms: [] as string[], channels: 0, videos: 0, stopped: null as string | null }; if (!env.youtubeApiKey) throw new Error('YOUTUBE_API_KEY가 없어 새 채널을 찾지 못합니다'); const all = await insts();
  for (const t of await q('select term from search_terms where enabled order by last_at nulls first,term limit $1', [terms])) {
    let items: { id: { videoId?: string }; snippet: { title: string; channelId: string; channelTitle: string; publishedAt: string } }[];
    try { items = (await call<{ items: typeof items }>('search', { part: 'snippet', q: t.term, type: 'video', maxResults: '25', regionCode: 'KR', relevanceLanguage: 'ko', videoEmbeddable: 'true', publishedAfter: new Date(Date.now() - 180 * DAY).toISOString().slice(0, 19) + 'Z' })).items; } catch (e) { r.stopped = (e as Error).message; if (spent(e)) break; throw e; }
    let n = 0; for (const i of items) { if (!i.id.videoId || !isVideoId(i.id.videoId) || !/^UC[\w-]{22}$/.test(i.snippet.channelId)) continue; const title = un(i.snippet.title), g = tags(title, all); if (!g.instruments.length && !g.genres.length) continue;
      r.channels += (await q(`insert into channels(channel_id,title,url,role,enabled,note) values($1,$2,$3,'found',false,$4) on conflict do nothing returning 1`, [i.snippet.channelId, un(i.snippet.channelTitle), `https://www.youtube.com/channel/${i.snippet.channelId}`, `검색어 ‘${t.term}’에서 찾음`])).length;
      n += (await q(`insert into videos(video_id,title,channel_id,channel_title,published_at,instrument_slugs,genre_slugs,source,checked_at,hold_reason) values($1,$2,$3,$4,$5,$6,$7,$8,now(),'새 출처') on conflict do nothing returning 1`, [i.id.videoId, title.slice(0, 300), i.snippet.channelId, un(i.snippet.channelTitle), i.snippet.publishedAt, g.instruments, g.genres, `YouTube 검색: ${t.term}`])).length; }
    await q('update search_terms set last_at=now(),found=found+$2 where term=$1', [t.term, n]); r.terms.push(t.term); r.videos += n;
  }
  return r;
}

/* ── 분류와 자동 게시 ── */
const RIGHTS = ['full album', '전곡 모음', '음반 전체', '재업로드', 're-upload', '무단'];
/** 자동으로 공개해도 되는지. 안 되면 이유를 돌려준다. */
export function holdReason(v: { title: string; duration_sec: number | null; availability: string; embeddable: boolean | null; is_short: boolean; instruments: string[]; genres: string[]; clash: boolean; decided_at?: Date | null }, c: { role: string; auto_publish: boolean } | null, s: Settings['autoPublish']): string | null {
  const t = v.title.toLowerCase(), word = s.block.find(w => t.includes(w.toLowerCase())), right = RIGHTS.find(w => t.includes(w));
  if (v.decided_at) return '운영자가 다시 보기로 함'; if (!c || !['own', 'trusted'].includes(c.role)) return '새 출처'; if (right) return `권리 확인 필요 (${right})`; if (word) return `연주가 아닐 수 있음 (${word})`;
  if (v.availability !== 'ok') return '재생 상태를 확인하지 못함'; if (v.embeddable !== true) return '다른 사이트에서 재생할 수 없음'; if (v.duration_sec == null) return '길이를 확인하지 못함'; if (v.is_short || v.duration_sec < s.minSec) return '너무 짧음'; if (v.duration_sec > s.maxSec) return '너무 긺';
  if (!v.instruments.length && !v.genres.length) return '악기나 갈래를 알 수 없음'; if (v.clash) return '제목의 악기가 채널 특성과 다름'; if (!s.on) return '자동 게시가 꺼져 있음'; if (!c.auto_publish) return '이 채널은 자동 게시 대상이 아님'; return null;
}
/** 후보를 확인하고 분류해, 규칙에 맞는 것만 공개한다. 편집자가 정한 값과 이미 내린 결정은 건드리지 않는다. */
export async function classify() {
  const s = (await settings()).autoPublish, r = { looked: 0, published: 0, held: 0, error: null as string | null };
  const fresh = (await q(`select video_id from videos where state='candidate' and not first_checked order by found_at desc limit 200`)).map(x => x.video_id as string); if (fresh.length) { const c = await checkVideos(fresh); r.looked = c.checked; r.error = c.error; }
  let left = s.perDay - ((await one(`select count(*) n from videos where decided_by='자동 규칙' and state='published' and (decided_at at time zone 'Asia/Seoul')::date=(now() at time zone 'Asia/Seoul')::date`))!.n as number); const all = await insts();
  for (const v of await q(`select v.*,c.role,c.auto_publish,c.instrument_slugs ci,c.genre_slugs cg from videos v left join channels c using(channel_id) where v.state='candidate' and v.first_checked and v.title<>'' order by v.published_at desc nulls last limit 500`)) {
    const g = tags(v.title, all, v.ci ? { instrument_slugs: v.ci, genre_slugs: v.cg } : null), mine = v.tagged_by !== 'rule', x = { instruments: mine ? v.instrument_slugs as string[] : g.instruments, genres: mine ? v.genre_slugs as string[] : g.genres };
    let why = holdReason({ ...v, ...x, clash: !mine && g.clash }, v.role ? v : null, s); if (!why && left <= 0) why = '오늘 자동 게시 수를 채움';
    await q(`update videos set instrument_slugs=$2,genre_slugs=$3,hold_reason=$4,state=case when $4::text is null then 'published' else state end,decided_at=case when $4::text is null then now() else decided_at end,decided_by=case when $4::text is null then '자동 규칙' else decided_by end,updated_at=case when $4::text is null or instrument_slugs<>$2 or genre_slugs<>$3 then now() else updated_at end where video_id=$1 and state='candidate'`, [v.video_id, x.instruments, x.genres, why]);
    if (why) r.held++; else { r.published++; left--; await q(`insert into audit_log(actor,action,target,detail) values('자동 규칙','video-auto-publish',$1,$2)`, [v.video_id, JSON.stringify({ channel: v.channel_id })]); }
  }
  return r;
}
interface Look { ok: string; embed: boolean; title?: string; channel?: string; duration?: number | null; publishedAt?: string | null }
/** oEmbed는 공개 영상에만 답한다. 401과 403은 퍼가기를 막은 영상, 400과 404는 없어진 영상이다. */
async function look(ids: string[]): Promise<Map<string, Look>> {
  const out = new Map<string, Look>(); await loadKeys();
  if (env.youtubeApiKey) { const { items } = await call<{ items: { id: string; snippet?: { title: string; channelTitle: string; publishedAt: string }; status: { privacyStatus: string; embeddable: boolean }; contentDetails: { duration: string; regionRestriction?: { blocked?: string[]; allowed?: string[] } } }[] }>('videos', { part: 'snippet,status,contentDetails', id: ids.join(','), maxResults: '50' });
    for (const id of ids) { const v = items.find(i => i.id === id), x = v?.contentDetails.regionRestriction; out.set(id, !v ? { ok: 'deleted', embed: false } : { ok: v.status.privacyStatus === 'private' ? 'private' : x?.blocked?.includes('KR') || (x?.allowed && !x.allowed.includes('KR')) ? 'blocked' : 'ok', embed: v.status.embeddable, title: v.snippet?.title, channel: v.snippet?.channelTitle, duration: isoSec(v.contentDetails.duration), publishedAt: v.snippet?.publishedAt }); } return out; }
  for (const id of ids) { const r = await get(`${env.youtubeOembedBase}?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`).catch(() => null); if (!r || r.status === 429 || r.status >= 500) throw new YouTubeError(r?.status ?? 0, 'network', r ? `YouTube 응답 오류 (${r.status})` : 'YouTube에 연결하지 못했습니다');
    if (r.ok) { const j = await r.json() as { title?: string; author_name?: string }; out.set(id, { ok: 'ok', embed: true, title: j.title, channel: j.author_name }); } else out.set(id, r.status === 401 || r.status === 403 ? { ok: 'ok', embed: false } : { ok: 'deleted', embed: false }); }
  return out;
}
/* ── 이용자가 자기 목록에 넣은 영상. 공용 추천과 섞지 않는다. ── */
export interface Ref { id: string; title: string | null; channel: string | null; duration: number | null; state: string; embeddable: boolean | null }
/** 이미 아는 영상은 그대로 쓰고, 모르는 것만 YouTube에 한 번에 묻는다. */
export async function resolveRefs(ids: string[], lookUp = true): Promise<Ref[]> {
  const read = async () => new Map<string, Ref>((await q(`select distinct on (id) * from (
    select video_id id,coalesce(title_edit,title) title,channel_title channel,duration_sec duration,availability state,embeddable,0 o from videos where video_id=any($1) and checked_at>now()-interval '30 days' and availability<>'unknown' and state in('published','candidate')
    union all select video_id,title,channel_title,duration_sec,availability,embeddable,1 from video_refs where video_id=any($1) and checked_at>now()-interval '7 days' and availability<>'unknown'
    union all select video_id,title,channel_title,duration_sec,availability,embeddable,2 from playlist_items where video_id=any($1) and checked_at>now()-interval '30 days' and availability<>'unknown') x order by id,o`, [ids])).map(({ o, ...r }) => { void o; return [r.id, r as Ref]; }));
  let m = await read(); const miss = ids.filter(i => !m.has(i));
  if (lookUp && miss.length) { let got: Map<string, Look>; try { got = await look(miss); } catch { got = new Map(); }
    for (const [id, v] of got) await q(`insert into video_refs(video_id,title,channel_title,duration_sec,embeddable,availability,checked_at) values($1,$2,$3,$4,$5,$6,now()) on conflict(video_id) do update set title=coalesce($2,video_refs.title),channel_title=coalesce($3,video_refs.channel_title),duration_sec=coalesce($4,video_refs.duration_sec),embeddable=$5,availability=$6,checked_at=now(),used_at=now()`, [id, v.title ?? null, v.channel ?? null, v.duration ?? null, v.embed, v.ok]); m = await read(); }
  return ids.map(id => m.get(id) ?? { id, title: null, channel: null, duration: null, state: 'unknown', embeddable: null });
}
/** 확인한 지 오래된 영상부터 다시 본다. 연결이 안 되면 지난 상태를 그대로 두고 이유만 적는다. */
export async function checkVideos(ids?: string[]) {
  await loadKeys(); // 키를 새로 연결했으면 길이를 모르던 영상도 다시 본다.
  const rows = ids ?? (await q(`select video_id from videos where state in('published','candidate') and (checked_at is null or availability='unknown' or checked_at<now()-interval '6 days' or ($1 and duration_sec is null)) order by state desc,checked_at nulls first limit 400`, [!!env.youtubeApiKey])).map(r => r.video_id as string), r = { checked: 0, gone: 0, error: null as string | null };
  for (let i = 0; i < rows.length; i += 50) { const part = rows.slice(i, i + 50); let m: Map<string, Look>;
    try { m = await look(part); } catch (e) { r.error = (e as Error).message; await q('update videos set last_error=$2 where video_id=any($1)', [part, r.error]); break; }
    for (const [id, v] of m) { await q(`update videos set availability=case when $2='deleted' and availability='ok' then 'unknown' else $2 end,first_checked=true,embeddable=$3,title=coalesce($4,title),channel_title=coalesce($5,channel_title),duration_sec=coalesce($6,duration_sec),published_at=coalesce($7,published_at),checked_at=now(),last_error=case when $2='deleted' and availability='ok' then '영상이 보이지 않습니다. 다음 점검에서 한 번 더 확인합니다' end where video_id=$1`, [id, v.ok, v.embed, v.title ?? null, v.channel ?? null, v.duration ?? null, v.publishedAt ?? null]); r.checked++; if (v.ok !== 'ok') r.gone++; } }
  return r;
}
/** 채널 밖에서 찾은 영상 하나를 주소로 넣는다. 실제로 열리는지 확인한 뒤 후보로 둔다. */
export async function addVideo(id: string) {
  const v = (await look([id])).get(id)!; if (v.ok !== 'ok' || !v.title && v.embed) throw new Error('이 영상은 열리지 않습니다'); const g = guess(v.title ?? '', await q('select slug,name,aliases from instruments'), GENRES);
  const r = await q(`insert into videos(video_id,title,channel_title,published_at,duration_sec,embeddable,availability,instrument_slugs,genre_slugs,source,checked_at) values($1,$2,$3,$4,$5,$6,'ok',$7,$8,'운영자가 주소로 넣음',now()) on conflict do nothing returning 1`, [id, v.title ?? '제목을 적어 주세요', v.channel ?? null, v.publishedAt ?? null, v.duration ?? null, v.embed, g.instruments, g.genres]); if (!r.length) throw new Error('이미 있는 영상입니다');
}
export function parseVideoInput(s: string): string | null { const t = s.trim(); if (isVideoId(t)) return t; try { const u = new URL(t); if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null; const v = u.searchParams.get('v') ?? (u.hostname === 'youtu.be' ? u.pathname.slice(1) : /^\/(shorts|live|embed)\/([\w-]{11})/.exec(u.pathname)?.[2] ?? ''); return isVideoId(v) ? v : null; } catch { return null; } }
