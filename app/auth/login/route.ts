import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { discovery, FLOW, loginReady, redirectUri, safeNext, secure, siteOf } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
/** 카카오는 누니ID 화면을 거치지 않고 바로 간다. 누니ID를 고르면 남은 로그인이 있어도 이메일 화면을 보여 준다. */
export async function GET(req: Request) {
  const site = siteOf(req), p = new URL(req.url).searchParams, next = safeNext(p.get('next')), back = (why: string) => NextResponse.redirect(`${site}/login?${new URLSearchParams({ why, next })}`);
  if (!loginReady()) return back('preparing');
  try {
    const d = await discovery(), r = () => randomBytes(32).toString('base64url'), state = r(), nonce = r(), verifier = r(); const u = new URL(d.authorization_endpoint);
    u.search = new URLSearchParams({ response_type: 'code', client_id: env.oidcClientId, redirect_uri: redirectUri(site), scope: 'openid', state, nonce, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...(p.get('way') === 'nuni' ? { prompt: 'login' } : { idp_hint: 'kakao' }) }).toString();
    const res = NextResponse.redirect(u); res.cookies.set({ name: FLOW, value: JSON.stringify({ state, nonce, verifier, next }), httpOnly: true, sameSite: 'lax', secure: secure(), path: '/auth', maxAge: 600 }); return res;
  } catch (e) { console.error('login', (e as Error).message); return back('failed'); }
}
