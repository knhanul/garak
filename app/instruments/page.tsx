import { redirect } from 'next/navigation';
import { currentInstrument } from '@/lib/current.ts';
export default async function Page() { redirect(`/instruments/${(await currentInstrument()).inst.slug}`); }
