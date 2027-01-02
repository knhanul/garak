'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { stretch } from './dsp.ts';
import type { Clip } from './types.ts';

export type Mode = 'segment' | 'context' | 'full';
export type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export interface PlayerState { status: Status; clip: Clip | null; slot: 'A' | 'B' | null; mode: Mode; loop: boolean; rate: number; from: number; to: number }
export interface Analysis { duration: number; peakHop: number; peaks: number[]; pitchHop: number; pitch: (number | null)[] | null }

const ears = new Set<() => void>();
/** 사이트의 음원이 울리기 직전에 부른다. 다른 플레이어가 자리를 비켜 준다. */
export const onAudio = (f: () => void) => { ears.add(f); };
export function windowOf(c: Clip, mode: Mode): { from: number; to: number } {
  if (mode === 'full') return { from: 0, to: c.duration };
  const pad = mode === 'context' ? 2 : 0;
  return { from: Math.max(0, c.start - pad), to: Math.min(c.duration, c.end + pad) };
}
const url = (c: Clip, kind: string) => `/media/${c.audioNo}/${kind}?v=${c.v}`;

/**
 * 재생은 한 번에 하나뿐이다. 모든 요청은 번호표를 받고, 늦게 도착한 옛 요청은 버린다.
 * 디코딩한 소리에서 필요한 구간만 잘라 예약하므로 짧은 시김새도 표시한 시각에 정확히 시작한다.
 */
class Player {
  state: PlayerState = { status: 'idle', clip: null, slot: null, mode: 'context', loop: false, rate: 1, from: 0, to: 0 };
  private subs = new Set<() => void>(); private ctx: AudioContext | null = null; private node: AudioBufferSourceNode | null = null; private gain: GainNode | null = null;
  private ticket = 0; private t0 = 0; private offset = 0; private buffers = new Map<string, AudioBuffer>(); private abort: AbortController | null = null; private gap = 0; private after: (() => void) | null = null;
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.state;
  private set(p: Partial<PlayerState>) { this.state = { ...this.state, ...p }; this.subs.forEach(f => f()); }

  private context() {
    if (!this.ctx) {
      const s = navigator as unknown as { audioSession?: { type: string } }; if (s.audioSession) s.audioSession.type = 'playback';
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
    }
    return this.ctx;
  }
  private halt() {
    const n = this.node, g = this.gain, c = this.ctx; this.node = null; this.gain = null; if (!n || !c) return;
    n.onended = null; try { g?.gain.setValueAtTime(g.gain.value, c.currentTime); g?.gain.linearRampToValueAtTime(0, c.currentTime + 0.012); n.stop(c.currentTime + 0.015); } catch { /* 이미 멈춤 */ }
  }
  private raw = new Map<string, Promise<ArrayBuffer>>();
  private order() { return new Audio().canPlayType('audio/ogg; codecs="opus"') ? ['opus', 'aac'] : ['aac', 'opus']; }
  /** 곧 누를 것 같은 소리를 미리 받아 둔다. 데이터 절약을 켠 기기에서는 받지 않는다. */
  warm(c: Clip) {
    const key = `${c.audioNo}:${c.v}`; if (this.buffers.has(key) || this.raw.has(key) || (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const p = fetch(url(c, this.order()[0]), { signal: AbortSignal.timeout(20_000), priority: 'low' }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); });
    this.raw.set(key, p); p.catch(() => this.raw.delete(key)); while (this.raw.size > 4) this.raw.delete(this.raw.keys().next().value!);
  }
  private async buffer(c: Clip, signal: AbortSignal): Promise<AudioBuffer> {
    const key = `${c.audioNo}:${c.v}`, hit = this.buffers.get(key); if (hit) { this.buffers.delete(key); this.buffers.set(key, hit); return hit; }
    const ctx = this.context(), order = this.order(), warm = this.raw.get(key); let err: unknown;
    if (warm) try { const bytes = await warm; this.raw.delete(key); const b = await ctx.decodeAudioData(bytes); this.buffers.set(key, b); return b; } catch { this.raw.delete(key); if (signal.aborted) throw new Error('취소'); }
    for (const kind of order) {
      try {
        const r = await fetch(url(c, kind), { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) }); if (!r.ok) { err = new Error(String(r.status)); if (r.status === 404 || r.status === 503) break; continue; }
        const b = await ctx.decodeAudioData(await r.arrayBuffer()); this.buffers.set(key, b);
        while (this.buffers.size > 6) this.buffers.delete(this.buffers.keys().next().value!);
        return b;
      } catch (e) { err = e; if (signal.aborted) break; }
    }
    throw err;
  }
  async play(clip: Clip, o: Partial<Pick<PlayerState, 'slot' | 'mode' | 'loop' | 'rate'>> & { at?: number; next?: () => void } = {}) {
    const my = ++this.ticket; this.after = o.next ?? null; this.abort?.abort(); this.abort = new AbortController(); this.halt();
    const mode = o.mode ?? this.state.mode, { from, to } = windowOf(clip, mode), rate = o.rate ?? this.state.rate, loop = o.loop ?? this.state.loop;
    const ctx = this.context(); if (ctx.state !== 'running') void ctx.resume();
    this.offset = Math.min(Math.max(0, (o.at ?? from) - from), Math.max(0, to - from - 0.02));
    this.set({ clip, slot: o.slot === undefined ? null : o.slot, mode, rate, loop, from, to, status: 'loading' });
    ears.forEach(f => f());
    document.querySelectorAll('iframe[data-youtube]').forEach(f => (f as HTMLIFrameElement).contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":""}', 'https://www.youtube-nocookie.com'));
    try {
      const b = await this.buffer(clip, this.abort.signal); if (my !== this.ticket) return;
      if (ctx.state !== 'running') await ctx.resume(); if (my !== this.ticket) return;
      this.start(ctx, b, my);
    } catch { if (my === this.ticket) this.set({ status: 'error' }); }
  }
  private start(ctx: AudioContext, b: AudioBuffer, my: number) {
    const { from, to, rate, loop, mode } = this.state, a = Math.round(from * b.sampleRate), z = Math.min(b.length, Math.round(to * b.sampleRate));
    let chans: Float32Array<ArrayBuffer>[] = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).subarray(a, z));
    if (rate !== 1) { const m = new Float32Array(z - a); for (const c of chans) for (let i = 0; i < m.length; i++) m[i] += c[i] / chans.length; chans = [new Float32Array(stretch(m, b.sampleRate, rate))]; }
    this.gap = loop && mode !== 'full' ? 0.25 : 0;
    const len = chans[0].length, out = ctx.createBuffer(chans.length, len + Math.round(this.gap * b.sampleRate), b.sampleRate), fade = Math.min(Math.round(b.sampleRate * 0.004), len >> 2);
    chans.forEach((c, i) => { const d = out.getChannelData(i); d.set(c); for (let k = 0; k < fade; k++) { d[k] *= k / fade; d[len - 1 - k] *= k / fade; } });
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = out; n.loop = loop; n.connect(g).connect(ctx.destination);
    n.onended = () => { if (my === this.ticket && this.node === n) { this.node = null; this.offset = 0; const next = this.after; this.after = null; if (next) next(); else this.set({ status: 'paused' }); } };
    this.node = n; this.gain = g; this.t0 = ctx.currentTime + 0.01; n.start(this.t0, this.offset / rate); this.set({ status: 'playing' });
  }
  /** 지금 들리는 위치(원본 기준 초). */
  now(): number {
    const { status, from, to, rate } = this.state; if (status !== 'playing' || !this.ctx) return from + this.offset;
    const span = (to - from) / rate, total = span + this.gap; let t = this.ctx.currentTime - (this.ctx.outputLatency || 0) - this.t0 + this.offset / rate;
    if (t < 0) t = 0; if (this.state.loop) t %= total;
    return from + Math.min(t, span) * rate;
  }
  pause() { if (this.state.status === 'playing') { const at = this.now(); this.ticket++; this.halt(); this.offset = at - this.state.from; this.set({ status: 'paused' }); } else if (this.state.status === 'loading') { this.ticket++; this.abort?.abort(); this.set({ status: 'paused' }); } }
  resume() { const s = this.state; if (s.clip) void this.play(s.clip, { slot: s.slot, at: s.from + this.offset }); }
  seek(t: number) { const s = this.state; if (!s.clip) return; if (s.status === 'playing' || s.status === 'loading') void this.play(s.clip, { slot: s.slot, at: t }); else { this.offset = Math.min(Math.max(0, t - s.from), s.to - s.from); this.set({}); } }
  close() { this.ticket++; this.abort?.abort(); this.halt(); this.offset = 0; this.set({ status: 'idle', clip: null, slot: null }); }
  setRate(rate: number) { this.change({ rate }); }
  setLoop(loop: boolean) { this.change({ loop }); }
  setMode(mode: Mode) { const s = this.state; if (s.clip && (s.status === 'playing' || s.status === 'loading')) void this.play(s.clip, { slot: s.slot, mode }); else { this.offset = 0; this.set({ mode, ...(s.clip ? windowOf(s.clip, mode) : {}) }); } }
  private change(p: Partial<PlayerState>) { const s = this.state, at = this.now(); if (s.clip && (s.status === 'playing' || s.status === 'loading')) void this.play(s.clip, { slot: s.slot, at, ...p }); else this.set(p); }
}
export const player = new Player();
if (typeof window !== 'undefined') (window as unknown as { __garakPlayer: Player }).__garakPlayer = player;

const server: PlayerState = { status: 'idle', clip: null, slot: null, mode: 'context', loop: false, rate: 1, from: 0, to: 0 };
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.snapshot, () => server);
/** 재생 위치를 화면 주사율에 맞춰 돌려준다. 재생 중이 아닐 때는 다시 그리지 않는다. */
export function usePosition(active: boolean): number {
  const [t, set] = useState(0);
  useEffect(() => { if (!active) return; let id = 0; const f = () => { set(player.now()); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [active]);
  return t;
}
const cache = new Map<string, Promise<Analysis | null>>();
export function useAnalysis(c: Clip | null): Analysis | null | undefined {
  const key = c ? url(c, 'analysis') : ''; const [r, set] = useState<{ key: string; v: Analysis | null }>();
  useEffect(() => {
    if (!key) return; let live = true; let p = cache.get(key);
    if (!p) { p = fetch(key).then(x => x.ok ? x.json() as Promise<Analysis> : null).catch(() => null); cache.set(key, p); void p.then(v => { if (!v) cache.delete(key); }); }
    void p.then(v => { if (live) set({ key, v }); }); return () => { live = false; };
  }, [key]);
  return r?.key === key ? r.v : undefined;
}
