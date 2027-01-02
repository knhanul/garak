'use client';
import { useSyncExternalStore } from 'react';
import { library } from './library.ts';
import { onAudio, player } from './player.ts';
import { allBad, makeQueue, markBad, nextAt, prevAt, shuffled, whyBad, type QItem, type Queue, type Repeat } from './queue.ts';

/** 화면에 보이는 YouTube 플레이어 하나. 공식 IFrame Player API만 쓰고, 화면에서 사라지면 소리도 멈춘다. */
export type TubeStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'blocked' | 'error' | 'ended' | 'allbad';
export interface TubeState { q: Queue | null; list: string | null; listTitle: string | null; status: TubeStatus; view: 'full' | 'dock' | 'bar'; why: string | null; official: string | null }
interface YT { loadVideoById(o: { videoId: string; startSeconds?: number }): void; playVideo(): void; pauseVideo(): void; stopVideo(): void; getCurrentTime(): number; getDuration(): number; destroy(): void }
type YTApi = { Player: new (el: HTMLElement, o: unknown) => YT };
const initial: TubeState = { q: null, list: null, listTitle: null, status: 'idle', view: 'full', why: null, official: null };
let s = initial, host: HTMLElement | null = null, yt: YT | null = null, ready = false, want: { id: string; at: number } | null = null, skip: ReturnType<typeof setTimeout> | undefined, beat: ReturnType<typeof setInterval> | undefined, slow: ReturnType<typeof setTimeout> | undefined; const subs = new Set<() => void>();
const set = (p: Partial<TubeState>) => { s = { ...s, ...p }; subs.forEach(f => f()); }, cur = () => s.q ? s.q.items[s.q.at] : undefined, wide = () => matchMedia('(min-width: 900px)').matches;
let api: Promise<YTApi> | null = null;
function load(): Promise<YTApi> {
  const w = window as unknown as { YT?: YTApi & { Player?: unknown }; onYouTubeIframeAPIReady?: () => void }; if (w.YT?.Player) return Promise.resolve(w.YT);
  return api ??= new Promise<YTApi>((ok, no) => { const before = w.onYouTubeIframeAPIReady; w.onYouTubeIframeAPIReady = () => { before?.(); ok(w.YT!); }; const el = document.createElement('script'); el.src = 'https://www.youtube.com/iframe_api'; el.async = true; el.onerror = () => no(new Error('api')); document.head.append(el); setTimeout(() => no(new Error('slow')), 12_000); }).catch(e => { api = null; throw e; });
}
const time = () => { try { return { at: yt?.getCurrentTime?.() || 0, dur: yt?.getDuration?.() || cur()?.duration || null }; } catch { return { at: 0, dur: null }; } };
function keep(done = false, now = false) { const c = cur(); if (!c || !ready || s.status === 'loading' && !done) return; const { at, dur } = time(); if (at < 3 && !done) return; library.played({ ref: `v/${c.videoId}`, label: c.title, channel: c.channel, at: done ? 0 : Math.floor(at), dur, list: s.list, done: done || (!!dur && at > dur - 10) }, now); }
/** 답이 오래 없으면 기다리게 두지 않고 이유와 바깥 길을 보여 준다. */
const watchdog = (ms = 15_000) => { clearTimeout(slow); slow = setTimeout(() => { if (s.status === 'loading') set({ status: 'blocked', why: '재생이 바로 시작되지 않았어요' }); }, ms); };
function start(at = 0) {
  const c = cur(); if (!c) return; clearTimeout(skip); player.pause(); if (s.q!.bad[c.videoId]) return fail(s.q!.bad[c.videoId]); set({ status: 'loading', why: null }); watchdog(); want = { id: c.videoId, at };
  if (yt && ready) { yt.loadVideoById({ videoId: c.videoId, startSeconds: at }); return; } if (yt || !host) return;
  void load().then(YT => { if (yt || !host || !want) return; const el = document.createElement('div'); host.replaceChildren(el); const first = want;
    yt = new YT.Player(el, { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: first.id, playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(first.at), origin: location.origin }, events: {
      onReady: () => { ready = true; if (!s.q) { yt?.stopVideo(); return; } if (want && want.id !== first.id) yt!.loadVideoById({ videoId: want.id, startSeconds: want.at }); else yt!.playVideo(); watchdog(5000); },
      onStateChange: (e: { data: number }) => { if (!s.q) return; if (e.data === 1) { clearTimeout(slow); player.pause(); if (s.view === 'bar') { yt?.pauseVideo(); return; } set({ status: 'playing', why: null }); } else if (e.data === 3) watchdog(); else if (e.data === 2) { set({ status: 'paused' }); keep(false, true); } else if (e.data === 0) ended(); },
      onError: (e: { data: number }) => { const c = cur(); if (c) { s = { ...s, q: markBad(s.q!, c.videoId, whyBad(e.data)) }; fail(whyBad(e.data)); } },
      onAutoplayBlocked: () => set({ status: 'blocked', why: '브라우저가 자동 재생을 막았어요' }) } }); }).catch(() => set({ status: 'error', why: 'YouTube 플레이어를 불러오지 못했어요. 연결을 확인하거나 YouTube에서 여세요' }));
}
function ended() { keep(true, true); const n = nextAt(s.q!, true); if (n === null) return set({ status: 'ended' }); go(n); if (document.hidden) { yt?.pauseVideo(); set({ status: 'blocked', why: '다음 곡을 준비했어요' }); } }
/** 틀 수 없는 영상. 이유를 보여 주고 잠시 뒤 다음으로 간다. 모두 안 되면 거기서 멈춘다. */
function fail(why: string) { clearTimeout(slow); try { yt?.stopVideo?.(); } catch { /* 아직 준비 전 */ } if (allBad(s.q!)) return set({ status: 'allbad', why }); const n = nextAt({ ...s.q!, repeat: s.q!.repeat === 'one' ? 'off' : s.q!.repeat }); set({ status: 'error', why }); if (n !== null && s.q!.items.length > 1) skip = setTimeout(() => go(n), 4000); }
function go(i: number, at = 0) { s = { ...s, q: { ...s.q!, at: i } }; start(at); }
export const tube = {
  get state() { return s; },
  attach(el: HTMLElement | null) { host = el; if (!el) { try { yt?.destroy(); } catch { /* 이미 없음 */ } yt = null; ready = false; } },
  /** at 을 주면 그 초부터 잇는다. 이용자가 누른 그 순간에만 부른다. */
  open(items: QItem[], i = 0, o: { list?: string | null; listTitle?: string | null; at?: number; official?: string | null } = {}) { if (!items.length) return; keep(false, true); set({ q: makeQueue(items, i), list: o.list ?? null, listTitle: o.listTitle ?? null, official: o.official ?? null, view: 'full' }); clearInterval(beat); beat = setInterval(() => { if (s.status === 'playing') keep(); }, 5000); start(o.at ?? 0); },
  jump(i: number) { if (!s.q) return; keep(false, true); go(i); },
  next() { if (!s.q) return; keep(false, true); const n = nextAt(s.q); if (n !== null) go(n); }, prev() { if (!s.q) return; if (time().at > 5 && ready && s.status !== 'error') return start(0); keep(false, true); const n = prevAt(s.q); if (n !== null) go(n); else start(0); },
  toggle() { if (s.status === 'playing') yt?.pauseVideo(); else tube.play(); },
  play() { if (!s.q) return; player.pause(); if (s.view === 'bar') set({ view: 'full' }); if (s.status === 'ended') return go(s.q.order[0]); if (yt && ready && want?.id === cur()?.videoId && s.status !== 'error') { yt.playVideo(); if (s.status !== 'playing') { set({ status: 'loading', why: null }); watchdog(); } } else start(want?.at ?? 0); },
  pause() { if (s.status === 'playing' || s.status === 'loading') { keep(false, true); yt?.pauseVideo?.(); set({ status: 'paused' }); clearTimeout(slow); } },
  /** PC는 구석의 작은 화면으로 계속 보이고, 휴대폰은 멈춘 뒤 이어 듣기 줄만 남긴다. */
  shrink() { if (!s.q || s.view !== 'full') return; if (wide()) set({ view: 'dock' }); else { tube.pause(); set({ view: 'bar' }); } },
  grow() { if (s.q) set({ view: 'full' }); },
  close() { if (!s.q) return; keep(false, true); clearTimeout(skip); clearTimeout(slow); clearInterval(beat); try { yt?.stopVideo?.(); } catch { /* 준비 전 */ } want = null; set({ ...initial }); },
  repeat(r: Repeat) { if (s.q) set({ q: { ...s.q, repeat: r } }); }, shuffle(on: boolean) { if (s.q) set({ q: shuffled(s.q, on) }); },
};
onAudio(() => { if (!s.q) return; tube.pause(); if (s.view === 'bar') tube.close(); });
if (typeof window !== 'undefined') addEventListener('pagehide', () => tube.pause());
export const useTube = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => s, () => initial);
