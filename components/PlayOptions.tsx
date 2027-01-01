'use client';
import { player, usePlayer, type Mode } from '@/lib/player.ts';
import { Icon } from './Icon.tsx';
const MODES: [Mode, string][] = [['segment', '구간만'], ['context', '앞뒤 2초'], ['full', '전체']];
export function PlayOptions({ segmented = true }: { segmented?: boolean }) {
  const st = usePlayer();
  return <div className="opts">
    {segmented && <div role="group" aria-label="들을 범위" className="seg">{MODES.map(([m, l]) => <button key={m} type="button" aria-pressed={st.mode === m} onClick={() => player.setMode(m)}>{l}</button>)}</div>}
    <div role="group" aria-label="빠르기" className="seg">{[0.5, 0.75, 1].map(r => <button key={r} type="button" aria-pressed={st.rate === r} onClick={() => player.setRate(r)}>{r === 1 ? '원래 빠르기' : `${r}배`}</button>)}</div>
    <button type="button" className="opt-loop" aria-pressed={st.loop} onClick={() => player.setLoop(!st.loop)}><Icon name="loop" />{st.loop ? '반복 중' : '반복'}</button>
  </div>;
}
