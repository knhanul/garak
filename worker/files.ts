import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { env } from '../lib/env.ts';

export const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** NAS 루트 밖으로 나가는 상대 경로를 거부한다. */
export function nasPath(rel: string): string {
  const p = path.resolve(env.nasRoot, rel);
  if (p !== env.nasRoot && !p.startsWith(env.nasRoot + path.sep)) throw new Error('NAS 경로를 벗어났습니다');
  return p;
}
/** 관리 화면이 올린 파일을 잠시 두는 곳. 작업자가 반입하고 나면 지운다. */
export function inboxPath(batch: string, name = ''): string { if (!/^[a-f0-9]{16}$/.test(batch)) throw new Error('반입 번호가 아닙니다'); return path.join(env.inboxRoot, batch, name); }
export async function assertSpace(need: number) {
  // 연결이 끊긴 빈 폴더에 쓰면 서버 디스크가 찬다. 표시 파일이 보일 때만 쓴다.
  if (env.nasMarker) await fs.access(nasPath(env.nasMarker)).catch(() => { throw new Error('NAS가 연결되지 않아 멈췄습니다'); });
  else await fs.mkdir(env.nasRoot, { recursive: true });
  const s = await fs.statfs(env.nasRoot);
  if (s.bavail * s.bsize - need < env.minFreeBytes) throw new Error('남은 용량이 하한보다 적어 수집을 멈췄습니다');
}
/** 임시 파일에 쓰고 크기와 해시를 확인한 뒤 원자적으로 바꾼다. */
export async function putAtomic(rel: string, data: Buffer) {
  const dst = nasPath(rel); await fs.mkdir(path.dirname(dst), { recursive: true });
  const tmp = `${dst}.${randomBytes(4).toString('hex')}.part`;
  try {
    await fs.writeFile(tmp, data); const back = await fs.readFile(tmp);
    if (sha256(back) !== sha256(data)) throw new Error('쓴 내용이 다릅니다');
    await fs.rename(tmp, dst);
  } finally { await fs.rm(tmp, { force: true }); }
  return { path: rel, sha256: sha256(data), size: data.length };
}
