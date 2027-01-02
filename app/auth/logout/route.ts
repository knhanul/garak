import { NextResponse } from 'next/server';
import { discovery, endSession, sameOrigin, SESSION, siteOf } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse('허용하지 않는 요청입니다', { status: 403 });
  const idToken = await endSession(); let to = `${siteOf(req)}/`;
  if (idToken) { const d = await discovery().catch(() => null); if (d?.end_session_endpoint) { const u = new URL(d.end_session_endpoint); u.search = new URLSearchParams({ id_token_hint: idToken, client_id: env.oidcClientId, post_logout_redirect_uri: to }).toString(); to = u.href; } }
  const r = NextResponse.json({ to }); r.cookies.set(SESSION, '', { path: '/', maxAge: 0 }); return r;
}
