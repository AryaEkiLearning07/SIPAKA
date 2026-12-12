import React from 'react';
import { CHANGE_STYLE, ChangeKind } from '../../change-style';

const ORDER: ChangeKind[] = ['SISIPAN', 'DIUBAH', 'DICABUT', 'MK'];

/** Legenda warna perubahan (standar tunggal: change-style.ts). */
export default function ChangeLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-x-3 gap-y-1 flex-wrap text-[10.5px] text-slate-600 ${className}`} aria-label="Legenda warna perubahan">
      <span className="font-mono uppercase tracking-wider text-slate-400 text-[10px]">Legenda</span>
      {ORDER.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5" title={CHANGE_STYLE[k].hint}>
          <span className={`w-2.5 h-2.5 rounded-sm ${CHANGE_STYLE[k].dot}`} />
          {CHANGE_STYLE[k].label}
        </span>
      ))}
    </div>
  );
}
