'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MessageSquare,
  ThumbsUp,
  Award,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Tag,
  ArrowRight,
  ShieldCheck,
  User,
  Scale,
  X,
  BookOpen,
  Sparkles,
  HelpCircle,
  Eye,
  Check,
  LogIn,
  AlertCircle,
  Clock,
  Layers,
  CheckSquare,
  Square,
} from 'lucide-react';
import { LegalWikiLinkParser } from '@/app/components/LegalWikiLink';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

interface Thread {
  id: string;
  title: string;
  content: string;
  category: string;
  type: string;
  canonicalPath?: string;
  pasalLabel?: string;
  tags?: string;
  upvotesCount: number;
  commentsCount: number;
  hasVerifiedComment?: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    role: string;
    institution?: string;
    reputationPoints: number;
    userBadges?: Array<{ badgeName: string; icon?: string }>;
  };
}

const FORUM_CATEGORIES = [
  { id: 'ITE', label: 'Hukum Siber & ITE', desc: 'UU ITE, UU PDP, Transmisi Elektronik, Bukti Digital' },
  { id: 'PIDANA', label: 'Hukum Pidana & KUHP', desc: 'KUHP 1/2023, Unsur Kesengajaan, Tipikor, Delik Materiil' },
  { id: 'PERDATA', label: 'Hukum Perdata & Kontrak', desc: 'Wanprestasi, Perbuatan Melawan Hukum (PMH), Perikatan' },
  { id: 'TATA_NEGARA', label: 'Hukum Tata Negara & MK', desc: 'Pengujian UU, Konstitusionalitas Norma, Sengketa Lembaga' },
  { id: 'KETENAGAKERJAAN', label: 'Ketenagakerjaan & Bisnis', desc: 'Hubungan Industrial, Pemutusan Kerja, Kepatuhan Usaha' },
  { id: 'UMUM', label: 'Filsafat & Doktrin Umum', desc: 'Filsafat Hukum, Asas Legalitas, Teori Keadilan' },
];

export default function ForumPage() {
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  // Ceklis filter kategori (bisa multiple / checklist)
  const [selectedFilterCats, setSelectedFilterCats] = useState<string[]>([]);
  const [sort, setSort] = useState<'latest' | 'top' | 'commented' | 'unanswered'>('latest');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; role: string; email: string } | null>(null);

  // Form State (BPMN 16: Buat Thread Diskusi dengan Kategori Ceklis)
  const [formData, setFormData] = useState({
    title: '',
    categories: ['ITE'] as string[],
    type: 'KASUS',
    pasalLabel: '',
    content: '',
    tags: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Periksa status login pengguna saat pertama dimuat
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

  const fetchThreads = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (selectedFilterCats.length > 0) {
        q.set('categories', selectedFilterCats.join(','));
      }
      q.set('sort', sort);

      const res = await fetch(`${API_BASE}/api/v1/forum/threads?${q.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setThreads(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load threads:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchThreads, 200);
    return () => clearTimeout(timer);
  }, [search, selectedFilterCats, sort]);

  // Handler klik tombol Tambah Diskusi (Wajib Login)
  const handleOpenCreateModal = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsModalOpen(true);
  };

  const handleUpvote = async (threadId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/threads/${threadId}/upvote`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        setThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, upvotesCount: json.upvotesCount } : t))
        );
      }
    } catch (err) {
      console.error('Failed to upvote:', err);
    }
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

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setIsModalOpen(false);
      setIsAuthModalOpen(true);
      return;
    }

    if (formData.categories.length === 0) {
      setSubmitError('Pilih minimal satu kategori hukum melalui ceklis.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: formData.title,
          categories: formData.categories,
          category: formData.categories.join(', '),
          type: formData.type,
          pasalLabel: formData.pasalLabel,
          content: formData.content,
          tags: formData.tags,
        }),
      });

      const json = await res.json();
      if (res.ok) {
        setIsModalOpen(false);
        setFormData({
          title: '',
          categories: ['ITE'],
          type: 'KASUS',
          pasalLabel: '',
          content: '',
          tags: '',
        });
        fetchThreads();
      } else {
        setSubmitError(json.message || 'Gagal menerbitkan diskusi.');
      }
    } catch {
      setSubmitError('Terjadi kesalahan jaringan.');
    } finally {
      setSubmitting(false);
    }
  };

  const insertSnippetToContent = (snippet: string) => {
    setFormData((prev) => ({
      ...prev,
      content: prev.content ? `${prev.content} ${snippet}` : snippet,
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* ── Banner Atas Konsep Stack Overflow ── */}
      <section className="bg-gradient-to-b from-[#861619] via-[#94191C] to-[#6A2225] text-white pt-10 pb-12 px-4 sm:px-6 shadow-xs">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-4xl font-black font-serif tracking-tight text-white">
              Tanya Jawab &amp; Diskusi Kasus Yuridis
            </h1>
            <p className="text-white/80 text-sm sm:text-base mt-2 max-w-2xl leading-relaxed">
              Komunitas tanya jawab hukum ala Stack Overflow. Ajukan pertanyaan fakta perkara,
              rujuk undang-undang dengan format <code className="bg-white/20 px-1 py-0.5 rounded font-mono text-amber-200">[[Nama UU]]</code>,
              dan raih verifikasi kurator dosen untuk argumen terbaik.
            </p>
          </div>

          {currentUser && (
            <div className="shrink-0 flex items-center gap-3">
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl transition-all cursor-pointer hover:scale-102"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Ajukan Pertanyaan Kasus</span>
              </button>
            </div>
          )}
        </div>

        {/* Search Bar Terpadu */}
        <div className="max-w-6xl mx-auto mt-8 relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari pertanyaan kasus, pasal yang diperdebatkan, atau istilah doktrin (contoh: [[UU Tipikor]], Pasal 27A, mens rea)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white text-slate-900 pl-12 pr-4 py-3.5 rounded-2xl shadow-lg border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
      </section>

      {/* ── Filter Kategori Berbasis Ceklis & Stack Overflow Sort Tabs ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-5">
        <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-4 space-y-3.5">
          {/* Header Ceklis Kategori */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#94191C]" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">
                Filter Kategori (Ceklis):
              </span>
              {selectedFilterCats.length > 0 && (
                <span className="text-[11px] font-bold text-[#94191C] bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                  {selectedFilterCats.length} Aktif
                </span>
              )}
            </div>

            {/* Stack Overflow Tabs: Terbaru, Suara Terbanyak, Paling Ramai, Belum Terjawab */}
            <div className="flex items-center gap-1 overflow-x-auto text-xs bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setSort('latest')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                  sort === 'latest' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Terbaru
              </button>
              <button
                onClick={() => setSort('top')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                  sort === 'top' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Suara Terbanyak
              </button>
              <button
                onClick={() => setSort('commented')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                  sort === 'commented' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paling Ramai
              </button>
              <button
                onClick={() => setSort('unanswered')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  sort === 'unanswered' ? 'bg-[#94191C] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Belum Terjawab</span>
              </button>
            </div>
          </div>

          {/* Baris Pilihan Kategori dengan Ceklis Visual (Bukan Dropdown) */}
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

            {FORUM_CATEGORIES.map((cat) => {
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

      {/* ── Main Feed Ala Stack Overflow ── */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Kolom Kiri: Daftar Pertanyaan Kasus (8 Kolom) */}
          <div className="lg:col-span-8 space-y-3">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
                <div className="w-8 h-8 border-4 border-[#94191C] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-medium">Memuat diskusi kasus hukum...</p>
              </div>
            ) : threads.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
                <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">
                  {sort === 'unanswered'
                    ? 'Hebat! Semua pertanyaan kasus telah memiliki tanggapan'
                    : 'Belum ada diskusi untuk kriteria ceklis ini'}
                </h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  {sort === 'unanswered'
                    ? 'Buka dialektika yuridis baru atau jelajahi kategori lain.'
                    : 'Jadilah yang pertama membuka dialektika yuridis atas kasus ini!'}
                </p>
                {currentUser ? (
                  <button
                    onClick={handleOpenCreateModal}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#94191C] text-white rounded-xl text-xs font-bold shadow-xs hover:bg-[#861619] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajukan Pertanyaan Kasus</span>
                  </button>
                ) : (
                  <Link
                    href="/masuk?redirect=/forum"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#94191C] text-white rounded-xl text-xs font-bold shadow-xs hover:bg-[#861619] cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Login untuk Berdiskusi</span>
                  </Link>
                )}
              </div>
            ) : (
              threads.map((thread) => {
                const hasAnswers = thread.commentsCount > 0;
                return (
                  <div
                    key={thread.id}
                    className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#94191C]/50 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-start gap-4 group"
                  >
                    {/* Statistik Kotak Vertikal Stack Overflow */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 sm:w-28 text-right">
                      {/* Suara / Upvotes */}
                      <button
                        onClick={(e) => handleUpvote(thread.id, e)}
                        title="Dukung / Upvote pertanyaan ini"
                        className="text-slate-700 hover:text-[#94191C] text-xs font-medium flex sm:flex-col items-center sm:items-end gap-1 cursor-pointer transition-colors"
                      >
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {thread.upvotesCount}
                        </span>
                        <span className="text-[11px] text-slate-500">suara</span>
                      </button>

                      {/* Jawaban / Answers ala Stack Overflow */}
                      <div
                        className={`text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1 ${
                          thread.hasVerifiedComment
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                            : hasAnswers
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'text-slate-500 border-slate-200 bg-slate-50'
                        }`}
                      >
                        {hasAnswers && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        <span className="font-mono font-bold">{thread.commentsCount}</span>
                        <span>jawaban</span>
                      </div>

                      {thread.hasVerifiedComment && (
                        <span className="text-[10px] font-mono font-bold text-emerald-700 hidden sm:block">
                          ✓ Terverifikasi
                        </span>
                      )}
                    </div>

                    {/* Konten Pertanyaan */}
                    <div className="flex-1 min-w-0">
                      {/* Judul Pertanyaan */}
                      <Link href={`/forum/${thread.id}`} className="block group-hover:text-[#94191C] transition-colors">
                        <h2 className="text-base sm:text-lg font-bold font-serif text-slate-900 leading-snug line-clamp-2">
                          {thread.title}
                        </h2>
                      </Link>

                      {/* Excerpt Konten dengan Parser WikiLink Interaktif */}
                      <div className="text-xs text-slate-600 line-clamp-2 mt-1.5 leading-relaxed">
                        <LegalWikiLinkParser text={thread.content} />
                      </div>

                      {/* Metadata Bawah: Ceklis Kategori & User Card Stack Overflow */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        {/* Tags Kategori & Tipe */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {thread.category.split(',').map((catItem, idx) => (
                            <span
                              key={idx}
                              className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-50 text-[#94191C] border border-red-100"
                            >
                              {catItem.trim()}
                            </span>
                          ))}
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {thread.type}
                          </span>
                          {thread.pasalLabel && (
                            <span className="font-serif italic text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                              {thread.pasalLabel}
                            </span>
                          )}
                        </div>

                        {/* Info Penanya ala Stack Overflow */}
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <div className="w-5 h-5 rounded-full bg-[#94191C] text-white flex items-center justify-center font-bold text-[10px]">
                            {thread.user.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-700">{thread.user.name}</span>
                          <span className="font-mono text-[10px] text-amber-700 font-bold">
                            {thread.user.reputationPoints} Pts
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-[11px]">
                            {new Date(thread.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Kolom Kanan: Sidebar Stack Overflow (4 Kolom) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Kartu Panduan Bertanya ala Stack Overflow */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-3">
                <HelpCircle className="w-4 h-4 text-[#94191C]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                  Panduan Bertanya Berkualitas
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-red-100 text-[#94191C] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <span>Uraikan fakta perkara (duduk perkara) secara objektif dan kronologis.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-red-100 text-[#94191C] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <span>Tautkan undang-undang dengan kurung <code className="bg-slate-100 px-1 py-0.2 rounded font-mono text-[#94191C]">[[Nama UU]]</code>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-red-100 text-[#94191C] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <span>Ceklis satu atau beberapa kategori hukum yang berkaitan langsung.</span>
                </li>
              </ul>
            </div>

            {/* Kartu Fitur WikiLink SIPAKA */}
            <div className="bg-gradient-to-br from-rose-50 to-orange-50/40 rounded-2xl border border-rose-200/80 p-5 shadow-xs">
              <div className="flex items-center gap-2 font-bold mb-2 text-[#94191C] font-serif text-sm">
                <Scale className="w-4 h-4 text-[#94191C]" />
                <span>Format Rujukan Otomatis</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed mb-3">
                Cukup ketikkan <code className="bg-white px-1.5 py-0.5 rounded font-mono font-bold text-[#94191C] border border-rose-200">[[Nama UU]]</code> pada thread atau komentar. Sistem otomatis memunculkan kartu intisari saat kursor diarahkan.
              </p>
              <div className="bg-white rounded-xl p-3 border border-rose-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#94191C]">[[UU Tipikor]]</span>
                  <span className="text-[10px] text-slate-400">UU 31/1999 jo. 20/2001</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#94191C]">[[UU ITE]]</span>
                  <span className="text-[10px] text-slate-400">UU 11/2008 jo. 1/2024</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#94191C]">[[KUHP]]</span>
                  <span className="text-[10px] text-slate-400">UU 1/2023 Nasional</span>
                </div>
              </div>
            </div>

            {/* Kartu Peringkat Reputasi */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-3">
                <Award className="w-4 h-4 text-amber-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                  Sistem Poin Reputasi
                </h4>
              </div>
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span>Buat Diskusi Kasus (Wajib Login)</span>
                  <strong className="text-emerald-600 font-mono font-bold">+5 Pts</strong>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span>Kirim Argumen Yuridis</span>
                  <strong className="text-emerald-600 font-mono font-bold">+2 Pts</strong>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span>Mendapat Upvote Pengguna</span>
                  <strong className="text-emerald-600 font-mono font-bold">+5 Pts</strong>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span>Verifikasi Argumen oleh Dosen</span>
                  <strong className="text-amber-600 font-mono font-bold">+15 Pts</strong>
                </div>
              </div>
            </div>

            {/* Kartu Akses Kilat */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono mb-2">
                Akses Kilat Pustaka SIPAKA
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Link
                  href="/neuron"
                  className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-center font-bold text-slate-800 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#94191C] mb-1" />
                  <span>Graf Obsidian</span>
                </Link>
                <Link
                  href="/katalog"
                  className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-center font-bold text-slate-800 transition-colors"
                >
                  <Scale className="w-4 h-4 text-[#94191C] mb-1" />
                  <span>Katalog Konsolidasi</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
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
              Untuk menambahkan diskusi kasus hukum baru dan mengumpulkan reputasi akademik,
              Anda harus masuk (login) terlebih dahulu menggunakan akun sivitas akademika SIPAKA.
            </p>

            <div className="my-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Terhubung dengan identitas resmi (Mahasiswa / Dosen / Kurator)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Mendapatkan +5 Poin Reputasi Akun setiap membuka diskusi</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Menjaga akuntabilitas dan etika dialektika hukum</span>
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
                href="/masuk?redirect=/forum"
                className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold text-center transition-all shadow-sm cursor-pointer"
              >
                Masuk Sekarang &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL BUAT THREAD DISKUSI (BPMN 16: KATEGORI CEKLIS) ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#94191C] text-white flex items-center justify-center font-bold text-sm">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Mulai Diskusi Kasus Baru</h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">+5 Poin Reputasi Akun</span>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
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
                    Menerbitkan sebagai: <strong>{currentUser.name}</strong> ({currentUser.role})
                  </span>
                </div>
                <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                  Terautentikasi
                </span>
              </div>
            )}

            {submitError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
                {submitError}
              </div>
            )}

            <form onSubmit={handleCreateThread} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Pertanyaan / Kasus Posisi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Kualifikasi Unsur Kesengajaan pada [[Pasal 27A UU ITE]] terkait Kritik Kebijakan Publik..."
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C]"
                />
              </div>

              {/* ── KATEGORI DENGAN CEKLIS (BUKAN PILIHAN DROPDOWN) ── */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Kategori Hukum <span className="text-red-500">*</span> (Ceklis satu atau lebih yang relevan)
                  </label>
                  <span className="text-[11px] font-mono text-[#94191C] font-semibold">
                    {formData.categories.length} terpilih
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FORUM_CATEGORIES.map((cat) => {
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipe Diskusi</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C]"
                  >
                    <option value="KASUS">Studi Kasus Posisi</option>
                    <option value="TANYA_PASAL">Tanya Makna Norma Pasal</option>
                    <option value="ANALISIS">Analisis Doktrin &amp; Asas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Rujukan Pasal Utama (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pasal 27A UU 1/2024 atau UU 31/1999"
                    value={formData.pasalLabel}
                    onChange={(e) => setFormData({ ...formData, pasalLabel: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Duduk Perkara &amp; Pokok Masalah Hukum <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400">Gunakan format [[Nama UU]] untuk tautan otomatis</span>
                </div>

                {/* Toolbar Snippet Sisip Cepat */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2 p-1.5 rounded-lg bg-slate-100 text-xs">
                  <span className="text-slate-400 text-[10px] font-semibold mr-1">Sisip Cepat:</span>
                  {['[[UU Tipikor]]', '[[UU ITE]]', '[[KUHP]]', '[[UUD 1945]]', '[[Pasal 27A UU ITE]]'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => insertSnippetToContent(s)}
                      className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#94191C] border border-slate-200 hover:bg-rose-50 cursor-pointer shadow-2xs"
                    >
                      + {s}
                    </button>
                  ))}
                </div>

                <textarea
                  required
                  rows={5}
                  placeholder="Uraikan fakta kasus posisi, kronologi, serta pertanyaan yuridis yang ingin dipecahkan bersama civitas akademika..."
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C] leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Menerbitkan...' : 'Terbitkan Diskusi (+5 Reputasi)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
