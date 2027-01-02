import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdmin, secure } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
/** 공식 채널 연결. 관리자만 시작할 수 있고, 목록 편집에 필요한 권한 하나만 청한다. */
export async function GET() {
  try { await requireAdmin(); } catch { return new NextResponse('관리 권한이 필요합니다', { status: 403 }); } const c = env.youtubeOAuthClient, back = (why: string) => NextResponse.redirect(`${env.siteUrl}/admin/youtube?connect=${why}`); if (!c) return back('client'); if (env.tokenKey.length < 32) return back('key'); if (!env.youtubeChannelId) return back('channel');
  const r = () => randomBytes(32).toString('base64url'), state = r(), verifier = r(), u = new URL(env.youtubeAuthUrl); u.search = new URLSearchParams({ response_type: 'code', client_id: c.id, redirect_uri: `${env.siteUrl}/auth/youtube/callback`, scope: 'https://www.googleapis.com/auth/youtube', access_type: 'offline', prompt: 'consent', state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
  const res = NextResponse.redirect(u); res.cookies.set({ name: 'garak_yt', value: JSON.stringify({ state, verifier }), httpOnly: true, sameSite: 'lax', secure: secure(), path: '/auth/youtube', maxAge: 600 }); return res;
}
