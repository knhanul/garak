import { createHash } from 'node:crypto';
import { GENRES } from '../config/genres.ts';
import { one, q } from './db.ts';
import { env } from './env.ts';
import { addDays, kday, kstAt } from './time.ts';
import { guess } from './video.ts';

/** 공연 공급처. 공급처마다 따로 읽고, 하나가 멈춰도 나머지는 계속 간다. 못 읽었다는 이유로 일정을 지우지 않는다. */
export interface Session { externalId: string; groupId: string; startsAt: Date; timeKnown: boolean; title: string; venue: string; region: string; host: string; price: string | null; url: string; artists: string[]; status: 'scheduled' | 'cancelled' | 'postponed' }
export interface Provider { key: string; source: string; ready(): boolean; why: string; read(from: string, to: string, known: string[]): Promise<{ sessions: Session[]; confirmed: Set<string>; notes: string[] }> }

/* ── 글에서 읽는 것들 ── */
export const statusOf = (title: string, state = ''): Session['status'] => /[[(〈<【]\s*(공연\s*)?취소\s*[\])〉>】]|공연\s*취소|취소됨/.test(title) || /취소/.test(state) ? 'cancelled' : /[[(〈<【]\s*(공연\s*|일정\s*)?(연기|잠정\s*연기)\s*[\])〉>】]|공연\s*연기/.test(title) || /연기/.test(state) ? 'postponed' : 'scheduled';
/** 무료라고 분명히 적힌 것만 무료다. 모르면 null 로 둔다. */
export function isFree(price: string | null | undefined): boolean | null { const p = (price ?? '').replace(/\s+/g, ''); if (!p) return null; if (/[1-9][\d,]*원/.test(p)) return false; return /^(전석)?무료(관람|공연|입장)?([(（].*)?$/.test(p) || /^0원$/.test(p) ? true : null; }
const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[[(〈<【][^\])〉>】]*[\])〉>】]/g, m => /취소|연기|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주/.test(m) ? '' : m).replace(/[^\p{L}\p{N}]/gu, '');
export const normKey = (title: string, venue: string, at: Date, timeKnown = true) => `${plain(title)}|${plain(venue)}|${timeKnown ? at.toISOString().slice(0, 16) : kday(at)}`;
const grams = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
export function likeness(a: string, b: string) { const x = grams(plain(a)), y = grams(plain(b)); if (!x.size || !y.size) return 0; let n = 0; for (const g of x) if (y.has(g)) n++; return 2 * n / (x.size + y.size); }
const samePlace = (a: string, b: string) => { const x = plain(a), y = plain(b); return !!x && !!y && (x.includes(y) || y.includes(x)); };
const REGION: [RegExp, string][] = [[/^서울/, '서울'], [/^부산/, '부산'], [/^대구/, '대구'], [/^인천/, '인천'], [/^광주/, '광주'], [/^대전/, '대전'], [/^울산/, '울산'], [/^세종/, '세종'], [/^경기/, '경기'], [/^강원/, '강원'], [/^(충청북|충북)/, '충북'], [/^(충청남|충남)/, '충남'], [/^(전라북|전북)/, '전북'], [/^(전라남|전남)/, '전남'], [/^(경상북|경북)/, '경북'], [/^(경상남|경남)/, '경남'], [/^제주/, '제주']];
export const REGIONS = REGION.map(r => r[1]);
export const regionOf = (s: string) => REGION.find(([r]) => r.test(s.trim()))?.[1] ?? '지역 확인 필요';
const DOW = '일월화수목금토';
/** '화요일 ~ 금요일(20:00), 토요일(15:00,19:00)' 같은 안내를 회차로 편다. 알아볼 수 없으면 빈 배열. */
export function expandTimes(guide: string, from: string, to: string): { day: string; time: string }[] {
  const by = new Map<number, string[]>();
  for (const m of guide.matchAll(/([일월화수목금토])(?:요일)?(?:\s*[~\-–]\s*([일월화수목금토])(?:요일)?)?\s*\(([^)]*)\)/g)) { const a = DOW.indexOf(m[1]), b = m[2] ? DOW.indexOf(m[2]) : a, times = [...m[3].matchAll(/(\d{1,2}):(\d{2})/g)].map(t => `${t[1].padStart(2, '0')}:${t[2]}`); for (let d = a; ; d = (d + 1) % 7) { by.set(d, [...new Set([...by.get(d) ?? [], ...times])]); if (d === b) break; } }
  const out: { day: string; time: string }[] = []; if (!by.size) return out; for (let d = from, n = 0; d <= to && n < 400; d = addDays(d, 1), n++) for (const t of by.get(new Date(`${d}T00:00:00Z`).getUTCDay()) ?? []) out.push({ day: d, time: t }); return out;
}

/* ── XML과 JSON을 같은 모양으로 ── */
type Raw = Record<string, unknown>;
const un = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
/** 이름이 tag 인 묶음을 납작한 객체로 읽는다. 공공 API 응답에 필요한 만큼만 다룬다. */
export function rows(xml: string, tag: string): Record<string, string>[] { return [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(([, b]) => Object.fromEntries([...b.matchAll(/<([A-Za-z_][\w]*)>([^<]*(?:<!\[CDATA\[[\s\S]*?\]\]>)?[^<]*)<\/\1>/g)].map(m => [m[1], un(m[2])]))); }
const hide = (s: string, ...keys: string[]) => keys.filter(Boolean).reduce((t, k) => t.replaceAll(k, '***').replaceAll(encodeURIComponent(k), '***'), s);
async function text(u: URL, ...secret: string[]): Promise<string> {
  for (let n = 0; ; n++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20_000), cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(`응답 ${r.status}`), { fatal: r.status < 500 && r.status !== 429 }); return await r.text(); }
  catch (e) { if ((e as { fatal?: boolean }).fatal || n >= 2) throw new Error(hide((e as Error).message, ...secret)); await new Promise(f => setTimeout(f, Number(process.env.API_RETRY_MS ?? 1000) * 2 ** n)); }
}
/** 공급처가 한 번에 받아 주는 만큼으로 기간을 나눈다. */
export function windows(from: string, to: string, days = 31): [string, string][] { const out: [string, string][] = []; for (let a = from; a <= to; a = addDays(a, days)) { const b = addDays(a, days - 1); out.push([a, b < to ? b : to]); } return out; }
const compact = (d: string) => d.replaceAll('-', ''), dash = (s: string) => { const m = /(\d{4})\D?(\d{2})\D?(\d{2})/.exec(s); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
const MAX = 120;
function sessionsOf(b: Omit<Session, 'externalId' | 'startsAt' | 'timeKnown'>, guide: string, a: string, z: string, from: string): Session[] {
  const first = a > from ? a : from, list = expandTimes(guide, first, z).slice(0, MAX); if (list.length) return list.map(x => ({ ...b, externalId: `${b.groupId}:${compact(x.day)}${x.time.replace(':', '')}`, startsAt: kstAt(x.day, x.time), timeKnown: true }));
  const t = a === z ? /(\d{1,2}):(\d{2})/.exec(guide) : null; return [{ ...b, externalId: `${b.groupId}:${compact(a)}`, startsAt: kstAt(t || a >= from ? a : from, t ? `${t[1].padStart(2, '0')}:${t[2]}` : '00:00'), timeKnown: !!t }];
}

/* ── 공연예술통합전산망. 장르 코드 CCCC 가 한국음악이다. ── */
export const kopis: Provider = {
  key: 'kopis', source: '공연예술통합전산망(KOPIS)', why: 'KOPIS_API_KEY가 없음', ready: () => !!env.kopisApiKey,
  async read(from, to, known) {
    const call = async (p: string, params: Record<string, string>) => { const u = new URL(`${env.kopisApiBase}/${p}`); u.searchParams.set('service', env.kopisApiKey); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); const x = await text(u, env.kopisApiKey), code = /<returncode>(\d+)<\/returncode>/.exec(x)?.[1]; if (code && code !== '00') throw new Error(`KOPIS 오류 ${code}. ${un(/<errmsg>([\s\S]*?)<\/errmsg>/.exec(x)?.[1] ?? '')}`); if (!/<dbs[\s>/]/.test(x)) throw new Error('KOPIS 응답 모양이 다릅니다'); return rows(x, 'db'); };
    const ids = new Set<string>(known), notes: string[] = [];
    for (const [a, b] of windows(from, to)) for (let page = 1; page <= 50; page++) { const r = await call('pblprfr', { stdate: compact(a), eddate: compact(b), cpage: String(page), rows: '100', shcate: 'CCCC' }); for (const x of r) if (x.mt20id) ids.add(x.mt20id); if (r.length < 100) break; }
    const sessions: Session[] = [], confirmed = new Set<string>();
    for (const id of ids) { let d: Record<string, string> | undefined; try { d = (await call(`pblprfr/${id}`, {}))[0]; } catch (e) { notes.push(`${id}: ${(e as Error).message}`); if (notes.length > 20) break; continue; } if (!d?.prfnm) { notes.push(`${id}: 상세 안내가 비어 있음`); continue; }
      const a = dash(d.prfpdfrom ?? ''), z = dash(d.prfpdto ?? '') || a; if (!a) { notes.push(`${id}: 날짜를 읽지 못함`); continue; } confirmed.add(id); if (z < from) continue;
      sessions.push(...sessionsOf({ groupId: id, title: d.prfnm, venue: d.fcltynm || '공연장 확인 필요', region: regionOf(d.area ?? ''), host: d.entrpsnmH || d.entrpsnmP || d.entrpsnm || '주최는 공식 안내에서 확인', price: d.pcseguidance || null, url: `https://www.kopis.or.kr/por/db/pblprfr/pblprfrView.do?menuId=MNU_00020&mt20Id=${encodeURIComponent(id)}`, artists: castOf(d.prfcast ?? ''), status: statusOf(d.prfnm, d.prfstate) }, d.dtguidance ?? '', a, z, from)); }
    return { sessions, confirmed, notes };
  },
};
export const castOf = (s: string) => [...new Set(s.split(/[,、/·]/).map(x => x.replace(/\s*등\s*$/, '').trim()).filter(x => x.length > 1 && x.length <= 20))].slice(0, 30);

/* ── 국립국악원 공연정보. 활용신청 뒤 받은 주소를 쓰며, 항목 이름은 여러 후보를 함께 본다. ── */
const pick = (r: Raw, ...ks: string[]) => { const low = new Map(Object.entries(r).map(([k, v]) => [k.toLowerCase().replace(/_/g, ''), v])); for (const k of ks) { const v = low.get(k); if (v !== undefined && v !== null && String(v).trim()) return un(String(v)); } return ''; };
const find = (j: unknown, depth = 0): Raw[] => { if (depth > 6 || !j) return []; if (Array.isArray(j)) return j.length && typeof j[0] === 'object' ? j as Raw[] : []; if (typeof j !== 'object') return []; for (const v of Object.values(j)) { const r = find(v, depth + 1); if (r.length) return r; } return []; };
export const gugak: Provider = {
  key: 'gugak', source: '국립국악원 공연정보 API', why: 'GUGAK_SHOW_API_URL과 인증키가 없음', ready: () => !!env.gugakShowUrl && !!env.gugakShowKey,
  async read(from, to) {
    const key = /%[0-9A-F]{2}/i.test(env.gugakShowKey) ? decodeURIComponent(env.gugakShowKey) : env.gugakShowKey, sessions: Session[] = [], confirmed = new Set<string>(), notes: string[] = [], got: Raw[] = [];
    for (const [a, b] of windows(from, to)) for (let page = 1; page <= 20; page++) { const u = new URL(env.gugakShowUrl); for (const [k, v] of Object.entries({ serviceKey: key, pageNo: String(page), numOfRows: '100', startDate: compact(a), endDate: compact(b) })) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
      const x = await text(u, env.gugakShowKey, key), json = /^\s*[[{]/.test(x); if (!json && !/<(items?|row|list)[\s>/]/.test(x) || /<returnAuthMsg>|SERVICE_KEY/.test(x)) throw new Error('국립국악원 공연정보 응답 모양이 예상과 다릅니다. 주소와 키를 확인해 주세요'); const r = json ? find(JSON.parse(x)) : rows(x, /<item>/.test(x) ? 'item' : 'row'); got.push(...r); if (r.length < 100) break; }
    for (const r of got) { const title = pick(r, 'title', 'performancename', 'performancenm', 'prfnm', 'performancetitle', 'subject'), id = pick(r, 'performanceid', 'performanceno', 'id', 'seq', 'idx'), when = pick(r, 'performancedate', 'startdate', 'startdt', 'sdate', 'eventstartdate', 'performancestartdate', 'date', 'eventperiod'), a = dash(when), z = dash(pick(r, 'enddate', 'enddt', 'edate', 'eventenddate', 'performanceenddate')) || dash(when.slice(10)) || a; if (!title || !a) { notes.push(`${id || '번호 없음'}: 제목이나 날짜를 읽지 못함`); continue; }
      const g = id || createHash('sha256').update(title + a).digest('hex').slice(0, 16), url = pick(r, 'url', 'link', 'detailurl', 'homepage'); confirmed.add(g); if (z < from) continue;
      const time = pick(r, 'performancetime', 'starttime', 'time'), guide = pick(r, 'timeguide', 'dtguidance') || time || when, hm = /(\d{1,2})\s*[:시]\s*(\d{2})?/.exec(guide);
      sessions.push(...sessionsOf({ groupId: g, title, venue: pick(r, 'venue', 'place', 'performanceplace', 'hall', 'location', 'eventsite') || '국립국악원', region: regionOf(pick(r, 'region', 'area', 'address')) === '지역 확인 필요' ? place(pick(r, 'venue', 'place', 'performanceplace', 'hall', 'location', 'organization')) : regionOf(pick(r, 'region', 'area', 'address')), host: pick(r, 'host', 'organizer', 'organization', 'agency') || '국립국악원', price: pick(r, 'price', 'charge', 'fee', 'admission') || null, url: /^https?:\/\//.test(url) ? url.replace(/^http:/, 'https:') : 'https://www.gugak.go.kr/', artists: castOf(pick(r, 'cast', 'performer', 'artist')), status: statusOf(title, pick(r, 'state', 'status')) }, hm ? `${hm[1]}:${hm[2] ?? '00'}` : guide, a, z, from)); }
    return { sessions, confirmed, notes };
  },
};
/** 국립국악원 네 곳. 이름에 지역이 적혀 있을 때만 쓴다. */
const place = (v: string) => /민속국악원|남원/.test(v) ? '전북' : /남도국악원|진도/.test(v) ? '전남' : /부산국악원|부산/.test(v) ? '부산' : /우면당|예악당|풍류사랑방|국립국악원/.test(v) ? '서울' : '지역 확인 필요';
export const PROVIDERS = [gugak, kopis];

export const SPAN = 90;
/** 한 공급처를 읽어 반영한다. 사람이 고친 일정(locked)은 내용을 바꾸지 않는다. */
export async function syncProvider(p: Provider) {
  const today = kday(), known = (await q(`select distinct group_id from performances where provider=$1 and starts_at>now() and status<>'removed' and group_id is not null`, [p.key])).map(r => r.group_id as string), { sessions, confirmed, notes } = await p.read(today, addDays(today, SPAN), known);
  const r = { seen: sessions.length, added: 0, changed: 0, cancelled: 0, removed: 0, held: 0, notes: notes.slice(0, 10) }, insts = await q('select slug,name,aliases from instruments'), keep: string[] = [];
  for (const s of sessions) { keep.push(s.externalId); const free = isFree(s.price), nk = normKey(s.title, s.venue, s.startsAt, s.timeKnown), o = await one('select * from performances where source=$1 and external_id=$2', [p.source, s.externalId]), g = guess(`${s.title} ${s.artists.join(' ')}`, insts, GENRES);
    if (!o) { const twin = await twinOf(s, p.key); await q(`insert into performances(source,external_id,title,starts_at,venue,region,host,price,url,instrument_slugs,genre_slugs,state,checked_at,provider,group_id,status,time_known,free,artists,norm_key,dup_of,dup_ask,seen_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now(),$13,$14,$15,$16,$17,$18,$19,$20,$21,now()) on conflict do nothing`,
      [p.source, s.externalId, s.title, s.startsAt, s.venue, s.region, s.host, s.price, s.url, g.instruments, g.genres, twin?.ask ? 'draft' : 'published', p.key, s.groupId, s.status, s.timeKnown, free, s.artists, nk, twin && !twin.ask ? twin.id : null, twin?.ask ? twin.id : null]); r.added++; if (twin?.ask) r.held++; if (twin && !twin.ask && s.status !== 'scheduled') await conflict(twin.id, p.source, s.status); continue; }
    const notesNew: string[] = []; if (o.status !== s.status) { notesNew.push(s.status === 'cancelled' ? '공연이 취소됐습니다' : s.status === 'postponed' ? '공연이 연기됐습니다. 새 날짜는 공식 안내에서 확인하세요' : '다시 열립니다'); if (s.status === 'cancelled') r.cancelled++; if (o.dup_of && s.status !== 'scheduled') await conflict(o.dup_of, p.source, s.status); }
    if (o.locked) { await q('update performances set seen_at=now(),checked_at=now(),status=$2,change_note=coalesce($3,change_note),changed_at=case when $3::text is null then changed_at else now() end where id=$1', [o.id, s.status, notesNew[0] ?? null]); if (notesNew.length) r.changed++; continue; }
    if (o.venue !== s.venue) notesNew.push(`장소가 ${s.venue}(으)로 바뀌었습니다`); if (o.starts_at.getTime() !== s.startsAt.getTime()) notesNew.push('시각이 바뀌었습니다'); const edited = notesNew.length || o.title !== s.title || o.price !== s.price;
    await q(`update performances set title=$2,starts_at=$3,venue=$4,region=$5,host=$6,price=$7,url=$8,status=$9,time_known=$10,free=$11,artists=$12,norm_key=$13,seen_at=now(),checked_at=now(),change_note=coalesce($14,change_note),changed_at=case when $14::text is null then changed_at else now() end,updated_at=case when $15 then now() else updated_at end where id=$1`, [o.id, s.title, s.startsAt, s.venue, s.region, s.host, s.price, s.url, s.status, s.timeKnown, free, s.artists, nk, notesNew.join('. ') || null, !!edited]); if (edited) r.changed++; }
  // 상세 안내를 실제로 받은 공연에서만, 사라진 회차를 뺀다.
  if (confirmed.size) r.removed = (await q(`update performances set status='removed',change_note='공식 일정에서 사라졌습니다',changed_at=now(),updated_at=now() where provider=$1 and group_id=any($2) and not (external_id=any($3)) and starts_at>now() and status in('scheduled','postponed') and not locked returning id`, [p.key, [...confirmed], keep])).length;
  await q(`insert into ingest_state(source,last_total,updated_at) values($1,$2,now()) on conflict(source) do update set last_total=$2,updated_at=now()`, [`shows-${p.key}`, sessions.length]); return r;
}
/** 다른 공급처에 같은 회차가 있는지. 이름과 곳과 시각이 모두 맞으면 같은 공연이고, 비슷하기만 하면 사람에게 묻는다. */
async function twinOf(s: Session, provider: string): Promise<{ id: number; ask: boolean } | null> {
  const near = await q(`select id,title,venue,starts_at,time_known from performances where provider<>$1 and dup_of is null and (starts_at at time zone 'Asia/Seoul')::date=($2::timestamptz at time zone 'Asia/Seoul')::date`, [provider, s.startsAt]);
  for (const n of near) { if (!samePlace(n.venue, s.venue)) continue; const time = n.starts_at.getTime() === s.startsAt.getTime(); if (time && s.timeKnown && n.time_known && plain(n.title) === plain(s.title)) return { id: n.id, ask: false }; }
  for (const n of near) if (samePlace(n.venue, s.venue) && (!n.time_known || !s.timeKnown || n.starts_at.getTime() === s.startsAt.getTime()) && likeness(n.title, s.title) >= 0.45) return { id: n.id, ask: true }; return null;
}
const conflict = (id: number, source: string, status: string) => q(`update performances set change_note=$2,changed_at=now() where id=$1 and status='scheduled'`, [id, `${source}에는 ${status === 'cancelled' ? '취소' : '연기'}로 나옵니다. 공식 안내를 꼭 확인하세요`]);
export async function syncShows() {
  const r: Record<string, unknown> = {}, bad: string[] = []; let ran = 0;
  for (const p of PROVIDERS) { if (!p.ready()) { r[p.key] = { skipped: p.why }; continue; } ran++; try { r[p.key] = await syncProvider(p); } catch (e) { bad.push(`${p.source}: ${(e as Error).message}`); } }
  if (bad.length && bad.length === ran) throw new Error(bad.join(' / ')); return { ...r, ...(bad.length ? { failed: bad } : {}), ...(ran ? {} : { skipped: '공연 API 키가 없어 손으로 넣은 일정만 보여 줍니다' }) };
}
