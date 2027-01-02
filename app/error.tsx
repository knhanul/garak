'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <div className="wrap page"><div className="empty"><h1>화면을 불러오지 못했어요</h1><p>잠시 뒤 다시 누르면 이어집니다. 나의 가락은 그대로 있습니다.</p><button type="button" className="btn btn-main" onClick={reset}>다시 불러오기</button></div></div>; }
