'use client';
import { useEffect, useRef } from 'react';
import { player, usePlayer, type Mode } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { sec } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { PitchLine } from './PitchLine.tsx';

/** A·B 두 줄. 줄을 누르면 그 소리가, 가운데 버튼을 누르면 A 다음 B가 이어서 난다. */
export function PairPlayer({ a, b, mode = 'context', controls, label = true }: { a: Clip; b: Clip; mode?: Mode; controls?: boolean; label?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // 두 소리가 화면에 들어오고 첫 화면이 다 그려진 뒤에 미리 받는다.
  useEffect(() => { const el = box.current; if (!el) return; let t: ReturnType<typeof setTimeout>; const o = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(() => { player.warm(a); player.warm(b); o.disconnect(); }, document.readyState === 'complete' ? 500 : 1800); }, { threshold: 0.2 }); o.observe(el); return () => { clearTimeout(t); o.disconnect(); }; }, [a, b]);
  const st = usePlayer(), m = controls ? st.mode : mode;
  const on = (s: 'A' | 'B') => st.slot === s && st.clip?.id === (s === 'A' ? a : b).id ? st.status : 'idle';
  const playing = on('A') === 'playing' || on('B') === 'playing' || on('A') === 'loading' || on('B') === 'loading';
  const one = (s: 'A' | 'B') => on(s) === 'playing' ? player.pause() : void player.play(s === 'A' ? a : b, { slot: s, mode: m, ...(controls ? {} : { loop: false, rate: 1 }) });
  const both = () => playing ? player.pause() : void player.play(a, { slot: 'A', mode: m, loop: false, ...(controls ? {} : { rate: 1 }), next: () => void player.play(b, { slot: 'B', mode: m, loop: false }) });
  const lane = (s: 'A' | 'B', c: Clip) => <div className="lane" data-slot={s} data-status={on(s)} key={s}>
    <button type="button" className="lane-key" onClick={() => one(s)} aria-pressed={on(s) === 'playing'} aria-label={`${s} ${c.title} ${c.techniqueName} ${on(s) === 'playing' ? '멈추기' : '듣기'}`}>
      <b>{s}</b><Icon name={on(s) === 'playing' ? 'pause' : 'play'} size={20} />
    </button>
    <div className="lane-body">
      {label && <p className="lane-name"><strong>{c.title}</strong><span>{c.instrumentName} {c.techniqueName}</span><span className="num">{sec(c.end - c.start)}</span><em role="status">{on(s) === 'playing' ? '듣는 중' : on(s) === 'loading' ? '불러오는 중' : ''}</em></p>}
      <PitchLine clip={c} mode={m} tone={s === 'A' ? 'a' : 'b'} onSeek={st.clip?.id === c.id ? t => player.seek(t) : undefined} />
      {on(s) === 'error' && <p className="lane-error" role="alert">이 소리를 아직 불러오지 못했어요 <button type="button" onClick={() => one(s)}>다시 듣기</button></p>}
    </div>
  </div>;
  return <div className="pair" ref={box}>{lane('A', a)}{lane('B', b)}
    <button type="button" className="btn btn-pair" onClick={both}><Icon name={playing ? 'pause' : 'play'} size={20} />{playing ? '멈추기' : 'A와 B 번갈아 듣기'}</button>
  </div>;
}
