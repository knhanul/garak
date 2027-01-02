import { expect, type BrowserContext, type Page } from '@playwright/test';
import { seg } from '../helpers/fixture.ts';
import { E2E } from './env.ts';
export const A = seg(1), B = seg(2), CMP = `/compare?a=${A}&b=${B}`;
type S = { status: string; slot: string | null; from: number; to: number; clip: { id: string } | null; loop: boolean; rate: number; mode: string };
type W = { __garakPlayer: { state: S; now(): number } };
export const state = (p: Page) => p.evaluate(() => { const g = (window as unknown as W).__garakPlayer; return { ...g.state, now: g.now() }; });
export const playing = (p: Page, slot?: string) => expect.poll(async () => { const s = await state(p); return s.status === 'playing' && (!slot || s.slot === slot); }, { timeout: 6000 }).toBe(true);
export const ready = (p: Page) => expect(p.locator('.pitch[data-kind=pitch]').first()).toBeVisible();
export const mock = (o: object) => fetch(`${E2E.MOCK_URL}/__state`, { method: 'POST', body: JSON.stringify(o) }).then(r => r.json());
/** 지금 실제로 소리를 내는 노드 수. 겹쳐 나는지 확인한다. */
export const countNodes = (p: Page) => p.addInitScript(() => { const w = window as unknown as { __on: number }; w.__on = 0; const o = AudioBufferSourceNode.prototype.start, s = AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.start = function (...a: []) { w.__on++; (this as unknown as { k: boolean }).k = true; this.addEventListener('ended', () => off(this)); return o.apply(this, a); }; AudioBufferSourceNode.prototype.stop = function (...a: []) { off(this); return s.apply(this, a); }; const off = (n: AudioBufferSourceNode) => { const k = n as unknown as { k: boolean }; if (k.k) { k.k = false; w.__on--; } }; });
/** 공식 IFrame API를 흉내 낸 것. 실제 YouTube에는 연결하지 않고, 재생, 끝, 오류를 시험이 정한다. */
const API = `(() => { const all = []; window.__yt = { all, get last() { return all.at(-1); } };
class Player { constructor(el, o) { const f = document.createElement('iframe'); f.src = o.host + '/embed/' + o.videoId + '?enablejsapi=1'; f.width = '100%'; f.height = '100%'; f.title = 'YouTube'; el.replaceWith(f); this.f = f; this.o = o; this.id = o.videoId; this.t = o.playerVars.start || 0; this.log = [o.videoId]; all.push(this); setTimeout(() => { o.events.onReady({ target: this }); }, 20); }
fire(s) { this.s = s; this.o.events.onStateChange({ data: s, target: this }); } err(c) { this.o.events.onError({ data: c, target: this }); } bad() { return (window.__ytBad || {})[this.id]; }
loadVideoById(v) { this.id = v.videoId; this.t = v.startSeconds || 0; this.log.push(v.videoId); setTimeout(() => this.playVideo(), 20); } playVideo() { if (this.bad()) return this.err(this.bad()); if (window.__ytBlock) return this.o.events.onAutoplayBlocked(); this.fire(1); } pauseVideo() { if (this.s === 1) this.fire(2); } stopVideo() { this.s = 5; } getCurrentTime() { return this.t; } getDuration() { return 200; } destroy() { this.f.remove(); } }
window.YT = { Player }; window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(); })();`;
export async function youtube(c: BrowserContext) { await c.route(/youtube(-nocookie)?\.com|ytimg\.com/, r => r.request().url().endsWith('/iframe_api') ? r.fulfill({ contentType: 'text/javascript', body: API }) : r.fulfill({ contentType: 'text/html', body: '<title>YouTube</title>' })); }
type Y = { __yt: { last: { id: string; s: number; t: number; log: string[]; fire(n: number): void; err(n: number): void }; all: unknown[] }; __ytBad: Record<string, number>; __ytBlock: boolean };
export const tv = (p: Page) => p.evaluate(() => { const y = (window as unknown as Y).__yt; return y?.last ? { id: y.last.id, on: y.last.s === 1, log: y.last.log, players: document.querySelectorAll('iframe').length } : null; });
export const tvDo = (p: Page, what: 'end' | 'time', n = 0) => p.evaluate(([w, n]) => { const l = (window as unknown as Y).__yt.last; if (w === 'end') l.fire(0); else l.t = n as number; }, [what, n] as const);
