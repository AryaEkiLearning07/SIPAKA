'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Sparkles, MessageSquare, Gavel, LifeBuoy, Send, FolderPlus, BookmarkCheck, AlertTriangle, RotateCcw, ExternalLink } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

type Mode = 'DISKUSI' | 'ANALISIS' | 'KONSULTASI';

interface Source {
  id: string;
  label: string;
  instrument: string;
  slug: string | null;
  status: string;
  excerpt: string;
  href: string | null;
}
interface Answer {
  jawaban: string;
  poin: { judul: string; isi: string }[];
  sumberDipakai: string[];
  tindakLanjut: string[];
  tingkatKeyakinan: 'TINGGI' | 'SEDANG' | 'RENDAH';
}
interface Msg {
  role: 'user' | 'assistant';
  text: string;
  answer?: Answer;
  sources?: Source[];
  provider?: string;
  error?: boolean;
}

const MODES: { id: Mode; label: string; icon: React.ReactNode; desc: string; placeholder: string; starters: string[] }[] = [
  {
    id: 'DISKUSI',
    label: 'Diskusi',
    icon: <MessageSquare className="w-4 h-4" />,
    desc: 'Berdiskusi tentang makna pasal, asas, dan perubahan norma.',
    placeholder: 'Contoh: Apa beda delik aduan dan delik biasa pada UU ITE?',
    starters: ['Jelaskan Pasal 27A UU ITE dan unsur-unsurnya', 'Apa tujuan pencabutan UU lama oleh UU Tipikor?', 'Bagaimana asas lex posterior bekerja pada amandemen?'],
  },
  {
    id: 'ANALISIS',
    label: 'Analisis Kasus',
    icon: <Gavel className="w-4 h-4" />,
    desc: 'Bedah kasus: isu hukum, unsur pasal, pro-kontra, kesimpulan sementara.',
    placeholder: 'Uraikan fakta kasus selengkap mungkin (siapa, apa, kapan, di mana, akibatnya).',
    starters: ['Seorang jurnalis warga mengunggah dugaan pencemaran limbah perusahaan dan dilaporkan atas dasar pencemaran nama baik. Analisis unsur Pasal 27A UU ITE.'],
  },
  {
    id: 'KONSULTASI',
    label: 'Konsultasi',
    icon: <LifeBuoy className="w-4 h-4" />,
    desc: 'Penjelasan sederhana untuk masalah hukum pribadi: hak, jalur, dan langkah umum.',
    placeholder: 'Ceritakan masalah Anda dengan bahasa sehari-hari.',
    starters: ['Data pribadi saya dipakai pinjol ilegal untuk menagih teman-teman saya. Apa yang bisa saya lakukan?'],
  },
];

/** Render ringan: **tebal** dan penanda [S#] menjadi chip yang bisa diklik. */
function renderText(text: string, sources: Source[] | undefined, onCite: (id: string) => void) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[S\d+\])/g);
  return parts.map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    const m = p.match(/^\[(S\d+)\]$/);
    if (m && sources?.some((s) => s.id === m[1])) {
      return (
        <button
          key={i}
          type="button"
          onClick={() => onCite(m[1])}
          className="inline-flex items-center align-baseline mx-0.5 px-1.5 rounded bg-red-50 text-[#94191C] border border-red-200 font-mono text-[10px] font-bold hover:bg-red-100 cursor-pointer"
        >
          {m[1]}
        </button>
      );
    }
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

export default function AsistenAiPage() {
  const [mode, setMode] = useState<Mode>('DISKUSI');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSource, setActiveSource] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<number, 'saving' | 'done' | 'login'>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const modeDef = MODES.find((m) => m.id === mode)!;

  // Dari halaman /cari: ?q= langsung dijalankan sebagai pesan pertama.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current) return;
    const q0 = new URLSearchParams(window.location.search).get('q');
    if (q0 && q0.trim()) { autoRan.current = true; void send(q0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && m.sources);
  const panelSources = lastAssistant?.sources ?? [];

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const history = messages.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    setActiveSource(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mode, message: q, history }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((prev) => [...prev, { role: 'assistant', text: json.message || `Terjadi kesalahan (HTTP ${res.status}).`, error: true }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: json.answer.jawaban, answer: json.answer, sources: json.sources, provider: json.provider },
        ]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Layanan tidak terjangkau. Periksa koneksi lalu coba lagi.', error: true }]);
    } finally {
      setLoading(false);
    }
  }

  async function saveToRepo(index: number) {
    const m = messages[index];
    if (!m?.answer) return;
    const question = [...messages.slice(0, index)].reverse().find((x) => x.role === 'user')?.text ?? '';
    setSaved((s) => ({ ...s, [index]: 'saving' }));
    try {
      const res = await fetch(`${API_BASE}/api/v1/ai/save-to-repository`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: `Telaah AI: ${question.slice(0, 80)}`,
          category: mode === 'ANALISIS' ? 'STUDI_KASUS' : 'ANALISIS_DOKTRIN',
          caseFact: question,
          analysisData: m.answer,
        }),
      });
      setSaved((s) => ({ ...s, [index]: res.status === 401 ? 'login' : res.ok ? 'done' : undefined! }));
    } catch {
      setSaved((s) => ({ ...s, [index]: undefined! }));
    }
  }

  function focusSource(id: string) {
    setActiveSource(id);
    document.getElementById(`src-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <section className="bg-gradient-to-b from-[#861619] to-[#6A2225] text-white pt-8 pb-14 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-amber-300 text-xs font-mono font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> ASISTEN HUKUM SIPAKA
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-serif">Diskusi, Analisis &amp; Konsultasi Kasus</h1>
          <p className="text-white/80 text-sm mt-2 max-w-2xl">
            Setiap jawaban bersumber dari pasal di basis data SIPAKA dan menyertakan sitasi yang bisa diklik. Bila basis data belum memuat norma, asisten akan mengatakannya.
          </p>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Chat */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-[560px]">
          <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                  mode === m.id ? 'bg-[#94191C] text-white border-[#94191C]' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {m.icon} {m.label}
              </button>
            ))}
            {messages.length > 0 && (
              <button
                onClick={() => { setMessages([]); setSaved({}); }}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Percakapan baru
              </button>
            )}
          </div>
          <p className="px-4 pt-2 text-[11px] text-slate-500">{modeDef.desc}</p>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[62vh]">
            {messages.length === 0 && (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-slate-700 mb-3">Mulai dengan salah satu contoh:</p>
                <div className="flex flex-col gap-2 max-w-xl mx-auto">
                  {modeDef.starters.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="text-left text-xs p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#94191C] hover:bg-red-50/40 cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#94191C] text-white text-sm px-4 py-2.5 whitespace-pre-wrap">{m.text}</div>
                </div>
              ) : (
                <div key={i} className="flex">
                  <div className={`max-w-[92%] rounded-2xl rounded-tl-sm border text-sm px-4 py-3 space-y-3 ${m.error ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="leading-relaxed whitespace-pre-wrap">{renderText(m.text, m.sources, focusSource)}</div>

                    {m.answer?.poin?.length ? (
                      <ul className="space-y-2">
                        {m.answer.poin.map((p, k) => (
                          <li key={k} className="bg-white border border-slate-200 rounded-xl p-3 text-xs">
                            <strong className="block text-slate-900 mb-0.5">{p.judul}</strong>
                            <span className="leading-relaxed">{renderText(p.isi, m.sources, focusSource)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {m.answer?.tindakLanjut?.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {m.answer.tindakLanjut.map((t, k) => (
                          <button key={k} onClick={() => send(t)} className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:border-[#94191C] cursor-pointer text-left">
                            {t}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {m.answer && (
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                        <span
                          className={`px-2 py-0.5 rounded border font-bold ${
                            m.answer.tingkatKeyakinan === 'TINGGI'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : m.answer.tingkatKeyakinan === 'SEDANG'
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'bg-red-50 text-red-800 border-red-300'
                          }`}
                        >
                          Keyakinan: {m.answer.tingkatKeyakinan}
                        </span>
                        {m.provider === 'fallback' && <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">AI tidak tersedia</span>}
                        {m.provider === 'gemini' && (
                          <button
                            onClick={() => saveToRepo(i)}
                            disabled={saved[i] === 'saving' || saved[i] === 'done'}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold border border-amber-500 cursor-pointer disabled:opacity-60"
                          >
                            {saved[i] === 'done' ? <BookmarkCheck className="w-3 h-3" /> : <FolderPlus className="w-3 h-3" />}
                            {saved[i] === 'done' ? 'Tersimpan' : saved[i] === 'saving' ? 'Menyimpan…' : 'Simpan ke Repositori'}
                          </button>
                        )}
                        {saved[i] === 'login' && (
                          <Link href="/masuk" className="text-[#94191C] underline font-bold">
                            Masuk dulu untuk menyimpan
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <div className="w-4 h-4 border-2 border-[#94191C] border-t-transparent rounded-full animate-spin" />
                Mencari pasal relevan dan menyusun jawaban…
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="p-3 border-t border-slate-100 flex items-end gap-2"
          >
            <textarea
              rows={mode === 'ANALISIS' || mode === 'KONSULTASI' ? 3 : 2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
              }}
              placeholder={modeDef.placeholder}
              maxLength={4000}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#94191C] resize-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Kirim"
              className="h-11 w-11 shrink-0 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Panel sumber */}
        <aside className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Sumber dari basis data</h2>
            {panelSources.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Pasal yang dipakai untuk menjawab akan muncul di sini. Klik penanda <code className="font-mono">[S1]</code> pada jawaban untuk menyorotnya.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[60vh] overflow-y-auto">
                {panelSources.map((s) => (
                  <li
                    id={`src-${s.id}`}
                    key={s.id}
                    className={`rounded-xl border p-3 text-xs transition-colors ${activeSource === s.id ? 'border-[#94191C] bg-red-50/50' : 'border-slate-200 bg-slate-50'}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono font-bold text-[#94191C]">{s.id}</span>
                      <span className="text-[10px] font-mono px-1.5 rounded bg-white border border-slate-200">{s.status}</span>
                    </div>
                    <div className="font-bold text-slate-900">{s.label}</div>
                    {s.instrument && <div className="text-slate-500 mb-1">{s.instrument}</div>}
                    <p className="text-slate-700 leading-relaxed line-clamp-5">{s.excerpt}</p>
                    {s.href && (
                      <Link href={s.href} target="_blank" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#94191C] hover:underline">
                        Buka di naskah <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Informasi AI bersifat edukatif, bukan nasihat hukum. Verifikasi pasal pada naskah resmi, dan temui advokat atau LBH untuk perkara nyata.
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
}
