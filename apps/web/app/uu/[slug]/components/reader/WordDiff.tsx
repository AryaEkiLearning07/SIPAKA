'use client';

import React from 'react';
import { DiffToken } from '@sipaka/types';
import { tidyDiff } from '@/app/utils/diff-cleanup';

/** Diff per kata: hijau = ditambahkan, merah coret = dihapus. Disertai legenda & hitungan. */
export default function WordDiff({ tokens, added, removed }: { tokens: DiffToken[]; added: number; removed: number }) {
  if (!tokens || tokens.length === 0) return null;
  const runs = tidyDiff(tokens);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
          <span className="w-2 h-2 rounded-sm bg-emerald-400" /> Ditambahkan{added ? ` (${added})` : ''}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
          <span className="w-2 h-2 rounded-sm bg-rose-400" /> Dihapus{removed ? ` (${removed})` : ''}
        </span>
        <span className="text-slate-400">Teks tanpa warna = tidak berubah</span>
      </div>
      <p className="text-[13px] leading-[1.75] text-slate-800 font-serif text-justify bg-white border border-slate-200 rounded-xl p-3.5">
        {runs.map((t, i) =>
          t.type === 'added' ? (
            <ins key={i} className="bg-emerald-100 text-emerald-900 no-underline rounded-[3px] px-0.5">
              {t.value}
            </ins>
          ) : t.type === 'removed' ? (
            <del key={i} className="bg-rose-100 text-rose-800 rounded-[3px] px-0.5 decoration-rose-400">
              {t.value}
            </del>
          ) : (
            <span key={i}>{t.value}</span>
          )
        )}
      </p>
    </div>
  );
}
