import { showsById } from '@/lib/portal.ts';
export async function GET(req: Request) { const ids = [...new Set((new URL(req.url).searchParams.get('ids') ?? '').split(',').filter(x => /^\d{1,12}$/.test(x)).map(Number))].slice(0, 200); return Response.json({ shows: await showsById(ids) }, { headers: { 'Cache-Control': 'private, no-store' } }); }
