'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { boot, library, useLibrary } from '@/lib/library.ts';
import { player, usePlayer } from '@/lib/player.ts';
import { clock } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { Photo } from './Photo.tsx';
import { Sheet } from './Sheet.tsx';

export interface Inst { slug: string; name: string; photo: string; family: string }
const TABS = [['/', '홈', 'home'], ['/instruments', '내 악기', 'instrument'], ['/listen', '듣기', 'listen'], ['/sounds', '소리', 'sound'], ['/discover', '발견', 'discover']] as const;

export function Shell({ instruments, current, chosen, children }: { instruments: Inst[]; current: string; chosen: boolean; children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(), [open, setOpen] = useState(false), { lib } = useLibrary(), st = usePlayer();
  useEffect(() => { void boot(); }, []);
  // 앱으로 넘어가면 소리를 멈춘다. 돌아와도 저절로 다시 틀지 않는다.
  useEffect(() => { const f = () => player.pause(); addEventListener('pagehide', f); return () => removeEventListener('pagehide', f); }, []);
  const me = instruments.find(i => i.slug === current) ?? instruments[0], href = (h: string) => h === '/instruments' ? `/instruments/${current}` : h;
  const active = (h: string) => h === '/' ? path === '/' : path.startsWith(h) || (h === '/discover' && path.startsWith('/stories')) || (h === '/sounds' && path.startsWith('/compare'));
  const mini = st.clip && st.status !== 'idle' && !path.startsWith('/compare') && path !== `/sounds/${st.clip.audioNo}` && !path.startsWith('/admin');
  if (path.startsWith('/admin')) return <>{children}</>;
  return <div className="shell" data-mini={mini ? '' : undefined}>
    <a className="skip" href="#main">본문으로 바로 가기</a>
    <header className="top" data-home={path === '/' ? '' : undefined}><div className="wrap top-in">
      <Link href="/" className="word">누니 가락</Link>
      <button type="button" className="swap" onClick={() => setOpen(true)} aria-haspopup="dialog">{!chosen && <span className="swap-pre">오늘의 악기 </span>}{me.name} <u>바꾸기</u></button>
      <nav className="top-nav" aria-label="주 메뉴">{TABS.slice(1).map(([h, n]) => <Link key={h} href={href(h)} aria-current={active(h) ? 'page' : undefined}>{n}</Link>)}</nav>
      <div className="top-act"><Link href="/search" className="ico" aria-label="검색"><Icon name="search" /></Link><Link href="/me" className="ico" aria-label={`보관함, 저장 ${lib.saves.filter(s => !s.deleted).length}개`}><Icon name="save" /></Link></div>
    </div></header>
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="foot"><div className="wrap"><p><strong>누니 가락</strong> 악기로 연주할 음악을 듣고 찾는 곳</p><p>소리와 악기 사진 출처: 국립국악원, 공공누리 제1유형. <Link href="/about">출처와 이용조건</Link></p></div></footer>
    {mini && <MiniPlayer />}
    <nav className="tabs" aria-label="아래 메뉴">{TABS.map(([h, n, i]) => <Link key={h} href={href(h)} aria-current={active(h) ? 'page' : undefined}><Icon name={i} size={23} /><span>{n}</span></Link>)}</nav>
    <Sheet open={open} onClose={() => setOpen(false)} title="주로 연주하는 악기">
      <ul className="pick">{instruments.map(i => <li key={i.slug}><button type="button" aria-pressed={chosen && i.slug === current} onClick={() => { library.prefs({ main: i.slug, listenOnly: false }); setOpen(false); if (path.startsWith('/instruments/')) router.push(`/instruments/${i.slug}`); router.refresh(); }}><Photo name={i.photo} sizes="120px" decorative /><span><b>{i.name}</b>{i.family}</span></button></li>)}</ul>
      <div className="pick-more"><p>연주하지 않고 듣기만 하나요? 악기를 정하지 않아도 모두 들을 수 있어요.</p><button type="button" className="btn btn-line" onClick={() => { library.prefs({ main: null, listenOnly: true }); setOpen(false); router.refresh(); }}>감상만 할게요</button></div>
    </Sheet>
  </div>;
}

function MiniPlayer() {
  const st = usePlayer(), c = st.clip!, bar = useRef<HTMLSpanElement>(null), time = useRef<HTMLSpanElement>(null);
  useEffect(() => { let id = 0; const f = () => { const t = player.now(), k = (t - st.from) / (st.to - st.from || 1); if (bar.current) bar.current.style.transform = `scaleX(${k})`; if (time.current) time.current.textContent = `${clock(t)} / ${clock(st.to)}`; if (st.status === 'playing') id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [st]);
  const playing = st.status === 'playing';
  return <section className="mini" aria-label="지금 듣는 소리" data-status={st.status}><span className="mini-bar" ref={bar} />
    <button type="button" className="mini-key" onClick={() => playing || st.status === 'loading' ? player.pause() : player.resume()} aria-label={playing ? '멈추기' : '이어 듣기'}><Icon name={playing ? 'pause' : 'play'} /></button>
    <Link href={`/sounds/${c.audioNo}?seg=${c.id}`} className="mini-name"><b>{c.title} {c.techniqueName}</b><span>{st.status === 'error' ? '불러오지 못했어요. 다시 눌러 주세요' : st.status === 'loading' ? '불러오는 중' : <>{c.instrumentName} <span className="num" ref={time} /></>}</span></Link>
    <button type="button" className="ico" onClick={() => player.close()} aria-label="재생 닫기"><Icon name="close" /></button>
  </section>;
}
