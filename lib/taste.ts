/** 관심사. 주로 연주하는 악기는 하나까지, 나머지는 얼마든지 고른다. 브라우저와 서버가 같은 모양을 쓴다. */
export interface Taste { main: string | null; interests: string[]; genres: string[]; artists: string[]; channels: string[]; regions: string[]; listenOnly: boolean }
export const noTaste = (): Taste => ({ main: null, interests: [], genres: [], artists: [], channels: [], regions: [], listenOnly: false });
export const COOKIE = 'garak_taste';
const list = (v: unknown, n: number, len = 30) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && !!x.trim() && x.length <= len))].slice(0, n) : [];
/** 쿠키에는 추천에 쓰는 값만 짧게 담는다. 이름과 메모, 기록은 담지 않는다. */
export const packTaste = (t: Taste) => { const empty = !t.main && !t.listenOnly && ![t.interests, t.genres, t.artists, t.channels, t.regions].some(x => x.length); return empty ? '' : encodeURIComponent(JSON.stringify([t.main ?? '', t.interests.slice(0, 20), t.genres, t.artists.slice(0, 10), t.channels.slice(0, 20), t.regions, t.listenOnly ? 1 : 0])); };
export function readTaste(raw: string | undefined, old: { inst?: string; listen?: string } = {}): Taste {
  const t = noTaste(); if (raw) try { let s = raw; if (s.startsWith('%')) s = decodeURIComponent(s); const a = JSON.parse(s) as unknown[]; if (Array.isArray(a)) return { main: typeof a[0] === 'string' && a[0] && !a[6] ? a[0].slice(0, 30) : null, interests: list(a[1], 20), genres: list(a[2], 12), artists: list(a[3], 10), channels: list(a[4], 20), regions: list(a[5], 20), listenOnly: !!a[6] }; } catch { /* 손상된 값은 고르지 않은 것으로 본다 */ }
  return { ...t, listenOnly: old.listen === '1', main: old.listen === '1' ? null : old.inst?.slice(0, 30) || null };
}
/** 헤더에 적을 말. '해금 외 2개' */
export function tasteText(t: Taste, name: (slug: string) => string | undefined): string | null {
  const insts = [...new Set([t.main, ...t.interests].filter((x): x is string => !!x))], first = insts[0] && name(insts[0]), all = insts.length + t.genres.length + t.artists.length + t.channels.length + t.regions.length;
  if (first) return all > 1 ? `${first} 외 ${all - 1}개` : first; if (all) return `관심사 ${all}개`; return t.listenOnly ? '감상 전용' : null;
}
export const hasTaste = (t: Taste) => !!t.main || [t.interests, t.genres, t.artists, t.channels, t.regions].some(x => x.length > 0);
