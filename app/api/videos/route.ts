import { isVideoId } from '@/lib/format.ts';
import { resolveRefs } from '@/lib/videos.ts';
/** 이미 아는 영상의 지금 상태. 밖에 새로 묻지 않는다. */
export async function GET(req: Request) { const ids = [...new Set((new URL(req.url).searchParams.get('ids') ?? '').split(',').filter(isVideoId))].slice(0, 200); return Response.json({ videos: await resolveRefs(ids, false) }, { headers: { 'Cache-Control': 'private, no-store' } }); }
