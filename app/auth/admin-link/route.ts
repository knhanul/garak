import { NextResponse } from 'next/server';
import { createSession, redeemAdminLink } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
export async function GET(req: Request) {
  const id = await redeemAdminLink(new URL(req.url).searchParams.get('token') ?? ''); if (!id) return new NextResponse('쓸 수 없는 주소입니다', { status: 404 });
  const r = NextResponse.redirect(`${env.siteUrl}/admin`); r.cookies.set(await createSession(id, null, 12)); return r;
}
