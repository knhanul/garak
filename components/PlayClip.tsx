'use client';
import { player, usePlayer, type Mode } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { Icon } from './Icon.tsx';
export function PlayClip({ clip, mode = 'context', className = 'btn btn-main', children }: { clip: Clip; mode?: Mode; className?: string; children: React.ReactNode }) {
  const st = usePlayer(), on = st.clip?.id === clip.id && st.mode === mode && (st.status === 'playing' || st.status === 'loading');
  return <button type="button" className={className} aria-pressed={on} onClick={() => on ? player.pause() : void player.play(clip, { mode, loop: false })}><Icon name={on ? 'pause' : 'play'} />{on ? '멈추기' : children}</button>;
}
