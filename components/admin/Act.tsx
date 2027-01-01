'use client';
import { useRouter } from 'next/navigation';
import { useActionState, useState, useTransition } from 'react';
import type { Result } from '@/app/admin/actions.ts';
export function Say({ r }: { r: Result }) { return r && <div className="say" data-ok={r.ok} role={r.ok ? 'status' : 'alert'}><p>{r.message}</p>{r.problems && <ul>{r.problems.map(p => <li key={p}>{p}</li>)}</ul>}</div>; }
/** 저장 결과를 버튼 바로 곁에 알려 주는 폼. */
export function Form({ action, submit, className, children, danger }: { action: (p: Result, f: FormData) => Promise<Result>; submit: string; className?: string; children?: React.ReactNode; danger?: boolean }) {
  const [r, run, wait] = useActionState(action, null);
  return <form action={run} className={className}>{children}<div className="adm-do"><button className={`btn ${danger ? 'btn-line' : 'btn-main'}`} disabled={wait}>{wait ? '하는 중' : submit}</button><Say r={r} /></div></form>;
}
export function Act({ run, children, className = 'btn btn-line', confirm }: { run: () => Promise<Result>; children: React.ReactNode; className?: string; confirm?: string }) {
  const [r, set] = useState<Result>(null), [wait, go] = useTransition(), [ask, setAsk] = useState(false), router = useRouter();
  const fire = () => { setAsk(false); go(async () => { set(await run()); router.refresh(); }); };
  return <span className="adm-act">{ask ? <span className="adm-ask"><span>{confirm}</span><button type="button" className="btn btn-dark" onClick={fire}>네</button><button type="button" className="btn btn-quiet" onClick={() => setAsk(false)}>아니요</button></span> : <button type="button" className={className} disabled={wait} onClick={() => confirm ? setAsk(true) : fire()}>{wait ? '하는 중' : children}</button>}<Say r={r} /></span>;
}
