import { getClips } from '@/lib/data.ts';
export async function GET(req: Request) { const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',').filter(i => /^[\w-]{8,64}$/.test(i)).slice(0, 200); return Response.json({ clips: await getClips(ids) }, { headers: { 'Cache-Control': 'no-store' } }); }
