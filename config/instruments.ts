export interface Instrument { slug: string; name: string; aliases: string[]; family: string; tagline: string; intro: string; photo: string; cls: '현악기' | '관악기' | '타악기' }
export const INSTRUMENTS: Instrument[] = [
  { slug: 'haegeum', name: '해금', aliases: ['깡깡이', 'haegeum', '해금연주'], family: '줄을 활로 켜는 악기', tagline: '두 줄 사이로 활이 지나간다', intro: '지판이 없어 줄을 쥐는 손의 힘이 곧 음정이 됩니다. 그래서 같은 가락도 연주자마다 다르게 휘어집니다.', photo: 'haegeum', cls: '현악기' },
  { slug: 'daegeum', name: '대금', aliases: ['젓대', '저', 'daegeum', '산조대금', '정악대금'], family: '가로로 부는 악기', tagline: '갈대청이 떨릴 때 소리가 거칠어진다', intro: '대나무 관에 붙인 얇은 갈대청이 센 숨에 함께 울립니다. 맑은 소리와 거친 소리를 한 호흡 안에서 오갑니다.', photo: 'daegeum', cls: '관악기' },
  { slug: 'gayageum', name: '가야금', aliases: ['가얏고', 'gayageum', '산조가야금', '25현가야금'], family: '줄을 뜯는 악기', tagline: '뜯고 난 뒤, 왼손이 소리를 마저 만든다', intro: '오른손이 줄을 뜯으면 왼손이 그 줄을 눌러 떨고, 밀고, 흘립니다. 울림이 사라지기 전까지가 연주입니다.', photo: 'gayageum', cls: '현악기' },
  { slug: 'geomungo', name: '거문고', aliases: ['현금', 'geomungo'], family: '줄을 술대로 치는 악기', tagline: '술대가 내려치면 나무판까지 울린다', intro: '대나무 술대로 줄을 치고 뜯습니다. 줄 소리와 함께 나무판을 때리는 소리까지 음악이 됩니다.', photo: 'geomungo', cls: '현악기' },
  { slug: 'ajaeng', name: '아쟁', aliases: ['ajaeng', '산조아쟁', '정악아쟁'], family: '줄을 활로 켜는 악기', tagline: '낮은 줄을 길게 문질러 끌고 간다', intro: '가야금처럼 눕혀 놓고 활로 켭니다. 해금과 같은 찰현악기지만 훨씬 낮고 굵은 결을 냅니다.', photo: 'ajaeng', cls: '현악기' },
  { slug: 'piri', name: '피리', aliases: ['향피리', '세피리', '당피리', 'piri'], family: '세로로 부는 악기', tagline: '작은 관에서 가장 곧은 소리가 나온다', intro: '겹서를 물고 부는 관악기입니다. 몸집은 작지만 합주에서 가락을 이끄는 일이 많습니다.', photo: 'piri', cls: '관악기' },
  { slug: 'sogeum', name: '소금', aliases: ['sogeum', '당적'], family: '가로로 부는 악기', tagline: '합주 위로 가장 높게 떠오른다', intro: '대금보다 짧은 가로 피리입니다. 높은 음역에서 가락의 윤곽을 밝게 그립니다.', photo: 'sogeum', cls: '관악기' },
  { slug: 'taepyeongso', name: '태평소', aliases: ['날라리', '호적', '새납', 'taepyeongso'], family: '겹서를 물고 부는 악기', tagline: '야외를 가득 채우는 곧은 소리', intro: '나무 관 끝에 금속 나팔을 단 겹서 악기입니다. 대취타와 풍물처럼 밖에서 하는 음악에서 가락을 맡습니다.', photo: 'taepyeongso', cls: '관악기' },
  { slug: 'danso', name: '단소', aliases: ['danso', '퉁애'], family: '세로로 부는 악기', tagline: '짧은 대나무에서 맑은 숨이 나온다', intro: '위쪽 끝을 입술에 대고 비스듬히 부는 대나무 악기입니다. 풍류방의 줄풍류와 독주에 쓰입니다.', photo: 'danso', cls: '관악기' },
  { slug: 'saenghwang', name: '생황', aliases: ['saenghwang', '생'], family: '여러 관을 함께 부는 악기', tagline: '한 번의 숨에서 여러 음이 난다', intro: '통에 꽂은 여러 관 안에서 쇠붙이 떨림판이 울립니다. 관악기인데도 두 음 이상을 함께 낼 수 있습니다.', photo: 'saenghwang', cls: '관악기' },
  { slug: 'yanggeum', name: '양금', aliases: ['yanggeum', '구라철사금'], family: '금속 줄을 채로 치는 악기', tagline: '가는 채 끝에서 맑은 금속 소리가 튄다', intro: '사다리꼴 나무판에 금속 줄을 걸고 대나무 채로 칩니다. 조선 후기에 들어와 풍류와 가곡 반주에 자리 잡았습니다.', photo: 'yanggeum', cls: '현악기' },
  { slug: 'janggu', name: '장구', aliases: ['장고', 'janggu', '설장구'], family: '양쪽을 치는 북', tagline: '두 가죽이 장단을 나눠 말한다', intro: '허리가 잘록한 통의 양쪽 가죽을 손과 채로 나눠 칩니다. 정악부터 산조, 풍물까지 장단이 있는 곳에는 거의 장구가 있습니다.', photo: 'janggu', cls: '타악기' },
  { slug: 'buk', name: '북', aliases: ['소리북', '고수북', 'buk'], family: '통과 가죽을 치는 북', tagline: '소리꾼 곁에서 이야기를 받친다', intro: '판소리의 소리북은 가죽뿐 아니라 나무 통까지 칩니다. 풍물의 북은 어깨에 메고 낮은 울림을 맡습니다.', photo: 'buk', cls: '타악기' },
  { slug: 'kkwaenggwari', name: '꽹과리', aliases: ['쇠', '꽹매기', 'kkwaenggwari'], family: '손에 들고 치는 쇠', tagline: '판의 속도를 쥔 가장 날카로운 소리', intro: '작은 놋쇠 판을 채로 치고, 다른 손으로 뒷면을 막아 울림을 끊습니다. 풍물패를 이끄는 상쇠가 이 악기를 듭니다.', photo: 'kkwaenggwari', cls: '타악기' },
  { slug: 'jing', name: '징', aliases: ['jing', '대금(大金)'], family: '채로 치는 큰 쇠', tagline: '한 번 치고 오래 기다린다', intro: '넓은 놋쇠 판을 부드러운 채로 칩니다. 장단의 큰 마디를 짚고, 여운이 길게 남습니다.', photo: 'jing', cls: '타악기' },
];
