import type { Metadata } from 'next';
import { Move } from '@/components/Move.tsx';
import { loginReady } from '@/lib/auth.ts';
import { env } from '@/lib/env.ts';
export const metadata: Metadata = { title: '기록 옮기기', robots: { index: false } };
export default function Page() { return <Move to={env.siteMovedTo} login={loginReady()} />; }
