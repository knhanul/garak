import { GENRES, genreOf, TORI, type Genre } from '../config/genres.ts';
import { dayNo } from './data.ts';
import { one, q } from './db.ts';
import type { Clip } from './types.ts';
import type { Film } from './video.ts';

const V = `video_id as "videoId",coalesce(title_edit,title) as title,title as "sourceTitle",channel_title as channel,channel_id as "channelId",published_at as "publishedAt",duration_sec as duration,embeddable,is_short as short,
  instrument_slugs as instruments,genre_slugs as genres,moods,form,kind,note,pick`;
/** 공개했고, 지금 볼 수 있고, 30일 안에 확인한 영상만 낸다. */
const OPEN = `state='published' and availability='ok' and checked_at>now()-interval '30 days'`;
export interface FilmFilter { instrument?: string; genre?: string; mood?: string; form?: string; kind?: string; channel?: string; length?: string; q?: string; sort?: 'new' | 'pick'; not?: string[]; size?: number; page?: number }
export const LENGTHS: Record<string, [string, string]> = { short: ['5분 안쪽', 'duration_sec<=300'], mid: ['5분에서 20분', 'duration_sec>300 and duration_sec<=1200'], long: ['20분 넘게', 'duration_sec>1200'] };
export async function getFilms(f: FilmFilter = {}): Promise<{ total: number; films: Film[] }> {
  const w = [OPEN], v: unknown[] = [], add = (sql: string, x: unknown) => { v.push(x); w.push(sql.replaceAll('?', `$${v.length}`)); };
  if (f.instrument) add('?=any(instrument_slugs)', f.instrument); if (f.genre) add('?=any(genre_slugs)', f.genre); if (f.mood) add('?=any(moods)', f.mood);
  if (f.form) add('form=?', f.form); if (f.kind) add('kind=?', f.kind); if (f.channel) add('channel_id=?', f.channel); if (f.not?.length) add('not (video_id=any(?))', f.not);
  if (f.length && LENGTHS[f.length]) w.push(LENGTHS[f.length][1]);
  for (const x of (f.q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) add(`lower(concat_ws(' ',title,title_edit,channel_title,note,form,kind)) like ?`, `%${x.replace(/[%_\\]/g, m => '\\' + m)}%`);
  const sql = w.join(' and '), size = f.size ?? 24, off = ((f.page ?? 1) - 1) * size, order = f.sort === 'new' ? 'published_at desc nulls last,video_id' : 'pick desc,published_at desc nulls last,video_id';
  return { total: (await one(`select count(*) n from videos where ${sql}`, v))!.n as number, films: (await q<Film>(`select ${V} from videos where ${sql} order by ${order} limit ${size} offset ${off}`, v)).map(x => ({ ...x, publishedAt: x.publishedAt && new Date(x.publishedAt).toISOString() })) };
}
export const getFilm = async (id: string) => (await q<Film>(`select ${V} from videos where ${OPEN} and video_id=$1`, [id]))[0] ?? null;
export async function getFilmsById(ids: string[]): Promise<Film[]> { return ids.length ? q<Film>(`select ${V} from videos where ${OPEN} and video_id=any($1)`, [ids]) : []; }
/** 실제로 영상이 있는 조건만 고르게 한다. */
export async function filmFacets() {
  const arr = (c: string) => q<{ value: string; n: number }>(`select x as value,count(*) n from videos,unnest(${c}) x where ${OPEN} group by 1 order by 2 desc`), col = (c: string) => q<{ value: string; n: number }>(`select ${c} as value,count(*) n from videos where ${OPEN} and ${c} is not null group by 1 order by 2 desc`);
  const [instruments, genres, moods, forms, kinds, channels, lengths] = await Promise.all([arr('instrument_slugs'), arr('genre_slugs'), arr('moods'), col('form'), col('kind'), q<{ value: string; label: string; n: number }>(`select channel_id as value,max(channel_title) as label,count(*) n from videos where ${OPEN} and channel_id is not null group by 1 order by 3 desc`),
    Promise.all(Object.entries(LENGTHS).map(async ([value, [label, sql]]) => ({ value, label, n: (await one(`select count(*) n from videos where ${OPEN} and ${sql}`))!.n as number })))]);
  return { instruments, genres, moods, forms, kinds, channels, lengths: lengths.filter(l => l.n > 0) };
}
/** 갈래를 번갈아 세워, 같은 갈래나 같은 무대가 나란히 서지 않게 한다. */
export function mixed(pool: Film[], from = 0): Film[] {
  const lanes = GENRES.map(g => pool.filter(f => f.genres[0] === g.slug)).filter(l => l.length).map((l, i) => { const k = (from + i) % l.length; return [...l.slice(k), ...l.slice(0, k)]; }), k = lanes.length ? from % lanes.length : 0, order = [...lanes.slice(k), ...lanes.slice(0, k)], out: Film[] = [];
  for (let i = 0; order.some(l => l[i]); i++) for (const l of order) if (l[i]) out.push(l[i]);
  return [...out, ...pool.filter(f => !out.includes(f))];
}
/** 오늘의 영상. 날마다 추천 목록을 한 칸씩 돌리고, 곁에는 갈래가 겹치지 않는 영상만 둔다. */
export async function todayFilms(n = 4, day = dayNo()): Promise<Film[]> {
  const { films } = await getFilms({ sort: 'pick', size: 60 }), picks = films.filter(f => f.pick && !f.short), pool = picks.length >= n ? picks : films; if (!pool.length) return [];
  // 갈래를 번갈아 세워, 같은 갈래가 며칠씩 첫 화면을 차지하지 않게 한다.
  const lanes = GENRES.map(g => pool.filter(f => f.genres[0] === g.slug)).filter(l => l.length), turn: Film[] = []; for (let i = 0; turn.length < lanes.reduce((a, l) => a + l.length, 0); i++) for (const l of lanes) if (l[i]) turn.push(l[i]);
  for (const f of pool) if (!turn.includes(f)) turn.push(f);
  const out: Film[] = [], k = day % turn.length; for (const f of [...turn.slice(k), ...turn.slice(0, k)]) { if (out.length >= n) break; if (out.some(x => x.genres[0] === f.genres[0] || (out.length > 1 && x.channelId === f.channelId && out.filter(y => y.channelId === f.channelId).length > 1))) continue; out.push(f); }
  for (const f of turn) if (out.length < n && !out.includes(f)) out.push(f);
  return out;
}

/* ── 곡 전체로 듣는 음원. 시김새 표시가 없는 타악기와 갈래 탐색에 쓴다. ── */
const TRACK = `p.audio_no as id,p.audio_no as "audioNo",p.media_version as v,coalesce(p.title_edit,p.piece) as title,coalesce(p.instrument_slug,'') as instrument,coalesce(i.name,p.inst_name,'국악기') as "instrumentName",null as technique,'전체' as "techniqueName",0 as start,p.duration as "end",p.duration,p.jangdan_name as jangdan`;
export interface SoundQuery { instrument?: string; genre?: string; kind?: string; jangdan?: string; tori?: string; emotion?: string; tempo?: string; span?: string; q?: string; technique?: string; page?: number; size?: number }
export const TEMPOS: Record<string, [string, string]> = { slow: ['느리게 (60 아래)', 'p.bpm<60'], mid: ['보통 (60에서 100)', 'p.bpm>=60 and p.bpm<100'], fast: ['빠르게 (100 위)', 'p.bpm>=100'] };
export const SPANS: Record<string, [string, string]> = { s: ['30초 안쪽', 'p.duration<=30'], m: ['30초에서 2분', 'p.duration>30 and p.duration<=120'], l: ['2분 넘게', 'p.duration>120'] };
/** 음원과 구간 검색이 함께 쓰는 조건. 구간 검색에서는 p 가 그 구간이 든 음원이다. */
export function soundWhere(f: SoundQuery, v: unknown[], skip?: keyof SoundQuery): string[] {
  const w: string[] = [], add = (k: keyof SoundQuery, sql: string, x: unknown) => { if (!x || k === skip) return; v.push(x); w.push(sql.replaceAll('?', `$${v.length}`)); };
  add('instrument', 'p.instrument_slug=?', f.instrument); add('kind', 'p.classification=?', f.kind); add('jangdan', 'p.jangdan_name=?', f.jangdan); add('tori', 'p.tori_code=?', f.tori && `gk:tori.${f.tori}`);
  add('genre', 'p.classification=any(?)', f.genre && (GENRES.find(g => g.slug === f.genre)?.classes ?? ['없는 갈래']));
  add('emotion', 'exists(select 1 from audio_emotions e where e.audio_no=p.audio_no and e.code_name=?)', f.emotion);
  if (f.tempo && skip !== 'tempo' && TEMPOS[f.tempo]) w.push(TEMPOS[f.tempo][1]); if (f.span && skip !== 'span' && SPANS[f.span]) w.push(SPANS[f.span][1]);
  return w;
}
const TF = 'playable p left join instruments i on i.slug=p.instrument_slug';
export async function getTracks(f: SoundQuery = {}): Promise<{ total: number; tracks: Clip[] }> {
  const v: unknown[] = [], w = ['true', `p.classification is distinct from '창작>효과음'`, ...soundWhere(f, v)], size = f.size ?? 24, off = ((f.page ?? 1) - 1) * size;
  for (const x of (f.q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) { v.push(`%${x.replace(/[%_\\]/g, m => '\\' + m)}%`); w.push(`(p.search like $${v.length} or p.title_edit ilike $${v.length} or lower(i.name||' '||array_to_string(i.aliases,' ')) like $${v.length})`); }
  const sql = w.join(' and ');
  return { total: (await one(`select count(*) n from ${TF} where ${sql}`, v))!.n as number, tracks: await q<Clip>(`select ${TRACK} from ${TF} where ${sql} order by (p.duration between 20 and 400) desc,md5(p.audio_no) limit ${size} offset ${off}`, v) };
}
export const getTracksById = (ids: string[]) => ids.length ? q<Clip>(`select ${TRACK} from ${TF} where p.audio_no=any($1)`, [ids]) : Promise.resolve([] as Clip[]);
/** 갈래마다 오늘 들을 음원 하나. 악기가 되도록 겹치지 않게 고른다. */
export async function genreSamples(day = dayNo()): Promise<Map<string, Clip>> {
  const out = new Map<string, Clip>(), used = new Set<string>();
  const rows = await q<Clip & { classification: string }>(`select ${TRACK},p.classification from ${TF} where p.classification=any($1) and p.duration<=600 order by (p.duration between 15 and 420) desc,md5(p.audio_no||$2)`, [GENRES.flatMap(g => g.classes), String(day)]);
  for (const g of GENRES) { const mine = rows.filter(r => g.classes.includes(r.classification)), r = mine.find(x => !used.has(x.instrument)) ?? mine[0]; if (r) { used.add(r.instrument); const { classification: _, ...c } = r; void _; out.set(g.slug, c); } }
  return out;
}
export interface GenreStat extends Genre { films: number; sounds: number; lists: number }
export async function genreStats(): Promise<GenreStat[]> {
  const [vs, as, ls] = await Promise.all([q(`select x as g,count(*) n from videos,unnest(genre_slugs) x where ${OPEN} group by 1`), q(`select classification as c,count(*) n from playable group by 1`), q(`select x as g,count(*) n from playlists,unnest(genre_slugs) x where state='published' group by 1`)]);
  return GENRES.map(g => ({ ...g, films: vs.find(r => r.g === g.slug)?.n ?? 0, sounds: as.filter(r => g.classes.includes(r.c)).reduce((a, r) => a + r.n, 0), lists: ls.find(r => r.g === g.slug)?.n ?? 0 }));
}
/** 지금 조건에서 실제로 소리가 있는 값만 돌려준다. 자기 항목의 조건은 빼고 세어 다른 값으로 옮겨 갈 수 있게 한다. */
export async function soundFacets(f: SoundQuery, segments: boolean) {
  const from = segments ? `segments s join playable p using(audio_no) left join techniques t on t.gk_code=s.gk_code` : 'playable p', base = segments ? [`s.state='ok'`, 't.slug is not null'] : [`p.classification is distinct from '창작>효과음'`];
  const run = async (skip: keyof SoundQuery, sel: string, extra: string, limit = 30) => { const v: unknown[] = [], w = [...base, ...soundWhere(f, v, skip)]; if (segments && f.technique && skip !== 'technique') { v.push(f.technique); w.push(`t.slug=$${v.length}`); } w.push(`${sel} is not null`); return q<{ value: string; n: number }>(`select ${sel} as value,count(*) n from ${from}${extra} where ${w.join(' and ')} group by 1 order by 2 desc limit ${limit}`, v); };
  const [instruments, classes, jangdan, tori, emotions, techniques, tempo, span] = await Promise.all([run('instrument', 'p.instrument_slug', ''), run('genre', 'p.classification', ''), run('jangdan', 'p.jangdan_name', '', 16), run('tori', 'p.tori_code', ''), run('emotion', 'e.code_name', ' join audio_emotions e on e.audio_no=p.audio_no', 14), segments ? run('technique', 't.slug', '') : [],
    run('tempo', `case when p.bpm<60 then 'slow' when p.bpm<100 then 'mid' when p.bpm>=100 then 'fast' end`, ''), run('span', `case when p.duration<=30 then 's' when p.duration<=120 then 'm' else 'l' end`, '')]);
  return { instruments, techniques, jangdan, emotions, tori: tori.filter(t => TORI[t.value]).map(t => ({ value: t.value.replace('gk:tori.', ''), label: TORI[t.value].name, n: t.n })), genres: GENRES.map(g => ({ value: g.slug, label: g.name, n: classes.filter(c => genreOf(c.value)?.slug === g.slug).reduce((a, c) => a + c.n, 0) })).filter(g => g.n), tempo: Object.entries(TEMPOS).flatMap(([value, [label]]) => { const n = tempo.find(t => t.value === value)?.n; return n ? [{ value, label, n }] : []; }), span: Object.entries(SPANS).flatMap(([value, [label]]) => { const n = span.find(t => t.value === value)?.n; return n ? [{ value, label, n }] : []; }) };
}

/** 화면에 쓸 이름. 주소 이름을 한글로 바꾼다. */
export const names = (insts: { slug: string; name: string }[]) => ({ inst: (xs: string[]) => xs.flatMap(x => insts.find(i => i.slug === x)?.name ?? []), genre: (xs: string[]) => xs.flatMap(x => GENRES.find(g => g.slug === x)?.name ?? []), film: (f: Film) => [...f.genres.slice(0, 1).flatMap(x => GENRES.find(g => g.slug === x)?.name ?? []), ...f.instruments.slice(0, 2).flatMap(x => insts.find(i => i.slug === x)?.name ?? [])] });
/** 악기마다 대표로 들려줄 음원 하나. */
export async function instrumentSamples(): Promise<Map<string, Clip>> { const rows = await q<Clip>(`select distinct on (p.instrument_slug) ${TRACK} from ${TF} where p.instrument_slug is not null and p.classification is distinct from '창작>효과음' and p.duration<=600 order by p.instrument_slug,(p.duration between 15 and 300) desc,(p.classification like '%산조' or p.classification like '%풍류' or p.classification like '%사물') desc,md5(p.audio_no)`); return new Map(rows.map(r => [r.instrument, r])); }
export async function filmCounts() { return new Map((await q(`select x as k,count(*) n from videos,unnest(instrument_slugs) x where ${OPEN} group by 1`)).map(r => [r.k as string, r.n as number])); }

/* ── 공연 ── */
export interface Show { id: number; title: string; startsAt: string; venue: string; region: string; host: string; price: string | null; url: string; note: string | null; instruments: string[]; genres: string[]; source: string; checkedAt: string }
export async function getShows(f: { instrument?: string; genre?: string; region?: string; month?: string; q?: string; size?: number } = {}): Promise<Show[]> {
  const w = [`state='published'`, `starts_at>now()-interval '3 hours'`], v: unknown[] = [], add = (sql: string, x?: string) => { if (x) { v.push(x); w.push(sql.replaceAll('?', `$${v.length}`)); } };
  add('?=any(instrument_slugs)', f.instrument); add('?=any(genre_slugs)', f.genre); add('region=?', f.region); add(`to_char(starts_at at time zone 'Asia/Seoul','YYYY-MM')=?`, f.month);
  for (const x of (f.q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) add(`lower(concat_ws(' ',title,venue,host,note)) like ?`, `%${x.replace(/[%_\\]/g, m => '\\' + m)}%`);
  return (await q<Show>(`select id,title,starts_at as "startsAt",venue,region,host,price,url,note,instrument_slugs as instruments,genre_slugs as genres,source,checked_at as "checkedAt" from performances where ${w.join(' and ')} order by starts_at,id limit ${f.size ?? 100}`, v)).map(s => ({ ...s, startsAt: new Date(s.startsAt).toISOString(), checkedAt: new Date(s.checkedAt).toISOString() }));
}
/** 홈에 올릴 공연. 같은 이름의 상설 공연이 줄줄이 나오지 않게 한 번만 세운다. */
export const soonShows = async (n = 4) => { const seen = new Set<string>(); return (await getShows({ size: 30 })).filter(s => !seen.has(s.title) && seen.add(s.title)).slice(0, n); };
