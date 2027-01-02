import type { Show } from '@/lib/portal.ts';
import { kst } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { ShowSaveButton } from './Save.tsx';
const STATE: Record<string, string> = { cancelled: '취소됨', postponed: '연기됨', removed: '공식 일정에서 사라짐' };
/** 공연 한 줄. 자세한 안내와 예매는 공식 화면에서 이어진다. past 는 이미 끝난 공연도 함께 보일 때 쓴다. */
export function ShowRow({ show: s, tags, also = [], why, past }: { show: Show; tags?: string[]; also?: Show[]; why?: string; past?: boolean }) {
  const d = new Date(s.startsAt), over = past && d.getTime() < new Date().getTime() - 3 * 3_600_000, state = STATE[s.status] ?? (over ? '끝난 공연' : null);
  return <li className="gig" data-off={state ? '' : undefined}><a href={s.url} rel="noopener" target="_blank"><time dateTime={s.startsAt} className="gig-day"><span className="num">{kst.month(d)}월</span><b className="num">{kst.day(d)}</b><span>{kst.week(d)}요일</span></time>
    <span className="gig-main">{why && <span className="film-why">{why}</span>}{state && <span className="gig-state">{state}</span>}<b>{s.title}</b><span>{s.timeKnown ? kst.time(d) : '시각은 공식 안내에서 확인'}, {s.venue}{s.region !== '서울' && s.region !== '지역 확인 필요' ? ` (${s.region})` : ''}</span>{also.length > 0 && <span className="gig-also">이 달 {also.map(x => `${kst.day(new Date(x.startsAt))}일`).join(', ')}에도 합니다</span>}{s.change && !over && s.status !== 'removed' && <span className="gig-change">{s.change}</span>}{s.note && <span>{s.note}</span>}<span className="gig-by">{[s.free && !/무료/.test(s.price ?? '') ? '무료' : null, s.price, tags?.join(', '), s.host === '주최는 공식 안내에서 확인' ? null : s.host].filter(Boolean).join('. ')}</span></span><Icon name="out" size={20} /><span className="sr">공식 안내 열기</span></a><ShowSaveButton id={s.id} label={s.title} /></li>;
}
