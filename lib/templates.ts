import type { Block } from './types.ts';
/** 글의 뼈대. 빈 칸은 쓰는 사람이 채운다. 사실이나 소리는 미리 적지 않는다. */
const t = (text = ''): Block => ({ type: 'text', text }), h = (text: string): Block => ({ type: 'heading', text }), seg: Block = { type: 'segment', segmentId: '' }, pair: Block = { type: 'pair', a: '', b: '' }, track: Block = { type: 'track', audioNo: '' }, film: Block = { type: 'video', playlist: 'v', videoId: '' }, src: Block = { type: 'source', text: '' };
export const TEMPLATES: { key: string; name: string; ask: string; blocks: Block[] }[] = [
  { key: 'free', name: '빈 글', ask: '처음부터 씁니다', blocks: [] },
  { key: 'film', name: '오늘의 국악 영상', ask: '이 영상을 오늘 봐야 하는 까닭은 무엇인가요?', blocks: [t(), film, h('여기를 눈여겨보세요'), t(), src] },
  { key: 'player', name: '악기별 대표 연주', ask: '이 악기를 처음 만나는 사람에게 무엇부터 들려줄까요?', blocks: [t(), film, h('소리만 따로 듣기'), track, t(), src] },
  { key: 'same', name: '같은 악기, 다른 표현', ask: '한 악기에서 가장 멀리 떨어진 두 소리는 무엇인가요?', blocks: [t(), pair, h('어디가 다를까요'), t(), src] },
  { key: 'sigim', name: '시김새 비교', ask: '이름을 몰라도 차이가 들리는 두 구간은 어디인가요?', blocks: [t(), seg, h('이제 나란히'), pair, t(), src] },
  { key: 'genre', name: '갈래별 음악 소개', ask: '이 갈래는 무엇으로 알아들을 수 있나요?', blocks: [t(), film, h('귀를 어디에 둘까요'), t(), track, h('더 들을 것'), film, src] },
  { key: 'rhythm', name: '장단과 토리 탐색', ask: '같은 장단이나 토리를 다른 악기로 들으면 무엇이 남나요?', blocks: [t(), track, track, h('무엇이 그대로인가요'), t(), src] },
  { key: 'artist', name: '연주자와 공연 소개', ask: '공식 안내에서 확인한 사실은 무엇인가요?', blocks: [t(), film, h('무대에서 볼 것'), t(), src] },
  { key: 'question', name: '취미 연주자의 궁금증', ask: '연습하다가 실제로 막히는 질문은 무엇인가요?', blocks: [t(), h('먼저 들어 보기'), seg, t(), h('악기를 들고 해 보기'), t(), src] },
  { key: 'versus', name: '다른 악기와 비교', ask: '닮은 두 악기를 어떻게 가려들을까요?', blocks: [t(), pair, h('소리가 갈리는 자리'), t(), src] },
  { key: 'list', name: '추천 재생목록', ask: '이 목록은 언제 틀어 두면 좋은가요?', blocks: [t(), { type: 'playlist', playlist: '' }, h('먼저 들을 한 곡'), film, src] },
];
