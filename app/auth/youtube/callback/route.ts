import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth.ts';
import { q } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
import { putSecret } from '@/lib/seal.ts';
import { call } from '@/lib/youtube.ts';
/** 돌려받은 권한이 정해 둔 공식 채널의 것인지 확인한 뒤에만 저장한다. 토큰은 암호화해 두고 화면과 기록에 남기지 않는다. */
export async function GET(req: NextRequest) {
  const done = (why: string) => { const r = NextResponse.redirect(`${env.siteUrl}/admin/youtube?connect=${why}`); r.cookies.set('garak_yt', '', { path: '/auth/youtube', maxAge: 0 }); return r; }; let u; try { u = await requireAdmin(); } catch { return new NextResponse('관리 권한이 필요합니다', { status: 403 }); }
  const p = req.nextUrl.searchParams, c = env.youtubeOAuthClient; let f: { state: string; verifier: string }; try { f = JSON.parse(req.cookies.get('garak_yt')?.value ?? ''); } catch { return done('expired'); } if (!c || !f.state || p.get('state') !== f.state) return done('expired'); const code = p.get('code'); if (!code) return done('refused');
  try {
    const r = await fetch(env.youtubeTokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: c.id, client_secret: c.secret, redirect_uri: `${env.siteUrl}/auth/youtube/callback`, code_verifier: f.verifier }), signal: AbortSignal.timeout(10_000), cache: 'no-store' }); if (!r.ok) return done('failed');
    const t = await r.json() as { access_token?: string; refresh_token?: string }; if (!t.refresh_token || !t.access_token) return done('failed'); const ch = (await call<{ items?: { id: string; snippet: { title: string } }[] }>('channels', { part: 'snippet', mine: 'true' }, { token: t.access_token })).items?.[0];
    if (!ch || ch.id !== env.youtubeChannelId) { await fetch(env.youtubeRevokeUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t.refresh_token }), signal: AbortSignal.timeout(10_000) }).catch(() => null); return done('mismatch'); }
    await q(`insert into channels(channel_id,title,url,role) values($1,$2,$3,'own') on conflict(channel_id) do update set role='own',enabled=true`, [ch.id, ch.snippet.title, `https://www.youtube.com/channel/${ch.id}`]); await putSecret('youtube', t.refresh_token, { channelId: ch.id, title: ch.snippet.title, by: u.nickname ?? `#${u.id}` }); await q(`insert into audit_log(actor,action,target) values($1,'youtube-connect',$2)`, [u.nickname ?? `#${u.id}`, ch.id]); return done('ok');
  } catch (e) { console.error('youtube connect', (e as Error).name); return done('failed'); }
}
