'use client';
import { library, useLibrary } from '@/lib/library.ts';
import type { Kind } from '@/lib/merge.ts';
import { Icon } from './Icon.tsx';
export function SaveButton({ kind, id, label, text }: { kind: Kind; id: string; label: string; text?: boolean }) {
  const { lib, ready } = useLibrary(), on = lib.saves.some(s => s.kind === kind && s.ref === id && !s.deleted);
  return <button type="button" className={text ? 'btn btn-line save' : 'ico save'} aria-pressed={on} disabled={!ready} aria-label={text ? undefined : `${label} ${on ? '저장 취소' : '저장'}`} onClick={() => library.toggle(kind, id, label)}><Icon name={on ? 'saved' : 'save'} />{text && (on ? '저장했어요' : '저장')}</button>;
}
