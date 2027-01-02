import { GENRES } from '../config/genres.ts';
import { dayNo, searchClips } from './data.ts';
import { getFilms, getShows, getTracks, type Show } from './portal.ts';
import { hasTaste, type Taste } from './taste.ts';
import type { Clip } from './types.ts';
import { channelName, type Film } from './video.ts';
/** 맞춤 한 줄. 고른 것과 실제로 맞는 이유가 있는 자료만 올린다. 공통 편성은 여기서 바꾸지 않는다. */
export interface ForYou { films: { film: Film; why: string }[]; shows: { show: Show; why: string }[]; sound: { clip: Clip; why: string } | null }
type Named = { slug: string; name: string };
export function whyOf(t: Taste, x: { instruments: string[]; genres: string[]; title?: string; artists?: string[]; channelId?: string | null; channel?: string | null; region?: string }, insts: Named[]): { score: number; why: string } | null {
  const hit: [number, string][] = [], name = (s: string) => insts.find(i => i.slug === s)?.name ?? s, ar = t.artists.find(a => x.artists?.includes(a) || x.title?.includes(a)); if (ar) hit.push([6, `관심 연주자 ${ar}`]);
  if (t.main && x.instruments.includes(t.main)) hit.push([5, `내 악기 ${name(t.main)}`]); const i = t.interests.filter(s => s !== t.main && x.instruments.includes(s)); if (i.length) hit.push([4, `관심 악기 ${i.map(name).join(', ')}`]);
  const g = t.genres.filter(s => x.genres.includes(s)); if (g.length) hit.push([3, `관심 갈래 ${g.map(s => GENRES.find(y => y.slug === s)?.name ?? s).join(', ')}`]); if (x.channelId && t.channels.includes(x.channelId)) hit.push([3, `관심 채널 ${channelName(x.channel ?? '')}`]); if (x.region && t.regions.includes(x.region)) hit.push([2, `관심 지역 ${x.region}`]);
  return hit.length ? { score: hit.reduce((a, h) => a + h[0], 0), why: hit.slice(0, 2).map(h => h[1]).join(', ') } : null;
}
export async function forYou(t: Taste, insts: Named[], not: string[] = [], n = 4): Promise<ForYou | null> {
  if (!hasTaste(t)) return null; const day = dayNo(), [{ films }, shows] = await Promise.all([getFilms({ size: 5000, sort: 'pick', not }), getShows({ live: true, size: 300 })]);
  const turn = (id: string) => { let h = day; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 100) / 50; }, now = Date.now();
  const ranked = films.flatMap(film => { const w = whyOf(t, film, insts); return w && !film.short ? [{ film, why: w.why, s: w.score + (film.publishedAt && now - Date.parse(film.publishedAt) < 14 * 864e5 ? 2 : 0) + turn(film.videoId) }] : []; }).sort((a, b) => b.s - a.s);
  // 고른 악기가 여럿이면 하나가 자리를 다 차지하지 않게, 악기마다 하나씩 먼저 세운다.
  const want = [t.main, ...t.interests].filter((x): x is string => !!x), out: typeof ranked = []; for (const i of want) { const r = ranked.find(x => x.film.instruments.includes(i) && !out.includes(x)); if (r && out.length < n) out.push(r); } for (const r of ranked) if (out.length < n && !out.includes(r) && out.filter(x => x.film.channelId === r.film.channelId).length < 2) out.push(r); for (const r of ranked) if (out.length < n && !out.includes(r)) out.push(r);
  const seen = new Set<string>(), gigs = shows.flatMap(show => { const w = whyOf(t, show, insts); return w && !seen.has(show.title) && seen.add(show.title) ? [{ show, why: w.why, s: w.score }] : []; }).sort((a, b) => b.s - a.s || a.show.startsAt.localeCompare(b.show.startsAt)).slice(0, 2);
  const order = want.length ? [...want.slice(day % want.length), ...want.slice(0, day % want.length)] : []; let sound: ForYou['sound'] = null;
  for (const i of order) { const c = (await searchClips({ instrument: i, size: 12 })).clips, k = (c.length ? c : (await getTracks({ instrument: i, size: 12 })).tracks); if (k.length) { sound = { clip: k[day % k.length], why: `${i === t.main ? '내 악기' : '관심 악기'} ${insts.find(x => x.slug === i)?.name ?? ''}` }; break; } }
  if (!sound && t.genres.length) { const k = (await getTracks({ genre: t.genres[day % t.genres.length], size: 12 })).tracks; if (k.length) sound = { clip: k[day % k.length], why: `관심 갈래 ${GENRES.find(g => g.slug === t.genres[day % t.genres.length])?.name ?? ''}` }; }
  return { films: out.map(({ film, why }) => ({ film, why })), shows: gigs.map(({ show, why }) => ({ show, why })), sound };
}
