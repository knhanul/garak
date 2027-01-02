import type { Metadata } from 'next';
import photos from '@/config/photos.generated.json';
export const metadata: Metadata = { title: '출처와 이용조건' };
export default function Page() {
  return <div className="wrap page prose-page"><h1>출처와 이용조건</h1><h2>소리</h2><p>모든 음원은 <a href="https://www.data.go.kr/data/15179602/fileData.do" rel="noopener">국립국악원 AI국악음원</a> 가운데 공공누리 제1유형(출처표시)으로 건별 확인한 자료입니다. 상업적 이용이 제한되는 제2유형 산조 자료는 쓰지 않습니다. 웹에서 들을 수 있도록 형식을 바꿨고, 길이와 음높이는 고치지 않았습니다. 시김새 구간은 국립국악원이 검수한 표시를 따릅니다.</p>
    <p>화면의 선은 누니 국악이 음원에서 계산한 음높이 추정값입니다. 악보나 정답이 아니며, 재기 어려운 곳은 비워 둡니다.</p>
    <h2>사진</h2><p>국립국악원 AI국악이미지 악기 단독 사진, <a href="https://www.data.go.kr/data/15179596/fileData.do" rel="noopener">공공누리 제1유형</a>. 잘라내고 크기와 형식을 바꿨습니다.</p><ul>{[...new Map(Object.values(photos).map(p => [p.credit.id, p.credit])).values()].map(c => <li key={c.id}>{c.title} <span className="num">{c.id}</span></li>)}</ul>
    <h2>YouTube 영상</h2><p>국립국악원, 국악방송을 비롯한 공식 채널과 연주자 채널의 공개 영상을 운영자가 확인하거나, 운영자가 정한 규칙에 맞는 공식 채널의 새 영상만 올립니다. 제목은 알아보기 쉽게 다듬되 원래 제목을 함께 남기고, 대표 그림은 YouTube가 주는 그대로 씁니다. 재생목록과 영상의 권리는 각 채널에 있습니다. 누니 국악은 공개된 주소로 연결만 하고 소리나 영상을 내려받거나 다시 올리지 않습니다. 화면 끄고 듣기와 광고 여부는 YouTube 앱과 계정 설정을 따릅니다. 영상 정보는 YouTube API 서비스로 확인하고 30일 안에 다시 확인하거나 지웁니다. <a href="https://www.youtube.com/t/terms" rel="noopener">YouTube 서비스 약관</a>과 <a href="https://policies.google.com/privacy" rel="noopener">Google 개인정보처리방침</a>이 함께 적용됩니다.</p>
    <h2>공연</h2><p>날짜와 장소는 <a href="https://www.gugak.go.kr/" rel="noopener">국립국악원</a>과 <a href="https://www.kopis.or.kr/" rel="noopener">공연예술통합전산망(KOPIS)</a>의 공식 안내에서 확인한 내용입니다. 공연마다 마지막으로 확인한 날과 공식 안내 주소를 함께 둡니다. 예매와 바뀐 일정은 각 공연의 공식 안내가 우선합니다.</p>
    <h2>글꼴</h2><p>Pretendard, SIL Open Font License 1.1.</p><h2>개인 기록</h2><p>나의 가락의 좋아요, 목록, 메모, 감상 기록은 로그인하지 않으면 이 기기에만 남습니다. 로그인하면 누니ID 계정에 저장되고 다른 사람에게는 보이지 않습니다. 감상 기록은 이 사이트에서 본 것만 남으며 나의 가락에서 멈추거나 지울 수 있습니다. 녹음은 기기 안에서 처리하고 서버로 보내지 않습니다.</p></div>;
}
