'use client';

import React, { useState, useRef, useEffect } from 'react';
import { X, Sparkles, Send, Loader2, Bot, User } from 'lucide-react';
import { InspectorState, API_BASE } from '../../reader-types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  points?: Array<{ unsur: string; penjelasan: string }>;
  citations?: string[];
  disclaimer?: string;
}

export default function AiAnalysisModal({
  node,
  onClose,
}: {
  node: InspectorState;
  currentUser: { name: string; role: string } | null;
  onClose: () => void;
}) {
  const targetText = node.toText || node.fromText || 'Ketentuan norma hukum positif.';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Halo! Saya Asisten Penjelasan SIPAKA untuk ${node.label}. Tanyakan apa saja tentang makna norma, unsur pasal, atau riwayat perubahannya (penjelasan edukatif, bukan nasihat hukum).`,
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendQuestion = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };

    const recentHistory = messages
      .slice(-4)
      .filter((m) => m.id !== 'welcome')
      .map((m) => `${m.role === 'user' ? 'Pengguna' : 'Asisten'}: ${m.text}`)
      .join('\n');

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const fullQuestion = recentHistory
        ? `Konteks percakapan sebelumnya:\n${recentHistory}\n\nPertanyaan terbaru:\n${q}`
        : q;

      const res = await fetch(`${API_BASE}/api/v1/ai/consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          canonicalPath: node.canonicalPath,
          pasalLabel: node.label,
          content: targetText,
          mode: 'TANYA_BEBAS',
          question: fullQuestion,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const data = json?.data;

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data?.summary || 'Penjelasan pasal tidak tersedia saat ini.',
        points: Array.isArray(data?.unsurDelik) ? data.unsurDelik : [],
        citations: Array.isArray(data?.sitasiResmi) ? data.sitasiResmi : [],
        disclaimer: data?.disclaimer,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Maaf, layanan AI sedang tidak terjangkau. Silakan coba beberapa saat lagi.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    `Jelaskan makna dan tujuan ${node.label}`,
    `Apa saja unsur pokok dalam ${node.label}?`,
    `Apa perubahan penting pada ${node.label}?`,
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full h-[85vh] max-h-[760px] shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <header className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#94191C] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-sans font-bold text-sm text-slate-900 truncate">
                Asisten Penjelasan Pasal · {node.label}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {node.parentLabel || 'Tanya jawab edukatif seputar norma pasal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Konteks Pasal Singkat */}
        <div className="px-5 py-2.5 bg-amber-50/60 border-b border-amber-200/70 text-[11px] text-slate-700 shrink-0">
          <span className="font-mono font-bold uppercase text-amber-900 mr-1.5">Bunyi Pasal:</span>
          <span className="font-serif italic line-clamp-2">{targetText}</span>
        </div>

        {/* Area Chat */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/40 overscroll-contain">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-red-100 text-[#94191C] flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs ${
                  msg.role === 'user'
                    ? 'bg-[#94191C] text-white rounded-br-sm'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm space-y-2.5'
                }`}
              >
                <p className="whitespace-pre-line font-medium">{msg.text}</p>

                {msg.points && msg.points.length > 0 && (
                  <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                    {msg.points.map((pt, i) => (
                      <li key={i} className="text-[11.5px] text-slate-700">
                        <strong className="text-slate-900">{pt.unsur}:</strong> {pt.penjelasan}
                      </li>
                    ))}
                  </ul>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {msg.citations.map((c, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {msg.disclaimer && (
                  <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-100">
                    {msg.disclaimer}
                  </p>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <div className="w-7 h-7 rounded-full bg-red-100 text-[#94191C] flex items-center justify-center shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </div>
              <span className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2 text-slate-500">
                Menyusun penjelasan…
              </span>
            </div>
          )}
        </div>

        {/* Quick Prompts + Input Chat */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-white space-y-2.5 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(qp)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-[#94191C] border border-slate-200 hover:border-red-200 whitespace-nowrap transition-colors cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Tanyakan sesuatu tentang ${node.label}...`}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#94191C] text-xs text-slate-800 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#94191C] hover:bg-[#861619] disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
