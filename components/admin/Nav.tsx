'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const N = [['/admin', '상태'], ['/admin/videos', '영상'], ['/admin/youtube', '편성·YouTube'], ['/admin/performances', '공연'], ['/admin/automation', '자동화'], ['/admin/keys', '연결'], ['/admin/ai', 'AI 분류'], ['/admin/playlists', '외부 재생목록'], ['/admin/sounds', '음원'], ['/admin/pairs', '비교'], ['/admin/stories', '글'], ['/admin/import', '반입']];
export function AdminNav() { const p = usePathname(); return <nav aria-label="관리 메뉴">{N.map(([h, n]) => <Link key={h} href={h} aria-current={(h === '/admin' ? p === h : p.startsWith(h)) ? 'page' : undefined}>{n}</Link>)}</nav>; }
