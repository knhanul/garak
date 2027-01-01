'use client';
import { player, usePlayer } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { Icon } from './Icon.tsx';
/** 동그란 단추는 어디서나 이 자리에서 소리를 낸다. */
export function PlayKey({ clip: c, label }: { clip: Clip; label: string }) {
  const st = usePlayer(), on = st.clip?.id === c.id && (st.status === 'playing' || st.status === 'loading'), whole = c.id === c.audioNo;
  return <button type="button" className="row-key" aria-pressed={on} aria-label={`${label} ${on ? '멈추기' : '듣기'}`} onPointerDown={() => player.warm(c)} onClick={() => on ? player.pause() : void player.play(c, { mode: whole ? 'full' : 'context', loop: false, rate: 1 })}><Icon name={on ? 'pause' : 'play'} size={20} /></button>;
}
