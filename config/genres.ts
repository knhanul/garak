/** 국악 갈래. classes 는 국립국악원 원본 분류값이고, 이 목록에 없는 분류(단음, 효과음)는 갈래로 부르지 않는다. */
export interface Genre { slug: string; name: string; line: string; intro: string; listen: string; photo: string; classes: string[]; words: string[] }
export const GENRES: Genre[] = [
  { slug: 'sanjo', name: '산조', line: '혼자 끌고 가는 긴 호흡', intro: '장구 장단 위에서 악기 하나가 긴 시간을 혼자 이끕니다. 느린 진양조로 시작해 중모리, 중중모리, 자진모리로 점점 빨라집니다.', listen: '빠르기가 바뀌는 순간을 기다려 보세요. 같은 연주자의 손이 다른 사람처럼 움직입니다.', photo: 'gayageum', classes: ['민속악_기악>산조'], words: ['산조'] },
  { slug: 'pansori', name: '판소리', line: '소리꾼과 북, 둘이서 만드는 극', intro: '소리꾼이 소리와 말, 몸짓으로 긴 이야기를 풀고 고수가 북과 추임새로 받칩니다. 지금은 춘향가, 심청가, 흥보가, 수궁가, 적벽가 다섯 바탕이 불립니다.', listen: '고수의 북을 따라 들어 보세요. 소리가 쉬는 자리에 북이 무엇을 하는지가 보입니다.', photo: 'buk', classes: ['민속악_성악>판소리'], words: ['판소리', '춘향가', '심청가', '흥보가', '흥부가', '수궁가', '적벽가', '고법', '창극'] },
  { slug: 'minyo', name: '민요와 잡가', line: '지역마다 다르게 꺾이는 노래', intro: '일하고 놀며 부르던 노래와, 전문 소리꾼이 다듬은 잡가입니다. 경기, 서도, 남도, 동부가 저마다 다른 음 쓰임새를 가집니다.', listen: '음을 떠는 자리와 꺾는 자리를 들어 보세요. 지역이 바뀌면 그 자리가 달라집니다.', photo: 'haegeum', classes: ['민속악_성악>민요', '민속악_성악>남도잡가'], words: ['민요', '아리랑', '잡가', '소리극', '서도소리', '경기소리', '태평가'] },
  { slug: 'jeongak', name: '정악과 궁중음악', line: '느리게 펼쳐지는 넓은 소리', intro: '궁중 의례와 연회, 그리고 선비들의 풍류방에서 연주하던 음악입니다. 영산회상, 수제천, 여민락, 종묘제례악이 여기에 듭니다.', listen: '한 음이 얼마나 오래 가는지 들어 보세요. 사라지기 직전에 다음 악기가 이어받습니다.', photo: 'pyeonjong', classes: ['정악_기악>풍류', '정악_기악>연례악', '정악_기악>행악', '정악_기악>제례악', '정악_기악>장단', '민속악_기악>민간풍류'], words: ['정악', '영산회상', '수제천', '여민락', '제례악', '대취타', '풍류', '상령산', '도드리', '춘앵전', '정재'] },
  { slug: 'jeongga', name: '정가', line: '말 한 글자를 오래 머금는 노래', intro: '가곡, 가사, 시조처럼 시를 느린 선율에 얹어 부르는 성악입니다. 가곡은 관현 반주가 따르고, 시조는 장구 장단만으로도 부릅니다.', listen: '모음이 바뀌는 순간을 들어 보세요. 한 글자 안에서 소리의 색이 여러 번 달라집니다.', photo: 'danso', classes: ['정악_성악>가곡', '정악_성악>가사', '정악_성악>시조', '정악_성악>창사', '정악_성악>시창'], words: ['정가', '가곡', '가사', '시조', '시창'] },
  { slug: 'sinawi', name: '시나위와 굿음악', line: '정해 두지 않고 함께 가는 소리', intro: '무속 의례의 반주에서 나온 음악입니다. 여러 악기가 큰 틀만 나누고 저마다의 가락을 즉흥으로 얹습니다.', listen: '악기 하나만 골라 끝까지 따라가 보세요. 그다음에는 둘이 부딪히는 자리가 들립니다.', photo: 'jing', classes: ['민속악_기악>시나위', '민속악_기악>무속음악', '민속악_기악>불교음악'], words: ['시나위', '굿', '무속', '씻김', '비나리', '살풀이', '범패', '영산재'] },
  { slug: 'pungmul', name: '풍물과 사물놀이', line: '꽹과리, 징, 장구, 북이 여는 판', intro: '마을의 일과 잔치에서 치던 풍물을, 1970년대 말부터 무대에서 네 악기로 다듬은 것이 사물놀이입니다.', listen: '징이 울리는 간격을 세어 보세요. 장단의 첫머리가 거기 있습니다.', photo: 'kkwaenggwari', classes: ['민속악_기악>사물', '민속악_기악>장단', '민속악_기악>행악'], words: ['사물놀이', '사물', '풍물', '농악', '풍장', '두레'] },
  { slug: 'changjak', name: '창작과 크로스오버', line: '오늘 만든 국악', intro: '국악기와 국악 어법으로 새로 쓴 협주곡과 실내악, 그리고 밴드와 전자음악까지 이어지는 지금의 국악입니다.', listen: '아는 소리 하나를 찾아보세요. 장단이든 창법이든, 오래된 것이 어디에 숨어 있는지가 재미입니다.', photo: 'ajaeng', classes: ['창작>창작곡'], words: ['협주곡', '창작', '크로스오버', '밴드', '퓨전', '이날치', 'LEENALCHI', '해파리', 'HAEPAARY'] },
];
export const genreOf = (classification: string | null | undefined) => GENRES.find(g => g.classes.includes(classification ?? '')) ?? null;
export const TORI: Record<string, { name: string; line: string }> = {
  'gk:tori.yukjabaegi': { name: '육자배기토리', line: '남도의 음 쓰임새. 낮은 음을 굵게 떨고 높은 음을 꺾습니다.' }, 'gk:tori.gyeong': { name: '경토리', line: '경기 지역의 음 쓰임새.' },
  'gk:tori.menari': { name: '메나리토리', line: '강원과 경상 동부의 음 쓰임새.' }, 'gk:tori.jingyeong': { name: '진경토리', line: '경토리의 한 갈래.' }, 'gk:tori.bangyeong': { name: '반경토리', line: '경토리의 한 갈래.' },
  'gk:tori.susimga': { name: '수심가토리', line: '평안도와 황해도의 음 쓰임새.' }, 'gk:tori.singyeong': { name: '신경토리', line: '경토리의 한 갈래.' }, 'gk:tori.nambongga': { name: '난봉가토리', line: '황해도 난봉가 계열의 음 쓰임새.' },
  'gk:tori.bansusimga': { name: '반수심가토리', line: '수심가토리의 한 갈래.' }, 'gk:tori.odolttogi': { name: '오돌또기토리', line: '제주 오돌또기 계열의 음 쓰임새.' },
};
export const FORMS = ['독주', '중주', '협주', '합주', '노래', '병창', '밴드', '타악', '춤'] as const;
export const KINDS = ['공연 실황', '스튜디오 연주', '뮤직비디오', '방송', '악기 이야기'] as const;
export const MOODS = ['고요한', '깊은', '흥겨운', '힘찬', '따뜻한', '실험적인'] as const;
