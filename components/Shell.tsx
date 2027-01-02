'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { boot, useLibrary } from '@/lib/library.ts';
import { player, usePlayer } from '@/lib/player.ts';
import { clock } from '@/lib/format.ts';
import { watch } from '@/lib/watch.ts';
import { WatchDialog } from './Film.tsx';
import { Icon } from './Icon.tsx';

const MENU: [string, string, string[]][] = [['/', '홈', []], ['/listen', '음악·영상', []], ['/genres', '갈래·장르', []], ['/instruments', '악기', []], ['/performances', '공연·소식', []], ['/sounds', '소리 탐구', ['/compare']], ['/stories', '국악 이야기', []]];
const TABS: [string, string, string, string[]][] = [['/', '홈', 'home', []], ['/listen', '영상', 'film', []], ['/discover', '탐색', 'discover', ['/genres', '/instruments', '/performances', '/stories']], ['/sounds', '소리', 'sound', ['/compare']], ['/me', '보관함', 'save', []]];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), { lib } = useLibrary(), st = usePlayer(), on = (h: string, also: string[]) => h === '/' ? path === '/' : [h, ...also].some(x => path === x || path.startsWith(`${x}/`));
  useEffect(() => { void boot(); }, []);
  useEffect(() => { watch.close(); }, [path]);
  // 앱으로 넘어가면 소리를 멈춘다. 돌아와도 저절로 다시 틀지 않는다.
  useEffect(() => { const f = () => player.pause(); addEventListener('pagehide', f); return () => removeEventListener('pagehide', f); }, []);
  const mini = st.clip && st.status !== 'idle' && !path.startsWith('/compare') && path !== `/sounds/${st.clip.audioNo}` && !path.startsWith('/admin');
  if (path.startsWith('/admin')) return <>{children}</>;
  return <div className="shell" data-mini={mini ? '' : undefined}>
    <a className="skip" href="#main">본문으로 바로 가기</a>
    <header className="top"><div className="wrap top-in">
      <Link href="/" className="word">누니 가락<span>국악 포털</span></Link>
      <nav className="top-nav" aria-label="주 메뉴">{MENU.map(([h, n, also]) => <Link key={h} href={h} aria-current={on(h, also) ? 'page' : undefined}>{n}</Link>)}</nav>
      <div className="top-act"><Link href="/search" className="ico" aria-label="검색"><Icon name="search" /></Link><Link href="/me" className="ico top-me" aria-label={`보관함, 저장 ${lib.saves.filter(s => !s.deleted).length}개`}><Icon name="save" /></Link></div>
    </div></header>
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="foot"><div className="wrap"><p><strong>누니 가락</strong> 국악을 보고, 듣고, 찾는 곳</p><nav aria-label="전체 메뉴">{MENU.slice(1).map(([h, n]) => <Link key={h} href={h}>{n}</Link>)}</nav><p>소리와 악기 사진은 국립국악원 공공누리 제1유형, 영상은 각 YouTube 채널에 권리가 있습니다. <Link href="/about">출처와 이용조건</Link></p></div></footer>
    {mini && <MiniPlayer />}
    <nav className="tabs" aria-label="아래 메뉴">{TABS.map(([h, n, i, also]) => <Link key={h} href={h} aria-current={on(h, also) ? 'page' : undefined}><Icon name={i} size={23} /><span>{n}</span></Link>)}</nav>
    <WatchDialog />
  </div>;
}

function MiniPlayer() {
  const st = usePlayer(), c = st.clip!, bar = useRef<HTMLSpanElement>(null), time = useRef<HTMLSpanElement>(null), whole = c.id === c.audioNo;
  useEffect(() => { let id = 0; const f = () => { const t = player.now(), k = (t - st.from) / (st.to - st.from || 1); if (bar.current) bar.current.style.transform = `scaleX(${k})`; if (time.current) time.current.textContent = `${clock(t)} / ${clock(st.to)}`; if (st.status === 'playing') id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [st]);
  const playing = st.status === 'playing';
  return <section className="mini" aria-label="지금 듣는 소리" data-status={st.status}><span className="mini-bar" ref={bar} />
    <button type="button" className="mini-key" onClick={() => playing || st.status === 'loading' ? player.pause() : player.resume()} aria-label={playing ? '멈추기' : '이어 듣기'}><Icon name={playing ? 'pause' : 'play'} /></button>
    <Link href={`/sounds/${c.audioNo}?seg=${whole ? 'all' : c.id}`} className="mini-name"><b>{c.title}{whole ? '' : ` ${c.techniqueName}`}</b><span>{st.status === 'error' ? '불러오지 못했어요. 다시 눌러 주세요' : st.status === 'loading' ? '불러오는 중' : <>{c.instrumentName} <span className="num" ref={time} /></>}</span></Link>
    <button type="button" className="ico" onClick={() => player.close()} aria-label="재생 닫기"><Icon name="close" /></button>
  </section>;
}
