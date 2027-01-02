import { one, q } from './db.ts';
import { getFilms } from './portal.ts';
import { addDays, kday } from './time.ts';
import type { Film } from './video.ts';
/** 오늘의 가락. 날짜마다 한 번 정해 두고 그날은 바꾸지 않는다. */
export interface Past { day: string; items: string[] }
const mix = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** 이레 안에 나온 영상과 자주 나온 채널을 뒤로 미룬다. 고를 것이 모자라면 반복 제한만 푼다. */
export function composeDay(pool: Film[], past: Past[], day: string, n = 4): { items: string[]; mode: 'new' | 'again' } {
  const last = new Map<string, string>(), week = addDays(day, -7), ch = new Map<string, number>(), lead = new Map<string, number>(), info = new Map(pool.map(f => [f.videoId, f]));
  for (const p of [...past].sort((a, b) => a.day.localeCompare(b.day))) { if (p.day >= day) continue; p.items.forEach((i, k) => { last.set(i, p.day); if (p.day >= week) { const c = info.get(i)?.channelId ?? ''; ch.set(c, (ch.get(c) ?? 0) + 1); const g = info.get(i)?.genres[0] ?? ''; if (!k) lead.set(g, (lead.get(g) ?? 0) + 1); } }); }
  const rank = (f: Film, first: boolean) => { const l = last.get(f.videoId), b = !l ? 0 : l < week ? 1 : 2; return [b === 2 ? 1 : 0, first && !f.pick && !f.note ? 1 : 0, first ? lead.get(f.genres[0] ?? '') ?? 0 : 0, b, b === 2 ? Date.parse(l!) / 864e5 : 0, ch.get(f.channelId ?? '') ?? 0, f.pick ? 0 : 1, mix(f.videoId + day) / 2 ** 32] as number[]; };
  const less = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }, out: Film[] = [], ok = pool.filter(f => !f.short);
  const fits = [(f: Film) => !out.some(x => x.genres[0] === f.genres[0]) && !out.some(x => x.channelId === f.channelId), (f: Film) => !out.some(x => x.genres[0] === f.genres[0]) && out.filter(x => x.channelId === f.channelId).length < 2, (f: Film) => out.filter(x => x.channelId === f.channelId).length < 2, () => true];
  while (out.length < n) { let hit: Film | undefined; const first = !out.length, left = ok.filter(f => !out.includes(f)).map(f => ({ f, r: rank(f, first) })).sort((a, b) => less(a.r, b.r)); if (!left.length) break; for (const fit of fits) { const c = left.find(x => fit(x.f)); if (c) { hit = c.f; break; } } out.push(hit!); }
  return { items: out.map(f => f.videoId), mode: out.length && last.has(out[0].videoId) ? 'again' : 'new' };
}
const past = async (day: string) => (await q(`select to_char(day,'YYYY-MM-DD') as day,items from daily_picks where day<$1 order by day desc limit 400`, [day])) as Past[];
export async function makeDay(day = kday(), by = '예약 작업') {
  const had = await one('select items,mode from daily_picks where day=$1', [day]); if (had) return { items: had.items as string[], mode: had.mode as 'new' | 'again', made: false };
  const { films } = await getFilms({ size: 5000, sort: 'pick' }), p = composeDay(films, await past(day), day); if (!p.items.length) return { ...p, made: false };
  await q('insert into daily_picks(day,items,mode,made_by) values($1,$2,$3,$4) on conflict do nothing', [day, p.items, p.mode, by]); const now = await one('select items,mode from daily_picks where day=$1', [day]); return { items: now!.items as string[], mode: now!.mode as 'new' | 'again', made: true };
}
/** 오늘 보여 줄 영상. 그사이 막힌 영상은 빼고 채우되, 나머지 자리는 그대로 둔다. */
export async function today(n = 4, day = kday()): Promise<{ films: Film[]; again: boolean }> {
  const p = await makeDay(day, '첫 방문'), { films } = await getFilms({ size: 5000, sort: 'pick' }), by = new Map(films.map(f => [f.videoId, f])), out = p.items.flatMap(i => by.get(i) ?? []);
  if (out.length < n) for (const i of composeDay(films.filter(f => !out.includes(f)), [{ day: addDays(day, -1), items: p.items }], day, n - out.length).items) out.push(by.get(i)!);
  return { films: out.slice(0, n), again: p.mode === 'again' };
}
