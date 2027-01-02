'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { library } from '@/lib/library.ts';
import { Photo } from './Photo.tsx';
import { Sheet } from './Sheet.tsx';
export interface Inst { slug: string; name: string; photo: string; family: string }
/** 내 악기 고르기. 고르지 않아도 모든 화면을 쓸 수 있고, 언제든 뺄 수 있다. */
export function PickInstrument({ instruments, current, children, className = 'btn btn-line' }: { instruments: Inst[]; current: string | null; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false), router = useRouter(), set = (p: { main: string | null; listenOnly: boolean }) => { library.prefs(p); setOpen(false); router.refresh(); };
  return <><button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog">{children}</button>
    <Sheet open={open} onClose={() => setOpen(false)} title="주로 연주하는 악기"><ul className="pick">{instruments.map(i => <li key={i.slug}><button type="button" aria-pressed={i.slug === current} onClick={() => set({ main: i.slug, listenOnly: false })}><Photo name={i.photo} sizes="120px" decorative /><span><b>{i.name}</b>{i.family}</span></button></li>)}</ul>
      <div className="pick-more"><p>악기를 정하지 않아도 모두 보고 들을 수 있어요. 감상만 한다면 악기 추천을 접어 둡니다.</p><div className="pick-act"><button type="button" className="btn btn-line" onClick={() => set({ main: null, listenOnly: true })}>감상만 할게요</button>{current && <button type="button" className="btn btn-quiet" onClick={() => set({ main: null, listenOnly: false })}>내 악기 빼기</button>}</div></div></Sheet></>;
}
