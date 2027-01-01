'use client';
import { useEffect, useRef } from 'react';
import { Icon } from './Icon.tsx';
/** 모바일은 아래에서, PC는 가운데에서 열리는 창. 초점 가두기와 Esc 닫기는 dialog가 맡는다. */
export function Sheet({ open, onClose, title, children, className = '' }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} className={`sheet ${className}`.trim()} aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>{open && <div className="sheet-in"><div className="sheet-head"><h2>{title}</h2><button type="button" className="ico" onClick={onClose} aria-label="닫기"><Icon name="close" /></button></div>{children}</div>}</dialog>;
}
