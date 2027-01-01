import fs from 'node:fs/promises';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';

/** 로컬 파일과 HTTP Range 를 같은 방식으로 읽는 ZIP(ZIP64) 판독기. 전체를 풀지 않고 필요한 항목만 꺼낸다. */
export interface Source { size: number; read(off: number, len: number): Promise<Buffer>; close?(): Promise<void> }
export interface Entry { name: string; method: number; compressed: number; size: number; offset: number }

export async function fileSource(file: string): Promise<Source> {
  const h = await fs.open(file, 'r'); const { size } = await h.stat();
  return { size, close: () => h.close(), async read(off, len) { const b = Buffer.alloc(len); const r = await h.read(b, 0, len, off); return b.subarray(0, r.bytesRead); } };
}
export async function httpSource(url: string, tries = 10): Promise<Source> {
  const range = async (spec: string) => {
    let err: unknown;
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch(url, { headers: { Range: `bytes=${spec}` }, signal: AbortSignal.timeout(30_000) });
        if (r.status !== 206) throw new Error(`원본 서버가 부분 내려받기를 거부했습니다 (${r.status})`);
        return { buf: Buffer.from(await r.arrayBuffer()), total: Number(r.headers.get('content-range')?.split('/')[1]) };
      } catch (e) { err = e; await new Promise(s => setTimeout(s, Math.min(8000, 300 * 2 ** i))); }
    }
    throw err;
  };
  const { total } = await range('0-0');
  return { size: total, async read(off, len) { return (await range(`${off}-${Math.min(total, off + len) - 1}`)).buf; } };
}

/** 압축 안의 이름이 바깥으로 나가지 못하게 한다. 평평한 파일명만 허용한다. */
export function safeName(name: string): string {
  const base = path.posix.basename(name.replace(/\\/g, '/'));
  if (name !== base || base === '' || base === '.' || base === '..' || base.includes('\0')) throw new Error(`허용하지 않는 경로: ${JSON.stringify(name)}`);
  return base;
}

export async function listZip(src: Source): Promise<Entry[]> {
  const tail = await src.read(Math.max(0, src.size - 65_600), Math.min(src.size, 65_600));
  const e = tail.lastIndexOf(Buffer.from('PK\x05\x06')); if (e < 0) throw new Error('ZIP 끝 표식을 찾지 못했습니다');
  let count = tail.readUInt16LE(e + 10), size = tail.readUInt32LE(e + 12), off = tail.readUInt32LE(e + 16);
  if (off === 0xffffffff || size === 0xffffffff || count === 0xffff) {
    const l = tail.lastIndexOf(Buffer.from('PK\x06\x07')); if (l < 0) throw new Error('ZIP64 위치 정보가 없습니다');
    const z = await src.read(Number(tail.readBigUInt64LE(l + 8)), 56);
    count = Number(z.readBigUInt64LE(32)); size = Number(z.readBigUInt64LE(40)); off = Number(z.readBigUInt64LE(48));
  }
  const d = await src.read(off, size), out: Entry[] = [];
  for (let i = 0; i + 46 <= d.length && d.readUInt32LE(i) === 0x02014b50;) {
    const nl = d.readUInt16LE(i + 28), el = d.readUInt16LE(i + 30), cl = d.readUInt16LE(i + 32);
    const en: Entry = { name: d.toString('utf8', i + 46, i + 46 + nl), method: d.readUInt16LE(i + 10), compressed: d.readUInt32LE(i + 20), size: d.readUInt32LE(i + 24), offset: d.readUInt32LE(i + 42) };
    for (let k = i + 46 + nl; k + 4 <= i + 46 + nl + el;) {
      const id = d.readUInt16LE(k), len = d.readUInt16LE(k + 2); let p = k + 4;
      if (id === 1) {
        if (en.size === 0xffffffff) { en.size = Number(d.readBigUInt64LE(p)); p += 8; }
        if (en.compressed === 0xffffffff) { en.compressed = Number(d.readBigUInt64LE(p)); p += 8; }
        if (en.offset === 0xffffffff) en.offset = Number(d.readBigUInt64LE(p));
      }
      k += 4 + len;
    }
    out.push(en); i += 46 + nl + el + cl;
  }
  if (out.length !== count) throw new Error(`ZIP 목록이 손상되었습니다 (${out.length}/${count})`);
  return out;
}

export async function readEntry(src: Source, e: Entry, maxBytes = 600 * 1024 * 1024): Promise<Buffer> {
  if (e.size > maxBytes) throw new Error(`파일이 너무 큽니다: ${e.name} ${e.size}`);
  const buf = await src.read(e.offset, 30 + Buffer.byteLength(e.name) + 512 + e.compressed);
  if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error('ZIP 항목 머리말이 잘못되었습니다');
  const start = 30 + buf.readUInt16LE(26) + buf.readUInt16LE(28);
  let data = buf.subarray(start, start + e.compressed);
  if (data.length < e.compressed) data = await src.read(e.offset + start, e.compressed);
  const out = e.method === 0 ? Buffer.from(data) : e.method === 8 ? inflateRawSync(data, { maxOutputLength: Math.min(maxBytes, e.size + 1) }) : null;
  if (!out) throw new Error(`지원하지 않는 압축 방식 ${e.method}`);
  if (out.length !== e.size) throw new Error(`크기가 다릅니다: ${e.name}`);
  return out;
}
