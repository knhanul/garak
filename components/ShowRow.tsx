import type { Show } from '@/lib/portal.ts';
import { kst } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
/** 공연 한 줄. 자세한 안내와 예매는 공식 화면에서 이어진다. */
export function ShowRow({ show: s, tags, also = [] }: { show: Show; tags?: string[]; also?: Show[] }) {
  const d = new Date(s.startsAt);
  return <li className="gig"><a href={s.url} rel="noopener" target="_blank"><time dateTime={s.startsAt} className="gig-day"><span className="num">{kst.month(d)}월</span><b className="num">{kst.day(d)}</b><span>{kst.week(d)}요일</span></time>
    <span className="gig-main"><b>{s.title}</b><span>{kst.time(d)}, {s.venue}</span>{also.length > 0 && <span className="gig-also">이 달 {also.map(x => `${kst.day(new Date(x.startsAt))}일`).join(', ')}에도 합니다</span>}{s.note && <span>{s.note}</span>}<span className="gig-by">{[s.price, tags?.join(', '), s.host === '주최는 공식 안내에서 확인' ? null : s.host].filter(Boolean).join('. ')}</span></span><Icon name="out" size={20} /><span className="sr">공식 안내 열기</span></a></li>;
}
