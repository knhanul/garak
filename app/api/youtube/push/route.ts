import { one, q } from '@/lib/db.ts';
import { channelOf, pushReady, signed, takePush } from '@/lib/push.ts';
/** 구독 확인. 등록한 채널에만 답하고, 나머지는 거절한다. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, c = channelOf(p.get('hub.topic') ?? ''), ch = p.get('hub.challenge'); if (!pushReady() || !c || !ch) return new Response(null, { status: 404 }); const on = await one(`select 1 from channels where channel_id=$1 and enabled and role in('own','trusted')`, [c]);
  if (p.get('hub.mode') === 'unsubscribe') return on ? new Response(null, { status: 404 }) : new Response(ch); if (p.get('hub.mode') !== 'subscribe' || !on) return new Response(null, { status: 404 });
  const s = Math.min(Math.max(Number(p.get('hub.lease_seconds')) || 432_000, 3600), 864_000); await q('update channels set push_until=now()+make_interval(secs=>$2) where channel_id=$1', [c, s]); return new Response(ch, { headers: { 'Content-Type': 'text/plain' } });
}
/** 서명이 틀려도 규약대로 2xx로 답하되, 내용은 버린다. */
export async function POST(req: Request) { if (!pushReady()) return new Response(null, { status: 404 }); const body = (await req.text()).slice(0, 200_000); if (signed(body, req.headers.get('x-hub-signature-256') ?? req.headers.get('x-hub-signature'))) await takePush(body); return new Response(null, { status: 204 }); }
