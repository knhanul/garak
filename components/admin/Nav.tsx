'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/Icon.tsx';
const N: [string, [string, string][]][] = [['운영', [['/admin', '상태'], ['/admin/automation', '자동화'], ['/admin/keys', '연결']]], ['포털', [['/admin/videos', '영상'], ['/admin/youtube', '편성·YouTube'], ['/admin/playlists', '외부 재생목록'], ['/admin/performances', '공연'], ['/admin/stories', '글']]], ['소리 자료', [['/admin/sounds', '음원'], ['/admin/pairs', '비교'], ['/admin/import', '반입']]], ['도구', [['/admin/ai', 'AI 분류']]]];
/** 넓은 화면에서는 왼쪽에 늘 보이고, 좁은 화면에서는 지금 메뉴 이름을 눌러 펼친다. */
export function AdminNav() {
  const p = usePathname(), box = useRef<HTMLDetailsElement>(null), here = (h: string) => h === '/admin' ? p === h : p.startsWith(h), list = <nav aria-label="관리 메뉴">{N.map(([t, xs]) => <div key={t}><b>{t}</b>{xs.map(([h, n]) => <Link key={h} href={h} aria-current={here(h) ? 'page' : undefined}>{n}</Link>)}</div>)}</nav>;
  useEffect(() => { if (box.current) box.current.open = false; }, [p]);
  return <><aside className="adm-side">{list}</aside><details className="adm-menu" ref={box}><summary><span>{N.flatMap(x => x[1]).find(x => here(x[0]))?.[1] ?? '관리'}</span>메뉴<Icon name="down" size={18} /></summary>{list}</details></>;
}
