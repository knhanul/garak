import { NextResponse, type NextRequest } from 'next/server';
import { createSession, discovery, FLOW, redirectUri, safeNext, siteOf, verifyIdToken } from '@/lib/auth.ts';
import { one } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
export async function GET(req: NextRequest) {
  const site = siteOf(req), p = req.nextUrl.searchParams, fail = (why: string, next?: string) => { console.error('login callback', why); const r = NextResponse.redirect(`${site}/login?${new URLSearchParams({ why: why === 'access_denied' ? 'cancelled' : 'failed', next: safeNext(next ?? null) })}`); r.cookies.set(FLOW, '', { path: '/auth', maxAge: 0 }); return r; };
  let f: { state: string; nonce: string; verifier: string; next: string }; try { f = JSON.parse(req.cookies.get(FLOW)?.value ?? ''); } catch { return fail('흐름 쿠키 없음'); }
  if (!f.state || p.get('state') !== f.state) return fail('state 불일치');
  try {
    const d = await discovery(); if (p.get('iss') !== d.issuer) return fail('iss 불일치'); const code = p.get('code'); if (!code) return fail(p.get('error') ?? 'code 없음', f.next);
    const h: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' }, body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(site), code_verifier: f.verifier, client_id: env.oidcClientId });
    if (env.oidcClientSecret) h.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(env.oidcClientId)}:${encodeURIComponent(env.oidcClientSecret)}`).toString('base64')}`;
    const r = await fetch(d.token_endpoint, { method: 'POST', headers: h, body, signal: AbortSignal.timeout(10_000), cache: 'no-store' }); if (!r.ok) return fail(`토큰 교환 ${r.status}`, f.next);
    const { id_token } = await r.json() as { id_token?: string }; if (!id_token) return fail('id_token 없음', f.next); const c = await verifyIdToken(id_token, f.nonce);
    const u = await one(`insert into users(issuer,sub,nickname,is_admin) values($1,$2,$3,$4) on conflict(issuer,sub) do update set nickname=excluded.nickname,is_admin=excluded.is_admin returning id`, [d.issuer, c.sub, c.nickname ?? null, env.adminSubs.includes(c.sub!)]);
    const res = NextResponse.redirect(`${site}${safeNext(f.next)}`); res.cookies.set(await createSession(u.id, id_token)); res.cookies.set(FLOW, '', { path: '/auth', maxAge: 0 }); return res;
  } catch (e) { return fail((e as Error).message, f.next); }
}
