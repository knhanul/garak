import { GENRES } from '../config/genres.ts';
import { one, q, tx } from './db.ts';
import { env } from './env.ts';
import { getFilms } from './portal.ts';
import { settings } from './settings.ts';
import { channelName, type Film } from './video.ts';
import { createList, planSync, runSync, setListPrivacy, type Op } from './youtube.ts';

/** 누니 국악의 편성. 규칙에 맞는 공개 영상으로 채우고, 모자라면 공개하지 않는다. */
export interface Rule { instruments?: string[]; genres?: string[]; moods?: string[]; forms?: string[]; kinds?: string[]; channels?: string[]; words?: string[]; minSec?: number; manual?: boolean }
export interface Edition { slug: string; title: string; blurb: string; category: string; rule: Rule; items: string[]; pinned: string[]; excluded: string[]; proposed: string[] | null; proposed_at: Date | null; state: 'draft' | 'published' | 'withdrawn'; auto_web: boolean; auto_sync: boolean; min_items: number; max_items: number; playlist_slug: string | null; version: number; sort: number; updated_at: Date; updated_by: string | null }
export const EDITIONS: [slug: string, title: string, category: string, blurb: string, rule: Rule][] = [
  ['haegeum-solo', '해금 독주', '악기', '해금 한 대가 끌고 가는 연주를 모았습니다.', { instruments: ['haegeum'], forms: ['독주'] }],
  ['gayageum-line', '가야금 선율', '악기', '가야금이 앞에 서는 연주를 모았습니다.', { instruments: ['gayageum'] }],
  ['daegeum-hour', '대금 한 시간', '악기', '대금 소리를 이어서 듣습니다.', { instruments: ['daegeum'] }],
  ['geomungo-ajaeng', '거문고와 아쟁', '악기', '낮고 굵은 두 현악기를 나란히 듣습니다.', { instruments: ['geomungo', 'ajaeng'] }],
  ['piri-taepyeongso', '피리와 태평소', '악기', '겹서로 부는 두 관악기의 연주입니다.', { instruments: ['piri', 'taepyeongso'] }],
  ['morning', '아침의 국악', '일상', '고요하고 따뜻한 연주로 하루를 엽니다.', { moods: ['고요한', '따뜻한'] }],
  ['rainy-haegeum', '비 오는 날의 해금', '일상', '깊고 고요한 해금 연주를 골랐습니다.', { instruments: ['haegeum'], moods: ['깊은', '고요한'] }],
  ['reading', '책 읽는 시간', '일상', '노랫말 없이 조용히 흐르는 연주입니다.', { moods: ['고요한', '깊은'], forms: ['독주', '중주'] }],
  ['evening-pungnyu', '저녁 풍류', '일상', '느리게 펼쳐지는 정악과 정가를 듣습니다.', { genres: ['jeongak', 'jeongga'] }],
  ['walk-changjak', '산책길 창작국악', '일상', '오늘 만든 국악 가운데 걸으며 듣기 좋은 연주입니다.', { genres: ['changjak'], moods: ['흥겨운', '따뜻한', '힘찬'] }],
  ['haegeum-recital', '해금 발표회 후보곡', '연주자', '무대에 올릴 곡을 찾을 때 들어 볼 해금 연주입니다.', { instruments: ['haegeum'], forms: ['독주', '중주', '협주'] }],
  ['gayageum-pop', '가야금 대중음악', '연주자', '가야금으로 듣는 창작과 대중음악입니다.', { instruments: ['gayageum'], genres: ['changjak'] }],
  ['sanjo-deep', '산조 깊이 듣기', '연주자', '악기와 유파가 다른 산조를 이어서 듣습니다.', { genres: ['sanjo'] }],
  ['same-tune', '같은 곡 다른 악기', '연주자', '한 곡을 서로 다른 악기로 듣습니다. 곡이 같은지 확인한 영상만 넣습니다.', { manual: true }],
  ['ensemble-concerto', '국악 실내악과 협연', '연주자', '여럿이 함께 만드는 중주와 협주를 모았습니다.', { forms: ['중주', '협주'] }],
];
const E = 'slug,title,blurb,category,rule,items,pinned,excluded,proposed,proposed_at,state,auto_web,auto_sync,min_items,max_items,playlist_slug,version,sort,updated_at,updated_by';
export const fits = (r: Rule, f: Film) => { const any = (a?: string[], b: string[] = []) => !a?.length || a.some(x => b.includes(x)), t = `${f.title} ${f.sourceTitle}`.toLowerCase(); return !r.manual && !f.short && any(r.instruments, f.instruments) && any(r.genres, f.genres) && any(r.moods, f.moods) && any(r.forms, f.form ? [f.form] : []) && any(r.kinds, f.kind ? [f.kind] : []) && any(r.channels, f.channelId ? [f.channelId] : []) && (!r.words?.length || r.words.some(w => t.includes(w.toLowerCase()))) && (!r.minSec || (f.duration ?? 0) >= r.minSec); };
/** 새로 넣을 것은 앞에, 이미 있던 것은 그 순서대로. 한 채널이 절반을 넘지 않게 하되, 모자라면 그대로 둔다. */
export function fill(e: Pick<Edition, 'rule' | 'items' | 'pinned' | 'excluded' | 'max_items'>, films: Film[]): string[] {
  const by = new Map(films.map(f => [f.videoId, f])), ok = (id: string) => by.has(id) && !e.excluded.includes(id), pin = e.pinned.filter(ok), old = e.items.filter(i => ok(i) && !pin.includes(i) && (e.rule.manual || fits(e.rule, by.get(i)!))), fresh = films.filter(f => !e.excluded.includes(f.videoId) && !pin.includes(f.videoId) && !old.includes(f.videoId) && fits(e.rule, f)).map(f => f.videoId);
  const all = [...pin, ...fresh, ...old], cap = Math.max(3, Math.ceil(Math.min(all.length, e.max_items) / 2)), n = new Map<string, number>(), head: string[] = [], rest: string[] = [];
  for (const id of all) { const c = by.get(id)!.channelId ?? '', k = (n.get(c) ?? 0) + 1; n.set(c, k); (k <= cap || pin.includes(id) ? head : rest).push(id); } return [...head, ...rest].slice(0, e.max_items);
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export const allEditions = () => q<Edition>(`select ${E} from editions order by sort,slug`);
export const oneEdition = (slug: string) => one<Edition>(`select ${E} from editions where slug=$1`, [slug]);
/** 순서를 바꿔 반영하고 이전 판을 남긴다. */
export async function applyItems(slug: string, items: string[], by: string, publish = false) {
  return tx(async c => { const e = (await c.query(`select ${E} from editions where slug=$1 for update`, [slug])).rows[0] as Edition | undefined; if (!e) throw new Error('없는 편성입니다'); const ids = [...new Set(items)]; if (ids.length && (await c.query(`select count(*) n from videos where video_id=any($1) and state='published'`, [ids])).rows[0].n < ids.length) throw new Error('공개하지 않은 영상이 들어 있습니다');
    await c.query('insert into edition_versions(slug,version,items,by) values($1,$2,$3,$4) on conflict do nothing', [slug, e.version, e.items, e.updated_by ?? '처음']); const v = e.version + 1, pub = publish && ids.length >= e.min_items && e.state === 'draft'; await c.query('insert into edition_versions(slug,version,items,by) values($1,$2,$3,$4)', [slug, v, ids, by]);
    await c.query(`update editions set items=$2,proposed=null,proposed_at=null,version=$3,updated_at=now(),updated_by=$4,state=case when $5 then 'published' else state end where slug=$1`, [slug, ids, v, by, pub]); return { version: v, published: pub }; });
}
export async function revertEdition(slug: string, version: number, by: string) { const o = await one('select items from edition_versions where slug=$1 and version=$2', [slug, version]); if (!o) throw new Error('없는 판입니다'); return applyItems(slug, o.items, by); }
/** 규칙을 고친 뒤 그 목록 하나만 다시 짜 변경안으로 둔다. */
export async function proposeOne(slug: string) { const e = await oneEdition(slug); if (!e) return; const next = fill(e, (await getFilms({ size: 5000, sort: 'pick' })).films), diff = !same(next, e.items); await q('update editions set proposed=$2,proposed_at=case when $2::text[] is null then null else now() end where slug=$1', [slug, diff ? next : null]); return diff; }
/** 월요일 편성. 웹은 허용한 목록만 저절로 바꾸고, 공식 채널은 허용한 범위에서만 쓴다. */
export async function proposeAll() {
  const { films } = await getFilms({ size: 5000, sort: 'pick' }), r = { looked: 0, proposed: 0, applied: 0, opened: 0, short: 0, synced: 0, waiting: 0, notes: [] as string[] }, w = (await settings()).youtubeWrite;
  for (const e of await allEditions()) { if (e.state === 'withdrawn') continue; r.looked++; const next = fill(e, films); if (next.length < e.min_items) r.short++;
    if (!same(next, e.items)) { if (e.auto_web && next.length >= e.min_items) { const a = await applyItems(e.slug, next, '자동 규칙', true); r.applied++; if (a.published) r.opened++; } else { await q('update editions set proposed=$2,proposed_at=now() where slug=$1', [e.slug, next]); r.proposed++; } }
    if (!e.playlist_slug || !w.on) continue; try { const s = await syncEdition(e.slug, e.auto_sync ? w.maxOps : 0); if (s === 'done') r.synced++; else if (s === 'waiting') r.waiting++; } catch (x) { r.notes.push(`${e.title}: ${(x as Error).message}`); } }
  return r;
}
/** 공식 목록에 반영할 계획. 더하기와 자리 옮기기만, 정한 수 안에서, 원격이 우리가 마지막으로 둔 그대로일 때만 저절로 실행한다. */
export async function syncEdition(slug: string, autoMax: number): Promise<'same' | 'waiting' | 'done'> {
  const e = (await oneEdition(slug))!; if (!e.playlist_slug) throw new Error('이어진 공식 목록이 없습니다'); if (await one(`select 1 from sync_runs where playlist_slug=$1 and state in('approved','running','paused')`, [e.playlist_slug])) return 'waiting';
  const open = (await q(`select video_id from videos where video_id=any($1) and state='published' and availability='ok'`, [e.items])).map(r => r.video_id), id = await planSync(e.playlist_slug, e.items.filter(i => open.includes(i)), 'edition'), run = (await one('select plan,before_ids from sync_runs where id=$1', [id]))!, ops = (run.plan as { ops: Op[] }).ops;
  if (!ops.length) { await q(`update sync_runs set state='cancelled' where id=$1`, [id]); return 'same'; } const last = await one(`select after_ids from sync_runs where playlist_slug=$1 and state='done' order by id desc limit 1`, [e.playlist_slug]), touched = last ? !same(last.after_ids, run.before_ids) : run.before_ids.length > 0;
  if (touched) { await q(`update sync_runs set error='YouTube에서 직접 바꾼 내용이 있습니다. 확인하고 반영해 주세요' where id=$1`, [id]); return 'waiting'; } if (!autoMax || ops.length > autoMax || ops.some(o => o.op === 'delete')) return 'waiting';
  await q(`update sync_runs set state='approved',approved_by='자동 규칙',updated_at=now() where id=$1`, [id]); await q(`insert into audit_log(actor,action,target,detail) values('자동 규칙','sync-approve',$1,$2)`, [`${e.playlist_slug}#${id}`, JSON.stringify({ ops: ops.length })]); return (await runSync(id)).state === 'done' ? 'done' : 'waiting';
}
/** 공식 채널에 비공개 목록을 만들고 편성과 잇는다. */
export async function createOfficial(slug: string) {
  if (!(await settings()).youtubeWrite.on) throw new Error('공식 채널 쓰기가 꺼져 있습니다. 관리 > 자동화에서 먼저 켜 주세요'); if (!env.youtubeChannelId) throw new Error('YOUTUBE_CHANNEL_ID가 없어 대상 채널을 확인할 수 없습니다');
  const e = await oneEdition(slug); if (!e) throw new Error('없는 편성입니다'); if (e.playlist_slug) throw new Error('이미 이어진 공식 목록이 있습니다'); if (e.items.length < e.min_items) throw new Error(`영상이 ${e.min_items}편 이상이어야 합니다. 지금 ${e.items.length}편입니다`);
  const l = await createList(`nuni-gugak:${slug}`, `${e.title} | 누니 국악`, `${e.blurb}\n\n웹에서 이어 듣기: ${env.siteUrl}/listen/${slug}`), ps = `official-${slug}`;
  await q(`insert into playlists(slug,youtube_id,title,blurb,channel_url,state,managed,privacy,sort) values($1,$2,$3,$4,$5,'draft',true,'private',900) on conflict(slug) do update set youtube_id=$2,managed=true`, [ps, l.id, e.title, e.blurb, `https://www.youtube.com/channel/${env.youtubeChannelId}`]); await q('update editions set playlist_slug=$2 where slug=$1', [slug, ps]); return { ...l, playlist: ps };
}
export async function openOfficial(slug: string, to: 'public' | 'unlisted' | 'private') {
  if (!(await settings()).youtubeWrite.on) throw new Error('공식 채널 쓰기가 꺼져 있습니다'); const p = await one('select p.slug,p.youtube_id from editions e join playlists p on p.slug=e.playlist_slug where e.slug=$1', [slug]); if (!p) throw new Error('이어진 공식 목록이 없습니다');
  await setListPrivacy(p.youtube_id, to); await q('update playlists set privacy=$2,updated_at=now() where slug=$1', [p.slug, to]);
}
/** 한 번 반영한 일을 그 전 순서로 되돌리는 계획을 세운다. 되돌리기도 미리보기와 승인을 거친다. */
export async function planRestore(runId: number) { const r = await one(`select playlist_slug,before_ids from sync_runs where id=$1`, [runId]); if (!r) throw new Error('없는 기록입니다'); return planSync(r.playlist_slug, r.before_ids, 'restore'); }

/* ── 화면 ── */
export interface EditionView { slug: string; title: string; blurb: string; category: string; films: Film[]; official: string | null; updatedAt: string }
export async function getEditions(f: { instrument?: string; genre?: string } = {}): Promise<EditionView[]> {
  const rows = await q(`select e.slug,e.title,e.blurb,e.category,e.items,e.min_items,e.updated_at,case when p.privacy='public' then p.youtube_id end official from editions e left join playlists p on p.slug=e.playlist_slug where e.state='published' order by e.sort,e.slug`); if (!rows.length) return [];
  const by = new Map((await getFilms({ size: 5000 })).films.map(x => [x.videoId, x])); return rows.map(r => ({ slug: r.slug, title: r.title, blurb: r.blurb, category: r.category, official: r.official, updatedAt: r.updated_at.toISOString(), films: (r.items as string[]).flatMap(i => by.get(i) ?? []) })).filter(e => e.films.length >= 3 && (!f.instrument || e.films.filter(x => x.instruments.includes(f.instrument!)).length * 2 >= e.films.length) && (!f.genre || e.films.filter(x => x.genres.includes(f.genre!)).length * 2 >= e.films.length));
}
export const getEdition = async (slug: string) => (await getEditions()).find(e => e.slug === slug) ?? null;
export const ruleText = (r: Rule, inst: (xs: string[]) => string[]) => r.manual ? '직접 고른 영상만' : [r.instruments && inst(r.instruments).join('나 '), r.genres && r.genres.map(g => GENRES.find(x => x.slug === g)?.name ?? g).join('나 '), r.forms?.join('나 '), r.moods?.join('나 '), r.channels && '정한 채널', r.words && `제목에 ${r.words.join(', ')}`].filter(Boolean).join(', ') || '모든 영상';
export const channelsOf = (fs: Film[]) => [...new Set(fs.map(f => channelName(f.channel)).filter(Boolean))];
