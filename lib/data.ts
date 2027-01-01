import { one, q } from './db.ts';
import { getFilmsById, getTracksById, soundWhere, type SoundQuery } from './portal.ts';
import type { Film } from './video.ts';
import type { Block, Clip, Pair, Playlist, Sound, Story } from './types.ts';

const CLIP = `s.segment_id as id, s.audio_no as "audioNo", p.media_version as v, coalesce(p.title_edit,p.piece) as title, p.instrument_slug as instrument, i.name as "instrumentName",
  t.slug as technique, coalesce(t.name, s.code_name, '구간') as "techniqueName", coalesce(s.start_edit,s.start_sec) as start, coalesce(s.end_edit,s.end_sec) as "end", p.duration, p.jangdan_name as jangdan`;
const CLIP_FROM = `segments s join playable p using(audio_no) join instruments i on i.slug=p.instrument_slug left join techniques t on t.gk_code=s.gk_code`;

export const getInstruments = () => q<{ slug: string; name: string; aliases: string[]; family: string; tagline: string; intro: string; photo: string; class: string; sounds: number; playlists: number }>(
  `select i.slug,i.name,i.aliases,i.family,i.tagline,i.intro,i.photo,i.class,(select count(*) from playable p where p.instrument_slug=i.slug) as sounds,
   (select count(*) from playlists l where l.state='published' and i.slug=any(l.instrument_slugs)) as playlists from instruments i order by sort`);
export const getTechniques = () => q<{ slug: string; name: string; short: string; listen: string }>(`select slug,name,short,listen_for as listen from techniques order by sort`);

export async function getClips(ids: string[]): Promise<Clip[]> {
  if (!ids.length) return [];
  const rows = await q<Clip>(`select ${CLIP} from ${CLIP_FROM} where s.segment_id=any($1) and s.state='ok'`, [ids]);
  return ids.map(id => rows.find(r => r.id === id)).filter((c): c is Clip => !!c);
}
export type SoundFilter = SoundQuery;
const where = (f: SoundFilter) => {
  const w = [`s.state='ok'`, 't.slug is not null'], v: unknown[] = []; const add = (sql: string, x: unknown) => { v.push(x); w.push(sql.replace('?', `$${v.length}`)); };
  w.push(...soundWhere(f, v)); if (f.technique) add('t.slug=?', f.technique);
  for (const word of (f.q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) {
    v.push(`%${word.replace(/[%_\\]/g, m => '\\' + m)}%`); const n = `$${v.length}`;
    w.push(`(p.search like ${n} or p.title_edit ilike ${n} or lower(i.name||' '||array_to_string(i.aliases,' ')) like ${n} or lower(t.name||' '||array_to_string(t.aliases,' ')) like ${n})`);
  }
  return { sql: w.join(' and '), v };
};
/** 한 곡에서 비슷한 구간이 줄줄이 나오지 않도록 음원마다 대표 구간을 먼저 늘어놓는다. */
export async function searchClips(f: SoundFilter): Promise<{ total: number; clips: Clip[] }> {
  const { sql, v } = where(f), size = f.size ?? 24, off = ((f.page ?? 1) - 1) * size;
  const total = (await one(`select count(*) as n from ${CLIP_FROM} where ${sql}`, v)).n as number;
  const clips = await q<Clip>(`select * from (select ${CLIP}, row_number() over(partition by s.audio_no order by s.clarity desc, s.segment_id) as rn, s.clarity from ${CLIP_FROM} where ${sql}) x order by rn, (clarity>=0.85) desc, (clarity>=0.6) desc, md5("audioNo"), id limit ${size} offset ${off}`, v);
  return { total, clips };
}
export async function getFacets(instrument?: string) {
  const a = instrument ? [instrument] : [], c = instrument ? 'and p.instrument_slug=$1' : '';
  const [techniques, emotions, kinds] = await Promise.all([
    q<{ slug: string; name: string; n: number }>(`select t.slug,t.name,count(*) n from ${CLIP_FROM} where s.state='ok' ${c} and t.slug is not null group by 1,2,t.sort order by t.sort`, a),
    q<{ name: string; n: number }>(`select e.code_name as name,count(distinct p.audio_no) n from audio_emotions e join playable p using(audio_no) where true ${c} group by 1 order by 2 desc limit 14`, a),
    q<{ name: string; n: number }>(`select p.classification as name,count(*) n from playable p where p.classification is not null ${c} group by 1 order by 2 desc`, a),
  ]);
  return { techniques, emotions, kinds };
}
export async function getSound(audioNo: string) {
  const a = await one(`select p.audio_no as "audioNo",p.media_version as v,coalesce(p.title_edit,p.piece) as title,p.title_raw as "titleRaw",p.piece,p.instrument_slug as instrument,i.name as "instrumentName",p.duration,p.jangdan_name as jangdan,p.item_title as "itemTitle",p.classification,p.bpm,
    coalesce(p.caption_edit,p.caption_raw) as caption,p.license_code as "licenseCode",p.license_name as "licenseName",p.provider,p.source_url as "sourceUrl",p.checked_at as "checkedAt",p.processing_log as processing from playable p join instruments i on i.slug=p.instrument_slug where audio_no=$1`, [audioNo]);
  if (!a) return null;
  const clips = await q<Clip>(`select ${CLIP} from ${CLIP_FROM} where s.audio_no=$1 and s.state='ok' order by 9`, [audioNo]);
  const emotions = await q<{ name: string; n: number }>(`select code_name as name,select_count as n from audio_emotions where audio_no=$1 order by select_count desc,code_name`, [audioNo]);
  return { ...(a as Sound & { titleRaw: string; caption: string | null; licenseCode: string; licenseName: string; provider: string; sourceUrl: string; checkedAt: Date; processing: string | null; bpm: number | null }), clips, emotions };
}
/** 같은 표현을 다른 곡, 다른 악기에서 찾는다. */
export async function similarClips(c: Clip, n = 6): Promise<Clip[]> {
  return q<Clip>(`select * from (select distinct on (p.instrument_slug,coalesce(p.title_edit,p.piece)) ${CLIP}, (p.instrument_slug=$3)::int as same from ${CLIP_FROM} where s.state='ok' and t.slug=$1 and s.audio_no<>$2
    and coalesce(p.title_edit,p.piece)<>$4 order by p.instrument_slug,coalesce(p.title_edit,p.piece),s.clarity desc) x order by same desc, abs(("end"-start)-$5) limit $6`, [c.technique, c.audioNo, c.instrument, c.title, c.end - c.start, n]);
}

const PL = `slug,youtube_id as "youtubeId",title,blurb,source_title as "sourceTitle",channel_title as "channelTitle",channel_url as "channelUrl",instrument_slugs as instruments,genres,genre_slugs as "genreSlugs",moods,item_count as "itemCount",checked_at as "checkedAt",
  coalesce(checked_at > now()-interval '30 days',false) as fresh`;
async function withItems(rows: Omit<Playlist, 'items'>[], limit = 500): Promise<Playlist[]> {
  const it = await q(`select playlist_slug,position,video_id as "videoId",coalesce(title_edit,(select v.title_edit from videos v where v.video_id=playlist_items.video_id),title) as title,channel_title as channel,duration_sec as duration,availability,embeddable,featured,note from playlist_items where playlist_slug=any($1) and position<$2 order by position`, [rows.map(r => r.slug), limit]);
  // 30일 넘게 확인하지 못한 외부 정보는 보여 주지 않는다. 링크 자체는 남긴다.
  return rows.map(r => ({ ...r, checkedAt: r.checkedAt && String(new Date(r.checkedAt).toISOString()), itemCount: r.fresh ? r.itemCount : null, items: r.fresh ? it.filter(i => i.playlist_slug === r.slug) : [] }));
}
export async function getPlaylists(f: { instrument?: string; genre?: string; mood?: string } = {}) {
  const w = [`state='published'`], v: unknown[] = [];
  if (f.instrument) { v.push(f.instrument); w.push(`$${v.length}=any(instrument_slugs)`); }
  if (f.genre) { v.push(f.genre); w.push(`$${v.length}=any(genres)`); }
  if (f.mood) { v.push(f.mood); w.push(`$${v.length}=any(moods)`); }
  return withItems(await q(`select ${PL} from playlists where ${w.join(' and ')} order by sort,slug`, v), 200);
}
export async function getPlaylist(slug: string) {
  return (await withItems(await q(`select ${PL} from playlists where slug=$1 and state='published'`, [slug])))[0] ?? null;
}
export const dayNo = () => Math.floor((Date.now() + 9 * 3600_000) / 86_400_000);
export async function getPairs(instrument?: string): Promise<Pair[]> {
  const rows = await q(`select id,title,note,segment_a,segment_b from pairs where state='published' ${instrument ? 'and instrument_slug=$1' : ''} order by sort,id`, instrument ? [instrument] : []);
  const clips = await getClips([...new Set(rows.flatMap(r => [r.segment_a, r.segment_b]))]); const by = new Map(clips.map(c => [c.id, c]));
  return rows.flatMap(r => { const a = by.get(r.segment_a), b = by.get(r.segment_b); return a && b ? [{ id: r.id, title: r.title, note: r.note, a, b }] : []; });
}
export async function todayPair(instrument: string) { const p = await getPairs(instrument); return p.length ? p[dayNo() % p.length] : null; }

const ST = `s.slug,v.title,v.dek,s.photo,s.instrument_slugs as instruments,v.blocks,s.published_at as "publishedAt"`;
export const getStories = (instrument?: string) => q<Story>(`select ${ST} from stories s join story_versions v on v.slug=s.slug and v.version=s.published_version where s.state='published' and s.published_at<=now() ${instrument ? 'and $1=any(s.instrument_slugs)' : ''} order by s.sort,s.published_at desc`, instrument ? [instrument] : []);
export const getStory = (slug: string) => one<Story>(`select ${ST} from stories s join story_versions v on v.slug=s.slug and v.version=s.published_version where s.state='published' and s.published_at<=now() and s.slug=$1`, [slug]);
export async function resolveBlocks(blocks: Block[]) {
  const ids = blocks.flatMap(b => b.type === 'segment' ? [b.segmentId] : b.type === 'pair' ? [b.a, b.b] : []);
  const clips = new Map([...await getClips([...new Set(ids)]), ...await getTracksById(blocks.flatMap(b => b.type === 'track' ? [b.audioNo] : []))].map(c => [c.id, c]));
  const lists = new Map<string, Playlist | null>(); for (const b of blocks) if ((b.type === 'playlist' || (b.type === 'video' && b.playlist !== 'v')) && !lists.has(b.playlist)) lists.set(b.playlist, await getPlaylist(b.playlist));
  const films = new Map<string, Film>((await getFilmsById(blocks.flatMap(b => b.type === 'video' && b.playlist === 'v' ? [b.videoId] : []))).map(f => [f.videoId, f]));
  return { clips, lists, films };
}
