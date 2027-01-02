'use client';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { GENRES } from '@/config/genres.ts';
import { library, useLibrary } from '@/lib/library.ts';
import { noTaste, tasteText, type Taste } from '@/lib/taste.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
export interface Options { instruments: { slug: string; name: string; class: string }[]; channels: { id: string; name: string }[]; regions: string[]; taste: Taste }
let now = false; const subs = new Set<() => void>(); export const tasteSheet = { open: () => { now = true; subs.forEach(f => f()); }, close: () => { now = false; subs.forEach(f => f()); } };
const useOpen = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => false);
/** 저장소를 읽기 전에는 서버가 쿠키로 그린 값을 그대로 쓴다. 글자가 바뀌며 깜박이지 않게 한다. */
export function useTaste(first: Taste): Taste { const { lib, ready } = useLibrary(), p = lib.prefs; return ready && p.updatedAt > '1971' ? { main: p.main, interests: p.interests, genres: p.genres, artists: p.artists, channels: p.channels, regions: p.regions, listenOnly: p.listenOnly } : first; }
export function TasteButton({ o, className = 'top-text', long }: { o: Pick<Options, 'instruments' | 'taste'>; className?: string; long?: string }) {
  const t = useTaste(o.taste), text = tasteText(t, s => o.instruments.find(i => i.slug === s)?.name); return <button type="button" className={className} aria-haspopup="dialog" onClick={tasteSheet.open} aria-label={text ? `관심 악기 설정, 지금은 ${text}` : undefined}>{long ?? text ?? '관심 악기 설정'}{!long && text && <Icon name="down" size={16} />}</button>;
}
/** 고치는 동안은 아무것도 바뀌지 않는다. 저장을 눌러야 반영되고, 닫으면 그대로 버린다. */
export function TasteSheet({ o }: { o: Options }) { const open = useOpen(); return <Sheet open={open} onClose={tasteSheet.close} title="관심 악기 설정" className="taste">{open && <Draft o={o} />}</Sheet>; }
function Draft({ o }: { o: Options }) {
  const was = useTaste(o.taste), [t, set] = useState<Taste>(was), [who, setWho] = useState(''), router = useRouter(), put = (p: Partial<Taste>) => set({ ...t, ...p }), flip = (k: 'interests' | 'genres' | 'channels' | 'regions' | 'artists', v: string) => put({ [k]: t[k].includes(v) ? t[k].filter(x => x !== v) : [...t[k], v] });
  const save = () => { library.prefs({ ...t, artists: who.trim() && !t.artists.includes(who.trim()) ? [...t.artists, who.trim().slice(0, 30)] : t.artists, interests: t.interests.filter(x => x !== t.main) }); tasteSheet.close(); router.refresh(); };
  const addWho = () => { const w = who.trim().slice(0, 30); if (w && !t.artists.includes(w) && t.artists.length < 10) put({ artists: [...t.artists, w] }); setWho(''); };
  const chips = (k: 'interests' | 'genres' | 'channels' | 'regions', xs: { v: string; n: string }[]) => <div className="chips">{xs.map(x => <button type="button" key={x.v} aria-pressed={t[k].includes(x.v)} onClick={() => flip(k, x.v)}>{x.n}</button>)}</div>;
  return <form onSubmit={e => { e.preventDefault(); save(); }}><p className="taste-lead">고른 것과 맞는 영상, 소리, 공연을 홈의 맞춤 자리에 모읍니다. 오늘의 가락과 나머지 화면은 모두에게 같습니다.</p>
    <fieldset className="fgroup"><legend>주로 연주하는 악기</legend><p className="hint">하나만 고릅니다. 비워 두어도 됩니다.</p><div className="taste-main"><select aria-label="주로 연주하는 악기" value={t.main ?? ''} onChange={e => put({ main: e.target.value || null, listenOnly: false })}><option value="">고르지 않음</option>{['현악기', '관악기', '타악기'].map(c => <optgroup key={c} label={c}>{o.instruments.filter(i => i.class === c).map(i => <option key={i.slug} value={i.slug}>{i.name}</option>)}</optgroup>)}</select><label className="taste-only"><input type="checkbox" checked={t.listenOnly} onChange={e => put({ listenOnly: e.target.checked, ...(e.target.checked ? { main: null } : {}) })} />연주하지 않고 감상만 해요</label></div></fieldset>
    <fieldset className="fgroup"><legend>관심 악기</legend><p className="hint">여러 개를 골라도 됩니다.</p>{chips('interests', o.instruments.filter(i => i.slug !== t.main).map(i => ({ v: i.slug, n: i.name })))}</fieldset>
    <fieldset className="fgroup"><legend>관심 갈래</legend>{chips('genres', GENRES.map(g => ({ v: g.slug, n: g.name })))}</fieldset>
    {o.regions.length > 0 && <fieldset className="fgroup"><legend>공연을 볼 지역</legend>{chips('regions', o.regions.map(r => ({ v: r, n: r })))}</fieldset>}
    <fieldset className="fgroup"><legend>관심 연주자와 단체</legend>{t.artists.length > 0 && <div className="chips taste-who">{t.artists.map(a => <button type="button" key={a} aria-label={`${a} 빼기`} onClick={() => flip('artists', a)}>{a}<Icon name="close" size={16} /></button>)}</div>}<div className="taste-add"><input aria-label="연주자나 단체 이름" value={who} maxLength={30} onChange={e => setWho(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addWho(); } }} placeholder="이름을 적고 추가를 누르세요" /><button type="button" className="btn btn-line" onClick={addWho} disabled={!who.trim()}>추가</button></div></fieldset>
    {o.channels.length > 0 && <fieldset className="fgroup"><legend>관심 채널</legend>{chips('channels', o.channels.map(c => ({ v: c.id, n: c.name })))}</fieldset>}
    <div className="taste-do"><button className="btn btn-main">저장</button><button type="button" className="btn btn-line" onClick={tasteSheet.close}>취소</button><button type="button" className="btn btn-quiet" onClick={() => { set(noTaste()); setWho(''); }}>모두 지우기</button></div></form>;
}
/** 악기 카드의 하트. 관심 악기에 넣고 빼기만 하고, 주로 연주하는 악기는 바꾸지 않는다. */
export function InterestHeart({ slug, name, taste }: { slug: string; name: string; taste: Taste }) { const t = useTaste(taste), { ready } = useLibrary(), router = useRouter(), on = t.interests.includes(slug); return <button type="button" className="ico save" disabled={!ready} aria-pressed={on} aria-label={`${name} 관심 악기`} onClick={() => { library.prefs({ interests: on ? t.interests.filter(x => x !== slug) : [...t.interests, slug] }); router.refresh(); }}><Icon name={on ? 'hearted' : 'heart'} /></button>; }
export function TasteBar({ o }: { o: Pick<Options, 'instruments' | 'taste'> }) {
  const t = useTaste(o.taste), nm = (s: string) => o.instruments.find(i => i.slug === s)?.name, main = t.main && nm(t.main), like = t.interests.filter(s => s !== t.main).flatMap(s => nm(s) ?? []);
  return <section className="taste-bar" aria-label="내 관심 악기"><p>{main || like.length ? <>{main && <><span>내 악기</span> <b>{main}</b></>}{like.length > 0 && <><span>관심 악기</span> <b>{like.join(', ')}</b></>}</> : t.listenOnly ? <b>감상 전용으로 쓰고 있어요</b> : <>아직 고른 악기가 없어요. 고르면 홈에 맞춤 자리가 생깁니다.</>}</p><button type="button" className="btn btn-line" aria-haspopup="dialog" onClick={tasteSheet.open}>{main || like.length || t.listenOnly ? '바꾸기' : '관심 악기 고르기'}</button></section>;
}
