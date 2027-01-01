const P: Record<string, React.ReactNode> = {
  play: <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" />, pause: <path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z" fill="currentColor" stroke="none" />,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5.5 5.5" /></>, save: <path d="M6 3.5h12v17l-6-4.6-6 4.6z" />, saved: <path d="M6 3.5h12v17l-6-4.6-6 4.6z" fill="currentColor" />,
  close: <path d="m5 5 14 14M19 5 5 19" />, out: <><path d="M13 4h7v7M20 4l-9.5 9.5" /><path d="M9 5H4v15h15v-5" /></>, link: <><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  loop: <><path d="M4 11V9.5A3.5 3.5 0 0 1 7.500 6H19M16 3l3 3-3 3" /><path d="M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3" /></>, mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" /></>,
  home: <path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z" />, listen: <><path d="M9 18V5.500l10-2V16" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="16.500" cy="16" r="2.500" /></>,
  instrument: <><path d="M14 3.500c-2.500 1-3.500 3-3.500 6V15" /><rect x="6.500" y="15" width="8" height="5.500" rx="1.500" /><path d="M10.500 7h5M10.500 10h5M4 12l16 6" /></>,
  sound: <path d="M3 14c2 0 2-5 4-5s2 8 4 8 2-12 4.500-12S18 14 21 12" />, discover: <><circle cx="12" cy="12" r="8.500" /><path d="m15.500 8.500-2 5-5 2 2-5z" /></>, film: <><rect x="3" y="5.500" width="18" height="13" rx="2" /><path d="m10.500 9.500 4.500 2.500-4.500 2.500z" fill="currentColor" stroke="none" /></>, pin: <><path d="M12 21c4-4.500 6.500-7.700 6.500-11A6.500 6.500 0 0 0 5.500 10c0 3.300 2.500 6.500 6.500 11z" /><circle cx="12" cy="10" r="2" /></>, filter: <path d="M4 7h16M7 12h10M10 17h4" />, check: <path d="m5 12.500 4.500 4.500L19 7" />,
};
export function Icon({ name, size = 22 }: { name: keyof typeof P | string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{P[name]}</svg>;
}
