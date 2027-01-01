import { getClips, similarClips } from '@/lib/data.ts';
export async function GET(req: Request) { const id = new URL(req.url).searchParams.get('id') ?? '', c = (await getClips([id]))[0]; return Response.json({ clips: c ? await similarClips(c, 4) : [] }, { headers: { 'Cache-Control': 'no-store' } }); }
