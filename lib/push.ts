import { createHmac, timingSafeEqual } from 'node:crypto';
import { q } from './db.ts';
import { env } from './env.ts';
import { GENRES } from '../config/genres.ts';
import { guess } from './video.ts';
import { readFeed } from './videos.ts';
/** YouTube 업로드 알림(WebSub). 알림은 빨리 아는 길일 뿐이고, 놓친 영상은 3시간마다의 수집이 채운다. */
export const topicOf = (channelId: string) => `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channelId}`;
export const channelOf = (topic: string) => { try { const u = new URL(topic), c = u.searchParams.get('channel_id') ?? ''; return u.hostname === 'www.youtube.com' && /^UC[\w-]{22}$/.test(c) ? c : null; } catch { return null; } };
export const pushReady = () => env.youtubePushSecret.length >= 16 && env.siteUrl.startsWith('https:');
export async function renewPush() {
  if (!pushReady()) return { skipped: 'YOUTUBE_PUSH_SECRET이 없어 정기 수집만 씁니다' }; const r = { asked: 0, failed: [] as string[] };
  for (const c of await q(`select channel_id,title from channels where enabled and role in('own','trusted') and (push_until is null or push_until<now()+interval '2 days')`)) { const x = await fetch(env.youtubePushHub, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.topic': topicOf(c.channel_id), 'hub.callback': `${env.siteUrl}/api/youtube/push`, 'hub.secret': env.youtubePushSecret, 'hub.lease_seconds': '864000', 'hub.verify': 'async' }), signal: AbortSignal.timeout(15_000) }).catch(e => e as Error); if (x instanceof Response && x.ok) r.asked++; else r.failed.push(`${c.title}: ${x instanceof Response ? x.status : '연결 실패'}`); }
  return r;
}
export const signed = (body: string, header: string | null) => { const m = /^sha(1|256)=([0-9a-f]+)$/.exec(header ?? ''); if (!m || !env.youtubePushSecret) return false; const mine = createHmac(`sha${m[1]}`, env.youtubePushSecret).update(body).digest(), got = Buffer.from(m[2], 'hex'); return mine.length === got.length && timingSafeEqual(mine, got); };
/** 알림에 든 영상을 후보로만 넣는다. 공개 여부는 분류 작업이 정한다. 몇 편이 새로 들어왔는지 돌려준다. */
export async function takePush(xml: string): Promise<number> {
  const ch = /<yt:channelId>(UC[\w-]{22})<\/yt:channelId>/.exec(xml)?.[1]; if (!ch) return 0; const c = (await q('select channel_id,title,instrument_slugs,genre_slugs from channels where channel_id=$1 and enabled', [ch]))[0]; if (!c) return 0; const insts = await q('select slug,name,aliases from instruments'); let n = 0;
  for (const v of readFeed(xml)) { const g = guess(v.title, insts, GENRES); n += (await q(`insert into videos(video_id,title,channel_id,channel_title,published_at,is_short,instrument_slugs,genre_slugs,source,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,'YouTube 업로드 알림',now()) on conflict do nothing returning 1`, [v.id, v.title.slice(0, 300), ch, v.channel || c.title, v.publishedAt, v.short, g.instruments.length ? g.instruments : c.instrument_slugs, g.genres.length ? g.genres : c.genre_slugs])).length; }
  if (n) await q(`update tasks set next_at=least(next_at,now()) where name='classify'`); return n;
}
