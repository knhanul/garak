'use client';
import { useEffect, useMemo, useRef } from 'react';
import { player, useAnalysis, usePlayer, windowOf, type Mode } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';

/** 음원에서 추정한 실제 음높이 곡선. 추정할 수 없는 곳은 비워 두고, 곡선이 없으면 음량 막대로 바꾼다. */
export function PitchLine({ clip, mode = 'context', tone = 'a', span, near, className, onSeek }: { clip: Clip; mode?: Mode; tone?: 'a' | 'b' | 'ink'; span?: number; near?: boolean; className?: string; onSeek?: (t: number) => void }) {
  const a = useAnalysis(clip), st = usePlayer(), head = useRef<HTMLDivElement>(null), w = windowOf(clip, mode), pad = Math.max(0.3, (clip.end - clip.start) * 0.35), from = near ? Math.max(w.from, clip.start - pad) : w.from, to = near ? Math.min(w.to, clip.end + pad) : w.to, len = to - from;
  const mine = st.clip?.id === clip.id && st.status !== 'idle', live = mine && st.status === 'playing';
  useEffect(() => {
    const el = head.current; if (!el) return; let id = 0;
    const draw = () => { const t = player.now(); el.style.transform = `translateX(${Math.min(1, Math.max(0, (t - from) / len)) * 100}%)`; if (live) id = requestAnimationFrame(draw); };
    if (mine) draw(); return () => cancelAnimationFrame(id);
  }, [mine, live, from, len, st]);
  const view = useMemo(() => {
    if (!a) return null;
    if (a.pitch) {
      const h = a.pitchHop, i0 = Math.round(from / h), i1 = Math.min(a.pitch.length, Math.round(to / h)), s0 = Math.round(clip.start / h), s1 = Math.round(clip.end / h);
      const inside = a.pitch.slice(s0, s1).filter((v): v is number => v !== null).sort((x, y) => x - y), all = a.pitch.slice(i0, i1).filter((v): v is number => v !== null);
      if (all.length > (i1 - i0) * 0.25) {
        const src = inside.length > 5 ? inside : [...all].sort((x, y) => x - y), mid = (src[0] + src[src.length - 1]) / 2, half = span ?? Math.max(220, (src[src.length - 1] - src[0]) / 2 + 90);
        // 화면 밖으로 잘리거나 서너 점뿐인 조각은 선이 아니라 잡음으로 보이므로 그리지 않는다.
        const runs: string[][] = [[]]; let last: number | null = null;
        for (let i = i0; i < i1; i++) { const v = a.pitch[i]; if (v === null || Math.abs(v - mid) > half) { last = null; continue; } if (last === null || Math.abs(v - last) > 500) runs.push([]); runs[runs.length - 1].push(`${(((i * h - from) / len) * 1000).toFixed(1)} ${(50 - ((v - mid) / half) * 44).toFixed(2)}`); last = v; }
        const d = runs.filter(r => r.length > 4).map(r => `M${r.join('L')}`).join('');
        return { kind: 'pitch' as const, d };
      }
    }
    const h = a.peakHop, p = a.peaks.slice(Math.floor(from / h), Math.ceil(to / h)), n = Math.min(90, p.length), bars = Array.from({ length: n }, (_, k) => Math.max(...p.slice(Math.floor((k * p.length) / n), Math.max(Math.floor((k * p.length) / n) + 1, Math.floor(((k + 1) * p.length) / n)))) / 255);
    return { kind: 'bars' as const, d: bars.map((v, k) => `M${((k + 0.5) / n) * 1000} ${50 - v * 42 - 1}V${50 + v * 42 + 1}`).join('') };
  }, [a, from, to, len, clip.start, clip.end, span]);
  const left = ((clip.start - from) / len) * 100, width = ((clip.end - clip.start) / len) * 100;
  return <div className={`pitch pitch-${tone} ${className ?? ''}`} data-kind={view?.kind ?? 'pending'} onClick={onSeek && (e => { const r = e.currentTarget.getBoundingClientRect(); onSeek(from + ((e.clientX - r.left) / r.width) * len); })}>
    {mode !== 'segment' && <span className="pitch-zone" style={{ left: `${left}%`, width: `${width}%` }} />}
    {view ? <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d={view.d} vectorEffect="non-scaling-stroke" /></svg> : <span className="pitch-flat" />}
    {mine && <div className="pitch-head" ref={head}><i /></div>}
  </div>;
}
