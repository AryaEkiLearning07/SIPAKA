'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Scale,
  BookOpen,
  ExternalLink,
  GitBranch,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';

interface LawMetadata {
  officialTitle: string;
  shortTitle: string;
  status: 'BERLAKU' | 'DIUBAH' | 'DICABUT' | 'TERIKAT';
  statusLabel: string;
  year: number | string;
  slug?: string;
  summary: string;
  articleSnippet?: string;
  destinationUrl: string;
  graphUrl?: string;
}

// Basis pengetahuan regulasi terintegrasi SIPAKA untuk pencocokan instan (Client-Side Quick Resolver)
const KNOWN_LAWS: Record<string, LawMetadata> = {
  tipikor: {
    officialTitle: 'UU No. 31 Tahun 1999 jo. UU No. 20 Tahun 2001',
    shortTitle: 'UU Tipikor (Pemberantasan Tindak Pidana Korupsi)',
    status: 'DIUBAH',
    statusLabel: 'Diubah UU 20/2001',
    year: '1999 / 2001',
    slug: 'tipikor',
    summary:
      'Pemberantasan tindak pidana korupsi materiil, kerugian keuangan negara, penyuapan, gratifikasi, dan ketentuan pembalikan beban pembuktian.',
    destinationUrl: '/katalog?q=tipikor',
    graphUrl: '/neuron',
  },
  ite: {
    officialTitle: 'UU No. 11 Tahun 2008 jo. UU No. 1 Tahun 2024',
    shortTitle: 'UU ITE (Informasi dan Transaksi Elektronik)',
    status: 'DIUBAH',
    statusLabel: 'Naskah Konsolidasi 2024',
    year: '2008 / 2024',
    slug: 'ite',
    summary:
      'Pengaturan sistem dan transaksi elektronik, sertifikasi keandalan, yurisdiksi ekstrateritorial, serta delik kesusilaan, penghinaan, dan ujaran kebencian siber.',
    destinationUrl: '/uu/ite',
    graphUrl: '/neuron',
  },
  kuhp: {
    officialTitle: 'UU No. 1 Tahun 2023',
    shortTitle: 'KUHP (Kitab Undang-Undang Hukum Pidana Nasional)',
    status: 'BERLAKU',
    statusLabel: 'Berlaku Efektif 2026',
    year: 2023,
    slug: 'uu-1-2023',
    summary:
      'Kodifikasi hukum pidana materiil nasional modern yang mereformasi sistem pidana WvS Belanda dengan konsep keadilan restoratif dan pidana alternatif.',
    destinationUrl: '/uu/uu-1-2023',
    graphUrl: '/neuron?id=uu-1-2023',
  },
  kpk: {
    officialTitle: 'UU No. 30 Tahun 2002 jo. UU No. 19 Tahun 2019',
    shortTitle: 'UU Komisi Pemberantasan Korupsi (KPK)',
    status: 'DIUBAH',
    statusLabel: 'Diubah UU 19/2019',
    year: '2002 / 2019',
    summary:
      'Kedudukan, wewenang penyelidikan, penyidikan, penuntutan tindak pidana korupsi, serta status Dewan Pengawas dan ASN KPK.',
    destinationUrl: '/katalog?q=kpk',
    graphUrl: '/neuron',
  },
  uud1945: {
    officialTitle: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945',
    shortTitle: 'UUD NRI 1945 (Amandemen I - IV)',
    status: 'BERLAKU',
    statusLabel: 'Hukum Dasar Tertinggi',
    year: '1945 / 2002',
    summary:
      'Norma konstitusional tertinggi negara Republik Indonesia yang memuat prinsip negara hukum, pembagian kekuasaan, dan jaminan perlindungan HAM.',
    destinationUrl: '/katalog?q=uud+1945',
  },
  ciptaker: {
    officialTitle: 'UU No. 6 Tahun 2023 tentang Penetapan Perppu Cipta Kerja Menjadi UU',
    shortTitle: 'UU Cipta Kerja',
    status: 'BERLAKU',
    statusLabel: 'Berlaku Efektif',
    year: 2023,
    summary:
      'Penyederhanaan regulasi perizinan berusaha, ketenagakerjaan, pengadaan tanah, dan kemudahan investasi berbasis metode omnibus law.',
    destinationUrl: '/katalog?q=cipta+kerja',
  },
};

// Heuristik pencari data metadata dari teks di dalam [[...]]
export function resolveLawMetadata(rawText: string): LawMetadata {
  const clean = rawText.trim();
  const lower = clean.toLowerCase();

  // 1. Cek kecocokan kata kunci
  let matchedKey: string | null = null;
  if (lower.includes('tipikor') || lower.includes('31/1999') || lower.includes('20/2001') || lower.includes('31 tahun 1999')) {
    matchedKey = 'tipikor';
  } else if (lower.includes('ite') || lower.includes('11/2008') || lower.includes('1/2024') || lower.includes('19/2016')) {
    matchedKey = 'ite';
  } else if (lower.includes('kuhp') || lower.includes('1/2023') || lower.includes('1 tahun 2023') || lower.includes('pidana')) {
    matchedKey = 'kuhp';
  } else if (lower.includes('kpk') || lower.includes('30/2002') || lower.includes('19/2019')) {
    matchedKey = 'kpk';
  } else if (lower.includes('uud') || lower.includes('konstitusi')) {
    matchedKey = 'uud1945';
  } else if (lower.includes('cipta kerja') || lower.includes('ciptaker') || lower.includes('6/2023') || lower.includes('6 tahun 2023')) {
    matchedKey = 'ciptaker';
  }

  // 2. Deteksi apakah merujuk Pasal tertentu
  let articleSnippet: string | undefined = undefined;
  let focusAnchor = '';
  if (/pasal\s+613(?:\s*[-–]\s*618)?/i.test(clean)) {
    articleSnippet =
      'Pasal 613–618 UU No. 1 Tahun 2023 (Ketentuan Peralihan): Dalam hal terjadi perubahan peraturan perundang-undangan sesudah perbuatan dilakukan, diberlakukan peraturan yang paling menguntungkan bagi tersangka atau terdakwa (Asas Lex Favor Reo).';
    focusAnchor = '?focus=uu-1-2023%2Fpasal-613';
  } else if (/pasal\s+433/i.test(clean)) {
    articleSnippet =
      'Pasal 433 UU No. 1 Tahun 2023: Penyerangan kehormatan atau nama baik secara lisan (pencemaran) dipidana penjara paling lama 9 bulan atau denda kategori II; dikecualikan untuk kepentingan umum atau pembelaan diri.';
    focusAnchor = '?focus=uu-1-2023%2Fpasal-433';
  } else if (/pasal\s+27a/i.test(clean)) {
    articleSnippet =
      'Pasal 27A UU ITE (UU 1/2024): Setiap Orang yang dengan sengaja menyerang kehormatan atau nama baik orang lain dengan menuduhkan suatu hal melalui sistem elektronik agar diketahui umum. Delik aduan absolut.';
    focusAnchor = '?focus=uu-11-2008%2Fpasal-27a';
  } else if (/pasal\s+27\s*(ayat\s*\(?3\)?)?/i.test(clean)) {
    articleSnippet =
      'Pasal 27 ayat (3) UU ITE: Melarang distribusi/transmisi muatan penghinaan atau pencemaran nama baik. Dicatat: Diharmonisasi ke Pasal 27A UU 1/2024 (delik aduan absolut, batas ancaman pidana turun).';
    focusAnchor = '?focus=uu-11-2008%2Fpasal-27%2Fayat-3';
  } else if (/pasal\s+2(\s+ayat\s*\(?1\)?)?/i.test(clean) && lower.includes('tipikor')) {
    articleSnippet =
      'Pasal 2 ayat (1): Setiap orang yang secara melawan hukum melakukan perbuatan memperkaya diri sendiri/orang lain/korporasi yang dapat merugikan keuangan negara...';
  } else if (/pasal\s+3/i.test(clean) && lower.includes('tipikor')) {
    articleSnippet =
      'Pasal 3: Penyalahgunaan kewenangan, kesempatan, atau sarana yang ada padanya karena jabatan/kedudukan untuk menguntungkan diri sendiri/orang lain...';
  }

  if (matchedKey && KNOWN_LAWS[matchedKey]) {
    const base = KNOWN_LAWS[matchedKey];
    const baseUrl = base.slug ? `/uu/${base.slug}` : base.destinationUrl;
    return {
      ...base,
      shortTitle: clean.length < 40 ? clean : base.shortTitle,
      articleSnippet: articleSnippet || base.articleSnippet,
      destinationUrl: base.slug && focusAnchor ? `${baseUrl}${focusAnchor}` : baseUrl,
    };
  }

  // Fallback regulasi umum dari teks
  return {
    officialTitle: clean,
    shortTitle: clean,
    status: 'TERIKAT',
    statusLabel: 'Rujukan Yuridis Terverifikasi',
    year: 'Peraturan RI',
    summary: `Instrumen norma hukum atau yurisprudensi yang dirujuk dalam diskursus perkara ini.`,
    articleSnippet,
    destinationUrl: `/katalog?q=${encodeURIComponent(clean)}`,
  };
}

// Mengambil seluruh rujukan WikiLink unik dari teks (untuk sidebar / rekap regulasi)
export function extractWikiLinks(text: string): string[] {
  if (!text) return [];
  const regex = /\[\[(.*?)\]\]/g;
  const matches: string[] = [];
  let m;
  while ((m = regex.exec(text)) !== null) {
    const item = m[1].trim();
    if (item && !matches.includes(item)) {
      matches.push(item);
    }
  }
  return matches;
}

// ── Smart Legal Chip Component dengan Hover Preview Card ──
export function LegalWikiChip({ label }: { label: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const data = resolveLawMetadata(label);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 200);
  };

  return (
    <span
      className="relative inline-block align-baseline"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Link
        href={data.destinationUrl}
        onClick={(e) => {
          // Klik langsung ke naskah jika user menekan link
          e.stopPropagation();
        }}
        className="inline-flex items-center gap-1.5 px-2 py-0.5 mx-0.5 rounded-md font-sans font-semibold text-xs transition-all duration-150 cursor-pointer bg-rose-50/90 text-[#861619] border border-rose-200/90 hover:bg-[#861619] hover:text-white hover:border-[#861619] hover:shadow-xs group/chip select-none"
      >
        <Scale className="w-3.5 h-3.5 text-[#94191C] group-hover/chip:text-white shrink-0 transition-colors" />
        <span className="underline decoration-dotted decoration-rose-400 group-hover/chip:no-underline">
          {label}
        </span>
        <ExternalLink className="w-2.5 h-2.5 opacity-60 group-hover/chip:opacity-100 shrink-0" />
      </Link>

      {/* ── Hover Preview Tooltip Card ── */}
      {isOpen && (
        <div
          ref={cardRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className="absolute z-50 left-0 sm:left-1/2 sm:-translate-x-1/2 bottom-full mb-2 w-80 sm:w-96 p-4 bg-white rounded-2xl shadow-xl border border-slate-200 text-left animate-in fade-in zoom-in-95 duration-150"
          style={{ filter: 'drop-shadow(0 10px 25px rgba(15, 23, 42, 0.15))' }}
        >
          {/* Header Kartu */}
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 rounded-lg bg-red-100 text-[#94191C] flex items-center justify-center shrink-0">
                <BookOpen className="w-3.5 h-3.5" />
              </span>
              <div>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400 block">
                  Instrumen Hukum SIPAKA
                </span>
                <span className="font-mono text-[10px] font-bold text-slate-700">
                  Tahun {data.year}
                </span>
              </div>
            </div>

            <span
              className={`font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                data.status === 'BERLAKU'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : data.status === 'DIUBAH'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              {data.statusLabel}
            </span>
          </div>

          {/* Judul & Deskripsi */}
          <div className="mt-2.5">
            <h4 className="text-xs font-bold font-serif text-slate-900 leading-snug line-clamp-2">
              {data.officialTitle}
            </h4>
            <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
              {data.summary}
            </p>
          </div>

          {/* Kutipan Norma Pasal Spesifik Jika Ada */}
          {data.articleSnippet && (
            <div className="mt-2.5 p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-[10px] text-amber-950 font-serif leading-relaxed italic">
              <span className="font-sans font-bold not-italic block text-amber-900 mb-0.5">
                Intisari Norma:
              </span>
              {data.articleSnippet}
            </div>
          )}

          {/* Footer Aksi */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            {data.graphUrl ? (
              <Link
                href={data.graphUrl}
                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-600 hover:text-[#94191C] transition-colors"
              >
                <GitBranch className="w-3 h-3 text-[#94191C]" />
                <span>Peta Hukum</span>
              </Link>
            ) : (
              <span className="text-[10px] text-slate-400">SIPAKA Database</span>
            )}

            <Link
              href={data.destinationUrl}
              className="inline-flex items-center gap-1 px-3 py-1 bg-[#94191C] hover:bg-[#861619] text-white rounded-lg font-bold text-[10px] shadow-2xs transition-all hover:scale-102"
            >
              <span>Buka Reader</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {/* Panah Indikator Bawah Tooltip */}
          <div className="absolute left-6 sm:left-1/2 -bottom-1.5 w-3 h-3 bg-white border-b border-r border-slate-200 transform rotate-45 sm:-translate-x-1/2" />
        </div>
      )}
    </span>
  );
}

// ── Parser Teks Utama: Mengurai `[[Rujukan UU]]` dan sitasi UU/Pasal inline ──
export function LegalWikiLinkParser({ text }: { text: string }) {
  if (!text) return null;

  // Regex mendeteksi `[[...]]` ATAU sitasi alami seperti "Pasal 613-618 UU No. 1 Tahun 2023", "Pasal 27A UU ITE", "UU No. 1 Tahun 2023"
  const regex =
    /\[\[(.*?)\]\]|((?:Pasal\s+\d+[A-Za-z]?(?:\s*[-–]\s*\d+[A-Za-z]?)?(?:\s+ayat\s*\(\d+\))?\s+)?(?:UU|Undang-Undang|PP|Perpres|Perppu)\s+(?:No\.?|Nomor)\s*\d+\s+Tahun\s+\d{4}|(?:Pasal\s+\d+[A-Za-z]?(?:\s*[-–]\s*\d+[A-Za-z]?)?(?:\s+ayat\s*\(\d+\))?\s+)?UU\s+(?:ITE|Tipikor|PDP|KUHP|Cipta\s+Kerja))/gi;
  const elements: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const matchIndex = match.index;
    const rawLabel = (match[1] ?? match[2] ?? '').trim();

    if (matchIndex > lastIndex) {
      elements.push(
        <React.Fragment key={`text-${lastIndex}`}>
          {text.substring(lastIndex, matchIndex)}
        </React.Fragment>
      );
    }

    if (rawLabel) {
      elements.push(
        <LegalWikiChip key={`chip-${matchIndex}`} label={rawLabel} />
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    elements.push(
      <React.Fragment key={`text-${lastIndex}`}>
        {text.substring(lastIndex)}
      </React.Fragment>
    );
  }

  return <>{elements}</>;
}
