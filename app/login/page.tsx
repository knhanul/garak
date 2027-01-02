import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser, loginReady, safeNext } from '@/lib/auth.ts';
export const metadata: Metadata = { title: '로그인', robots: { index: false } };
const WHY: Record<string, string> = { failed: '로그인을 마치지 못했어요. 이 기기의 기록은 그대로 있습니다. 다시 해 보거나 누니ID를 써 주세요.', cancelled: '로그인을 그만뒀어요. 이 기기의 기록은 그대로 있습니다.', preparing: '로그인을 준비하고 있어요. 지금은 이 기기에 저장되고, 나중에 로그인하면 그대로 합쳐집니다.' };
/** 카카오가 기본이다. 누니ID는 카카오를 쓸 수 없거나 쓰고 싶지 않은 사람이 따로 가입해 쓰는 길이다. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; why?: string }> }) {
  const sp = await searchParams, next = safeNext(typeof sp.next === 'string' ? sp.next : null), ready = loginReady(), why = WHY[sp.why ?? (ready ? '' : 'preparing')], to = (way: string) => `/auth/login?${new URLSearchParams({ way, next })}`; if (await currentUser()) redirect(next);
  return <div className="wrap page login"><h1>로그인</h1><p>다른 기기에서도 같은 좋아요와 플레이리스트를 이어서 봅니다. 로그인하지 않아도 음악은 모두 들을 수 있어요.</p>{why && <p className="fail" role="status">{why}</p>}
    {ready && <><a className="btn btn-kakao" href={to('kakao')}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.480 3 2 6.540 2 10.900c0 2.800 1.860 5.270 4.660 6.670-.2.740-.74 2.700-.85 3.120-.13.520.19.510.4.370.17-.11 2.620-1.780 3.680-2.500.69.100 1.400.150 2.110.150 5.520 0 10-3.540 10-7.900S17.520 3 12 3z" /></svg>카카오로 로그인</a>
      <section className="login-alt"><h2>카카오를 쓸 수 없나요?</h2><p>회사나 학교에서 카카오가 막혀 있거나 쓰고 싶지 않다면 이메일로 쓰는 누니ID가 있습니다. 처음이면 다음 화면에서 가입을 신청하세요. 운영자가 승인한 뒤 로그인할 수 있습니다.</p><a className="btn btn-line" href={to('nuni')}>누니ID로 로그인하거나 가입 신청</a></section></>}
    <p className="hint"><Link href={next === '/me' ? '/' : next}>로그인하지 않고 둘러보기</Link></p></div>;
}
