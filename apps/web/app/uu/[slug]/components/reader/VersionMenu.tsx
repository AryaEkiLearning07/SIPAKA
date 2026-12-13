'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, History } from 'lucide-react';
import { InstrumentMeta } from '../../reader-types';
import { eventTimelineLabel } from '../../reader-utils';

interface Props {
  meta: InstrumentMeta | null;
  years: string[];
  selected: string | null;
  onSelect: (year: string) => void;
}

const fmt = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

/** Dropdown versi peraturan di header: terbaru (berlaku saat ini) di atas; klik membuka bacaan versi itu. */
export default function VersionMenu({ meta, years, selected, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!meta || years.length === 0) return null;

  const items = years.map((y, idx) => {
    const amend = idx > 0 ? meta.amendments?.[idx - 1] : undefined;
    return {
      year: y,
      label: eventTimelineLabel(meta, y, idx),
      since: idx === 0 ? undefined : amend?.effectiveFrom,
      isOriginal: idx === 0,
      isCurrent: idx === years.length - 1,
    };
  }).reverse();

  const current = items.find((i) => i.year === selected) ?? items[0];
  const viewingOld = !!current && !current.isCurrent;

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-0.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
          viewingOld ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}
        title="Pilih versi peraturan"
      >
        <History className="w-3 h-3" />
        <span className="max-w-[9.5rem] sm:max-w-none truncate">{viewingOld ? current.label : meta.status === 'DICABUT' ? 'Versi terakhir (dicabut)' : 'Berlaku saat ini'}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          className="fixed left-3 right-3 top-16 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-1.5 sm:w-80 z-50 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-slate-100 text-[10px] font-mono uppercase tracking-wider text-slate-500 bg-slate-50">
            Versi peraturan ({items.length})
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {items.map((it) => {
              const active = it.year === selected;
              return (
                <li key={it.year}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { onSelect(it.year); setOpen(false); }}
                    className={`w-full text-left px-3 py-2 flex items-start gap-2 cursor-pointer hover:bg-slate-50 ${active ? 'bg-red-50/60' : ''}`}
                  >
                    <span className="mt-0.5 w-4 shrink-0">{active && <Check className="w-3.5 h-3.5 text-[#94191C]" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{it.label}</span>
                        {it.isCurrent && meta.status !== 'DICABUT' && <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">BERLAKU SAAT INI</span>}
                      </span>
                      <span className="block text-[10.5px] text-slate-500 mt-0.5">
                        {it.isOriginal ? `Naskah awal, tahun ${it.year}` : it.since ? `Berlaku sejak ${fmt(it.since)}` : `Tahun ${it.year}`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </span>
  );
}
