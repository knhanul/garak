import type { Metadata } from 'next';
import photos from '@/config/photos.generated.json';
export const metadata: Metadata = { title: '출처와 이용조건' };
export default function Page() {
  return <div className="wrap page prose-page"><h1>출처와 이용조건</h1><h2>소리</h2><p>모든 음원은 <a href="https://www.data.go.kr/data/15179602/fileData.do" rel="noopener">국립국악원 AI국악음원</a> 가운데 공공누리 제1유형(출처표시)으로 건별 확인한 자료입니다. 상업적 이용이 제한되는 제2유형 산조 자료는 쓰지 않습니다. 웹에서 들을 수 있도록 형식을 바꿨고, 길이와 음높이는 고치지 않았습니다. 시김새 구간은 국립국악원이 검수한 표시를 따릅니다.</p>
    <p>화면의 선은 누니 가락이 음원에서 계산한 음높이 추정값입니다. 악보나 정답이 아니며, 재기 어려운 곳은 비워 둡니다.</p>
    <h2>사진</h2><p>국립국악원 AI국악이미지 악기 단독 사진, <a href="https://www.data.go.kr/data/15179596/fileData.do" rel="noopener">공공누리 제1유형</a>. 잘라내고 크기와 형식을 바꿨습니다.</p><ul>{[...new Map(Object.values(photos).map(p => [p.credit.id, p.credit])).values()].map(c => <li key={c.id}>{c.title} <span className="num">{c.id}</span></li>)}</ul>
    <h2>YouTube 영상</h2><p>국립국악원, 국악방송을 비롯한 공식 채널과 연주자 채널의 공개 영상을 운영자가 하나씩 확인해 올립니다. 제목은 알아보기 쉽게 다듬되 원래 제목을 함께 남기고, 대표 그림은 YouTube가 주는 그대로 씁니다. 재생목록과 영상의 권리는 각 채널에 있습니다. 누니 가락은 공개된 주소로 연결만 하고 소리나 영상을 내려받거나 다시 올리지 않습니다. 화면 끄고 듣기와 광고 여부는 YouTube 앱과 계정 설정을 따릅니다.</p>
    <h2>공연</h2><p>날짜와 장소는 주최 기관의 공식 안내에서 확인한 내용이며, 지금은 <a href="https://www.gugak.go.kr/" rel="noopener">국립국악원</a> 일정을 싣습니다. 예매와 바뀐 일정은 각 공연의 공식 안내가 우선합니다.</p>
    <h2>글꼴</h2><p>Pretendard, SIL Open Font License 1.1.</p><h2>개인 기록</h2><p>보관함과 메모는 로그인하지 않으면 이 기기에만 남습니다. 녹음은 기기 안에서 처리하고 서버로 보내지 않습니다.</p></div>;
}
