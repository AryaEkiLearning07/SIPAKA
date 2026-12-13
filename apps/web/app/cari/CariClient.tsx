'use client';

import React, { useEffect, useRef, useState } from 'react';
import { classifyQuery } from '../utils/query-intent';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Sparkles, ArrowRight, AlertTriangle, MessageSquare, FileText, Scale, Loader2 } from 'lucide-react';
import { CHANGE_STYLE } from '../uu/[slug]/change-style';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

interface Source { id: string; label: string; instrument: string; slug: string | null; canonicalPath: string; status: string; excerpt: string; href: string | null }
interface Answer { jawaban: string; poin: { judul: string; isi: string }[]; sumberDipakai: string[]; tindakLanjut: string[]; tingkatKeyakinan: 'TINGGI' | 'SEDANG' | 'RENDAH' }
interface AiResult { answer: Answer; sources: Source[]; provider: 'gemini' | 'fallback'; disclaimer?: string }
interface Inst { slug: string | null; type: string; number: number; year: number; title: string; shortTitle?: string | null; status: string; amendingInstruments?: unknown[] }
interface ProvHit { canonicalPath: string; label: string; content: string; instrumentSlug?: string; instrumentTitle?: string; instrumentShortTitle?: string; instrumentType?: string; instrumentNumber?: number; instrumentYear?: number }

function renderText(text: string, sources: Source[], onCite: (id: string) => void) {
  return text.split(/(\*\*[^*]+\*\*|\[S\d+\])/g).map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    const m = p.match(/^\[(S\d+)\]$/);
    if (m && sources.some((s) => s.id === m[1])) {
      return (
        <button key={i} type="button" onClick={() => onCite(m[1])}
          className="inline-flex align-baseline mx-0.5 px-1.5 rounded bg-red-50 text-[#94191C] border border-red-200 font-mono text-[10px] font-bold hover:bg-red-100 cursor-pointer">
          {m[1]}
        </button>
      );
    }
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

const snippet = (text: string, q: string, len = 230) => {
  const t = text.replace(/\s+/g, ' ');
  const w = q.toLowerCase().split(/\s+/).find((x) => x.length > 2 && t.toLowerCase().includes(x));
  const at = w ? Math.max(0, t.toLowerCase().indexOf(w) - 60) : 0;
  return (at > 0 ? '…' : '') + t.slice(at, at + len) + (at + len < t.length ? '…' : '');
};

export default function CariClient() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = (sp.get('q') ?? '').trim();
  const modeParam = sp.get('mode');
  const intent = classifyQuery(q, modeParam);
  const askAi = intent === 'ASK';
  const [input, setInput] = useState(q);
  const [ai, setAi] = useState<AiResult | null>(null);
  const [aiState, setAiState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [aiMsg, setAiMsg] = useState('');
  const [insts, setInsts] = useState<Inst[]>([]);
  const [hits, setHits] = useState<ProvHit[]>([]);
  const [loadingRef, setLoadingRef] = useState(false);
  const [showPoin, setShowPoin] = useState(false);
  const refsRef = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => { setInput(q); }, [q]);

  useEffect(() => {
    if (!q) return;
    let off = false;
    setAi(null); setAiState(askAi ? 'loading' : 'idle'); setAiMsg(''); setInsts([]); setHits([]); setLoadingRef(true);

    if (askAi) fetch(`${API_BASE}/api/v1/ai/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ mode: modeParam === 'ai' ? 'ANALISIS' : 'DISKUSI', message: q }),
    })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`); return j; })
      .then((j) => { if (!off) { setAi({ answer: j.answer, sources: j.sources ?? [], provider: j.provider, disclaimer: j.disclaimer }); setAiState('idle'); } })
      .catch((e) => { if (!off) { setAiState('error'); setAiMsg(e.message || 'Jawaban AI tidak tersedia.'); } });

    // Daftar peraturan muncul lebih dulu; pencarian isi pasal (lebih lambat) menyusul tanpa menahan tampilan.
    fetch(`${API_BASE}/api/v1/instruments?q=${encodeURIComponent(q)}&limit=8`).then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] }))
      .then((a) => { if (!off) setInsts(a.data ?? []); });
    fetch(`${API_BASE}/api/v1/search/provisions?q=${encodeURIComponent(q)}&limit=10`).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] }))
      .then((b) => { if (!off) { setHits(b.results ?? []); setLoadingRef(false); } });

    return () => { off = true; };
  }, [q, askAi, modeParam]);

  const submit = (e: React.FormEvent) => { e.preventDefault(); const v = input.trim(); if (v) router.push(`/cari?q=${encodeURIComponent(v)}${modeParam ? `&mode=${modeParam}` : ''}`); };
  const cite = (id: string) => {
    setFlash(id);
    document.getElementById(`ref-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setFlash(null), 2200);
  };
  const statusBadge = (s: string) => {
    const k = s === 'DICABUT' ? 'DICABUT' : s === 'DIUBAH' || s === 'TIDAK_BERLAKU_SEBAGIAN' ? 'DIUBAH' : 'UTUH';
    const label = s === 'BERLAKU' ? 'Berlaku' : s === 'DIUBAH' ? 'Telah diubah' : s === 'DICABUT' ? 'Dicabut' : s === 'TIDAK_BERLAKU_SEBAGIAN' ? 'Dicabut sebagian' : s;
    return <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${CHANGE_STYLE[k].badge}`}>{label}</span>;
  };

  return (
    <div className="flex-1 bg-slate-50 font-sans text-slate-800">
      {/* Kotak cari tetap di atas, seperti halaman hasil mesin pencari */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <form onSubmit={submit} className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tanyakan atau cari: pasal, UU, kasus, istilah hukum…"
              className="w-full h-11 pl-10 pr-3 rounded-full border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#94191C]/30 focus:border-[#94191C]" />
          </div>
          <button type="submit" className="h-11 px-5 rounded-full bg-[#94191C] text-white text-sm font-bold hover:bg-[#7d1417] cursor-pointer">Cari</button>
        </form>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-5 space-y-6">
        {!q && (
          <div className="text-center py-16 text-slate-500 text-sm">Ketik pertanyaan atau kata kunci untuk memulai.</div>
        )}

        {q && (
          <>
            {/* 1. JAWABAN AI — hanya untuk pertanyaan/kasus; pencarian peraturan langsung ke daftar */}
            {askAi ? (
            <>
            <section className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 bg-gradient-to-r from-red-50/70 to-white">
                <Sparkles className="w-4 h-4 text-[#94191C]" />
                <span className="text-xs font-extrabold tracking-wide text-slate-900">Jawaban SIPAKA AI</span>
                {ai && (
                  <span className={`ml-auto text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full border ${ai.provider === 'gemini' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                    {ai.provider === 'gemini' ? 'AI aktif' : 'Tanpa AI · kutipan pasal saja'}
                  </span>
                )}
              </div>
              <div className="p-4 sm:p-5">
                {aiState === 'loading' && (
                  <div className="space-y-2.5 animate-pulse" aria-busy="true">
                    <div className="h-3.5 rounded bg-slate-200 w-11/12" /><div className="h-3.5 rounded bg-slate-200 w-full" /><div className="h-3.5 rounded bg-slate-200 w-4/5" /><div className="h-3.5 rounded bg-slate-200 w-2/3" />
                  </div>
                )}
                {aiState === 'error' && (
                  <div className="flex gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{aiMsg} Referensi dari basis data tetap ditampilkan di bawah.</span>
                  </div>
                )}
                {ai && (
                  <div className="space-y-3 text-[14.5px] leading-relaxed text-slate-800">
                    <p className="whitespace-pre-wrap">{renderText(ai.answer.jawaban, ai.sources, cite)}</p>
                    {ai.answer.poin?.length > 0 && (
                      <>
                        <button type="button" onClick={() => setShowPoin((v) => !v)} aria-expanded={showPoin}
                          className="text-xs font-bold text-[#94191C] hover:underline cursor-pointer">
                          {showPoin ? 'Sembunyikan uraian' : `Lihat uraian (${ai.answer.poin.length} poin)`}
                        </button>
                        {showPoin && (
                          <ul className="space-y-2">
                            {ai.answer.poin.map((p, i) => (
                              <li key={i} className="flex gap-2.5">
                                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#94191C] shrink-0" />
                                <span><strong className="text-slate-900">{p.judul}.</strong> {renderText(p.isi, ai.sources, cite)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                    <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500">Tingkat keyakinan: <strong className="text-slate-700">{ai.answer.tingkatKeyakinan}</strong> · berdasarkan {ai.sources.length} sumber di basis data</span>
                      <Link href={`/asisten-ai?q=${encodeURIComponent(q)}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#94191C] hover:underline">
                        <MessageSquare className="w-3.5 h-3.5" /> Lanjutkan percakapan <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                    <p className="text-[10.5px] text-slate-400 leading-snug">{ai.disclaimer || 'Informasi AI bersifat edukatif, bukan nasihat hukum. Verifikasi pada naskah resmi.'}</p>
                  </div>
                )}
              </div>
            </section>
            </>
            ) : (
              <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl border border-slate-200 bg-white px-4 py-3">
                <span className="text-[13px] text-slate-600">Mencari peraturan tertentu. Butuh penjelasan atau analisis kasus?</span>
                <Link href={`/cari?q=${encodeURIComponent(q)}&mode=ai`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#94191C] hover:underline">
                  <Sparkles className="w-3.5 h-3.5" /> Tanya AI tentang ini <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* 2. REFERENSI */}
            <section ref={refsRef} className="space-y-3">
              <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Scale className="w-3.5 h-3.5" /> {askAi ? 'Referensi' : 'Hasil pencarian'}
              </h2>

              {ai && ai.sources.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[10.5px] text-slate-500">Dikutip oleh jawaban di atas</div>
                  {ai.sources.map((s) => (
                    <div key={s.id} id={`ref-${s.id}`} className={`rounded-xl bg-white border p-3.5 transition-all ${flash === s.id ? 'border-[#94191C] ring-2 ring-[#94191C]/20' : 'border-slate-200'}`}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-[#94191C] border border-red-200">{s.id}</span>
                        <span className="text-sm font-bold text-slate-900">{s.label}</span>
                        <span className="text-xs text-slate-500">{s.instrument}</span>
                        {s.status && <span className="ml-auto">{statusBadge(s.status)}</span>}
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600 line-clamp-3">{snippet(s.excerpt, q, 260)}</p>
                      {s.href && <Link href={s.href} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#94191C] hover:underline">Buka di naskah <ArrowRight className="w-3 h-3" /></Link>}
                    </div>
                  ))}
                </div>
              )}

              {loadingRef && <div className="flex items-center gap-2 text-xs text-slate-400"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Mencari di basis data…</div>}

              {insts.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10.5px] text-slate-500 pt-1">Peraturan yang cocok</div>
                  {insts.map((i) => (
                    <Link key={i.slug ?? `${i.type}${i.number}${i.year}`} href={i.slug ? `/uu/${i.slug}` : '/katalog'}
                      className="block rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs p-3.5 transition-all">
                      <div className="flex items-center gap-2 flex-wrap">
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px] font-mono font-bold text-slate-500">{i.type} {i.number}/{i.year}</span>
                        {statusBadge(i.status)}
                        {(i.amendingInstruments?.length ?? 0) > 0 && <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 font-mono font-bold">{i.amendingInstruments!.length}× diubah</span>}
                      </div>
                      <div className="mt-1 text-[15px] font-bold text-[#1a4fa0] leading-snug">{i.shortTitle ? `${i.shortTitle} — ` : ''}{i.title}</div>
                    </Link>
                  ))}
                </div>
              )}

              {hits.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10.5px] text-slate-500 pt-1">Pasal yang memuat kata kunci</div>
                  {hits.map((h, i) => (
                    <Link key={`${h.canonicalPath}-${i}`} href={h.instrumentSlug ? `/uu/${h.instrumentSlug}#node-${h.canonicalPath}` : '/katalog'}
                      className="block rounded-xl bg-white border border-slate-200 hover:border-slate-300 p-3.5 transition-all">
                      <div className="text-xs"><span className="font-bold text-slate-900">{h.label}</span> <span className="text-slate-500">· {h.instrumentShortTitle || h.instrumentTitle}</span></div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{snippet(h.content, q)}</p>
                    </Link>
                  ))}
                </div>
              )}

              {!loadingRef && insts.length === 0 && hits.length === 0 && (!ai || ai.sources.length === 0) && (
                <div className="rounded-xl bg-white border border-slate-200 p-5 text-sm text-slate-500">
                  Belum ada referensi di basis data untuk “{q}”. Coba kata kunci lain atau <Link href="/katalog" className="text-[#94191C] font-semibold hover:underline">telusuri katalog</Link>.
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
