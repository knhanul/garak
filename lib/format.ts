export const sec = (s: number) => `${s.toFixed(1)}초`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** 재생목록 전체 주소. 목록 ID가 아닌 값은 거부해 엉뚱한 곳으로 보내지 않는다. */
export const isPlaylistId = (id: string) => /^(PL|UU|OL|FL)[\w-]{10,64}$/.test(id);
export const isVideoId = (id: string) => /^[\w-]{11}$/.test(id);
export function playlistUrl(id: string): string { if (!isPlaylistId(id)) throw new Error('재생목록 ID가 아닙니다'); const u = new URL('https://www.youtube.com/playlist'); u.searchParams.set('list', id); return u.href; }
export function videoUrl(video: string, list: string): string { if (!isVideoId(video) || !isPlaylistId(list)) throw new Error('영상 주소가 아닙니다'); const u = new URL('https://www.youtube.com/watch'); u.searchParams.set('v', video); u.searchParams.set('list', list); return u.href; }
export function parsePlaylistInput(s: string): string | null {
  const t = s.trim(); if (isPlaylistId(t)) return t;
  try { const u = new URL(t); if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null; const l = u.searchParams.get('list') ?? ''; return isPlaylistId(l) ? l : null; } catch { return null; }
}
const batchim = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
/** 악기 이름 뒤 조사. 해금으로 / 피리로 */
export const euro = (w: string) => w + (batchim(w) && batchim(w) !== 8 ? '으로' : '로');
export const eul = (w: string) => w + (batchim(w) ? '을' : '를');
export const eun = (w: string) => w + (batchim(w) ? '은' : '는');
export const wa = (w: string) => w + (batchim(w) ? '과' : '와');
