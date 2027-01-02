'use client';
import type { QItem } from '@/lib/queue.ts';
import { tube } from '@/lib/tube.ts';
import { Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
/** 목록 안의 한 편. 누른 자리부터 이 화면에서 이어 듣는다. */
export function TrackView({ items, at, list, listTitle }: { items: QItem[]; at: number; list: string | null; listTitle: string }) { return <button type="button" className="track-shot" onClick={() => tube.open(items, at, { list, listTitle })} aria-haspopup="dialog" aria-label={`${items[at].title}, 이 화면에서 보기`}><Thumb id={items[at].videoId} /></button>; }
export function PlayAll({ items, list, listTitle, children, className = 'btn btn-main' }: { items: QItem[]; list: string | null; listTitle: string; children?: React.ReactNode; className?: string }) { return <button type="button" className={className} disabled={!items.length} aria-haspopup="dialog" onClick={() => tube.open(items, 0, { list, listTitle })}><Icon name="play" />{children ?? '여기서 이어 듣기'}</button>; }
