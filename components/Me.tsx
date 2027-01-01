'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { library, useLibrary } from '@/lib/library.ts';
import type { Kind, Save, SaveStatus } from '@/lib/merge.ts';
import { player } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { wa } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { Memo } from './Memo.tsx';
import { SoundRow } from './SoundRow.tsx';
import { YouTubeLink } from './YouTubeLink.tsx';
const STATUS: [SaveStatus, string][] = [['want', '연주하고 싶은 곡'], ['practicing', '연습 중'], ['played', '연주해 봄'], ['recital', '발표회 후보']];
type L = { slug: string; youtubeId: string; title: string; videos: string[] };
export function Me({ loginReady, notice, lists, instruments }: { loginReady: boolean; notice: string | null; lists: L[]; instruments: { slug: string; name: string }[] }) {
  const { lib, ready, user, sync } = useLibrary(), [tab, setTab] = useState<SaveStatus | 'all'>('all'), [clips, setClips] = useState<Record<string, Clip>>({}), [like, setLike] = useState<{ from: Clip; clips: Clip[] } | null>(null);
  const saves = useMemo(() => lib.saves.filter(s => !s.deleted), [lib.saves]), ids = saves.filter(s => s.kind === 'sound').map(s => s.ref).join(',');
  useEffect(() => { if (!ids) return; let on = true; void fetch(`/api/clips?ids=${ids}`).then(r => r.json()).then(async (d: { clips: Clip[] }) => { if (!on) return; setClips(Object.fromEntries(d.clips.map(c => [c.id, c]))); const f = d.clips[0]; if (f) { const r = await fetch(`/api/similar?id=${f.id}`).then(x => x.json()); if (on) setLike({ from: f, clips: r.clips }); } }).catch(() => {}); return () => { on = false; }; }, [ids]);
  const show = saves.filter(s => tab === 'all' || s.status === tab), of = (k: Kind[]) => show.filter(s => k.includes(s.kind));
  const Pick = ({ s }: { s: Save }) => <label className="st"><span className="sr">{s.label} 연습 상태</span><select value={s.status ?? ''} onChange={e => library.status(s, (e.target.value || null) as SaveStatus | null)}><option value="">상태 없음</option>{STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const drop = (s: Save) => <button type="button" className="ico save" aria-pressed="true" aria-label={`${s.label} 저장 취소`} onClick={() => library.toggle(s.kind, s.ref, s.label)}><Icon name="saved" /></button>;
  const logout = async () => { const r = await fetch('/auth/logout', { method: 'POST' }); if (r.ok) { library.forget(); player.close(); location.href = (await r.json()).to; } };
  const href = (s: Save) => s.kind === 'playlist' ? `/listen/${s.ref}` : s.kind === 'story' ? `/stories/${s.ref}` : `/sounds/${s.ref}`;
  return <div className="wrap page me"><header className="page-head"><h1>보관함</h1><p>{user ? `${user.nickname ?? '회원'}님 계정에 저장됩니다.` : '이 기기에 저장됩니다.'}{sync === 'error' && <> 계정에 올리지 못했어요. <button type="button" className="btn btn-quiet" onClick={() => void library.retry()}>다시 올리기</button></>}</p></header>
    {notice && <p className="fail" role="status">{notice}</p>}
    {ready && saves.length === 0 ? <div className="empty"><h2>마음에 드는 소리를 담아 두세요</h2><p>책갈피를 누르면 여기에 모입니다. 연습 상태와 메모도 남길 수 있어요.</p><div className="empty-act"><Link className="btn btn-main" href="/sounds">소리 고르러 가기</Link><Link className="btn btn-line" href="/listen">재생목록 보기</Link></div></div>
      : <><div className="chips me-tabs" role="group" aria-label="연습 상태로 고르기"><button type="button" aria-pressed={tab === 'all'} onClick={() => setTab('all')}>모두 <span className="num">{saves.length}</span></button>{STATUS.map(([v, l]) => <button type="button" key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>{l} <span className="num">{saves.filter(s => s.status === v).length}</span></button>)}</div>
        {ready && show.length === 0 && <div className="empty"><h2>이 상태로 표시한 것이 아직 없어요</h2><p>저장한 항목 아래에서 상태를 고르면 여기에 모입니다.</p></div>}
        {of(['video', 'playlist']).length > 0 && <section className="sec-in"><h2>연주할 음악</h2><ul className="kept">{of(['video', 'playlist']).map(s => { const l = lists.find(x => x.slug === s.ref.split('/')[0]), v = s.kind === 'video' ? s.ref.split('/')[1] : undefined, ok = l && (!v || l.videos.includes(v) || l.videos.length === 0); return <li key={s.kind + s.ref}><div className="kept-top">{ok ? <YouTubeLink list={l.youtubeId} video={v} className="kept-name"><b>{s.label}</b><span>{v ? `‘${l.title}’에서 이 곡부터` : 'YouTube에서 전체 듣기'}</span></YouTubeLink> : <span className="kept-name"><b>{s.label}</b><span>지금은 공개되지 않은 목록이에요</span></span>}<Pick s={s} />{drop(s)}</div><details><summary>메모</summary><Memo kind={s.kind} id={s.ref} /></details></li>; })}</ul></section>}
        {of(['sound', 'audio']).length > 0 && <section className="sec-in"><h2>담아 둔 소리</h2><ul className="kept">{of(['sound', 'audio']).map(s => <li key={s.kind + s.ref}>{clips[s.ref] ? <ul className="rows"><SoundRow clip={clips[s.ref]} action={<><Pick s={s} />{drop(s)}</>} /></ul> : <div className="kept-top">{s.kind === 'audio' ? <Link href={href(s)} className="kept-name"><b>{s.label}</b><span>전체 듣기</span></Link> : <span className="kept-name"><b>{s.label}</b><span>불러오는 중이거나 지금은 공개되지 않은 소리예요</span></span>}<Pick s={s} />{drop(s)}</div>}<details><summary>메모</summary><Memo kind={s.kind} id={s.ref} /></details></li>)}</ul></section>}
        {of(['story']).length > 0 && <section className="sec-in"><h2>글</h2><ul className="lists">{of(['story']).map(s => <li key={s.ref}><Link href={href(s)}><b>{s.label}</b></Link>{drop(s)}</li>)}</ul></section>}
        {like && like.clips.length > 0 && tab === 'all' && <section className="sec-in"><h2>저장한 {like.from.instrumentName} {wa(like.from.techniqueName)} 같은 표현이에요</h2><ul className="rows">{like.clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul></section>}</>}
    <section className="sec-in"><h2>관심 악기</h2><p className="hint">여러 개 골라도 주로 연주하는 악기는 바뀌지 않아요.</p><div className="chips">{instruments.map(i => <button type="button" key={i.slug} disabled={!ready} aria-pressed={lib.prefs.interests.includes(i.slug)} onClick={() => library.prefs({ interests: lib.prefs.interests.includes(i.slug) ? lib.prefs.interests.filter(x => x !== i.slug) : [...lib.prefs.interests, i.slug] })}>{i.name}</button>)}</div></section>
    <section className="sec-in account"><h2>누니 ID</h2>{user ? <><p>다른 기기에서도 같은 보관함을 봅니다. 로그아웃하면 이 기기에 남은 기록은 지워지고 계정에는 남습니다.</p><div className="empty-act"><button type="button" className="btn btn-line" onClick={() => void logout()}>로그아웃</button>{user.isAdmin && <Link className="btn btn-line" href="/admin">관리</Link>}</div></> : loginReady ? <><p>로그인하면 이 기기의 기록이 계정으로 합쳐지고, 서로 다른 메모는 둘 다 남습니다.</p><a className="btn btn-dark" href="/auth/login?next=/me">누니 ID로 로그인</a></> : <p>누니 ID 연결을 준비하고 있어요. 그동안 쓴 기록은 로그인할 때 그대로 합쳐집니다.</p>}</section>
  </div>;
}
