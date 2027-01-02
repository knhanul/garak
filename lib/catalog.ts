/** 원본 표기 정리 규칙. 원문은 그대로 두고 화면용 값만 만든다. */
export const INSTRUMENT_BY_CODE: [RegExp, string][] = [
  [/^gk:inst\.(haegeum|.*haegeum)/, 'haegeum'], [/^gk:inst\.(.*daegeum)/, 'daegeum'], [/^gk:inst\.(.*gayageum.*)/, 'gayageum'],
  [/^gk:inst\.(geomungo.*)/, 'geomungo'], [/^gk:inst\.(.*ajaeng.*)/, 'ajaeng'], [/^gk:inst\.(hyangpiri|sepiri|dangpiri|piri.*)/, 'piri'],
  [/^gk:inst\.(sogeum.*)/, 'sogeum'], [/^gk:inst\.taepyeongso$/, 'taepyeongso'], [/^gk:inst\.danso$/, 'danso'], [/^gk:inst\.saenghwang$/, 'saenghwang'], [/^gk:inst\.yanggeum$/, 'yanggeum'],
  [/^gk:inst\.(.*_)?janggu$/, 'janggu'], [/^gk:inst\.(sori)?buk$/, 'buk'], [/^gk:inst\.(.*_)?kkwaenggwari$/, 'kkwaenggwari'], [/^gk:inst\.jing$/, 'jing'],
];
export function instrumentOf(code: string | null | undefined): string | null {
  return INSTRUMENT_BY_CODE.find(([re]) => re.test(code ?? ''))?.[1] ?? null;
}
/** '173. 매화가 208' → '매화가', "12. 대금산조 112(3/4th bpm70)" → '대금산조' */
export function pieceOf(title: string): string {
  // "현악기 해금 연례악 가곡 남창 '우조 초수대엽' …"처럼 긴 분류 설명은 따옴표 안의 곡명만 쓴다.
  const named = /^\s*(?:[\d-]+\.\s*)?(?:현악기|관악기|타악기)\s.*?['‘]([^'’]+)['’]/.exec(title); if (named) return named[1].trim();
  return title.replace(/^\s*[\d-]+\.\s*/, '').replace(/\([^)]*bpm[^)]*\)?/gi, '').replace(/\s*\d+\s*\([^)]*\)?\s*$/, '').replace(/[\s_-]*\d+\s*$/, '').replace(/_(해금|대금|가야금|거문고|아쟁|피리)$/, '').replace(/['‘’]/g, '').trim() || title;
}
export const TECHNIQUES = [
  { slug: 'nonghyeon', gk: 'gk:sigim.nong_eum_nonghyeon', name: '농현', short: '한 음을 굵게 떠는 소리', listen: '떨림이 어느 순간 시작되는지, 폭이 넓어지는지 좁아지는지 들어 보세요.', aliases: ['농음', '굵은 농음', '요성', '떠는 음', '비브라토'] },
  { slug: 'chuseong', gk: 'gk:sigim.chuseong', name: '추성', short: '음을 밀어 올리는 소리', listen: '올라가는 속도를 들어 보세요. 단숨에 오르기도 하고 머뭇거리며 오르기도 합니다.', aliases: ['밀어올리는소리', '밀어 올리는 소리'] },
  { slug: 'toeseong', gk: 'gk:sigim.toeseong', name: '퇴성', short: '음을 흘러내리는 소리', listen: '소리가 내려간 끝을 들어 보세요. 다음 음에 닿는지, 공중에서 사라지는지.', aliases: ['흘러내리는소리', '흘러내리는 소리'] },
  { slug: 'kkeokneun', gk: 'gk:sigim.kkeokneun_eum', name: '꺾는 음', short: '앞소리를 짧게 꺾어 내는 소리', listen: '꺾이기 직전의 높은 음과 내려앉은 음 사이를 들어 보세요.', aliases: ['꺾는음', '꺾기'] },
] as const;
export function withinDuration(s: { start: number; end: number }, duration: number | null): string | null {
  if (!Number.isFinite(s.start) || !Number.isFinite(s.end)) return '시각이 숫자가 아님';
  if (s.start < 0) return '시작이 0초보다 앞섬';
  if (s.end <= s.start) return '끝이 시작보다 앞섬';
  if (duration !== null && s.end > duration + 0.01) return '음원 길이를 넘음';
  return null;
}
