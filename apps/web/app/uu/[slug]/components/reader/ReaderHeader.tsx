'use client';

import ChangeLegend from './ChangeLegend';
import VersionMenu from './VersionMenu';
import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Network, Cpu, Download
} from 'lucide-react';
import { InstrumentMeta } from '../../reader-types';
import { timelineTitle, eventTimelineLabel } from '../../reader-utils';

interface ReaderHeaderProps {
  meta: InstrumentMeta | null;
  slug: string;
  currentUser: { name: string; role: string } | null;
  selectedTimeline: string | null;
  setSelectedTimeline: (year: string) => void;
  years: string[];
  showRiwayat: boolean;
  isCompareMode: boolean;
  fontSize: 'sm' | 'base' | 'lg' | 'xl';
  setFontSize: React.Dispatch<React.SetStateAction<'sm' | 'base' | 'lg' | 'xl'>>;
  fontType: 'serif' | 'sans';
  setFontType: React.Dispatch<React.SetStateAction<'serif' | 'sans'>>;
  showAnnotations: boolean;
  setShowAnnotations: React.Dispatch<React.SetStateAction<boolean>>;
}

/** True bila judul singkat hanya mengulang "UU No. X Tahun Y" (hindari judul ganda). */
function serupaDenganNomor(short: string, meta: { number: number; year: number }): boolean {
  const n = short.toLowerCase().replace(/[^a-z0-9]/g, '');
  return n.includes(`no${meta.number}tahun${meta.year}`) || n.includes(`nomor${meta.number}tahun${meta.year}`);
}

const TYPE_SHORT: Record<string, string> = {
  UU: 'UU', PERPPU: 'Perppu', PP: 'PP', PERPRES: 'Perpres', PERMEN: 'Permen',
  PERDA_PROV: 'Perda Prov.', PERDA_KABKOT: 'Perda', PERGUB: 'Pergub', PERBUP: 'Perbup', PERWALI: 'Perwali',
};

export default function ReaderHeader(p: ReaderHeaderProps) {
  return (
    <div className="z-20 shrink-0 flex flex-col bg-white border-b border-slate-200/90 shadow-2xs">
      {/* ── 1. Header Utama (Navigasi, Judul & Kontrol Pembaca) ── */}
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Sisi Kiri: Tombol Kembali & Judul UU */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/katalog"
            title="Kembali ke Katalog JDIH"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Katalog</span>
          </Link>
          <div className="min-w-0">
            <h1 className="font-sans font-bold text-sm text-slate-900 leading-tight truncate flex items-center gap-2">
              {p.meta ? (p.meta.type === 'UUD1945' ? 'Undang-Undang Dasar 1945' : `${TYPE_SHORT[p.meta.type] ?? p.meta.type} No. ${p.meta.number} Tahun ${p.meta.year}`) : 'Memuat Peraturan…'}
              {p.meta?.shortTitle && p.meta.type !== 'UUD1945' && !serupaDenganNomor(p.meta.shortTitle, p.meta) && (
                <span className="text-slate-500 font-normal">({p.meta.shortTitle})</span>
              )}
            </h1>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 min-w-0">
              <VersionMenu meta={p.meta} years={p.years} selected={p.selectedTimeline} onSelect={p.setSelectedTimeline} />
              <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${p.meta?.status === 'BERLAKU' ? 'bg-emerald-500' : p.meta?.status === 'DICABUT' ? 'bg-rose-500' : p.meta?.status === 'TIDAK_BERLAKU_SEBAGIAN' ? 'bg-orange-500' : 'bg-amber-500'}`} />
              <span className="font-medium text-slate-600 truncate">
                {p.selectedTimeline ? timelineTitle(p.meta, p.selectedTimeline) : 'Menghubungkan ke API…'}
              </span>
              {p.meta?.amendments && p.meta.amendments.length > 0 && (
                <span className="hidden xl:inline text-[11px] font-mono font-medium text-slate-400 border-l border-slate-200 pl-2">
                  Telah diubah {p.meta.amendments.length} kali
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sisi Kanan: Action Controls & Tools (Tipografi, Unduh PDF Ramping, Peta Silsilah, User) */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Format & Tipografi Naskah */}
          <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs">
            <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-2xs">
              <button
                onClick={() => p.setFontSize((prev) => (prev === 'xl' ? 'lg' : prev === 'lg' ? 'base' : 'sm'))}
                disabled={p.fontSize === 'sm'}
                className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 font-bold text-xs cursor-pointer"
                title="Perkecil Ukuran Huruf (A-)"
              >
                A-
              </button>
              <span className="text-[10px] font-mono font-bold px-1 text-slate-500 select-none">
                {p.fontSize === 'sm' ? '85%' : p.fontSize === 'base' ? '100%' : p.fontSize === 'lg' ? '115%' : '130%'}
              </span>
              <button
                onClick={() => p.setFontSize((prev) => (prev === 'sm' ? 'base' : prev === 'base' ? 'lg' : 'xl'))}
                disabled={p.fontSize === 'xl'}
                className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 font-bold text-xs cursor-pointer"
                title="Perbesar Ukuran Huruf (A+)"
              >
                A+
              </button>
            </div>

            <button
              onClick={() => p.setFontType((prev) => (prev === 'serif' ? 'sans' : 'serif'))}
              className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
              title="Ganti Tipografi Serif / Sans"
            >
              {p.fontType === 'serif' ? 'Serif' : 'Sans'}
            </button>

            <button
              onClick={() => p.setShowAnnotations(!p.showAnnotations)}
              className={`px-2 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shadow-2xs ${
                p.showAnnotations
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
              title="Toggle garis penanda perubahan"
            >
              {p.showAnnotations ? 'Anotasi ON' : 'Anotasi OFF'}
            </button>
          </div>

          {/* Unduh PDF LNRI (Ramping, Minimalis & Elegan) */}
          {p.meta?.pdfUrl && (
            <a
              href={p.meta.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 hover:text-[#94191C] text-xs font-medium transition-colors shadow-2xs cursor-pointer"
              title="Unduh Salinan Otentik Lembaran Negara RI Resmi (Sumber JDIH BPK)"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">PDF LNRI</span>
            </a>
          )}

          {/* Tombol Peta Peraturan */}
          <Link
            href={`/neuron?id=${p.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition-all shadow-xs"
            title="Lihat Peta Peraturan & Hubungan Antar-Regulasi"
          >
            <Network className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Peta Peraturan</span>
          </Link>

          {/* Akun Pengguna */}
          {p.currentUser ? (
            <Link
              href="/masuk"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-red-50 text-[#94191C] font-semibold text-xs border border-red-200 hover:bg-red-100 transition-colors shadow-2xs"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
              <span className="max-w-[90px] truncate">{p.currentUser.name}</span>
            </Link>
          ) : (
            <Link
              href="/masuk"
              className="px-3 py-1.5 rounded-xl bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 text-xs font-semibold border border-slate-200 transition-colors shadow-2xs"
            >
              Masuk
            </Link>
          )}
        </div>
      </header>

      {/* ── 2. Sub-Header: Linimasa Titik Perubahan (Bilah Slider di Bawah Header) ── */}
      {!p.showRiwayat && !p.isCompareMode && p.years.length > 0 && (
        <div className="bg-slate-50/90 border-t border-slate-200/70 px-4 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono font-bold tracking-wider text-slate-500 uppercase flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#94191C]" />
              Titik Perubahan Hukum:
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {p.years.map((year, idx) => {
                const isSelected = p.selectedTimeline === year;
                const btnLabel = eventTimelineLabel(p.meta, year, idx);
                return (
                  <button
                    key={year}
                    onClick={() => p.setSelectedTimeline(year)}
                    className={`px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#94191C] text-white font-bold shadow-md shadow-red-950/20 ring-1 ring-[#94191C]'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-medium'
                    }`}
                    title={`Lihat naskah hukum positif berlaku ${btnLabel}`}
                  >
                    <span>{btnLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {p.meta?.amendments && p.meta.amendments.length > 0 && (
            <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 shrink-0 sm:ml-auto">
              <strong className="text-slate-700">
                Diubah oleh {p.meta.amendments.length} peraturan
              </strong>
            </div>
          )}
        </div>
      )}
      {!p.showRiwayat && !p.isCompareMode && p.meta?.amendments && p.meta.amendments.length > 0 && (
        <div className="bg-white border-t border-slate-200/60 px-4 sm:px-6 py-1.5 overflow-x-auto no-scrollbar">
          <ChangeLegend className="whitespace-nowrap" />
        </div>
      )}
      {!p.showRiwayat && !p.isCompareMode && p.meta?.amendments?.some((a) => a.title.startsWith('[otomatis]')) &&
        p.selectedTimeline && p.years && p.selectedTimeline !== p.years[0] && (
        <div role="note" className="bg-amber-50 border-t border-amber-200 px-4 sm:px-6 py-1.5 text-[11.5px] text-amber-900 leading-snug">
          <strong>Naskah gabungan disusun otomatis dari UU pengubah.</strong> Perubahan pada Penjelasan, BAB, Bagian, dan
          Lampiran serta sebagian pasal mungkin belum tergabung. Rujuk naskah resmi (PDF) untuk kepastian hukum.
        </div>
      )}
    </div>
  );
}
