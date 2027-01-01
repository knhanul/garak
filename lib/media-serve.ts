import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { env } from './env.ts';
import { one } from './db.ts';

const within = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('NAS 응답 시간 초과')), ms).unref())]);
const filling = new Map<string, Promise<void>>();

/** 공개 권한이 살아 있는 파일만 돌려준다. 캐시보다 이 확인이 먼저다. */
export async function lookup(audioNo: string, kind: 'opus' | 'aac' | 'analysis') {
  return one<{ path: string; sha256: string; size: number; mime: string }>(`select f.path,f.sha256,f.size,f.mime from playable p join audio_files f using(audio_no) where audio_no=$1 and f.kind=$2`, [audioNo, kind]);
}
async function evict(need: number) {
  const dir = env.cacheRoot; const list = await Promise.all((await fsp.readdir(dir).catch(() => [])).filter(n => !n.endsWith('.part')).map(async n => { const s = await fsp.stat(path.join(/* turbopackIgnore: true */ dir, n)).catch(() => null); return s && { n, size: s.size, at: s.atimeMs }; }));
  const files = list.filter(x => !!x).sort((a, b) => a.at - b.at); let total = files.reduce((s, f) => s + f.size, 0) + need;
  for (const f of files) { if (total <= env.cacheMaxBytes) break; await fsp.rm(path.join(/* turbopackIgnore: true */ dir, f.n), { force: true }); total -= f.size; }
}
/** VPS 캐시에 있으면 그것을, 없으면 NAS에서 한 번만 가져와 캐시에 둔다. */
export async function locate(f: { path: string; sha256: string; size: number }): Promise<string> {
  const cached = path.join(/* turbopackIgnore: true */ env.cacheRoot, f.sha256);
  const ok = await fsp.stat(cached).catch(() => null);
  if (ok?.size === f.size) { const now = new Date(); void fsp.utimes(cached, now, ok.mtime).catch(() => {}); return cached; }
  const src = path.resolve(/* turbopackIgnore: true */ env.nasRoot, f.path); if (!src.startsWith(env.nasRoot + path.sep)) throw new Error('경로 오류');
  let job = filling.get(f.sha256);
  if (!job) {
    job = (async () => {
      const tmp = `${cached}.${process.pid}.part`;
      try {
        const s = await within(fsp.stat(src), env.nasTimeoutMs); if (s.size !== f.size) throw new Error('NAS 파일 크기가 다릅니다');
        await fsp.mkdir(env.cacheRoot, { recursive: true }); await evict(f.size);
        await within(fsp.copyFile(src, tmp), env.nasTimeoutMs * 4); await fsp.rename(tmp, cached);
      } finally { await fsp.rm(tmp, { force: true }).catch(() => {}); }
    })().finally(() => filling.delete(f.sha256));
    filling.set(f.sha256, job);
  }
  await job; return cached;
}
export async function purge(audioNo: string) {
  const { q } = await import('./db.ts');
  for (const f of await q<{ sha256: string }>('select sha256 from audio_files where audio_no=$1', [audioNo])) await fsp.rm(path.join(/* turbopackIgnore: true */ env.cacheRoot, f.sha256), { force: true });
}
export function parseRange(h: string | null, size: number): { start: number; end: number } | null | 'bad' {
  if (!h) return null; const m = /^bytes=(\d*)-(\d*)$/.exec(h.trim()); if (!m || (!m[1] && !m[2])) return null;
  let start: number, end: number;
  if (!m[1]) { const n = Number(m[2]); if (n === 0) return 'bad'; start = Math.max(0, size - n); end = size - 1; }
  else { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  return start >= size || start > end ? 'bad' : { start, end };
}
export async function serve(req: Request, audioNo: string, kind: 'opus' | 'aac' | 'analysis', preview?: () => Promise<boolean>): Promise<Response> {
  let f = await lookup(audioNo, kind);
  // 공개 전 음원은 관리자가 검토할 때만 들린다.
  if (!f && await preview?.()) f = await one(`select path,sha256,size,mime from audio_files where audio_no=$1 and kind=$2`, [audioNo, kind]);
  if (!f) return Response.json({ message: '공개하지 않는 소리입니다' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const etag = `"${f.sha256.slice(0, 32)}"`;
  // 권리 회수가 늦지 않도록 브라우저는 매번 되묻는다. 본문은 ETag로 아낀다.
  const headers: Record<string, string> = { ETag: etag, 'Cache-Control': 'private, no-cache', 'Accept-Ranges': 'bytes', 'Content-Type': f.mime, 'X-Content-Type-Options': 'nosniff' };
  if (req.headers.get('if-none-match')?.split(',').some(t => t.trim().replace(/^W\//, '') === etag)) return new Response(null, { status: 304, headers });
  let r = parseRange(req.headers.get('range'), f.size); const ir = req.headers.get('if-range'); if (ir && ir !== etag) r = null;
  if (r === 'bad') return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${f.size}` } });
  let file: string;
  try { file = await locate(f); } catch (e) {
    console.error(JSON.stringify({ level: 'warn', msg: 'media', audioNo, kind, error: (e as Error).message }));
    return Response.json({ message: '소리 저장소에 연결하지 못했습니다' }, { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } });
  }
  const { start, end } = r ?? { start: 0, end: f.size - 1 };
  headers['Content-Length'] = String(end - start + 1); if (r) headers['Content-Range'] = `bytes ${start}-${end}/${f.size}`;
  return new Response(req.method === 'HEAD' ? null : Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream, { status: r ? 206 : 200, headers });
}
