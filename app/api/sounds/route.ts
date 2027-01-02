import { getTracks } from '@/lib/portal.ts';
import { searchClips } from '@/lib/data.ts';
export async function GET(req: Request) { const p = new URL(req.url).searchParams, g = (k: string) => p.get(k)?.slice(0, 60) || undefined; return Response.json(g('view') === 'track' ? await getTracks({ instrument: g('instrument'), q: g('q'), size: 30 }).then(r => ({ total: r.total, clips: r.tracks })) : await searchClips({ instrument: g('instrument'), technique: g('technique'), emotion: g('emotion'), q: g('q'), size: 30 }), { headers: { 'Cache-Control': 'no-store' } }); }
