'use client';
import { addTo } from '@/lib/addto.ts';
import { library, useLibrary } from '@/lib/library.ts';
import type { Kind } from '@/lib/merge.ts';
import type { QItem } from '@/lib/queue.ts';
import { Icon } from './Icon.tsx';
/** 좋아요. 하트는 마음에 든다는 표시일 뿐이고, 목록에 담는 일과는 따로다. */
export function SaveButton({ kind, id, label, text }: { kind: Kind; id: string; label: string; text?: boolean }) {
  const { lib, ready } = useLibrary(), on = lib.saves.some(s => s.kind === kind && s.ref === id && !s.deleted);
  return <button type="button" className={text ? 'btn btn-line save' : 'ico save'} aria-pressed={on} disabled={!ready} aria-label={text ? undefined : `${label} 좋아요`} onClick={() => library.toggle(kind, id, label)}><Icon name={on ? 'hearted' : 'heart'} />{text && '좋아요'}</button>;
}
export function AddButton({ items, text, label }: { items: QItem[]; text?: boolean; label?: string }) {
  const { ready } = useLibrary(); return <button type="button" className={text ? 'btn btn-line' : 'ico'} disabled={!ready} aria-haspopup="dialog" aria-label={text ? undefined : `${label ?? items[0]?.title} 목록에 추가`} onClick={() => addTo.open(items)}><Icon name="add" />{text && '목록에 추가'}</button>;
}
export function ShowSaveButton({ id, label }: { id: number; label: string }) {
  const { lib, ready } = useLibrary(), on = lib.shows.some(s => s.ref === String(id) && !s.deleted); return <button type="button" className="ico save" aria-pressed={on} disabled={!ready} aria-label={`${label} 관심 공연`} onClick={() => library.show(String(id), label)}><Icon name={on ? 'hearted' : 'heart'} /></button>;
}
