import { NextResponse } from 'next/server';
import { topics } from '@/lib/ai.ts';
import { requireAdmin } from '@/lib/auth.ts';
export async function GET() { try { await requireAdmin(); } catch { return NextResponse.json({ error: '관리 권한이 필요합니다' }, { status: 403 }); } return new NextResponse(JSON.stringify(await topics(), null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="nuni-gugak-topics.json"', 'Cache-Control': 'no-store' } }); }
