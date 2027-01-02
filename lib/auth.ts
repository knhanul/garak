import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from './env.ts';
import { loadKeys } from './keys.ts';
import { one, q } from './db.ts';
/** 누니ID(OIDC, 인가 코드 + PKCE). 비밀번호는 다루지 않는다. 주소는 발급자의 공개 설정 문서에서만 읽는다. */
export const SESSION = 'garak_session', FLOW = 'garak_login';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
export interface User { id: number; nickname: string | null; isAdmin: boolean }
interface Disco { issuer: string; authorization_endpoint: string; token_endpoint: string; jwks_uri: string; end_session_endpoint?: string }
let disco: { at: number; d: Disco } | null = null; let keys: ReturnType<typeof createRemoteJWKSet> | null = null;
export async function discovery(): Promise<Disco> {
  if (disco && Date.now() - disco.at < 3600_000) return disco.d;
  const r = await fetch(`${env.oidcIssuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(8000), cache: 'no-store' }); if (!r.ok) throw new Error('누니ID 설정을 읽지 못했습니다');
  const d = await r.json() as Disco; if (d.issuer !== env.oidcIssuer) throw new Error('누니ID 발급자가 다릅니다');
  disco = { at: Date.now(), d }; keys = createRemoteJWKSet(new URL(d.jwks_uri)); return d;
}
export const loginReady = () => !!env.oidcClientId;
export const secure = () => env.siteUrl.startsWith('https:');
/** 이 요청이 들어온 주소. 미리 정해 둔 주소만 쓰고, 모르는 주소면 기본 주소로 돌린다. */
export function siteOf(req: Request): string { const h = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host; return [env.siteUrl, ...env.siteAliases].find(s => new URL(s).host === h) ?? env.siteUrl; }
export const redirectUri = (site = env.siteUrl) => `${site}/auth/callback`;
export const safeNext = (v: string | null) => v && /^\/(?![/\\])[^\s\\]*$/.test(v) && !v.startsWith('/auth') ? v : '/me';
export async function verifyIdToken(token: string, nonce: string) {
  const d = await discovery(); const { payload } = await jwtVerify(token, keys!, { issuer: d.issuer, audience: env.oidcClientId, algorithms: ['RS256'] });
  if (payload.nonce !== nonce || !payload.sub) throw new Error('로그인 응답을 확인하지 못했습니다'); return payload as typeof payload & { nickname?: string; platform_admin?: boolean };
}
export async function createSession(userId: number, idToken: string | null, hours = 24 * 30) {
  const t = randomBytes(32).toString('base64url'); await q(`insert into sessions(token_hash,user_id,id_token,expires_at) values($1,$2,$3,now()+make_interval(hours=>$4))`, [hash(t), userId, idToken, hours]);
  return { name: SESSION, value: t, httpOnly: true, sameSite: 'lax' as const, secure: secure(), path: '/', maxAge: hours * 3600 };
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(SESSION)?.value; if (!t) return null;
  const r = await one(`select u.id,u.nickname,u.is_admin from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now()`, [hash(t)]);
  return r && { id: r.id, nickname: r.nickname, isAdmin: r.is_admin };
}
export async function endSession() { const t = (await cookies()).get(SESSION)?.value; if (!t) return null; return (await one('delete from sessions where token_hash=$1 returning id_token', [hash(t)]))?.id_token as string | null; }
export async function requireAdmin(): Promise<User> { const u = await currentUser(); if (!u?.isAdmin) throw new Error('관리 권한이 없습니다'); await loadKeys(); return u; }
export async function redeemAdminLink(token: string): Promise<number | null> {
  if (!env.adminLinkEnabled) return null;
  const r = await one('update admin_links set used_at=now() where token_hash=$1 and used_at is null and expires_at>now() returning token_hash', [hash(token)]); if (!r) return null;
  return (await one(`insert into users(issuer,sub,nickname,is_admin) values('local-shell','operator','운영자',true) on conflict(issuer,sub) do update set is_admin=true returning id`))!.id;
}
/** 같은 출처에서 보낸 쓰기 요청만 받는다. */
export function sameOrigin(req: Request) { const o = req.headers.get('origin'); return !!o && (o === env.siteUrl || env.siteAliases.includes(o) || o === new URL(req.url).origin || o === `${req.headers.get('x-forwarded-proto') ?? 'http'}://${req.headers.get('host')}`); }
