'use client';
import { useActionState } from 'react';
import type { Result } from '@/app/admin/actions.ts';
import { Say } from './Act.tsx';
/** 목록에서 고른 것을 한꺼번에 처리한다. 확인란은 form="pick-many" 로 이 폼에 들어온다. */
export function PickMany({ action }: { action: (p: Result, f: FormData) => Promise<Result> }) {
  const [r, run, wait] = useActionState(action, null), all = (on: boolean) => document.querySelectorAll<HTMLInputElement>('input[name=ids][form=pick-many]').forEach(x => { x.checked = on; });
  return <form id="pick-many" action={run} className="adm-do pick-many"><button type="button" className="btn btn-quiet" onClick={() => all(true)}>모두 고르기</button><button type="button" className="btn btn-quiet" onClick={() => all(false)}>고른 것 풀기</button><button name="to" value="published" className="btn btn-main" disabled={wait}>고른 영상 공개</button><button name="to" value="excluded" className="btn btn-line" disabled={wait}>고른 영상 제외</button><Say r={r} /></form>;
}
