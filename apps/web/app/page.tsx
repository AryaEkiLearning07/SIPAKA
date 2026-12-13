'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import MockupPreview from './components/home/MockupPreview';
import SearchAutocompleteDropdown from './components/SearchAutocompleteDropdown';
import {
  Search, ArrowRight, Network, CheckCircle2,
  ShieldCheck, LogIn, Sparkles
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export default function HomePage() {
  const router = useRouter();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [heroTab, setHeroTab] = useState<'cari' | 'kasus'>('cari');
  const [caseText, setCaseText] = useState('');
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string } | null>(null);
  const [laws, setLaws] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [meRes, lawsRes] = await Promise.all([
          fetch(`${API_BASE}/api/v1/auth/me`, { credentials: 'include' }).catch(() => null),
          fetch(`${API_BASE}/api/v1/instruments?all=true`).catch(() => null),
        ]);
        if (meRes && meRes.ok) {
          const json = await meRes.json();
          if (json.user) setCurrentUser(json.user);
        }
        if (lawsRes && lawsRes.ok) {
          const json = await lawsRes.json();
          if (Array.isArray(json?.data)) setLaws(json.data);
        }
      } catch {
        // Tamu / belum login
      }
    })();
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchKeyword.trim()) {
      router.push(`/cari?q=${encodeURIComponent(searchKeyword.trim())}`);
    } else {
      router.push('/katalog');
    }
  };

  const handleCaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = caseText.trim();
    if (t) router.push(`/cari?q=${encodeURIComponent(t)}&mode=ai`);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 font-sans text-slate-800">
      {/* ── Hero Section (Bersih, Elegan, Terfokus pada Pencarian) ───── */}
      <main className="flex-1">
        <section className="relative bg-gradient-to-b from-[#94191C] via-[#861619] to-[#2B0B06] pt-8 pb-16 sm:pt-12 sm:pb-24 text-white border-b border-[#2B0B06] z-20">
          {/* Subtle Ambient Glow (terisolasi agar tidak memotong dropdown) */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent" />
          </div>

          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-30">
            {/* Headline Utama */}
            <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-[1.15]">
              Sistem Informasi Pelacakan{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-amber-100 drop-shadow-sm">
                Amandemen, Konsolidasi &amp; Advokasi
              </span>
            </h1>

            <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-white/90 max-w-2xl mx-auto font-sans font-light">
              Baca undang-undang Indonesia dalam versi yang berlaku, lihat apa yang berubah, kapan, dan oleh peraturan
              mana, lengkap dengan sumbernya. Perubahan ditandai warna agar mudah dibaca.
            </p>

            {/* Dua pintu masuk: cari peraturan (tanpa AI) atau jelaskan kasus (AI) */}
            <div className="mt-6 max-w-2xl mx-auto relative z-40">
              <div role="tablist" className="inline-flex p-1 rounded-full bg-white/10 border border-white/20 mb-3">
                {([['cari', 'Cari Peraturan'], ['kasus', 'Analisis Kasus']] as const).map(([k, label]) => (
                  <button key={k} role="tab" aria-selected={heroTab === k} type="button" onClick={() => setHeroTab(k)}
                    className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold cursor-pointer transition-colors ${heroTab === k ? 'bg-white text-[#94191C]' : 'text-white/85 hover:text-white'}`}>
                    {label}
                  </button>
                ))}
              </div>

              {heroTab === 'cari' ? (
                <>
                  <SearchAutocompleteDropdown
                    value={searchKeyword}
                    onChange={setSearchKeyword}
                    onSubmit={handleHeroSearch}
                    laws={laws}
                    placeholder="Nama, nomor, atau topik peraturan… (mis. UU ITE, PP 35/2021, KUHP)"
                    showQuickPills={true}
                  />
                  <p className="mt-2 text-[11.5px] text-white/70">Langsung ke daftar peraturan dan pasal, tanpa ringkasan AI.</p>
                </>
              ) : (
                <form onSubmit={handleCaseSubmit} className="text-left">
                  <textarea
                    value={caseText}
                    onChange={(e) => setCaseText(e.target.value)}
                    rows={4}
                    maxLength={1500}
                    placeholder="Ceritakan kasus atau pertanyaan Anda secara singkat. Contoh: &quot;Saya dituduh mencuri di grup WhatsApp RT padahal tidak. Apa yang bisa saya lakukan?&quot;"
                    className="w-full rounded-2xl border border-white/25 bg-white text-slate-900 placeholder:text-slate-400 text-sm sm:text-[15px] leading-relaxed p-4 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-[11.5px] text-white/70 max-w-sm">Samarkan data pribadi (nama, NIK, alamat). Jawaban bersumber dari pasal di basis data, bersifat edukatif, bukan nasihat hukum.</p>
                    <button type="submit" disabled={!caseText.trim()} className="px-5 py-2.5 rounded-full bg-amber-300 text-[#2B0B06] text-sm font-extrabold hover:bg-amber-200 disabled:opacity-50 cursor-pointer">Analisis</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        <MockupPreview />

        {/* ── 3 Langkah Alur Penggunaan Platform ───────────────────── */}
        <section className="py-12 sm:py-16 bg-slate-50 border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-sans text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Alur Kerja Cepat &amp; Efisien
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-600">
                Dari pencarian undang-undang hingga analisis silsilah hukum, semuanya terintegrasi tanpa hambatan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Langkah 1 */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs relative">
                <div className="w-9 h-9 rounded-xl bg-[#94191C] text-white font-mono font-bold flex items-center justify-center text-xs mb-3 shadow-sm">
                  01
                </div>
                <h3 className="font-sans font-bold text-base text-slate-900 mb-1.5">
                  Cari Undang-Undang
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Cari peraturan berdasarkan kata kunci nomor UU, tahun, atau topik delik hukum melalui pencarian terpadu.
                </p>
              </div>

              {/* Langkah 2 */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs relative">
                <div className="w-9 h-9 rounded-xl bg-[#94191C] text-white font-mono font-bold flex items-center justify-center text-xs mb-3 shadow-sm">
                  02
                </div>
                <h3 className="font-sans font-bold text-base text-slate-900 mb-1.5">
                  Buka Mode Baca Asli
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Naskah tampil rapi layaknya dokumen Word resmi. Perubahan amandemen cukup ditandai garis warna halus agar nyaman dibaca.
                </p>
              </div>

              {/* Langkah 3 */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs relative">
                <div className="w-9 h-9 rounded-xl bg-[#94191C] text-white font-mono font-bold flex items-center justify-center text-xs mb-3 shadow-sm">
                  03
                </div>
                <h3 className="font-sans font-bold text-base text-slate-900 mb-1.5">
                  Silsilah &amp; Aturan Terdampak
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Klik pasal amandemen untuk melihat riwayat putusan MK, dasar hukum perubahan, serta seluruh PP dan Permen yang terdampak.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer Bernuansa Mahogani Gelap (#2B0B06 & #1E0507) ─── */}
      <footer className="border-t border-[#3A0F08] bg-[#1E0507] text-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/70">
          <div className="flex items-center gap-2.5">
            <Image
              src="/logoSIPAKA.png"
              alt="Logo SIPAKA"
              width={28}
              height={28}
              className="rounded-md object-contain ring-1 ring-white/20 shrink-0"
              unoptimized
            />
            <span className="font-medium tracking-tight">SIPAKA · Sistem Informasi Pelacakan Amandemen, Konsolidasi, dan Advokasi</span>
          </div>
          <div className="flex items-center gap-4 text-white/80">
            <Link href="/katalog" className="hover:text-amber-300 transition-colors">Pencarian UU</Link>
            <Link href="/neuron" className="hover:text-amber-300 transition-colors">Peta Silsilah</Link>
            <Link href="/tentang" className="hover:text-amber-300 transition-colors">Metodologi</Link>
            <Link href="/masuk" className="hover:text-amber-300 transition-colors">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
