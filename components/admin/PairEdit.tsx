'use client';
import { useState } from 'react';
import { savePair } from '@/app/admin/actions.ts';
import { Picker } from '@/components/Compare.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { Sheet } from '@/components/Sheet.tsx';
import type { Clip } from '@/lib/types.ts';
import { Act } from './Act.tsx';
type N = { slug: string; name: string };
export function PairEdit({ id, title: t0, note: n0, a: a0, b: b0, state: s0, sort: o0, instruments, techniques }: { id: number | null; title: string; note: string; a: Clip | null; b: Clip | null; state: string; sort: number; instruments: N[]; techniques: N[] }) {
  const [title, setT] = useState(t0), [note, setN] = useState(n0), [a, setA] = useState(a0), [b, setB] = useState(b0), [pub, setP] = useState(s0 === 'published'), [sort, setO] = useState(o0), [slot, setSlot] = useState<'A' | 'B' | null>(null);
  const side = (k: 'A' | 'B', c: Clip | null) => <div className="pair-side" data-k={k}><b>{k}</b><span>{c ? `${c.instrumentName} ${c.title} ${c.techniqueName}` : '아직 고르지 않음'}</span>{c && <PlayClip clip={c} className="btn btn-quiet">듣기</PlayClip>}<button type="button" className="btn btn-line" onClick={() => setSlot(k)}>고르기</button></div>;
  return <div className="pair-edit"><div className="adm-grid"><label className="wide">제목<input value={title} onChange={e => setT(e.target.value)} /></label><label className="wide">듣는 도움말<input value={note} onChange={e => setN(e.target.value)} /></label></div>{side('A', a)}{side('B', b)}
    <div className="sg-row"><label>순서<input type="number" value={sort} onChange={e => setO(Number(e.target.value))} /></label><label className="chk"><input type="checkbox" checked={pub} onChange={e => setP(e.target.checked)} />공개</label><Act className="btn btn-main" run={() => savePair(id, { title, note, a: a?.id ?? '', b: b?.id ?? '', state: pub ? 'published' : 'draft', sort })}>{id ? '비교 저장' : '비교 만들기'}</Act></div>
    <Sheet open={!!slot} onClose={() => setSlot(null)} title={`${slot ?? ''}에 넣을 소리`}>{slot && <Picker instruments={instruments} techniques={techniques} start={(slot === 'A' ? a : b) ?? undefined} onPick={c => { if (slot === 'A') setA(c); else setB(c); setSlot(null); }} />}</Sheet></div>;
}
