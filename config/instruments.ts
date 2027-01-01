export interface Instrument { slug: string; name: string; aliases: string[]; family: string; tagline: string; intro: string; photo: string }
export const INSTRUMENTS: Instrument[] = [
  { slug: 'haegeum', name: '해금', aliases: ['깡깡이', 'haegeum', '해금연주'], family: '줄을 활로 켜는 악기', tagline: '두 줄 사이로 활이 지나간다', intro: '지판이 없어 줄을 쥐는 손의 힘이 곧 음정이 됩니다. 그래서 같은 가락도 연주자마다 다르게 휘어집니다.', photo: 'haegeum' },
  { slug: 'daegeum', name: '대금', aliases: ['젓대', '저', 'daegeum', '산조대금', '정악대금'], family: '가로로 부는 악기', tagline: '갈대청이 떨릴 때 소리가 거칠어진다', intro: '대나무 관에 붙인 얇은 갈대청이 센 숨에 함께 울립니다. 맑은 소리와 거친 소리를 한 호흡 안에서 오갑니다.', photo: 'daegeum' },
  { slug: 'gayageum', name: '가야금', aliases: ['가얏고', 'gayageum', '산조가야금', '25현가야금'], family: '줄을 뜯는 악기', tagline: '뜯고 난 뒤, 왼손이 소리를 마저 만든다', intro: '오른손이 줄을 뜯으면 왼손이 그 줄을 눌러 떨고, 밀고, 흘립니다. 울림이 사라지기 전까지가 연주입니다.', photo: 'gayageum' },
  { slug: 'geomungo', name: '거문고', aliases: ['현금', 'geomungo'], family: '줄을 술대로 치는 악기', tagline: '술대가 내려치면 나무판까지 울린다', intro: '대나무 술대로 줄을 치고 뜯습니다. 줄 소리와 함께 나무판을 때리는 소리까지 음악이 됩니다.', photo: 'geomungo' },
  { slug: 'ajaeng', name: '아쟁', aliases: ['ajaeng', '산조아쟁', '정악아쟁'], family: '줄을 활로 켜는 악기', tagline: '낮은 줄을 길게 문질러 끌고 간다', intro: '가야금처럼 눕혀 놓고 활로 켭니다. 해금과 같은 찰현악기지만 훨씬 낮고 굵은 결을 냅니다.', photo: 'ajaeng' },
  { slug: 'piri', name: '피리', aliases: ['향피리', '세피리', '당피리', 'piri'], family: '세로로 부는 악기', tagline: '작은 관에서 가장 곧은 소리가 나온다', intro: '겹서를 물고 부는 관악기입니다. 몸집은 작지만 합주에서 가락을 이끄는 일이 많습니다.', photo: 'piri' },
  { slug: 'sogeum', name: '소금', aliases: ['sogeum', '당적'], family: '가로로 부는 악기', tagline: '합주 위로 가장 높게 떠오른다', intro: '대금보다 짧은 가로 피리입니다. 높은 음역에서 가락의 윤곽을 밝게 그립니다.', photo: 'sogeum' },
];
