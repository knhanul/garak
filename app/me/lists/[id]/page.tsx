import type { Metadata } from 'next';
import { MyListView } from '@/components/MyList.tsx';
export const metadata: Metadata = { title: '내 플레이리스트', robots: { index: false } };
/** 목록은 브라우저와 계정에만 있다. 서버는 빈 틀만 보내 주소만으로는 아무것도 보이지 않는다. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <MyListView id={(await params).id} />; }
