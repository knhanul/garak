import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from './env.ts';
import { one, q } from './db.ts';
/** 관리 채널의 갱신 토큰을 DB에 둘 때 쓰는 봉투. 열쇠는 서버 환경에만 있다. */
const key = () => { if (env.tokenKey.length < 32) throw new Error('TOKEN_KEY가 없습니다. 서버 환경에 32자 이상의 무작위 값을 넣어 주세요'); return createHash('sha256').update(env.tokenKey).digest(); };
export function seal(s: string): string { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), b = Buffer.concat([c.update(s, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64url'); }
export function unseal(s: string): string { const b = Buffer.from(s, 'base64url'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); }
export const putSecret = (name: string, v: string, meta: object) => q('insert into secrets(name,sealed,meta) values($1,$2,$3) on conflict(name) do update set sealed=$2,meta=$3,updated_at=now()', [name, seal(v), JSON.stringify(meta)]);
export const secretMeta = (name: string) => one<{ meta: Record<string, string>; updated_at: Date }>('select meta,updated_at from secrets where name=$1', [name]);
export async function getSecret(name: string): Promise<string | null> { const r = await one('select sealed from secrets where name=$1', [name]); if (!r) return null; try { return unseal(r.sealed); } catch { throw new Error('저장된 연결을 열 수 없습니다. TOKEN_KEY가 바뀌었으면 다시 연결해 주세요'); } }
export const dropSecret = (name: string) => q('delete from secrets where name=$1', [name]);
