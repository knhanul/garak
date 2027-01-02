'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addTo, useAddTo } from '@/lib/addto.ts';
import { library, liveItems, liveLists, useLibrary } from '@/lib/library.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
export function AddTo() {
  const items = useAddTo(); return <Sheet open={!!items} onClose={() => addTo.close()} title="목록에 추가" className="sheet-s">{items && <Inner items={items} />}</Sheet>;
}
function Inner({ items }: { items: NonNullable<ReturnType<typeof useAddTo>> }) {
  const { lib, user } = useLibrary(), lists = liveLists(lib), [title, setTitle] = useState(lists.length ? '' : '연습하고 싶은 곡'), [said, say] = useState<{ id: string; text: string } | null>(null), many = items.length > 1;
  const put = (id: string) => { const l = lists.find(x => x.id === id)!, r = library.addTo(id, items); say({ id, text: r.added ? `‘${l.title}’에 ${many ? `${r.added}편을 ` : ''}담았어요.${r.dup.length ? ` ${r.dup.length}편은 이미 있어요.` : ''}${r.full ? ' 목록이 가득 차 나머지는 담지 못했어요.' : ''}` : r.full ? '목록이 가득 찼어요.' : `이미 ‘${l.title}’ ${r.dup[0]?.n}번째에 있어요.` }); };
  const make = (e: React.FormEvent) => { e.preventDefault(); if (!title.trim()) return; const id = library.newList(title, items); setTitle(''); say(id ? { id, text: `‘${title.trim()}’ 목록을 만들고 담았어요.` } : { id: '', text: '목록은 200개까지 만들 수 있어요.' }); };
  return <><p className="add-what">{many ? `영상 ${items.length}편` : items[0].title}</p>
    {said && <p className="add-said" role="status"><Icon name="check" />{said.text} {said.id && <Link href={`/me/lists/${said.id}`} onClick={() => addTo.close()}>목록 열기</Link>}</p>}
    {lists.length > 0 && <ul className="add-lists">{lists.map(l => { const on = !many && liveItems(l).some(i => i.videoId === items[0].videoId); return <li key={l.id}><button type="button" onClick={() => put(l.id)}><span><b>{l.title}</b><span className="num">{liveItems(l).length}편</span></span><span className="add-do">{on ? '담겨 있음' : '담기'}</span></button></li>; })}</ul>}
    <form className="add-new" onSubmit={make}><label htmlFor="newlist">새 목록 이름</label><div><input id="newlist" value={title} maxLength={80} onChange={e => setTitle(e.target.value)} placeholder="이를테면 이번 달 연습곡" /><button className="btn btn-dark" disabled={!title.trim()}>만들고 담기</button></div></form>
    <p className="hint">{user ? '누니ID에 저장돼 다른 기기에서도 같은 목록을 봅니다.' : '이 기기에 저장됩니다. 누니ID로 로그인하면 다른 기기에서도 볼 수 있어요.'} 나만 볼 수 있는 목록입니다.</p></>;
}
