'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Database, FlaskConical } from 'lucide-react';
import { API_BASE } from '../../reader-types';

interface Ref {
  fromPath?: string; fromLabel?: string; targetPath?: string; targetLabel?: string;
  instrumentSlug?: string | null; instrumentTitle?: string | null; instrumentShortTitle?: string | null;
  keterangan?: string | null; excerpt?: string | null;
}
interface ImpactData { incoming: Ref[]; outgoing: Ref[] }

const pasalOf = (p?: string) => (p ?? '').split('/').filter((x) => /^(pasal|bab|ayat|huruf|angka)/.test(x)).map((x) => { const t = x.replace('-', ' '); return t.charAt(0).toUpperCase() + t.slice(1); }).join(' › ');

/** Dampak sebuah pasal: pasal lain yang merujuknya & yang ia rujuk. Semua butir bersumber dari bunyi pasal (kutipan ditampilkan). */
export default function ImpactRefs({ path, label }: { path: string; label: string }) {
  const [data, setData] = useState<ImpactData | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let off = false;
    setData(null); setErr(false);
    fetch(`${API_BASE}/api/v1/provisions/impact?path=${encodeURIComponent(path)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => { if (!off) setData(j); })
      .catch(() => { if (!off) setErr(true); });
    return () => { off = true; };
  }, [path]);

  const item = (r: Ref, dir: 'in' | 'out', i: number) => {
    const target = dir === 'in' ? r.fromPath : r.targetPath;
    const slug = r.instrumentSlug;
    const title = r.instrumentShortTitle || r.instrumentTitle || '';
    return (
      <div key={`${dir}-${target}-${i}`} className="p-2.5 rounded-xl border border-slate-200 bg-white space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-900">{pasalOf(target) || target}</span>
          {slug && target && (
            <Link href={`/uu/${slug}#node-${target}`} className="text-[10px] font-semibold text-[#94191C] hover:underline inline-flex items-center gap-0.5 shrink-0">
              Buka <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>
        {title && <div className="text-[10px] text-slate-500">{title}</div>}
        {dir === 'in' && r.excerpt && (
          <blockquote className="text-[11px] leading-relaxed text-slate-600 italic border-l-2 border-slate-200 pl-2">
            “{r.excerpt}{r.excerpt.length >= 240 ? '…' : ''}”
          </blockquote>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div>
        <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">
          Dirujuk oleh pasal lain {data ? `(${data.incoming.length})` : ''}
        </span>
        <p className="text-[10.5px] text-slate-500 mt-0.5">
          Bila {label} berubah, ketentuan berikut perlu diperiksa ulang karena bunyinya merujuk ke sini.
        </p>
      </div>
      {!data && !err && <div className="flex items-center gap-2 text-[11px] text-slate-400"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat rujukan…</div>}
      {err && <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">Data rujukan tidak dapat dimuat.</div>}
      {data && data.incoming.length === 0 && (
        <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">Tidak ada pasal lain yang merujuk ke bagian ini.</div>
      )}
      {data?.incoming.map((r, i) => item(r, 'in', i))}

      {data && data.outgoing.length > 0 && (
        <div className="space-y-2 pt-1">
          <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">Merujuk ke ({data.outgoing.length})</span>
          {data.outgoing.map((r, i) => item(r, 'out', i))}
        </div>
      )}
      <p className="text-[10px] text-slate-400 flex items-start gap-1.5 pt-1">
        <Database className="w-3 h-3 mt-0.5 shrink-0" />
        Sumber: rujukan yang tertulis dalam bunyi pasal, diekstrak otomatis oleh SIPAKA. Peraturan pelaksana (PP/Perpres) tidak tercakup.
      </p>
    </div>
  );
}

/** Penanda fitur yang masih dikembangkan — jujur, tanpa isi karangan. */
export function RisetDalamPengembangan() {
  return (
    <div className="p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-1.5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
        <FlaskConical className="w-3.5 h-3.5 text-slate-500" />
        Naskah Akademik &amp; Risalah Pembentukan
        <span className="ml-auto text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">DALAM PENGEMBANGAN</span>
      </div>
      <p className="text-[10.5px] leading-relaxed text-slate-600">
        Alasan (original intent) tiap perubahan akan ditautkan ke Naskah Akademik, Daftar Inventarisasi Masalah (DIM), dan risalah sidang resmi,
        hanya dari dokumen yang memiliki tautan sumber. Belum ada data yang ditampilkan agar tidak ada keterangan tanpa sumber.
      </p>
    </div>
  );
}
