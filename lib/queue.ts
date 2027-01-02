import { channelName, type Film } from './video.ts';
/** 이어 듣기의 순서. 화면도 YouTube도 모르고, 다음에 무엇을 틀지만 정한다. */
export interface QItem { videoId: string; title: string; channel: string | null; note?: string | null; duration?: number | null; embeddable?: boolean | null }
export const toItem = (f: Film): QItem => ({ videoId: f.videoId, title: f.title, channel: channelName(f.channel), note: f.note, duration: f.duration, embeddable: f.embeddable });
export type Repeat = 'off' | 'all' | 'one';
export interface Queue { items: QItem[]; at: number; order: number[]; repeat: Repeat; shuffle: boolean; bad: Record<string, string> }
const plain = (n: number) => Array.from({ length: n }, (_, i) => i);
/** 퍼가기를 막은 영상은 처음부터 건너뛸 자리로 적어 둔다. */
export const makeQueue = (items: QItem[], at = 0): Queue => ({ items, at: Math.min(Math.max(0, at), Math.max(0, items.length - 1)), order: plain(items.length), repeat: 'off', shuffle: false, bad: Object.fromEntries(items.filter(i => i.embeddable === false).map(i => [i.videoId, '다른 사이트에서 재생할 수 없게 한 영상이에요'])) });
const ok = (q: Queue, i: number) => !!q.items[i] && !q.bad[q.items[i].videoId];
/** 더 틀 것이 하나도 없는지. */
export const allBad = (q: Queue) => q.items.every((_, i) => !ok(q, i));
/** 다음 자리. 저절로 넘어갈 때만 한 곡 반복을 따른다. 없으면 null. */
export function nextAt(q: Queue, auto = false): number | null {
  if (auto && q.repeat === 'one' && ok(q, q.at)) return q.at; const k = q.order.indexOf(q.at); for (let n = 1; n <= q.order.length; n++) { const j = k + n; if (j >= q.order.length && q.repeat !== 'all') return null; const i = q.order[j % q.order.length]; if (ok(q, i) && (i !== q.at || q.repeat === 'all')) return i; } return null;
}
export function prevAt(q: Queue): number | null { const k = q.order.indexOf(q.at); for (let n = 1; n <= q.order.length; n++) { const j = k - n; if (j < 0 && q.repeat !== 'all') return null; const i = q.order[(j + q.order.length) % q.order.length]; if (ok(q, i) && i !== q.at) return i; } return null; }
/** 섞어도 지금 듣는 곡은 그대로 맨 앞에 둔다. */
export function shuffled(q: Queue, on: boolean, rnd: () => number = Math.random): Queue { if (!on) return { ...q, shuffle: false, order: plain(q.items.length) }; const rest = plain(q.items.length).filter(i => i !== q.at); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } return { ...q, shuffle: true, order: [q.at, ...rest] }; }
export const markBad = (q: Queue, videoId: string, why: string): Queue => ({ ...q, bad: { ...q.bad, [videoId]: why } });
/** YouTube 플레이어가 주는 오류 번호를 사람 말로. */
export const whyBad = (code: number) => code === 100 ? '지워졌거나 비공개로 바뀐 영상이에요' : code === 101 || code === 150 ? '다른 사이트나 지금 지역에서 재생할 수 없는 영상이에요' : code === 153 ? '브라우저가 재생에 필요한 정보를 막았어요' : code === 2 ? '영상 번호가 맞지 않아요' : '이 기기에서 재생하지 못했어요';
