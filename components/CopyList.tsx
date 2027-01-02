'use client';
import { useRouter } from 'next/navigation';
import { library, useLibrary } from '@/lib/library.ts';
import type { QItem } from '@/lib/queue.ts';
import { Icon } from './Icon.tsx';
/** 공개 목록을 내 목록으로 복사한다. 원본이 바뀌어도 사본은 그대로다. */
export function CopyList({ slug, title, items }: { slug: string; title: string; items: QItem[] }) { const { ready } = useLibrary(), r = useRouter(); return items.length ? <button type="button" className="btn btn-line" disabled={!ready} onClick={() => { const id = library.newList(title, items, `pl:${slug}`); if (id) r.push(`/me/lists/${id}`); }}><Icon name="add" />내 목록으로 복사</button> : null; }
