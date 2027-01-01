import Link from 'next/link';
export default function NotFound() { return <div className="wrap page"><div className="empty"><h1>지금은 들을 수 없는 주소예요</h1><p>공개를 마쳤거나 주소가 바뀌었을 수 있습니다.</p><div className="empty-act"><Link className="btn btn-main" href="/sounds">다른 소리 찾기</Link><Link className="btn btn-line" href="/">홈으로</Link></div></div></div>; }
