import { describe, expect, it } from 'vitest';
import { instrumentOf, pieceOf, withinDuration } from '../../lib/catalog.ts';
import { clarity, cleanPitch, offsetMs, peaks, pitchTrack, stretch } from '../../lib/dsp.ts';
import { euro, parsePlaylistInput, playlistUrl, videoUrl, wa } from '../../lib/format.ts';
import { emptyLibrary, mergeLibrary, type Library, type Memo } from '../../lib/merge.ts';
import { parseRange } from '../../lib/media-serve.ts';
import { mix } from '../../lib/recommend.ts';
import { applyOps, nextPacificMidnight, planOps } from '../../lib/youtube.ts';
import { BlocksSchema } from '../../lib/blocks.ts';
import { parseCsv } from '../../worker/csv.ts';
import { nasPath } from '../../worker/files.ts';
import { toMeta } from '../../worker/gugak-api.ts';
import { safeName } from '../../worker/zip.ts';
import { RATE, tone } from '../helpers/fixture.ts';
describe('소리 분석', () => {
  it('정해진 음높이와 올라가는 폭을 5센트 안에서 잰다', () => { const p = pitchTrack(tone(1.5, t => t < .5 ? 0 : t > 1 ? 200 : (t - .5) * 400), RATE), at = (t: number) => p[Math.round(t / .01)]!; expect(Math.abs(at(.3))).toBeLessThan(5); expect(Math.abs(at(1.3) - 200)).toBeLessThan(5); });
  it('소리가 없으면 음높이를 지어내지 않는다', () => expect(pitchTrack(new Float32Array(RATE), RATE).every(v => v === null)).toBe(true));
  it('옥타브 오류는 되돌리고 짧은 조각은 비운다', () => { const raw: (number | null)[] = Array(60).fill(100); raw[30] = 1300; raw[31] = 1300; const c = cleanPitch(raw); expect(c[30]).toBe(100); const s: (number | null)[] = Array(60).fill(null); s[10] = 5; s[11] = 6; expect(cleanPitch(s)[10]).toBeNull(); });
  it('끊김 없는 구간이 더 또렷하다', () => { const good = Array(100).fill(0), bad = good.map((v, i) => i % 3 ? v : null); expect(clarity(good, .01, 0, 1)).toBeGreaterThan(clarity(bad, .01, 0, 1)); });
  it('느리게 해도 음높이는 그대로다', () => { const s = stretch(tone(1, () => 0), RATE, .5); expect(Math.abs(s.length / RATE - 2)).toBeLessThan(.06); const p = pitchTrack(s, RATE).filter((v): v is number => v !== null).sort((a, b) => a - b); expect(Math.abs(p[p.length >> 1])).toBeLessThan(6); });
  it('변환본의 시각 어긋남을 찾아낸다', () => { const a = tone(1, t => t * 300), b = new Float32Array(a.length); b.set(a.subarray(0, a.length - 480), 480); expect(Math.abs(Math.abs(offsetMs(a, b, RATE)) - 10)).toBeLessThan(.5); });
  it('파형 요약은 0에서 255 사이다', () => { const p = peaks(tone(1, () => 0), RATE); expect(p.length).toBe(50); expect(Math.max(...p)).toBe(255); });
});
describe('자료 정리', () => {
  it('긴 분류 설명에서 곡 이름만 남긴다', () => { expect(pieceOf("현악기 해금 연례악 가곡 남창 '계면 초수대엽' 01")).toBe('계면 초수대엽'); expect(pieceOf('03. 해금정악 03(3/4 bpm52)')).toBe('해금정악'); expect(pieceOf('군악 025(1장 제5-8장단)')).toBe('군악'); });
  it('모르는 악기 코드는 억지로 맞추지 않는다', () => { expect(instrumentOf('gk:inst.haegeum')).toBe('haegeum'); expect(instrumentOf('gk:inst.unknown')).toBeNull(); });
  it('길이를 넘는 구간을 걸러 낸다', () => { expect(withinDuration({ start: 1, end: 2 }, 6)).toBeNull(); expect(withinDuration({ start: 2, end: 1 }, 6)).toBeTruthy(); expect(withinDuration({ start: 5, end: 9 }, 6)).toBeTruthy(); });
  it('CSV의 따옴표와 줄바꿈을 지킨다', () => expect(parseCsv('\uFEFFa,b\n"1,""x""","2\n3"\n')).toEqual([{ a: '1,"x"', b: '2\n3' }]));
  it('API 항목을 목록과 같은 모양으로 맞춘다', () => expect(toMeta({ audioNo: 'AUD-2026-000001', title: '곡', licenseCode: 'KOGL1', duration: 3 })).toMatchObject({ license: 'KOGL1', durationSec: '3' }));
});
describe('경계', () => {
  it.each(['../x.wav', '/etc/passwd', 'a/b.wav', '..\\x', '..'])('압축 경로 %s 거부', n => expect(() => safeName(n)).toThrow());
  it('NAS 밖 경로를 거부한다', () => expect(() => nasPath('../../etc/passwd')).toThrow());
  it('부분 요청을 해석한다', () => { expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 }); expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 }); expect(parseRange('bytes=90-999', 100)).toEqual({ start: 90, end: 99 }); expect(parseRange('bytes=100-', 100)).toBe('bad'); expect(parseRange('items=1', 100)).toBeNull(); });
  it('재생목록 주소만 받고 표준 주소를 만든다', () => { const id = 'PLabcdefghij_-12'; expect(parsePlaylistInput(`https://www.youtube.com/watch?v=abcdefghijk&list=${id}`)).toBe(id); expect(parsePlaylistInput(`https://evil.example/playlist?list=${id}`)).toBeNull(); expect(playlistUrl(id)).toBe(`https://www.youtube.com/playlist?list=${id}`); expect(videoUrl('abcdefghijk', id)).toBe(`https://www.youtube.com/watch?v=abcdefghijk&list=${id}`); expect(() => playlistUrl('javascript:1')).toThrow(); });
  it('글 블록의 위험한 주소를 거부한다', () => { expect(BlocksSchema.safeParse([{ type: 'source', text: 'x', url: 'javascript:alert(1)' }]).success).toBe(false); expect(BlocksSchema.safeParse([{ type: 'source', text: 'x', url: 'https://a.kr' }]).success).toBe(true); });
  it('조사를 맞춘다', () => { expect(euro('해금')).toBe('해금으로'); expect(euro('피리')).toBe('피리로'); expect(wa('농현')).toBe('농현과'); });
});
describe('기록 합치기', () => {
  const memo = (o: Partial<Memo>): Memo => ({ id: 'm1', kind: 'sound', ref: 's', body: '', conflict: false, updatedAt: '2027-01-02T00:00:00.000Z', ...o }), lib = (o: Partial<Library>): Library => ({ ...emptyLibrary(), ...o });
  it('양쪽에서 다르게 고친 메모는 둘 다 남긴다', () => { const r = mergeLibrary(lib({ memos: [memo({ body: '기기' })] }), lib({ memos: [memo({ body: '계정', updatedAt: '2027-01-03T00:00:00.000Z' })] }), '2027-01-01T00:00:00.000Z', () => 'm2'); expect(r.conflicts).toBe(1); expect(r.library.memos.map(m => m.body).sort()).toEqual(['계정', '기기']); });
  it('한쪽만 고쳤으면 나중 것을 쓴다', () => { const r = mergeLibrary(lib({ memos: [memo({ body: '새로' })] }), lib({ memos: [memo({ body: '예전', updatedAt: '2026-12-01T00:00:00.000Z' })] }), '2027-01-01T00:00:00.000Z'); expect(r.library.memos.map(m => m.body)).toEqual(['새로']); });
  it('지운 저장이 되살아나지 않는다', () => { const s = { kind: 'sound' as const, ref: 'x', label: '', status: null }; const r = mergeLibrary(lib({ saves: [{ ...s, deleted: true, updatedAt: '2027-01-02T00:00:00.000Z' }] }), lib({ saves: [{ ...s, updatedAt: '2027-01-01T00:00:00.000Z' }] })); expect(r.library.saves[0].deleted).toBe(true); });
});
describe('고르기와 동기화 계획', () => {
  it('7:2:1로 섞고 같은 것을 되풀이하지 않는다', () => { const r = mix([...'abcdefghij'], ['a', 'x', 'y'], ['z', 'x'], v => v); expect(r.filter(v => v.from === 'main').length).toBe(7); expect(r.filter(v => v.from === 'related').map(v => v.item)).toEqual(['x', 'y']); expect(new Set(r.map(v => v.item)).size).toBe(r.length); });
  it('무작위 순서 200가지에서 계획대로 하면 원하는 목록이 된다', () => { let s = 7; const rnd = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n; for (let k = 0; k < 200; k++) { const b = Array.from({ length: rnd(9) }, (_, i) => ({ id: `i${i}`, v: 'abcdef'[rnd(6)] })), w = Array.from({ length: rnd(9) }, () => 'abcdefgh'[rnd(8)]); expect(applyOps(b.map(x => x.v), planOps(b, w), b.map(x => x.id))).toEqual(w); } });
  it('같은 순서면 할 일이 없고, 맨 앞 추가는 한 번이다', () => { const b = [...'abc'].map((v, i) => ({ id: String(i), v })); expect(planOps(b, [...'abc'])).toEqual([]); expect(planOps(b, [...'zabc'])).toHaveLength(1); });
  it('사용량은 태평양 시간 자정 뒤에 다시 쓴다', () => expect(nextPacificMidnight(new Date('2027-01-01T12:00:00Z')).toISOString()).toBe('2027-01-02T08:05:00.000Z'));
});
