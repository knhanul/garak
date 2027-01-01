import { z } from 'zod';
import type { Block } from './types.ts';
const note = z.string().max(600).optional(), t = z.string().max(4000), id = z.string().max(80);
export const BlocksSchema = z.array(z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: t }), z.object({ type: z.literal('heading'), text: t }), z.object({ type: z.literal('quote'), text: t }),
  z.object({ type: z.literal('track'), audioNo: id, note }),
  z.object({ type: z.literal('segment'), segmentId: id, note }), z.object({ type: z.literal('pair'), a: id, b: id, note }),
  z.object({ type: z.literal('video'), playlist: id, videoId: id, note }), z.object({ type: z.literal('playlist'), playlist: id, note }),
  z.object({ type: z.literal('story'), slug: id }), z.object({ type: z.literal('instrument'), slug: id, text: t.optional() }),
  z.object({ type: z.literal('source'), text: t, url: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).optional() }),
])).max(80) satisfies z.ZodType<Block[]>;
export const BLOCK_NAMES: Record<Block['type'], string> = { text: '문단', heading: '소제목', quote: '인용', segment: '소리 구간', track: '곡 전체', pair: '두 소리 비교', playlist: '재생목록', video: '영상', story: '다음 글', instrument: '악기', source: '출처' };
