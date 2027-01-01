'use client';
import { useState } from 'react';
import { library, useLibrary } from '@/lib/library.ts';
import type { Kind } from '@/lib/merge.ts';
export function Memo({ kind, id }: { kind: Kind; id: string }) {
  const { lib, ready, user } = useLibrary(), mine = lib.memos.filter(m => m.kind === kind && m.ref === id && !m.deleted), [draft, setDraft] = useState<string | null>(null), cur = mine.find(m => !m.conflict) ?? mine[0];
  const [done, setDone] = useState(false);
  return <div className="memo"><label htmlFor={`memo-${id}`}>내 메모</label><textarea id={`memo-${id}`} rows={3} maxLength={4000} disabled={!ready} value={draft ?? cur?.body ?? ''} onChange={e => { setDraft(e.target.value); setDone(false); }} placeholder="다시 듣고 싶은 지점, 연주할 때 해 볼 것" />
    {mine.filter(m => m !== cur).map(m => <p key={m.id} className="memo-other"><strong>다른 기기에서 쓴 메모</strong>{m.body}<button type="button" className="btn btn-quiet" onClick={() => library.memo(kind, id, '', m.id)}>지우기</button></p>)}
    <div className="memo-foot"><span>{user ? '나만 볼 수 있고 누니 계정에 저장돼요' : '나만 볼 수 있고 이 기기에 저장돼요'}</span><button type="button" className="btn btn-dark" disabled={draft === null || draft === (cur?.body ?? '')} onClick={() => { library.memo(kind, id, draft ?? '', cur?.id); setDraft(null); setDone(true); }}>{done && draft === null ? '저장했어요' : '메모 저장'}</button></div></div>;
}
