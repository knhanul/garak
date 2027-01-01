import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminNav } from '@/components/admin/Nav.tsx';
import { currentUser, loginReady } from '@/lib/auth.ts';
import './admin.css';
export const metadata: Metadata = { title: '관리', robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  if (!u?.isAdmin) return <main className="wrap adm-gate"><h1>운영자만 볼 수 있어요</h1><p>{u ? '지금 계정에는 관리 권한이 없습니다.' : '관리 권한이 있는 누니 ID로 로그인해 주세요.'}</p>{!u && loginReady() && <a className="btn btn-main" href="/auth/login?next=/admin">누니 ID로 로그인</a>}<Link className="btn btn-line" href="/">누니 가락으로</Link></main>;
  return <div className="adm"><header className="adm-top"><Link href="/" className="word">누니 가락</Link><AdminNav /><span className="adm-who">{u.nickname ?? '운영자'}</span></header><main className="adm-main" id="main">{children}</main></div>;
}
