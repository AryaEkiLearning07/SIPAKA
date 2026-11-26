'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FolderGit2,
  FileText,
  Plus,
  Search,
  Filter,
  Lock,
  Globe,
  Scale,
  Calendar,
  User,
  ArrowRight,
  X,
  Share2,
  Check,
  LogIn,
  CheckSquare,
  Square,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { LatinTermBadge } from '@/app/components/LatinTermPopup';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

interface RepositoryEntry {
  id: string;
  title: string;
  category: string;
  caseFact?: string;
  legalAnalysis: string;
  attachedProvisions?: Array<{ canonicalPath?: string; label?: string }>;
  visibility: string;
  tags?: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    role: string;
    institution?: string;
  };
}

const REPO_CATEGORIES = [
  { id: 'STUDI_KASUS', label: 'Studi Kasus Posisi', desc: 'Telaah fakta perkara konkret & konstruksi yuridis' },
  { id: 'ANALISIS_DOKTRIN', label: 'Analisis Doktrin & Asas', desc: 'Uraian asas hukum, teori doktrinal & kepustakaan' },
  { id: 'MEMORANDUM_HUKUM', label: 'Legal Memorandum', desc: 'Memorandum pendapat hukum (Legal Opinion) komprehensif' },
  { id: 'TELAAH_AMANDEMEN', label: 'Telaah Amandemen', desc: 'Kajian komparasi perubahan naskah pasal undang-undang' },
];

export default function RepositoriPage() {
  const [entries, setEntries] = useState<RepositoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  // Ceklis filter kategori (bisa multiple / checklist)
  const [selectedFilterCats, setSelectedFilterCats] = useState<string[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<RepositoryEntry | null>(null);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; role: string; email: string } | null>(null);

  // Form State (Kategori menggunakan ceklis bukan pilihan dropdown)
  const [formData, setFormData] = useState({
    title: '',
    categories: ['STUDI_KASUS'] as string[],
    caseFact: '',
    legalAnalysis: '',
    pasalLabel: '',
    canonicalPath: '',
    visibility: 'PUBLIK',
    tags: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Periksa sesi pengguna terautentikasi
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/auth/me`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.user) {
          setCurrentUser(json.user);
        }
      })
      .catch(() => {});
  }, []);

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (selectedFilterCats.length > 0) {
        q.set('categories', selectedFilterCats.join(','));
      }
      if (onlyMine) q.set('onlyMine', 'true');

      const res = await fetch(`${API_BASE}/api/v1/repository?${q.toString()}`, { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        setEntries(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load repository:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchEntries, 200);
    return () => clearTimeout(timer);
  }, [search, selectedFilterCats, onlyMine]);

  // Handler Buka Modal Tambah Repositori (Hanya bisa ketika sudah login)
  const handleOpenCreateModal = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsModalOpen(true);
  };

  const toggleFilterCategory = (catId: string) => {
    setSelectedFilterCats((prev) => {
      if (prev.includes(catId)) {
        return prev.filter((id) => id !== catId);
      } else {
        return [...prev, catId];
      }
    });
  };

  const resetFilterCategory = () => {
    setSelectedFilterCats([]);
  };

  const toggleFormCategory = (catId: string) => {
    setFormData((prev) => {
      const exists = prev.categories.includes(catId);
      if (exists) {
        if (prev.categories.length === 1) return prev; // Minimal 1 kategori terpilih
        return { ...prev, categories: prev.categories.filter((c) => c !== catId) };
      } else {
        return { ...prev, categories: [...prev.categories, catId] };
      }
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setIsModalOpen(false);
      setIsAuthModalOpen(true);
      return;
    }

    if (formData.categories.length === 0) {
      setFormError('Pilih minimal satu kategori riset melalui ceklis.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const payload: any = {
        title: formData.title,
        categories: formData.categories,
        category: formData.categories.join(', '),
        caseFact: formData.caseFact,
        legalAnalysis: formData.legalAnalysis,
        visibility: formData.visibility,
        tags: formData.tags,
      };
      if (formData.pasalLabel) {
        payload.attachedProvisions = [{ label: formData.pasalLabel, canonicalPath: formData.canonicalPath }];
      }

      const res = await fetch(`${API_BASE}/api/v1/repository`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsModalOpen(false);
        setFormData({
          title: '',
          categories: ['STUDI_KASUS'],
          caseFact: '',
          legalAnalysis: '',
          pasalLabel: '',
          canonicalPath: '',
          visibility: 'PUBLIK',
          tags: '',
        });
        fetchEntries();
      } else {
        const json = await res.json();
        setFormError(json.message || 'Gagal menyimpan entri repositori.');
      }
    } catch {
      setFormError('Terjadi kesalahan jaringan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* ── Banner Atas ── */}
      <section className="bg-gradient-to-b from-[#861619] via-[#94191C] to-[#6A2225] text-white pt-10 pb-12 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-4xl font-black font-serif tracking-tight text-white">
              Repositori
            </h1>
            <p className="text-white/80 text-sm sm:text-base mt-2 max-w-2xl leading-relaxed">
              Kumpulan dokumen dan bahan referensi yang berkaitan dengan berbagai kasus hukum.
            </p>
          </div>

          {currentUser && (
            <div className="shrink-0">
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl transition-all cursor-pointer hover:scale-102"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Tambah Entri Repositori</span>
              </button>
            </div>
          )}
        </div>

        {/* Search Bar */}
        <div className="max-w-5xl mx-auto mt-8 relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari riset kasus, kata kunci analisis hukum, atau judul memorandum..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white text-slate-900 pl-12 pr-4 py-3.5 rounded-2xl shadow-lg border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
      </section>

      {/* ── Kategori Berbasis Ceklis & Filter Bar ── */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-5">
        <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#94191C]" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">
                Filter Kategori Riset:
              </span>
              {selectedFilterCats.length > 0 && (
                <span className="text-[11px] font-bold text-[#94191C] bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                  {selectedFilterCats.length} Aktif
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setOnlyMine(!onlyMine)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  onlyMine
                    ? 'bg-slate-900 text-white border-slate-800'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                }`}
              >
                Hanya Milik Saya
              </button>
            </div>
          </div>

          {/* Baris Ceklis Kategori Visual (Bukan Pilihan Dropdown) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={resetFilterCategory}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                selectedFilterCats.length === 0
                  ? 'bg-[#94191C] text-white border-[#861619] shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Semua Kategori</span>
            </button>

            {REPO_CATEGORIES.map((cat) => {
              const isChecked = selectedFilterCats.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  onClick={() => toggleFilterCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    isChecked
                      ? 'bg-red-50 text-[#94191C] border-[#94191C] font-bold shadow-2xs'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {isChecked ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[#94191C] shrink-0" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Daftar Entri Repositori ── */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 mt-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <div className="w-8 h-8 border-4 border-[#94191C] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium">Memuat entri repositori...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
            <FolderGit2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">Belum ada karya repositori</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Mulai arsipkan analisis hukum Anda atau simpan hasil penalaran asisten AI langsung ke repositori ini.
            </p>
            {currentUser ? (
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#94191C] text-white rounded-xl text-xs font-bold shadow-xs hover:bg-[#861619] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Entri Pertama</span>
              </button>
            ) : (
              <Link
                href="/masuk?redirect=/repositori"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#94191C] text-white rounded-xl text-xs font-bold shadow-xs hover:bg-[#861619] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login untuk Menambah</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => (
              <div
                key={entry.id}
                onClick={() => setSelectedEntry(entry)}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#94191C]/40 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                    <div className="flex flex-wrap gap-1">
                      {entry.category.split(',').map((catStr, idx) => (
                        <span
                          key={idx}
                          className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-50 text-[#94191C] border border-red-100"
                        >
                          {catStr.trim().replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 shrink-0">
                      {entry.visibility === 'PUBLIK' ? (
                        <>
                          <Globe className="w-3 h-3 text-emerald-600" />
                          <span>Publik</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-amber-600" />
                          <span>Privat</span>
                        </>
                      )}
                    </span>
                  </div>

                  <h3 className="text-base font-bold font-serif text-slate-900 group-hover:text-[#94191C] transition-colors leading-snug">
                    {entry.title}
                  </h3>

                  {entry.caseFact && (
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                      <strong className="text-slate-800">Kasus Posisi:</strong> {entry.caseFact}
                    </p>
                  )}

                  <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                    <strong className="text-slate-800">Analisis:</strong> {entry.legalAnalysis}
                  </p>

                  <LatinTermBadge text={entry.legalAnalysis} />

                  {/* Rujukan Pasal */}
                  {entry.attachedProvisions && Array.isArray(entry.attachedProvisions) && entry.attachedProvisions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {entry.attachedProvisions.map((p, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200"
                        >
                          <Scale className="w-2.5 h-2.5 text-amber-700" />
                          {p.label || 'Rujukan Pasal'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-700">{entry.user.name}</span>
                  <span className="text-[#94191C] font-semibold flex items-center gap-1 group-hover:underline">
                    Lihat Analisis Lengkap &rarr;
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ── MODAL PERLU LOGIN TERLEBIH DAHULU ── */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-[#94191C] flex items-center justify-center mb-4 mx-auto">
              <LogIn className="w-6 h-6 stroke-[2.5]" />
            </div>

            <h3 className="text-lg font-bold font-serif text-slate-900 text-center">
              Akses Masuk Diperlukan
            </h3>
            <p className="text-xs text-slate-600 text-center mt-2 leading-relaxed">
              Untuk menambahkan entri karya repositori digital riset kasus hukum,
              Anda harus masuk (login) terlebih dahulu menggunakan akun sivitas akademika SIPAKA.
            </p>

            <div className="my-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Terhubung dengan identitas penulis resmi terdaftar</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Arsip riset dapat diatur privat maupun publik untuk sivitas</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2">
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(false)}
                className="w-full sm:w-1/2 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <Link
                href="/masuk?redirect=/repositori"
                className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold text-center transition-all shadow-sm cursor-pointer"
              >
                Masuk Sekarang &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Detail Entri (Tampilan Artikel Studi Kasus) ── */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <article className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-10 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
              <div className="flex flex-wrap gap-1.5">
                {selectedEntry.category.split(',').map((catStr, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-red-50 text-[#94191C]"
                  >
                    {catStr.trim().replace('_', ' ')}
                  </span>
                ))}
              </div>
              <button
                onClick={() => setSelectedEntry(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900 leading-snug">{selectedEntry.title}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-3 mb-6 pb-4 border-b border-slate-100">
              <span>Oleh <strong className="text-slate-800">{selectedEntry.user.name}</strong> ({selectedEntry.user.institution || 'Fakultas Hukum'})</span>
              <span>·</span>
              <span>{new Date(selectedEntry.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>

            {selectedEntry.caseFact && (
              <div className="mb-6 p-5 rounded-2xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800">
                <strong className="block text-slate-900 font-bold mb-1.5 font-sans text-xs uppercase tracking-wider">Duduk Perkara (Kasus Posisi)</strong>
                <p className="leading-relaxed whitespace-pre-line font-serif">{selectedEntry.caseFact}</p>
              </div>
            )}

            <div className="text-sm sm:text-base text-slate-800 leading-[1.85] whitespace-pre-line mb-6 font-serif">
              <strong className="block text-slate-900 font-bold mb-2 font-sans text-xs uppercase tracking-wider">Telaah &amp; Analisis Hukum</strong>
              {selectedEntry.legalAnalysis}
            </div>

            <LatinTermBadge text={selectedEntry.legalAnalysis} />

            {selectedEntry.attachedProvisions && Array.isArray(selectedEntry.attachedProvisions) && selectedEntry.attachedProvisions.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono font-bold uppercase text-slate-500 mr-1">Dasar Peraturan:</span>
                {selectedEntry.attachedProvisions.map((p, idx) => {
                  const slug = p.canonicalPath ? p.canonicalPath.split('/')[0] : '';
                  const targetHref = slug ? `/uu/${slug}${p.canonicalPath ? `?focus=${encodeURIComponent(p.canonicalPath)}` : ''}` : '/katalog';
                  return (
                    <Link
                      key={idx}
                      href={targetHref}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors"
                    >
                      <Scale className="w-3.5 h-3.5 text-amber-700" />
                      <span>{p.label || 'Buka Peraturan'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-4 mt-4 border-t border-slate-100">
              <button
                onClick={() => setSelectedEntry(null)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </article>
        </div>
      )}

      {/* ── Modal Tambah Entri (KATEGORI CEKLIS BUKAN DROPDOWN) ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#94191C] text-white flex items-center justify-center font-bold text-sm">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Tambah Entri Repositori Hukum</h3>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Identitas Penulis Terverifikasi */}
            {currentUser && (
              <div className="mb-4 p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#94191C] text-white flex items-center justify-center font-bold text-[10px]">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                  <span>
                    Penulis Entri: <strong>{currentUser.name}</strong> ({currentUser.role})
                  </span>
                </div>
                <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                  Terautentikasi
                </span>
              </div>
            )}

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Riset / Kasus Posisi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Analisis Kepatuhan Transmisi Data Elektronik terhadap Norma [[UU PDP]]..."
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#94191C] focus:outline-none"
                />
              </div>

              {/* ── KATEGORI RISET BERBASIS CEKLIS (BUKAN PILIHAN DROPDOWN) ── */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Kategori Riset <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-[#94191C] font-semibold">
                    {formData.categories.length} terpilih
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REPO_CATEGORIES.map((cat) => {
                    const isChecked = formData.categories.includes(cat.id);
                    return (
                      <div
                        key={cat.id}
                        onClick={() => toggleFormCategory(cat.id)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all select-none ${
                          isChecked
                            ? 'bg-red-50/70 border-[#94191C] text-slate-900 shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="mt-0.5 w-4 h-4 rounded text-[#94191C] focus:ring-[#94191C] border-slate-300 accent-[#94191C] cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-slate-900 block leading-tight">{cat.label}</span>
                          <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">{cat.desc}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Visibilitas Arsip</label>
                  <select
                    value={formData.visibility}
                    onChange={(e) => setFormData({ ...formData, visibility: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-[#94191C] focus:outline-none"
                  >
                    <option value="PUBLIK">Publik (Terbuka untuk Sivitas)</option>
                    <option value="PRIVAT">Privat (Hanya Saya)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Rujukan Pasal Terkait (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pasal 27A UU ITE"
                    value={formData.pasalLabel}
                    onChange={(e) => setFormData({ ...formData, pasalLabel: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#94191C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Duduk Perkara / Fakta Kasus (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ringkasan fakta kronologis peristiwa hukum..."
                  value={formData.caseFact}
                  onChange={(e) => setFormData({ ...formData, caseFact: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#94191C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Analisis &amp; Pertimbangan Hukum Yuridis <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Uraikan subsumsi fakta ke dalam norma perundang-undangan, asas hukum yang berlaku, dan kesimpulan hukum..."
                  value={formData.legalAnalysis}
                  onChange={(e) => setFormData({ ...formData, legalAnalysis: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#94191C] focus:outline-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan ke Repositori'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
