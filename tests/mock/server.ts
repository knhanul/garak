import http from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
/** 누니 ID, YouTube, 국립국악원 API를 흉내 내는 시험 서버. 실제 서비스에는 연결하지 않는다. */
export interface Mock { url: string; state: State; close(): Promise<void> }
interface State { user: { sub: string; nickname: string }; yt: { channel: string; privacy: string; title: string; items: { id: string; v: string }[]; videos: Record<string, { privacy: string; embeddable: boolean }>; failAfter: number; failReason: string; dropReply: boolean; writes: number; feeds: Record<string, string[]>; oembed: Record<string, number>; feedStatus: number; quota: boolean }; gugak: { rows: Record<string, unknown>[]; failures: number; calls: string[] } }
export async function startMock(port = 0): Promise<Mock> {
  const { publicKey, privateKey } = await generateKeyPair('RS256'), jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }, codes = new Map<string, { nonce: string; challenge: string; redirect: string; user: State['user'] }>(); let base = '';
  const state: State = { user: { sub: 'user-a', nickname: '가람' }, yt: { channel: 'UCmine', privacy: 'unlisted', title: '시험 목록', items: [], videos: {}, failAfter: -1, failReason: 'quotaExceeded', dropReply: false, writes: 0, feeds: {}, oembed: {}, feedStatus: 200, quota: false }, gugak: { rows: [], failures: 0, calls: [] } };
  const srv = http.createServer((req, res) => void (async () => {
    const u = new URL(req.url!, base), p = u.searchParams, chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer); const body = Buffer.concat(chunks).toString(), send = (o: unknown, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/__state') { if (req.method === 'POST') { const n = JSON.parse(body); Object.assign(state, { ...n, yt: { ...state.yt, ...n.yt }, gugak: { ...state.gugak, ...n.gugak } }); } return send(state); }
    if (u.pathname === '/.well-known/openid-configuration') return send({ issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, jwks_uri: `${base}/jwks`, end_session_endpoint: `${base}/logout` });
    if (u.pathname === '/jwks') return send({ keys: [jwk] });
    if (u.pathname === '/authorize') { const code = randomUUID(); codes.set(code, { nonce: p.get('nonce')!, challenge: p.get('code_challenge')!, redirect: p.get('redirect_uri')!, user: { ...state.user } }); const r = new URL(p.get('redirect_uri')!); r.search = new URLSearchParams({ code, state: p.get('state')!, iss: base }).toString(); res.writeHead(302, { Location: r.href }); return res.end(); }
    if (u.pathname === '/token') { const f = new URLSearchParams(body); if (f.get('grant_type') === 'refresh_token') return send({ access_token: 'test-access' }); const c = codes.get(f.get('code') ?? ''); codes.delete(f.get('code') ?? ''); if (!c || createHash('sha256').update(f.get('code_verifier') ?? '').digest('base64url') !== c.challenge || f.get('redirect_uri') !== c.redirect) return send({ error: 'invalid_grant' }, 400);
      return send({ id_token: await new SignJWT({ nonce: c.nonce, nickname: c.user.nickname }).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(base).setAudience('garak-test').setSubject(c.user.sub).setIssuedAt().setExpirationTime('5m').sign(privateKey) }); }
    if (u.pathname === '/logout') { res.writeHead(302, { Location: p.get('post_logout_redirect_uri')! }); return res.end(); }
    if (u.pathname === '/feed') { const ids = state.yt.feeds[p.get('channel_id')!]; if (!ids || state.yt.feedStatus !== 200) { res.writeHead(ids ? state.yt.feedStatus : 404); return res.end(); } res.writeHead(200, { 'Content-Type': 'text/xml' }); return res.end(`<feed>${ids.map((v, i) => `<entry><yt:videoId>${v}</yt:videoId><title>해금 &amp; 산조 ${v}</title><link rel="alternate" href="https://www.youtube.com/${i ? 'watch?v=' : 'shorts/'}${v}"/><author><name>시험 채널</name></author><published>2026-12-0${i + 1}T00:00:00+00:00</published></entry>`).join('')}</feed>`); }
    if (u.pathname === '/oembed') { const v = new URL(p.get('url')!).searchParams.get('v')!, st = state.yt.oembed[v] ?? 404; return send(st === 200 ? { title: `영상 ${v}`, author_name: '시험 채널' } : {}, st); }
    if (u.pathname.startsWith('/youtube/')) return youtube(u, req, body, send, res); if (u.pathname.startsWith('/gugak/')) return gugak(u, send); send({ message: 'no' }, 404);
  })().catch(e => { res.writeHead(500); res.end(String(e)); }));
  const err = (send: (o: unknown, s?: number) => void, s: number, reason: string) => send({ error: { code: s, errors: [{ reason }] } }, s);
  function youtube(u: URL, req: http.IncomingMessage, body: string, send: (o: unknown, s?: number) => void, res: http.ServerResponse) {
    const p = u.searchParams, y = state.yt, what = u.pathname.split('/').pop(), auth = req.headers.authorization === 'Bearer test-access', bad = () => !auth && req.headers['x-goog-api-key'] !== 'test-key'; if (bad()) return err(send, 403, 'forbidden'); if (y.quota) return err(send, 403, 'quotaExceeded');
    if (what === 'channels') return send({ items: [{ id: 'UCmine' }] });
    if (what === 'playlists') return send({ items: p.get('id')!.startsWith('PLgone') ? [] : [{ snippet: { title: y.title, channelTitle: '누니 가락', channelId: y.channel }, contentDetails: { itemCount: y.items.length }, status: { privacyStatus: y.privacy } }] });
    if (what === 'videos') return send({ items: p.get('id')!.split(',').filter(v => y.videos[v]).map(v => ({ id: v, status: { privacyStatus: y.videos[v].privacy, embeddable: y.videos[v].embeddable }, contentDetails: { duration: 'PT3M5S' } })) });
    if (what !== 'playlistItems') return err(send, 404, 'notFound');
    if (req.method === 'GET') { const at = Number(p.get('pageToken') ?? 0), size = 50; return send({ items: y.items.slice(at, at + size).map((i, k) => ({ id: i.id, snippet: { title: y.videos[i.v] ? `곡 ${i.v}` : 'Deleted video', position: at + k, resourceId: { videoId: i.v }, videoOwnerChannelTitle: '누니 가락' } })), ...(at + size < y.items.length ? { nextPageToken: String(at + size) } : {}) }); }
    if (!auth) return err(send, 401, 'forbidden'); if (y.failAfter === 0) return err(send, 403, y.failReason); if (y.failAfter > 0) y.failAfter--; y.writes++; const b = body ? JSON.parse(body) : {};
    if (req.method === 'DELETE') y.items = y.items.filter(i => i.id !== p.get('id')); else if (req.method === 'PUT') { const j = y.items.findIndex(i => i.id === b.id), [x] = y.items.splice(j, 1); y.items.splice(b.snippet.position, 0, x); } else y.items.splice(b.snippet.position, 0, { id: `PLI-${randomUUID()}`, v: b.snippet.resourceId.videoId });
    if (y.dropReply) { y.dropReply = false; return void res.destroy(); } if (req.method === 'DELETE') { res.writeHead(204); return void res.end(); } send({ ok: true });
  }
  function gugak(u: URL, send: (o: unknown, s?: number) => void) {
    const p = u.searchParams, g = state.gugak; g.calls.push(u.search.replace(/serviceKey=[^&]*/, 'serviceKey=*')); if (p.get('serviceKey') !== 'test+key/=') return send({ response: { header: { resultCode: '30', resultMsg: 'SERVICE_KEY_IS_NOT_REGISTERED_ERROR' } } });
    if (g.failures > 0) { g.failures--; return send({}, 503); } const since = p.get('updatedSince'), rows = g.rows.filter(r => !since || String(r.updatedAt) >= since), at = Number(p.get('cursor') ?? 0), page = rows.slice(at, at + 100);
    send({ response: { header: { resultCode: '00', resultMsg: 'NORMAL' }, body: { totalCount: rows.length, items: { item: page }, ...(at + 100 < rows.length ? { nextCursor: String(at + 100) } : {}) } } });
  }
  await new Promise<void>(r => srv.listen(port, '127.0.0.1', r)); base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`; return { url: base, state, close: () => new Promise(r => { srv.closeAllConnections(); srv.close(() => r()); }) };
}
if (process.argv[1]?.endsWith('mock/server.ts')) { const m = await startMock(Number(process.env.MOCK_PORT ?? 3199)); console.log(`모의 서버 ${m.url}`); }
