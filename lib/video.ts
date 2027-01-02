import { isPlaylistId, isVideoId } from './format.ts';
/** 화면에서 쓰는 낱개 영상. title 은 운영자가 다듬은 제목이고 sourceTitle 은 YouTube 원제다. */
export interface Film {
  videoId: string; title: string; sourceTitle: string; channel: string | null; channelId: string | null; publishedAt: string | null; duration: number | null; embeddable: boolean | null; short: boolean;
  instruments: string[]; genres: string[]; moods: string[]; form: string | null; kind: string | null; note: string | null; pick: boolean; reason?: string | null;
}
/** 공식 썸네일 주소. 자르거나 글자를 얹지 않고 16:9 그대로 쓴다. */
export const thumb = (id: string, size: 'mq' | 'hq720' | 'sd' = 'mq') => { if (!isVideoId(id)) throw new Error('영상 번호가 아닙니다'); return `https://i.ytimg.com/vi/${id}/${size === 'mq' ? 'mqdefault' : size === 'sd' ? 'sddefault' : 'hq720'}.jpg`; };
export const filmUrl = (id: string) => { if (!isVideoId(id)) throw new Error('영상 번호가 아닙니다'); return `https://www.youtube.com/watch?v=${id}`; };
export const embedUrl = (id: string, list?: string) => { if (!isVideoId(id)) throw new Error('영상 번호가 아닙니다'); const u = new URL(`https://www.youtube-nocookie.com/embed/${id}`); if (list && isPlaylistId(list)) u.searchParams.set('list', list); for (const [k, v] of Object.entries({ enablejsapi: '1', playsinline: '1', autoplay: '1', rel: '0' })) u.searchParams.set(k, v); return u.href; };
/** 채널 이름 뒤의 영문 병기만 덜어 낸다. */
export const channelName = (s: string | null) => (s ?? '').replace(/\s*\(.*\)$/, '').replace(/^국립국악원 National Gugak Center$/, '국립국악원').replace(/^LEENALCHI$/, '이날치').replace(/^HAEPAARY$/, '해파리');
const DAY = 86_400_000;
export function ago(iso: string, now = Date.now()): string { const d = Math.floor((now - new Date(iso).getTime()) / DAY); if (d < 1) return '오늘 올라옴'; if (d < 31) return `${d}일 전`; if (d < 365) return `${Math.floor(d / 30.4)}개월 전`; return `${new Date(iso).getFullYear()}년`; }
/** 제목에서 악기와 갈래를 어림한다. 후보에 미리 적어 둘 뿐이고, 운영자가 확인해야 공개된다. */
export function guess(title: string, insts: { slug: string; name: string; aliases: string[] }[], genres: { slug: string; words: string[] }[]) {
  const t = title.toLowerCase(), has = (w: string) => w.length > 1 && t.includes(w.toLowerCase());
  return { instruments: insts.filter(i => has(i.name) || (i.name === '북' ? /(^|[\s(])북([\s,)]|$)/.test(t) : i.aliases.some(has))).map(i => i.slug), genres: genres.filter(g => g.words.some(has)).map(g => g.slug) };
}
