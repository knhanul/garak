import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { discovery, FLOW, loginReady, redirectUri, safeNext, secure, siteOf } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
export async function GET(req: Request) {
  const site = siteOf(req), next = safeNext(new URL(req.url).searchParams.get('next'));
  if (!loginReady()) return NextResponse.redirect(`${site}/me?login=preparing`);
  try {
    const d = await discovery(), r = () => randomBytes(32).toString('base64url'), state = r(), nonce = r(), verifier = r(); const u = new URL(d.authorization_endpoint);
    u.search = new URLSearchParams({ response_type: 'code', client_id: env.oidcClientId, redirect_uri: redirectUri(site), scope: 'openid', state, nonce, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
    const res = NextResponse.redirect(u); res.cookies.set({ name: FLOW, value: JSON.stringify({ state, nonce, verifier, next }), httpOnly: true, sameSite: 'lax', secure: secure(), path: '/auth', maxAge: 600 }); return res;
  } catch (e) { console.error('login', (e as Error).message); return NextResponse.redirect(`${site}/me?login=failed`); }
}
