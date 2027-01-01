'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { saveSegment, type Result } from '@/app/admin/actions.ts';
import { player } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { PitchLine } from '@/components/PitchLine.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { Say } from './Act.tsx';
/** 구간의 시작과 끝을 0.05초씩 옮겨 들으며 맞춘다. 원본 시각은 따로 남아 있어 언제든 되돌린다. */
export function SegmentEdit({ clip, raw, edited, state, reason, note: n0 }: { clip: Clip; raw: [number, number]; edited: boolean; state: string; reason: string | null; note: string | null }) {
  const [start, setS] = useState(clip.start), [end, setE] = useState(clip.end), [note, setN] = useState(n0 ?? ''), [ok, setOk] = useState(state === 'ok'), [r, set] = useState<Result>(null), [wait, go] = useTransition(), router = useRouter();
  const c: Clip = { ...clip, start, end, id: `${clip.id}` }, r2 = (v: number) => Math.round(v * 1000) / 1000;
  const nudge = (k: 's' | 'e', d: number) => { player.pause(); if (k === 's') setS(v => r2(Math.max(0, Math.min(end - .05, v + d)))); else setE(v => r2(Math.min(clip.duration, Math.max(start + .05, v + d)))); };
  const field = (k: 's' | 'e', name: string, v: number, put: (n: number) => void) => <div className="sg-t"><span>{name}</span><button type="button" onClick={() => nudge(k, -.05)} aria-label={`${name} 0.05초 앞으로`}>−</button><input type="number" step="0.01" min="0" max={clip.duration} value={v} onChange={e => { player.pause(); put(Number(e.target.value)); }} aria-label={`${name} 초`} /><button type="button" onClick={() => nudge(k, .05)} aria-label={`${name} 0.05초 뒤로`}>+</button></div>;
  const save = (reset = false) => go(async () => { const x = await saveSegment(clip.id, clip.audioNo, { start, end, note, ok, reset }); set(x); if (x?.ok) { if (reset) { setS(raw[0]); setE(raw[1]); } router.refresh(); } });
  return <li className="sg" data-state={state}><div className="sg-head"><b>{clip.techniqueName}</b><span className="num">{(end - start).toFixed(2)}초</span>{edited && <em>조정함, 원본 {raw[0]}부터 {raw[1]}</em>}{reason && <em className="bad">{reason}</em>}</div>
    <PitchLine clip={c} mode="context" /><div className="sg-row">{field('s', '시작', start, setS)}{field('e', '끝', end, setE)}<PlayClip clip={c} mode="segment" className="btn btn-dark">구간만</PlayClip><PlayClip clip={c} mode="context" className="btn btn-line">앞뒤까지</PlayClip></div>
    <div className="sg-row"><label className="grow">메모<input value={note} onChange={e => setN(e.target.value)} /></label><label className="chk"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />검토 끝남</label><button type="button" className="btn btn-main" disabled={wait} onClick={() => save()}>구간 저장</button>{edited && <button type="button" className="btn btn-quiet" onClick={() => save(true)}>원본 시각으로</button>}<Say r={r} /></div></li>;
}
