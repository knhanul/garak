import { z } from 'zod';
import { sameOrigin } from '@/lib/auth.ts';
import { parsePlaylistInput } from '@/lib/format.ts';
import { parseVideoInput, resolveRefs } from '@/lib/videos.ts';
const Body = z.object({ text: z.string().min(1).max(12_000) }), MAX = 50, hits = new Map<string, number[]>();
/** 붙여 넣은 글에서 YouTube 영상 번호만 꺼내 확인한다. 이용자가 준 주소로는 접속하지 않는다. */
export async function POST(req: Request) {
  const no = (message: string, status: number) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } }); if (!sameOrigin(req)) return no('허용하지 않는 요청입니다', 403);
  const who = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'local', t = Date.now(), mine = (hits.get(who) ?? []).filter(x => x > t - 60_000); if (mine.length >= 20) return no('잠시 뒤에 다시 해 주세요', 429); if (hits.size > 5000) hits.clear(); hits.set(who, [...mine, t]);
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return no('영상 주소를 붙여 넣어 주세요', 400);
  const words = b.data.text.split(/[\s,]+/).filter(Boolean), ids: string[] = [], bad: string[] = []; for (const w of words) { const id = parseVideoInput(w); if (id) { if (!ids.includes(id)) ids.push(id); } else if (/^https?:|youtu/i.test(w)) bad.push(w.slice(0, 120)); }
  if (!ids.length) return no(words.some(w => parsePlaylistInput(w)) ? '재생목록 주소는 아직 한꺼번에 담을 수 없어요. 영상 주소를 넣어 주세요' : '주소에서 YouTube 영상을 찾지 못했어요', 400);
  return Response.json({ videos: await resolveRefs(ids.slice(0, MAX)), bad: bad.slice(0, 10), cut: Math.max(0, ids.length - MAX) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
