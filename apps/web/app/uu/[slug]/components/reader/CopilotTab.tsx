'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Send, Sparkles, RotateCcw } from 'lucide-react';
import { InspectorState, InstrumentMeta, API_BASE } from '../../reader-types';

interface Source {
  id: string;
  label: string;
  instrument: string;
  excerpt: string;
  href: string | null;
}
interface Msg {
  role: 'user' | 'assistant';
  text: string;
  sources?: Source[];
  followUps?: string[];
  confidence?: string;
  error?: boolean;
}

function renderText(text: string, sources: Source[] | undefined) {
  return text.split(/(\*\*[^*]+\*\*|\[S\d+\])/g).map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    const m = p.match(/^\[(S\d+)\]$/);
    if (m) {
      const s = sources?.find((x) => x.id === m[1]);
      if (s) {
        const chip = (
          <span title={`${s.instrument} ${s.label}`} className="mx-0.5 px-1 rounded bg-red-50 text-[#94191C] border border-red-200 font-mono text-[9px] font-bold align-baseline">
            {m[1]}
          </span>
        );
        return s.href ? <Link key={i} href={s.href}>{chip}</Link> : <React.Fragment key={i}>{chip}</React.Fragment>;
      }
      return null;
    }
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

/** Copilot kontekstual: hanya membahas pasal/versi yang sedang dibuka di reader. */
export default function CopilotTab({
  node,
  meta,
}: {
  node: InspectorState;
  meta: InstrumentMeta | null;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Percakapan di-reset saat pasal atau versi yang dibuka berganti, agar konteks selalu sesuai.
  useEffect(() => {
    setMessages([]);
  }, [node.canonicalPath, node.toYear]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const changed = !!node.fromYear && !node.diff?.isContentIdentical;
  const starters = [
    `Jelaskan ${node.label} dengan bahasa sederhana`,
    ...(changed ? [`Apa yang berubah dari versi ${node.fromYear} ke ${node.toYear}, dan apa dampaknya?`] : []),
    `Apa saja unsur penting dalam ${node.label}?`,
    `Beri saya satu pertanyaan latihan tentang ${node.label}`,
  ];

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const history = messages.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    setMessages((p) => [...p, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mode: 'COPILOT',
          message: q,
          history,
          canonicalPath: node.canonicalPath,
          pasalLabel: node.label,
          konteks: {
            instrumentTitle: meta?.title,
            versionYear: node.toYear ?? undefined,
            previousYear: node.fromYear ?? null,
            previousText: changed ? node.fromText : undefined,
            currentText: node.toText,
            status: node.status,
            amendedBy: node.amendedBy,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((p) => [...p, { role: 'assistant', text: json.message || `Terjadi kesalahan (HTTP ${res.status}).`, error: true }]);
      } else {
        setMessages((p) => [
          ...p,
          {
            role: 'assistant',
            text: json.answer.jawaban,
            sources: json.sources,
            followUps: json.answer.tindakLanjut,
            confidence: json.answer.tingkatKeyakinan,
            error: json.provider === 'fallback',
          },
        ]);
      }
    } catch {
      setMessages((p) => [...p, { role: 'assistant', text: 'Layanan tidak terjangkau. Coba lagi sebentar lagi.', error: true }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>
            Konteks: <strong className="text-slate-900">{node.label}</strong>
            {node.toYear ? ` · versi ${node.toYear}` : ''}
          </span>
        </div>
        {messages.length > 0 && (
          <button onClick={() => setMessages([])} className="text-[10.5px] text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer">
            <RotateCcw className="w-3 h-3" /> Ulang
          </button>
        )}
      </div>

      {messages.length === 0 && (
        <div className="space-y-1.5">
          {starters.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="w-full text-left text-[11.5px] p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#94191C] hover:bg-red-50/40 cursor-pointer leading-snug"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2.5">
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-[#94191C] text-white text-[12px] px-3 py-2 whitespace-pre-wrap">{m.text}</div>
            </div>
          ) : (
            <div key={i} className={`rounded-2xl rounded-tl-sm border text-[12px] px-3 py-2.5 space-y-2 ${m.error ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
              <div className="leading-relaxed whitespace-pre-wrap">{renderText(m.text, m.sources)}</div>
              {m.followUps && m.followUps.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {m.followUps.map((f, k) => (
                    <button key={k} onClick={() => send(f)} className="text-[10.5px] px-2 py-0.5 rounded-full bg-white border border-slate-300 hover:border-[#94191C] text-left cursor-pointer">
                      {f}
                    </button>
                  ))}
                </div>
              )}
              {m.confidence && !m.error && <div className="text-[9.5px] font-mono text-slate-400">Keyakinan: {m.confidence}</div>}
            </div>
          )
        )}
        {loading && (
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <div className="w-3.5 h-3.5 border-2 border-[#94191C] border-t-transparent rounded-full animate-spin" />
            Membaca pasal dan menyusun jawaban…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-1.5 sticky bottom-0 bg-white pt-1">
        <textarea
          rows={2}
          value={input}
          maxLength={1500}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={`Tanya tentang ${node.label}…`}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[12px] focus:outline-none focus:ring-2 focus:ring-[#94191C] resize-none"
        />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Kirim" className="h-9 w-9 shrink-0 rounded-xl bg-[#94191C] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer">
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
      <p className="text-[10px] text-slate-400 leading-snug">Penjelasan edukatif berdasarkan naskah SIPAKA, bukan nasihat hukum.</p>
    </div>
  );
}
