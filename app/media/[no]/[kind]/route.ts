import { currentUser } from '@/lib/auth.ts';
import { serve } from '@/lib/media-serve.ts';
const KINDS = ['opus', 'aac', 'analysis'] as const;
export async function GET(req: Request, { params }: { params: Promise<{ no: string; kind: string }> }) {
  const { no, kind } = await params; const k = KINDS.find(x => x === kind);
  if (!k || !/^AUD-\d{4}-\d{6}$/.test(no)) return new Response('없는 주소입니다', { status: 404 });
  return serve(req, no, k, async () => !!(await currentUser())?.isAdmin);
}
export const HEAD = GET;
