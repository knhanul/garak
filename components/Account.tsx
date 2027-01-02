'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { library, useLibrary } from '@/lib/library.ts';
import { player } from '@/lib/player.ts';
import { tube } from '@/lib/tube.ts';
import { Icon } from './Icon.tsx';
export type Who = { nickname: string | null; isAdmin: boolean } | null;
export const logout = async () => { const r = await fetch('/auth/logout', { method: 'POST' }).catch(() => null); if (r?.ok) { tube.close(); library.forget(); player.close(); location.href = (await r.json()).to; } };
/** 로그인은 어느 화면에서나 오른쪽 위에 있다. 로그인하면 그 자리에 닉네임과 내 메뉴가 온다. */
export function Account({ who }: { who: Who }) {
  const path = usePathname(), sp = useSearchParams().toString(), { expired } = useLibrary(), box = useRef<HTMLDetailsElement>(null);
  useEffect(() => { const shut = (e: Event) => { const d = box.current; if (!d?.open) return; if (e instanceof KeyboardEvent) { if (e.key !== 'Escape') return; d.open = false; d.querySelector('summary')?.focus(); } else if (!d.contains(e.target as Node)) d.open = false; }; addEventListener('pointerdown', shut); addEventListener('keydown', shut); return () => { removeEventListener('pointerdown', shut); removeEventListener('keydown', shut); }; }, []);
  useEffect(() => { if (box.current) box.current.open = false; }, [path]);
  if (!who || expired) return path === '/login' ? null : <Link className="top-login" href={`/login?next=${encodeURIComponent(path + (sp && `?${sp}`))}`}>로그인</Link>;
  return <details className="acct" ref={box}><summary aria-label={`내 계정, ${who.nickname ?? '회원'}님`}><span>{who.nickname ?? '회원'}</span><Icon name="down" size={16} /></summary><div className="acct-menu"><Link href="/me">나의 가락</Link>{who.isAdmin && <Link href="/admin">관리</Link>}<button type="button" onClick={() => void logout()}>로그아웃</button></div></details>;
}
