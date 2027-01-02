'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
export interface Group { key: string; label: string; options: { value: string; label: string; n?: number }[] }
/** 고른 값은 모두 주소에 남는다. 공유한 주소와 뒤로 가기에서 같은 목록이 열린다. 앞의 lead 개 묶음만 밖에 두고 나머지는 창에서 고른다. */
export function FilterBar({ groups: raw, total, unit, lead = 2, sorts }: { groups: Group[]; total: number; unit: string; lead?: number; sorts?: { value: string; label: string }[] }) {
  const sp = useSearchParams(), path = usePathname(), router = useRouter(), [open, setOpen] = useState(false), [busy, go] = useTransition(), groups = raw.filter(g => g.options.length > 1 || (g.key === 'free' && g.options.length > 0) || sp.get(g.key));
  const push = (n: URLSearchParams) => { n.delete('page'); go(() => router.push(`${path}${n.size ? `?${n}` : ''}`, { scroll: false })); };
  const set = (k: string, v: string | null) => { const n = new URLSearchParams(sp); if (v === null || n.get(k) === v) n.delete(k); else n.set(k, v); push(n); };
  const on = groups.flatMap(g => { const v = sp.get(g.key); if (!v) return []; return [{ k: g.key, l: g.options.find(x => x.value === v)?.label ?? v }]; }), hidden = groups.length > lead;
  const body = (gs: Group[], id: string) => gs.map(g => <fieldset key={g.key} className="fgroup"><legend>{g.label}</legend><div className="chips">{g.options.map(o => <button type="button" key={o.value} id={`${id}-${g.key}-${o.value}`} aria-pressed={sp.get(g.key) === o.value} onClick={() => set(g.key, o.value)}>{o.label}{o.n !== undefined && <span className="num"> {o.n}</span>}</button>)}</div></fieldset>);
  return <div className="filters" aria-busy={busy}>
    <div className="filters-wide">{body(groups.slice(0, lead), 'w')}</div>
    <div className="filters-bar"><button type="button" className="btn btn-line filters-open" data-more={hidden ? '' : undefined} onClick={() => setOpen(true)} aria-haspopup="dialog"><Icon name="filter" />고르기{on.length > 0 && <span className="num"> {on.length}</span>}</button>
      <div className="chips">{on.map(x => <button type="button" key={x.k} aria-pressed="true" onClick={() => set(x.k, null)}>{x.l}<Icon name="close" size={16} /><span className="sr">빼기</span></button>)}{on.length > 1 && <button type="button" onClick={() => { const n = new URLSearchParams(sp); groups.forEach(g => n.delete(g.key)); push(n); }}>모두 빼기</button>}</div>
      <p role="status" className="num">{total.toLocaleString('ko-KR')}{unit}</p>{sorts && <div className="seg" role="group" aria-label="차례">{sorts.map((s, i) => <button key={s.value} type="button" aria-pressed={(sp.get('sort') ?? sorts[0].value) === s.value} onClick={() => set('sort', i === 0 ? null : s.value)}>{s.label}</button>)}</div>}</div>
    <Sheet open={open} onClose={() => setOpen(false)} title="어떤 걸 찾으세요?">{body(groups, 's')}<button type="button" className="btn btn-main sheet-go" onClick={() => setOpen(false)}>{total.toLocaleString('ko-KR')}{unit} 보기</button></Sheet>
  </div>;
}
