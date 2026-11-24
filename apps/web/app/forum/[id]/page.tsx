'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  MessageSquare,
  ThumbsUp,
  ShieldCheck,
  CheckCircle2,
  Scale,
  User,
  ArrowLeft,
  Share2,
  Check,
  Award,
  ChevronUp,
  Bookmark,
  Flag,
  BookOpen,
  ExternalLink,
  Sparkles,
  Clock,
  Eye,
  HelpCircle,
  AlertCircle,
  Tag,
  GraduationCap,
  LogIn,
} from 'lucide-react';
import { LatinTermBadge } from '@/app/components/LatinTermPopup';
import {
  LegalWikiLinkParser,
  extractWikiLinks,
  resolveLawMetadata,
} from '@/app/components/LegalWikiLink';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

interface Comment {
  id: string;
  content: string;
  upvotesCount: number;
  hasUpvoted?: boolean;
  isVerified: boolean;
  verifiedBy?: string;
  verificationNote?: string;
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

interface ThreadDetail {
  id: string;
  title: string;
  content: string;
  category: string;
  type: string;
  pasalLabel?: string;
  canonicalPath?: string;
  tags?: string;
  upvotesCount: number;
  hasUpvoted?: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    role: string;
    institution?: string;
    bio?: string;
    reputationPoints: number;
    userBadges?: Array<{ badgeName: string; icon?: string }>;
  };
  comments: Comment[];
}

export default function ThreadDetailPage() {
  const { id } = useParams() as { id: string };
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; role: string; name: string } | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Verifikasi Modal (BPMN 20: Verifikasi Argumen)
  const [verifyingCommentId, setVerifyingCommentId] = useState<string | null>(null);
  const [verificationNote, setVerificationNote] = useState('');

  // Moderasi / Lapor Modal (BPMN 21: Moderasi Konten)
  const [reportingItem, setReportingItem] = useState<{ id: string; title: string; type: 'THREAD' | 'COMMENT' } | null>(null);
  const [reportReason, setReportReason] = useState('Pelanggaran Etika & Kode Etik Akademik');
  const [reportNote, setReportNote] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const fetchThread = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/threads/${id}`, { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        setThread(json.data);
      }
    } catch (err) {
      console.error('Failed to load thread:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThread();
    fetch(`${API_BASE}/api/v1/auth/me`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setCurrentUser(data.user);
      })
      .catch(() => {});
  }, [id]);

  const handleThreadUpvote = async () => {
    if (!thread) return;
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/threads/${thread.id}/upvote`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        setThread({
          ...thread,
          upvotesCount: json.upvotesCount,
          hasUpvoted: json.upvoted,
        });
      }
    } catch (err) {
      console.error('Failed to upvote thread:', err);
    }
  };

  const handleCommentUpvote = async (commentId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/comments/${commentId}/upvote`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        setThread((prev) =>
          prev
            ? {
                ...prev,
                comments: prev.comments.map((c) =>
                  c.id === commentId ? { ...c, upvotesCount: json.upvotesCount, hasUpvoted: json.upvoted } : c
                ),
              }
            : null
        );
      }
    } catch (err) {
      console.error('Failed to upvote comment:', err);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!newComment.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/threads/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content: newComment }),
      });

      if (res.ok) {
        setNewComment('');
        fetchThread();
      }
    } catch (err) {
      console.error('Failed to submit comment:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyComment = async (commentId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/forum/comments/${commentId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ verificationNote }),
      });

      if (res.ok) {
        setVerifyingCommentId(null);
        setVerificationNote('');
        fetchThread();
      }
    } catch (err) {
      console.error('Failed to verify comment:', err);
    }
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReportSuccess(true);
    setTimeout(() => {
      setReportSuccess(false);
      setReportingItem(null);
      setReportNote('');
    }, 1800);
  };

  // Sisipkan rujukan [[UU]] ke dalam komentar
  const insertQuickReference = (snippet: string) => {
    setNewComment((prev) => (prev ? `${prev} ${snippet}` : snippet));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-500 gap-3">
        <div className="w-8 h-8 border-4 border-[#94191C] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold">Memuat dialektika hukum...</p>
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="min-h-screen bg-slate-50 p-8 text-center">
        <h2 className="text-lg font-bold text-slate-800">Thread tidak ditemukan</h2>
        <Link href="/forum" className="text-xs text-[#94191C] font-semibold underline mt-2 block">
          Kembali ke Forum
        </Link>
      </div>
    );
  }

  // Kumpulkan seluruh rujukan WikiLink yang terdeteksi di pertanyaan + komentar
  const allReferencedLaws = Array.from(
    new Set([
      ...extractWikiLinks(thread.content),
      ...(thread.pasalLabel ? [thread.pasalLabel] : []),
      ...thread.comments.flatMap((c) => extractWikiLinks(c.content)),
    ])
  );

  const isDosenOrKurator =
    currentUser?.role === 'DOSEN' || currentUser?.role === 'KURATOR' || currentUser?.role === 'ADMIN';

  const hasVerifiedAnswer = thread.comments.some((c) => c.isVerified);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* ── Subheader Navigasi Atas ── */}
      <div className="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link
            href="/forum"
            className="inline-flex items-center gap-2 text-slate-600 hover:text-[#94191C] text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Indeks Tanya Jawab</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tautan Disalin' : 'Bagikan'}</span>
            </button>
            <Link
              href="/forum"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <span>Tanya Kasus Baru</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Header Pertanyaan Utama (Stack Overflow Title Bar) ── */}
      <section className="bg-white border-b border-slate-200 pt-6 pb-5 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center gap-2 mb-2 text-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-50 text-[#94191C] border border-red-100">
              {thread.category}
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              {thread.type}
            </span>
            {hasVerifiedAnswer && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Terverifikasi Dosen
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold font-serif text-slate-900 leading-snug">
            {thread.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-500 font-medium">
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Ditanyakan {new Date(thread.createdAt).toLocaleDateString('id-ID')}</span>
            </div>
            <div className="flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
              <span>{thread.comments.length} Argumen Yuridis</span>
            </div>
            <div className="flex items-center gap-1">
              <ThumbsUp className="w-3.5 h-3.5 text-slate-400" />
              <span>{thread.upvotesCount} Dukungan</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Layout 2 Kolom Stack Overflow ── */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* ════ KOLOM KIRI / UTAMA (8 Kolom) ════ */}
          <div className="lg:col-span-8 space-y-8">
            {/* ── KOTAK PERTANYAAN (QUESTION BOX) ── */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex items-start gap-4 sm:gap-6">
              {/* Kolom Voting Vertikal Stack Overflow */}
              <div className="flex flex-col items-center shrink-0">
                <button
                  onClick={handleThreadUpvote}
                  title="Dukung pertanyaan ini (berguna dan terformulasi baik)"
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                    thread.hasUpvoted
                      ? 'bg-[#94191C] text-white border-[#861619] shadow-xs scale-105'
                      : 'bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-[#94191C] border-slate-200'
                  }`}
                >
                  <ChevronUp className="w-6 h-6 stroke-[2.5]" />
                </button>

                <span className="font-mono text-base font-extrabold text-slate-900 my-1">
                  {thread.upvotesCount}
                </span>

                <button
                  onClick={() => setBookmarked(!bookmarked)}
                  title="Simpan ke penanda kasus pribadi"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    bookmarked ? 'text-amber-500' : 'text-slate-300 hover:text-slate-600'
                  }`}
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>

                <button
                  onClick={() =>
                    setReportingItem({
                      id: thread.id,
                      title: thread.title,
                      type: 'THREAD',
                    })
                  }
                  title="Laporkan konten ini (BPMN 21)"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 transition-colors cursor-pointer mt-1"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Isi Konten Pertanyaan */}
              <div className="flex-1 min-w-0">
                {/* Rujukan Pasal Terkait Jika Ada */}
                {thread.pasalLabel && (
                  <div className="mb-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
                    <div className="flex items-center gap-2 min-w-0">
                      <Scale className="w-4 h-4 text-amber-700 shrink-0" />
                      <span className="font-serif italic font-semibold truncate">
                        Fokus Kajian: {thread.pasalLabel}
                      </span>
                    </div>
                    <Link
                      href={`/katalog?q=${encodeURIComponent(thread.pasalLabel)}`}
                      className="font-mono text-[11px] font-bold text-[#94191C] hover:underline shrink-0"
                    >
                      Konsolidasi &rarr;
                    </Link>
                  </div>
                )}

                {/* Teks Duduk Perkara dengan Parser WikiLink Otomatis [[...]] */}
                <div className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-line font-sans">
                  <LegalWikiLinkParser text={thread.content} />
                </div>

                {/* Deteksi Istilah Latin Doktrin Hukum (BPMN 17) */}
                <div className="mt-4">
                  <LatinTermBadge text={thread.content} />
                </div>

                {/* Tags Kategori */}
                <div className="flex flex-wrap items-center gap-1.5 mt-5">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center gap-1">
                    <Tag className="w-3 h-3" /> Tags:
                  </span>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">
                    #{thread.category.toLowerCase()}
                  </span>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">
                    #{thread.type.toLowerCase()}
                  </span>
                  {allReferencedLaws.slice(0, 3).map((law, idx) => (
                    <span
                      key={idx}
                      className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-red-50 text-[#94191C] border border-red-100"
                    >
                      #{law.replace(/\s+/g, '-').toLowerCase()}
                    </span>
                  ))}
                </div>

                {/* User Card Pembuat Pertanyaan (Kanan Bawah Stack Overflow) */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#94191C] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                      {thread.user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">{thread.user.name}</span>
                        {thread.user.role === 'DOSEN' && (
                          <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1 py-0.2 rounded">
                            Dosen
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 block">
                        {thread.user.institution || 'Fakultas Hukum'} ·{' '}
                        <strong className="text-amber-700 font-mono font-bold">
                          {thread.user.reputationPoints} Pts
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── BAGIAN ARGUMEN YURIDIS / ANSWERS ── */}
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <h3 className="text-lg font-bold font-serif text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#94191C]" />
                  <span>{thread.comments.length} Argumen Yuridis &amp; Jawaban</span>
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  Disortir menurut verifikasi kurator &amp; upvotes
                </span>
              </div>

              {thread.comments.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                  <Sparkles className="w-10 h-10 text-amber-500/60 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-slate-800">Belum ada tanggapan hukum</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Jadilah yang pertama memberikan argumentasi hukum berdasarkan norma dan ratio decidendi!
                  </p>
                </div>
              ) : (
                thread.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className={`rounded-2xl border p-5 sm:p-6 transition-all shadow-xs flex items-start gap-4 sm:gap-6 ${
                      comment.isVerified
                        ? 'bg-emerald-50/30 border-emerald-300 shadow-sm'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {/* Voting Samping untuk Komentar / Answer */}
                    <div className="flex flex-col items-center shrink-0">
                      <button
                        onClick={() => handleCommentUpvote(comment.id)}
                        title="Beri upvote pada argumen ini"
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                          comment.hasUpvoted
                            ? 'bg-[#94191C] text-white border-[#861619] shadow-xs'
                            : 'bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-[#94191C] border-slate-200'
                        }`}
                      >
                        <ChevronUp className="w-5 h-5 stroke-[2.5]" />
                      </button>

                      <span className="font-mono text-sm font-extrabold text-slate-900 my-1">
                        {comment.upvotesCount}
                      </span>

                      {/* Lencana Terverifikasi Dosen (Accepted Answer Icon) */}
                      {comment.isVerified && (
                        <div
                          title="Argumen telah diverifikasi dan disetujui Dosen/Kurator (BPMN 20)"
                          className="mt-1 w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs"
                        >
                          <Check className="w-5 h-5 stroke-[3]" />
                        </div>
                      )}

                      <button
                        onClick={() =>
                          setReportingItem({
                            id: comment.id,
                            title: `Komentar oleh ${comment.user.name}`,
                            type: 'COMMENT',
                          })
                        }
                        title="Laporkan tanggapan ini"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 transition-colors cursor-pointer mt-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Isi Jawaban / Argumen */}
                    <div className="flex-1 min-w-0">
                      {/* Banner Verifikasi Resmi Dosen / Kurator */}
                      {comment.isVerified && (
                        <div className="mb-4 p-3.5 rounded-xl bg-emerald-100/70 border border-emerald-300 text-xs text-emerald-950">
                          <div className="flex items-center gap-1.5 font-bold mb-1 text-emerald-900">
                            <ShieldCheck className="w-4 h-4 text-emerald-700" />
                            <span>Argumen Terverifikasi oleh {comment.verifiedBy || 'Dosen Kurator'}</span>
                          </div>
                          {comment.verificationNote && (
                            <p className="leading-relaxed text-emerald-900/90 italic font-serif">
                              &ldquo;{comment.verificationNote}&rdquo;
                            </p>
                          )}
                        </div>
                      )}

                      {/* Teks Komentar dengan Parser WikiLink [[...]] */}
                      <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line font-sans">
                        <LegalWikiLinkParser text={comment.content} />
                      </div>

                      {/* Deteksi Istilah Latin dalam Komentar */}
                      <div className="mt-3">
                        <LatinTermBadge text={comment.content} />
                      </div>

                      {/* Footer Komentar: Aksi Verifikasi & User Card */}
                      <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          {isDosenOrKurator && !comment.isVerified && (
                            <button
                              onClick={() => setVerifyingCommentId(comment.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer hover:scale-102"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verifikasi Argumen (+15 Reputasi)</span>
                            </button>
                          )}
                        </div>

                        {/* User Card Penjawab */}
                        <div className="flex items-center gap-2.5 bg-slate-50/80 px-3 py-1.5 rounded-xl border border-slate-100">
                          <div className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold">
                            {comment.user.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="text-left">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900">{comment.user.name}</span>
                              {comment.user.role === 'DOSEN' && (
                                <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1 py-0.2 rounded">
                                  Dosen
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              {comment.user.reputationPoints} Pts ·{' '}
                              {new Date(comment.createdAt).toLocaleDateString('id-ID')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ── FORMULIR KIRIM JAWABAN (YOUR ANSWER ALA STACK OVERFLOW) ── */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-base font-bold font-serif text-slate-900">
                  Tuliskan Argumentasi Yuridis Anda
                </h4>
                <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                  +2 Poin Reputasi
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Sampaikan analisis berbasis norma perundang-undangan, asas hukum, atau putusan pengadilan.
                Gunakan kurung ganda <code className="bg-slate-100 px-1 py-0.5 rounded text-[#94191C] font-bold font-mono">[[Nama UU]]</code>{' '}
                untuk memunculkan kartu intisari otomatis saat di-hover.
              </p>

              {!currentUser ? (
                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-red-50/40 border border-dashed border-red-200 text-center">
                  <div className="w-10 h-10 rounded-2xl bg-red-100 text-[#94191C] flex items-center justify-center mx-auto mb-3">
                    <LogIn className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <h5 className="text-sm font-bold text-slate-900">Masuk untuk Menyampaikan Argumen</h5>
                  <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                    Untuk menjaga integritas diskursus hukum dan mendapatkan akumulasi +2 poin reputasi akademik,
                    Anda harus masuk menggunakan akun sivitas terlebih dahulu.
                  </p>
                  <div className="mt-4">
                    <Link
                      href={`/masuk?redirect=/forum/${id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    >
                      <span>Masuk Sekarang &rarr;</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* Info Penjawab Aktif */}
                  <div className="mb-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-[#94191C] text-white flex items-center justify-center font-bold text-[10px]">
                        {currentUser.name.charAt(0).toUpperCase()}
                      </div>
                      <span>
                        Menjawab sebagai: <strong>{currentUser.name}</strong> ({currentUser.role})
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-emerald-700 font-bold">Aktif</span>
                  </div>

                  {/* Toolbar Pintasan Sisipkan Rujukan WikiLink */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-3 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <span className="text-slate-400 text-[11px] font-semibold flex items-center gap-1 mr-1">
                      <Scale className="w-3.5 h-3.5 text-[#94191C]" />
                      Sisipkan Cepat:
                    </span>
                    {[
                      '[[UU Tipikor]]',
                      '[[UU ITE]]',
                      '[[KUHP]]',
                      '[[UUD 1945]]',
                      '[[Pasal 27A UU ITE]]',
                      '[[Pasal 2 UU Tipikor]]',
                    ].map((snippet) => (
                      <button
                        key={snippet}
                        type="button"
                        onClick={() => insertQuickReference(snippet)}
                        className="font-mono text-[10px] font-bold px-2 py-1 rounded bg-white hover:bg-rose-50 text-[#861619] border border-slate-200 hover:border-rose-300 transition-all cursor-pointer shadow-2xs"
                      >
                        + {snippet}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSubmitComment} className="space-y-4">
                    <textarea
                      required
                      rows={6}
                      placeholder="Tuliskan telaah hukum terstruktur Anda... Contoh: Menurut hemat saya berdasar [[UU Tipikor]] dan putusan MK, unsur melawan hukum harus dimaknai secara materiil..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C] leading-relaxed"
                    />

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Mendukung format Markdown, WikiLink <code className="text-slate-600 font-mono">[[UU]]</code>, dan deteksi glosarium Latin.
                      </span>
                      <button
                        type="submit"
                        disabled={submitting || !newComment.trim()}
                        className="px-6 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        {submitting ? 'Mengirim...' : 'Kirim Argumentasi (+2 Reputasi)'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>

          {/* ════ KOLOM KANAN / SIDEBAR (4 Kolom) ════ */}
          <div className="lg:col-span-4 space-y-6">
            {/* 1. KARTU REGULASI YANG DIRUJUK PADA DISKUSI INI (WIKILINK AGGREGATOR) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-3">
                <BookOpen className="w-4 h-4 text-[#94191C]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                  Regulasi yang Dirujuk ({allReferencedLaws.length})
                </h4>
              </div>

              {allReferencedLaws.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Belum ada rujukan undang-undang tertulis. Gunakan format [[Nama UU]] untuk menautkan.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {allReferencedLaws.map((lawName, idx) => {
                    const meta = resolveLawMetadata(lawName);
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50/80 hover:bg-rose-50/50 border border-slate-200/80 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="text-xs font-bold text-slate-900 font-serif line-clamp-1">
                            {meta.shortTitle}
                          </h5>
                          <span
                            className={`font-mono text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border shrink-0 ${
                              meta.status === 'BERLAKU'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {meta.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {meta.summary}
                        </p>
                        <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                          <Link
                            href={meta.destinationUrl}
                            className="text-[#94191C] hover:underline font-semibold flex items-center gap-1"
                          >
                            <span>Teks Konsolidasi</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                          {meta.graphUrl && (
                            <Link
                              href={meta.graphUrl}
                              className="text-slate-500 hover:text-slate-900 font-mono text-[10px]"
                            >
                              Peta Silsilah
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. PANDUAN PENULISAN WIKILINK & ARGUMEN HUKUM */}
            <div className="bg-gradient-to-br from-amber-50 to-orange-50/40 rounded-2xl border border-amber-200/80 p-5 shadow-xs text-xs text-amber-950">
              <div className="flex items-center gap-2 font-bold mb-2 text-amber-900 font-serif">
                <HelpCircle className="w-4 h-4 text-amber-700" />
                <span>Format Pintar Rujukan Hukum</span>
              </div>
              <p className="leading-relaxed text-amber-900/90 mb-3">
                Setiap penyebutan undang-undang dengan tanda <code className="bg-white/80 px-1 py-0.5 rounded font-mono font-bold text-[#94191C]">[[...]]</code> akan otomatis diubah menjadi <strong>kartu interaktif</strong> yang menyajikan status keberlakuan dan intisari pasal saat di-hover.
              </p>
              <div className="bg-white/70 rounded-xl p-2.5 border border-amber-200 text-[11px] font-mono text-slate-700 space-y-1">
                <div>Contoh: <span className="text-[#94191C]">[[UU Tipikor]]</span></div>
                <div>Contoh: <span className="text-[#94191C]">[[UU ITE]]</span></div>
                <div>Contoh: <span className="text-[#94191C]">[[Pasal 27A UU ITE]]</span></div>
              </div>
            </div>

            {/* 3. STANDAR TATA TERTIB VERIFIKASI DOSEN (BPMN 20) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs text-xs">
              <div className="flex items-center gap-2 font-bold mb-2 text-slate-900 font-serif">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Standar Verifikasi Kurator</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Argumen yang memperoleh lencana hijau terverifikasi telah ditelaah oleh Dosen Fakultas Hukum dan memenuhi standar penafsiran yuridis (gramatikal, historis, dan teleologis).
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* ── MODAL VERIFIKASI DOSEN (BPMN 20) ── */}
      {verifyingCommentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">Verifikasi Argumen Hukum</h3>
            </div>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Sebagai Dosen/Kurator, Anda memvalidasi bahwa argumen ini sahih secara metodologi hukum. Penulis akan
              menerima <strong>+15 Poin Reputasi</strong>.
            </p>

            <label className="block text-xs font-bold text-slate-700 mb-1">
              Catatan Peninjauan / Dasar Yuridis (Opsional)
            </label>
            <textarea
              rows={3}
              placeholder="Contoh: Argumen selaras dengan yurisprudensi Mahkamah Agung No... dan asas Ultimum Remedium."
              value={verificationNote}
              onChange={(e) => setVerificationNote(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-4 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setVerifyingCommentId(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => handleVerifyComment(verifyingCommentId)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
              >
                Sematkan Lencana Verifikasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL MODERASI / LAPOR KONTEN (BPMN 21) ── */}
      {reportingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-2 mb-2 text-red-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-base font-bold text-slate-900">Laporkan Konten ke Moderator</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Laporan akan diteruskan ke tim pengelola akademik untuk ditinjau sesuai BPMN 21 (Moderasi Konten).
            </p>

            {reportSuccess ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center text-xs text-emerald-800 font-semibold">
                Laporan berhasil dikirim dan akan segera ditindaklanjuti. Terima kasih atas partisipasi Anda menjaga etika platform!
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Alasan Pelaporan
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C]"
                  >
                    <option value="Pelanggaran Etika & Kode Etik Akademik">
                      Pelanggaran Etika &amp; Kode Etik Akademik
                    </option>
                    <option value="Informasi Palsu / Misleading Hukum">
                      Informasi Palsu / Misleading Hukum
                    </option>
                    <option value="Pelecehan / Ujaran Kebencian / SARA">
                      Pelecehan / Ujaran Kebencian / SARA
                    </option>
                    <option value="Spam / Promosi Komersial Tidak Relevan">
                      Spam / Promosi Komersial Tidak Relevan
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Jelaskan secara singkat bagian konten yang melanggar..."
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#94191C]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportingItem(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
                  >
                    Kirim Laporan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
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
              Untuk melakukan interaksi (upvote, bookmark, atau mengajukan pertanyaan kasus baru),
              Anda harus masuk (login) terlebih dahulu menggunakan akun sivitas akademika SIPAKA.
            </p>

            <div className="my-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Terhubung dengan reputasi akun terverifikasi</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Dukungan upvote akuntabel dan tercatat di profil</span>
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
                href={`/masuk?redirect=/forum/${id}`}
                className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold text-center transition-all shadow-sm cursor-pointer"
              >
                Masuk Sekarang &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
