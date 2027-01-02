import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth.ts';
import { one } from '@/lib/db.ts';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) { try { await requireAdmin(); } catch { return NextResponse.json({ error: '관리 권한이 필요합니다' }, { status: 403 }); } const { id } = await params, b = await one('select request from ai_batches where id=$1', [id]); return b ? new NextResponse(JSON.stringify(b.request, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${id}.json"`, 'Cache-Control': 'no-store' } }) : NextResponse.json({ error: '없는 묶음입니다' }, { status: 404 }); }
