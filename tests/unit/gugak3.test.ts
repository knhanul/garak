import { describe, expect, it } from 'vitest';
import { checkReply, EXAMPLE, type Request } from '../../lib/ai.ts';
import { emptyLibrary, fullLibrary, mergeLibrary, mergeList, type ListItem, type MyList } from '../../lib/merge.ts';
import { allBad, makeQueue, markBad, nextAt, prevAt, shuffled } from '../../lib/queue.ts';
import { castOf, expandTimes, isFree, likeness, normKey, regionOf, rows, statusOf, windows } from '../../lib/shows.ts';
import { packTaste, readTaste, tasteText } from '../../lib/taste.ts';
import { kday, kstAt, nextRun } from '../../lib/time.ts';
import { composeDay } from '../../lib/today.ts';
import type { Film } from '../../lib/video.ts';
import { parseChannelInput } from '../../lib/videos.ts';
const q5 = (bad: number[] = []) => makeQueue(Array.from({ length: 5 }, (_, i) => ({ videoId: `v${i}`, title: `${i}`, channel: null, embeddable: !bad.includes(i) })));
describe('이어 듣기', () => {
  it('막힌 영상은 앞뒤로 모두 건너뛴다', () => { const q = q5([1, 2]); expect(nextAt(q)).toBe(3); expect(prevAt({ ...q, at: 3 })).toBe(0); expect(nextAt(markBad({ ...q, at: 3 }, 'v4', 'x'))).toBeNull(); });
  it('끝에서는 멈추고, 전체 반복이면 처음으로 돌아간다', () => { const q = { ...q5(), at: 4 }; expect(nextAt(q)).toBeNull(); expect(nextAt({ ...q, repeat: 'all' })).toBe(0); });
  it('한 곡 반복은 저절로 넘어갈 때만 지킨다', () => { const q = { ...q5(), at: 1, repeat: 'one' as const }; expect(nextAt(q, true)).toBe(1); expect(nextAt(q)).toBe(2); });
  it('모두 막혔으면 끝없이 돌지 않는다', () => { const q = { ...q5([0, 1, 2, 3, 4]), repeat: 'all' as const }; expect(allBad(q)).toBe(true); expect(nextAt(q, true)).toBeNull(); expect(prevAt(q)).toBeNull(); });
  it('섞어도 지금 곡은 그대로이고 빠지는 곡이 없다', () => { const s = shuffled({ ...q5(), at: 3 }, true, () => 0.3); expect(s.order[0]).toBe(3); expect([...s.order].sort()).toEqual([0, 1, 2, 3, 4]); expect(shuffled(s, false).order).toEqual([0, 1, 2, 3, 4]); });
});
const T = (n: number) => `2027-01-0${n}T00:00:00.000Z`, it1 = (id: string, t = 1, deleted = false): ListItem => ({ id, videoId: id.padEnd(11, 'x'), title: id, channel: null, duration: null, updatedAt: T(t), ...(deleted ? { deleted } : {}) }), L = (items: ListItem[], t: number, title = '목록'): MyList => ({ id: 'l', title, items, updatedAt: T(t) });
describe('나만의 목록 합치기', () => {
  it('두 기기에서 따로 담은 영상이 모두 남고, 순서는 나중 것을 따른다', () => { const m = mergeList(L([it1('a'), it1('b'), it1('p', 2)], 2), L([it1('b'), it1('a'), it1('q', 3)], 3, '새 이름')); expect(m.title).toBe('새 이름'); expect(m.items.map(i => i.id)).toEqual(['b', 'p', 'a', 'q']); });
  it('뺀 영상은 되살아나지 않는다', () => { expect(mergeList(L([it1('a', 3, true)], 3), L([it1('a', 1)], 1)).items[0].deleted).toBe(true); });
  it('한쪽에서 지운 기록은 다른 기기의 옛 기록으로 되살아나지 않는다', () => { const h = (t: number) => ({ ref: 'v/aaaaaaaaaaa', label: '', channel: null, at: 1, dur: null, list: null, done: false, updatedAt: T(t) }), a = { ...emptyLibrary(), history: [h(1)] }, b = emptyLibrary(); b.prefs.clearedAt = T(2); expect(mergeLibrary(a, b).library.history).toEqual([]); expect(mergeLibrary({ ...a, history: [h(3)] }, b).library.history).toHaveLength(1); });
  it('앞 판이 남긴 기록을 그대로 읽는다', () => { const x = fullLibrary({ prefs: { main: 'haegeum', interests: [], listenOnly: false, updatedAt: T(1) }, saves: [], memos: [] } as never); expect(x.prefs).toMatchObject({ main: 'haegeum', genres: [], historyOff: false }); expect(x.lists).toEqual([]); });
});
describe('관심사', () => {
  it('쿠키로 적고 읽어도 같다', () => { const t = { main: 'haegeum', interests: ['daegeum'], genres: ['sanjo'], artists: ['김 명인'], channels: [], regions: ['서울'], listenOnly: false }; expect(readTaste(packTaste(t))).toEqual(t); });
  it('앞 판의 내 악기를 이어받고, 깨진 값은 고르지 않은 것으로 본다', () => { expect(readTaste(undefined, { inst: 'piri' }).main).toBe('piri'); expect(readTaste('%%%')).toMatchObject({ main: null, interests: [] }); expect(readTaste(undefined).main).toBeNull(); });
  it('헤더에 짧게 적는다', () => { const n = (s: string) => ({ haegeum: '해금', daegeum: '대금' })[s]; expect(tasteText({ ...readTaste(undefined), main: 'haegeum', interests: ['daegeum'], genres: ['sanjo'] }, n)).toBe('해금 외 2개'); expect(tasteText(readTaste(undefined), n)).toBeNull(); });
});
describe('시각', () => {
  it('날마다, 요일마다, 간격마다 다음 실행을 정한다', () => { const at = new Date('2027-01-02T03:00:00+09:00'); expect(nextRun({ at: '02:00' }, at).toISOString()).toBe(kstAt('2027-01-03', '02:00').toISOString()); expect(nextRun({ at: '06:00' }, at).toISOString()).toBe(kstAt('2027-01-02', '06:00').toISOString()); expect(kday(nextRun({ at: '07:00', dow: 1 }, at))).toBe('2027-01-04'); expect(nextRun({ every: 60_000 }, at).getTime() - at.getTime()).toBe(60_000); });
  it('한국 날짜로 센다', () => expect(kday(new Date('2027-01-01T15:30:00Z'))).toBe('2027-01-02'));
});
describe('공연 읽기', () => {
  it('요일과 시각 안내를 회차로 편다', () => { expect(expandTimes('화요일 ~ 수요일(19:30), 토요일(15:00,19:00)', '2027-01-04', '2027-01-10')).toEqual([{ day: '2027-01-05', time: '19:30' }, { day: '2027-01-06', time: '19:30' }, { day: '2027-01-09', time: '15:00' }, { day: '2027-01-09', time: '19:00' }]); expect(expandTimes('추후 안내', '2027-01-04', '2027-01-10')).toEqual([]); });
  it('분명히 적힌 것만 무료다', () => { expect(isFree('전석무료')).toBe(true); expect(isFree('무료')).toBe(true); expect(isFree('전석 20,000원')).toBe(false); expect(isFree('R석 30,000원, 청소년 무료')).toBe(false); expect(isFree('공식 안내 확인')).toBeNull(); expect(isFree('')).toBeNull(); });
  it('취소와 연기를 제목에서 읽되 평범한 제목은 건드리지 않는다', () => { expect(statusOf('[공연취소] 산조의 밤')).toBe('cancelled'); expect(statusOf('산조의 밤 (연기)')).toBe('postponed'); expect(statusOf('연기 수업 발표회')).toBe('scheduled'); });
  it('괄호 표시와 띄어쓰기가 달라도 같은 공연으로 본다', () => { const d = new Date('2027-01-05T10:30:00Z'); expect(normKey('[서울] 산조의 밤', '국립국악원 우면당', d)).toBe(normKey('산조의밤', '국립국악원우면당', d)); expect(likeness('송년음악회 희망', '송년 음악회: 희망가')).toBeGreaterThan(0.5); expect(likeness('산조의 밤', '정악 연주회')).toBeLessThan(0.2); });
  it('지역, 출연, XML, 기간 나누기', () => { expect(regionOf('전라북도')).toBe('전북'); expect(regionOf('해외')).toBe('지역 확인 필요'); expect(castOf('김하나, 이두리 등')).toEqual(['김하나', '이두리']); expect(rows('<dbs><db><a>x &amp; y</a><b><![CDATA[<z>]]></b></db></dbs>', 'db')).toEqual([{ a: 'x & y', b: '<z>' }]); expect(windows('2027-01-01', '2027-03-31').every(([a, b]) => a <= b)).toBe(true); });
});
const film = (n: number, g: string, ch: string, pick = false): Film => ({ videoId: `vid${n}`, title: `${n}`, sourceTitle: '', genres: [g], instruments: [], moods: [], channelId: ch, channel: ch, pick, note: 'n', short: false }) as unknown as Film;
describe('오늘의 가락', () => {
  const pool = Array.from({ length: 40 }, (_, i) => film(i, ['a', 'b', 'c', 'd', 'e'][i % 5], `c${i % 7}`, i < 10));
  it('같은 날은 늘 같고, 이레 동안 겹치지 않으며 갈래가 섞인다', () => { const past: { day: string; items: string[] }[] = []; for (let d = 1; d <= 9; d++) { const day = `2027-02-0${d}`, p = composeDay(pool, past, day); expect(composeDay(pool, past, day)).toEqual(p); expect(new Set(p.items.map(i => pool.find(f => f.videoId === i)!.genres[0])).size).toBe(4); const week = past.slice(-7).flatMap(x => x.items); expect(p.items.some(i => week.includes(i))).toBe(false); past.push({ day, items: p.items }); } });
  it('고를 것이 모자라면 다시 듣는 연주로 알린다', () => { const few = pool.slice(0, 5); expect(composeDay(few, [{ day: '2027-02-01', items: few.map(f => f.videoId) }], '2027-02-02').mode).toBe('again'); });
});
describe('AI 응답 검사', () => {
  const req = { version: 1, batchId: 'demo-01', allowedInstruments: ['haegeum'], allowedGenres: ['sanjo'], candidates: [{ id: 'v01', editorNote: 'a' }, { id: 'v02', editorNote: 'b' }] } as Request, go = (x: unknown) => checkReply(req, typeof x === 'string' ? x : JSON.stringify(x)), item = (o: object) => ({ ...EXAMPLE, items: [{ ...EXAMPLE.items[0], ...o }, EXAMPLE.items[1]] });
  it('예시는 통과한다', () => { const r = go(EXAMPLE); expect(r.head).toEqual([]); expect([...r.rows.values()].every(x => !x.errors.length)).toBe(true); expect(go('```json\n' + JSON.stringify(EXAMPLE) + '\n```').head).toEqual([]); });
  it('다른 묶음, 다른 버전, 모르는 항목, JSON이 아닌 글은 통째로 거절한다', () => { for (const x of [{ ...EXAMPLE, batchId: 'x' }, { ...EXAMPLE, version: 2 }, { ...EXAMPLE, sql: 'drop' }, '안녕하세요', '[]', 'x'.repeat(200_001), { ...EXAMPLE, items: [...EXAMPLE.items, { ...EXAMPLE.items[0], id: 'v99' }] }]) expect(go(x).head.length).toBeGreaterThan(0); });
  it('틀린 줄에만 이유를 단다', () => { for (const [o, why] of [[{ instruments: ['violin'] }, '악기'], [{ genres: ['jazz'] }, '갈래'], [{ reason: '가'.repeat(81) }, '80자'], [{ reason: '<b>해금</b>' }, '태그'], [{ reason: 'https://x.y' }, '주소'], [{ instruments: [], genres: [] }, 'review'], [{ state: 'published' }, '허용하지 않은'], [{ review: 'no' }, '모양']] as [object, string][]) { const r = go(item(o)); expect(r.head).toEqual([]); expect(r.rows.get('v01')!.errors.join()).toContain(why); expect(r.rows.get('v02')!.errors).toEqual([]); } });
  it('빠진 줄과 두 번 나온 줄을 찾는다', () => { expect(go({ ...EXAMPLE, items: [EXAMPLE.items[0]] }).rows.get('v02')!.errors).toEqual(['응답에 빠졌습니다']); expect(go({ ...EXAMPLE, items: [EXAMPLE.items[0], EXAMPLE.items[0]] }).rows.get('v01')!.errors[0]).toContain('두 번'); });
});
describe('채널 주소', () => it('번호와 핸들만 받고 다른 곳은 거절한다', () => { const id = `UC${'a'.repeat(22)}`; expect(parseChannelInput(`https://www.youtube.com/channel/${id}/videos`)).toEqual({ id }); expect(parseChannelInput('https://www.youtube.com/@gugak/featured')).toEqual({ handle: '@gugak' }); expect(parseChannelInput(`https://evil.example/channel/${id}`)).toBeNull(); expect(parseChannelInput('그냥 이름')).toBeNull(); }));
