'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  ChevronRight, Check, Copy, Sparkles, ExternalLink, Network, ArrowRight,
  Edit3, Trash2, Plus, Lock, Loader2, MessageSquare, Globe, Landmark, BookOpen,
  CheckCircle2, ShieldAlert, FileText, Scale
} from 'lucide-react';
import { ProvisionNode } from '@sipaka/types';
import { InspectorState, InspectorTab, OpsRow, InstrumentRelationsData, InstrumentMeta, API_BASE } from '../../reader-types';
import WordDiff from './WordDiff';
import { CHANGE_STYLE, describeNodeChange, kindOfOperation, partLabel, fullPartLabel, OPERATION_VERB } from '../../change-style';
import CopilotTab from './CopilotTab';
import ImpactRefs, { RisetDalamPengembangan } from './ImpactRefs';
import { LatinTermBadge } from '@/app/components/LatinTermPopup';

export interface InspectorTabsProps {
  inspectorNode: InspectorState;
  inspectorTab: InspectorTab;
  setInspectorTab: (t: InspectorTab) => void;
  handleOpenInspector: (node: ProvisionNode, parentLabel?: string) => void;
  scrollToNode: (path: string) => void;
  operations: OpsRow[];
  relations?: InstrumentRelationsData | null;
  copiedCitation: boolean;
  salinSitasi: (node: { label: string }) => void;
  currentUser: { name: string; role: string } | null;
  setShowLoginPrompt: (v: boolean) => void;
  setShowAiModal: (v: boolean) => void;
  setShowSplitDiffModal?: (v: boolean) => void;
  meta?: InstrumentMeta | null;
}

interface NoteItem {
  id: string;
  canonicalPath: string;
  noteText: string;
  color: string;
  createdAt: string;
}

export default function InspectorTabs(p: InspectorTabsProps) {
  const node = p.inspectorNode;

  // State untuk catatan hukum
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [selectedColor, setSelectedColor] = useState<'amber' | 'rose' | 'emerald' | 'blue'>('amber');
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  // Ambil catatan saat canonicalPath atau currentUser berubah
  useEffect(() => {
    let cancelled = false;
    if (!p.currentUser || !node.canonicalPath) {
      setNotes([]);
      return;
    }
    (async () => {
      setLoadingNotes(true);
      try {
        const res = await fetch(`${API_BASE}/api/v1/notes?canonicalPath=${encodeURIComponent(node.canonicalPath)}`, {
          credentials: 'include',
        });
        if (res.ok && !cancelled) {
          const json = await res.json();
          if (Array.isArray(json?.data)) {
            setNotes(json.data);
          }
        }
      } catch {
        // Abaikan
      } finally {
        if (!cancelled) setLoadingNotes(false);
      }
    })();
    return () => { cancelled = true; };
  }, [node.canonicalPath, p.currentUser]);

  const handleSaveNote = async () => {
    if (!newNoteText.trim() || !p.currentUser) return;
    setSavingNote(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          canonicalPath: node.canonicalPath,
          noteText: newNoteText.trim(),
          color: selectedColor,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          setNotes((prev) => [json.data, ...prev]);
          setNewNoteText('');
        }
      }
    } catch {
      // Abaikan
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/notes/${noteId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
      }
    } catch {
      // Abaikan
    }
  };
  const nodeChange = describeNodeChange(node.canonicalPath, node.ops ?? []);
  const hasChange = nodeChange.direct.length + nodeChange.inner.length > 0;
  const innerOnly = nodeChange.direct.length === 0 && nodeChange.inner.length > 0;
  const innerSorted = [...nodeChange.inner].sort((x, y) => x.targetCanonicalPath.localeCompare(y.targetCanonicalPath, undefined, { numeric: true }) || new Date(x.effectiveFrom).getTime() - new Date(y.effectiveFrom).getTime());

  // Paket perubahan: operasi lain dari peraturan pengubah yang sama (bukan bagian dari node yang sedang dibuka).
  const myOps = [...nodeChange.direct, ...nodeChange.inner];
  const insideNode = (path: string) => path === node.canonicalPath || path.startsWith(node.canonicalPath + '/');
  const packages = Array.from(
    myOps.reduce((acc, op) => {
      const key = `${op.amender}|${op.effectiveFrom}`;
      if (!acc.has(key)) acc.set(key, { key, amender: op.amender, effectiveFrom: op.effectiveFrom, clauses: new Set<string>(), others: [] as OpsRow[] });
      acc.get(key)!.clauses.add(op.sourceReference);
      return acc;
    }, new Map<string, { key: string; amender: string; effectiveFrom: string; clauses: Set<string>; others: OpsRow[] }>()).values()
  ).map((pk) => ({
    ...pk,
    clauses: Array.from(pk.clauses),
    others: p.operations.filter((o) => `${o.amender}|${o.effectiveFrom}` === pk.key && !insideNode(o.targetCanonicalPath)),
  })).filter((pk) => pk.others.length > 0);

  return (
    <>
      {/* Tab 1: Komparasi Teks (Before vs After) */}
      {p.inspectorTab === 'diff' && (
        <div className="space-y-3 pt-1">
          {/* Penjelasan pembanding: versi dipilih dibanding versi sebelumnya */}
          <div className="text-[11.5px] text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-2.5">
            {node.fromYear ? (
              <>
                Membandingkan <strong className="text-slate-900">versi {node.toYear}</strong> dengan{' '}
                <strong className="text-slate-900">versi sebelumnya ({node.fromYear})</strong>.
                {node.diff?.isContentIdentical && !hasChange ? ' Bunyi pasal ini tidak berubah.' : ''}
              </>
            ) : (
              <>Ini <strong className="text-slate-900">naskah awal</strong> (versi tertua), sehingga belum ada versi pembanding.</>
            )}
          </div>

          {node.fromYear && !node.diff?.isContentIdentical && node.diff?.tokens?.length > 0 && (
            <WordDiff tokens={node.diff.tokens} added={node.diff.addedCount} removed={node.diff.removedCount} />
          )}

          {/* Rincian perubahan pada bagian di dalam pasal (ayat/huruf) */}
          {innerSorted.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">
                Rincian perubahan di dalam {node.label} ({innerSorted.length})
              </span>
              {innerSorted.map((op) => {
                const k = CHANGE_STYLE[kindOfOperation(op.operationType)];
                return (
                  <div key={op.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className={`px-3 py-2 flex items-center justify-between gap-2 border-b border-slate-100 ${k.tint}`}>
                      <span className="text-[11px] font-bold text-slate-900">
                        {partLabel(op)} <span className="font-normal text-slate-600">{OPERATION_VERB[op.operationType] ?? ''}</span>
                      </span>
                      <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${k.badge}`}>{k.label}</span>
                    </div>
                    <div className="p-3 space-y-2 text-[11.5px] leading-relaxed">
                      {op.normUnchanged && (
                        <p className="rounded-lg bg-sky-50 border border-sky-200 text-sky-900 px-2.5 py-2">
                          <strong>Bunyi norma tidak berubah.</strong> Yang diubah oleh perubahan ini adalah <strong>Penjelasan</strong>-nya
                          {op.newExplanation ? <>: &ldquo;{op.newExplanation}&rdquo;</> : '.'}
                        </p>
                      )}
                      {!op.normUnchanged && op.previousContent && (
                        <p className="text-slate-600 line-through decoration-rose-400/70"><span className="no-underline font-mono text-[9.5px] uppercase text-rose-600 mr-1">Sebelumnya</span>{op.previousContent}</p>
                      )}
                      {!op.normUnchanged && op.newContent && (
                        <p className="text-slate-900"><span className="font-mono text-[9.5px] uppercase text-emerald-700 mr-1">Sesudah</span>{op.newContent}</p>
                      )}
                      {!op.newContent && op.operationType === 'REPEAL_PROVISION' && (
                        <p className="text-rose-700 italic">Dihapus; tidak ada bunyi pengganti.</p>
                      )}
                      <p className="text-[10.5px] text-slate-500 pt-1 border-t border-slate-100">
                        <span className="font-semibold text-slate-600">Sumber:</span> {op.sourceReference} · {new Date(op.effectiveFrom).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Satu paket perubahan: bagian lain yang diubah oleh peraturan pengubah yang sama */}
          {hasChange && packages.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">
                Satu paket perubahan
              </span>
              {packages.map((pk) => (
                <div key={pk.key} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                  <p className="text-[11.5px] text-slate-700 leading-relaxed">
                    Perubahan ini bagian dari <strong className="text-slate-900">{pk.amender}</strong>
                    {pk.effectiveFrom ? <> (berlaku {new Date(pk.effectiveFrom).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })})</> : null}
                    , yang pada paket yang sama juga mengatur:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {pk.others.map((o) => {
                      const k = CHANGE_STYLE[kindOfOperation(o.operationType)];
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => p.scrollToNode(o.targetCanonicalPath)}
                          title={`${o.sourceReference} — ${k.label}`}
                          className={`text-[10.5px] font-semibold px-2 py-1 rounded-lg border cursor-pointer hover:brightness-95 ${k.badge}`}
                        >
                          {fullPartLabel(o)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500">Sumber: {pk.clauses.join('; ')}</p>
                </div>
              ))}
            </div>
          )}

          {/* Perubahan hanya pada Penjelasan: bunyi norma sama di kedua versi */}
          {nodeChange.penjelasanSaja && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-1.5 text-xs leading-relaxed text-sky-900">
              <p><strong>Bunyi norma sama pada kedua versi.</strong> Perubahan pada bagian ini hanya menyentuh Penjelasan.</p>
              {nodeChange.direct.find((o) => o.newExplanation)?.newExplanation && (
                <p className="font-serif italic">&ldquo;{nodeChange.direct.find((o) => o.newExplanation)?.newExplanation}&rdquo;</p>
              )}
            </div>
          )}

          {/* Teks Sebelum */}
          {!innerOnly && !nodeChange.penjelasanSaja && (<>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-rose-600 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                Sebelumnya{node.fromYear ? ` (${node.fromYear})` : ''}:
              </span>
            </div>
            <p className="text-xs font-serif text-slate-700 italic leading-relaxed pt-1 text-justify">
              {node.fromText || '(Belum diatur pada naskah awal)'}
            </p>
          </div>

          {/* Teks Sesudah */}
          <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-emerald-700 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Versi {node.toYear ?? 'dipilih'}:
              </span>
            </div>
            <p className="text-xs font-sans text-slate-900 font-medium leading-relaxed pt-1 text-justify">
              {node.toText || 'Norma berlaku sesuai naskah dokumen.'}
            </p>
            {node.toText && (
              <div className="pt-1.5 border-t border-emerald-100/80">
                <LatinTermBadge text={node.toText} />
              </div>
            )}
          </div>

          </>)}

          {p.setShowSplitDiffModal && (
            <button
              type="button"
              onClick={() => p.setShowSplitDiffModal?.(true)}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <span>Buka Komparasi Berdampingan (Split-Screen)</span>
            </button>
          )}
        </div>
      )}

      {/* Tab 2: Gabungan Dampak Pasal & Peraturan Terkait */}
      {(p.inspectorTab === 'affected_list' || p.inspectorTab === 'relasi') && (
        <div className="space-y-4 pt-1 max-h-[450px] overflow-y-auto pr-1">
          <ImpactRefs path={node.canonicalPath} label={node.label} />
          <RisetDalamPengembangan />
          {/* Peraturan Terkait / Terdampak (Klik langsung buka UU) */}
          {p.relations && (p.relations.incoming.length > 0 || p.relations.outgoing.length > 0) && (
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">
                Peraturan Terkait ({p.relations.incoming.length + p.relations.outgoing.length})
              </span>
              {p.relations.incoming.map((r) => {
                const src = r.source;
                return (
                  <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                        {r.jenis}
                      </span>
                      {src?.slug && (
                        <Link
                          href={`/uu/${src.slug}`}
                          className="text-[10px] text-[#94191C] hover:underline font-semibold flex items-center gap-0.5"
                        >
                          <span>Buka UU</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                    <h5 className="font-sans font-bold text-xs text-slate-900 leading-tight">
                      {src?.shortTitle || src?.title || 'Instrumen Hukum'}
                    </h5>
                  </div>
                );
              })}
              {p.relations.outgoing.map((r) => {
                const tgt = r.target;
                return (
                  <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200">
                        {r.jenis}
                      </span>
                      {tgt?.slug && (
                        <Link
                          href={`/uu/${tgt.slug}`}
                          className="text-[10px] text-[#94191C] hover:underline font-semibold flex items-center gap-0.5"
                        >
                          <span>Buka UU</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                    <h5 className="font-sans font-bold text-xs text-slate-900 leading-tight">
                      {tgt?.shortTitle || tgt?.title || 'Instrumen Hukum'}
                    </h5>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pasal Terdampak di UU Ini */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500">
              <span>Seluruh perubahan pada UU ini ({p.operations.length})</span>
            </div>

            {p.operations.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px] text-slate-500">
                Tidak ada mutasi pasal tercatat pada versi ini.
              </div>
            ) : (
              <div className="space-y-2">
            {p.operations.map((op) => {
              const isCurrentActive = node.canonicalPath === op.targetCanonicalPath;
              const jenis = op.operationType.replace('_PROVISION', '');
              return (
                <div
                  key={op.id}
                  onClick={() => {
                    p.scrollToNode(op.targetCanonicalPath);
                    p.handleOpenInspector(
                      {
                        canonicalPath: op.targetCanonicalPath,
                        type: 'PASAL',
                        orderIndex: 0,
                        label: op.targetLabel,
                        content: op.newContent ?? '',
                        versionTag: 'AMENDED',
                        children: [],
                      } as ProvisionNode
                    );
                  }}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer group shadow-2xs ${
                    isCurrentActive
                      ? 'bg-red-50/90 border-[#94191C] ring-2 ring-[#94191C]/50'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-bold text-xs text-slate-900 group-hover:text-[#94191C] transition-colors">
                      {op.targetLabel}
                    </span>
                    <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                      op.operationType === 'ADD_PROVISION'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : op.operationType === 'REPEAL_PROVISION'
                          ? 'bg-rose-50 text-rose-800 border-rose-300'
                          : 'bg-amber-50 text-amber-900 border-amber-300'
                    }`}>
                      {jenis}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {(op.previousContent ? '[Lama→] ' + op.previousContent.slice(0, 80) + ' — ' : '') +
                     (op.newContent ? '[Baru→] ' + op.newContent.slice(0, 80) : '')}
                  </p>

                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="truncate max-w-[170px]">{op.amender} · {op.sourceReference}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        p.scrollToNode(op.targetCanonicalPath);
                        p.handleOpenInspector(
                          {
                            canonicalPath: op.targetCanonicalPath,
                            type: 'PASAL',
                            orderIndex: 0,
                            label: op.targetLabel,
                            content: op.newContent ?? '',
                            versionTag: 'AMENDED',
                            children: [],
                          } as ProvisionNode
                        );
                        p.setShowSplitDiffModal?.(true);
                      }}
                      className="text-[#94191C] hover:bg-red-50 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
                      title="Buka perbandingan berdampingan sebelum vs sesudah untuk pasal ini"
                    >
                      <span>Bandingkan</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Internasional & Risalah dinonaktifkan: konten tulis-tangan tanpa sumber terverifikasi. */}

      {/* Tab: Tanya AI (copilot kontekstual) */}
      {p.inspectorTab === 'tanya' && <CopilotTab node={node} meta={p.meta ?? null} />}

      {/* Tab 4: Catatan & Anotasi Pribadi */}
      {p.inspectorTab === 'catatan' && (
        <div className="space-y-3 pt-1">
          {!p.currentUser ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-red-50 text-[#94191C] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-xs">Buku Catatan &amp; Anotasi Pribadi</h4>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Masuk ke akun Anda untuk menulis catatan hukum, anotasi doktrin, atau analisis kasus pada pasal ini secara tersimpan aman di database.
                </p>
              </div>
              <button
                onClick={() => p.setShowLoginPrompt(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Masuk ke Akun
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Form Input Catatan Baru */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <Edit3 className="w-3.5 h-3.5 text-[#94191C]" />
                    <span>Catatan Baru</span>
                  </span>
                  {/* Color Selector */}
                  <div className="flex items-center gap-1">
                    {(['amber', 'rose', 'emerald', 'blue'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                          c === 'amber' ? 'bg-amber-400' :
                          c === 'rose' ? 'bg-rose-500' :
                          c === 'emerald' ? 'bg-emerald-500' : 'bg-blue-500'
                        } ${selectedColor === c ? 'ring-2 ring-slate-800 scale-110' : 'opacity-60 hover:opacity-100'}`}
                        title={`Label ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Tulis pertimbangan yuridis, tafsir putusan MK, atau catatan perkuliahan untuk pasal ini..."
                  className="w-full p-2.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-[#94191C] focus:ring-1 focus:ring-[#94191C] text-slate-800 placeholder:text-slate-400 leading-relaxed"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={savingNote || !newNoteText.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#94191C] hover:bg-[#861619] disabled:bg-slate-300 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                  >
                    {savingNote ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Menyimpan…</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Simpan Catatan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* List Catatan Tersimpan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold">Catatan Tersimpan ({notes.length}):</span>
                  {loadingNotes && <Loader2 className="w-3 h-3 animate-spin text-slate-400" />}
                </div>

                {notes.length === 0 && !loadingNotes ? (
                  <div className="p-3 text-center text-slate-400 text-[11px] bg-white rounded-xl border border-dashed border-slate-200">
                    Belum ada catatan untuk pasal ini. Tulis catatan pertama di atas.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-0.5">
                    {notes.map((n) => {
                      const colorBorder = 
                        n.color === 'rose' ? 'border-l-rose-500 bg-rose-50/20' :
                        n.color === 'emerald' ? 'border-l-emerald-500 bg-emerald-50/20' :
                        n.color === 'blue' ? 'border-l-blue-500 bg-blue-50/20' :
                        'border-l-amber-500 bg-amber-50/20';

                      return (
                        <div
                          key={n.id}
                          className={`p-3 rounded-xl border border-slate-200 border-l-4 ${colorBorder} space-y-1.5 shadow-2xs group`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 font-mono">
                            <span>
                              {new Date(n.createdAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(n.id)}
                              title="Hapus catatan"
                              className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                            {n.noteText}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean Bottom Actions */}
      <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
        <button
          onClick={() => p.salinSitasi(node)}
          className="flex-1 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
        >
          {p.copiedCitation ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-700 font-bold">Tersalin!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>Salin Sitasi</span>
            </>
          )}
        </button>

        <button
          onClick={() => {
            if (!p.currentUser) p.setShowLoginPrompt(true);
            else p.setShowAiModal(true);
          }}
          className="flex-1 py-2 px-3 rounded-xl bg-[#94191C] hover:bg-[#861619] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-red-200" />
          <span>Analisis AI</span>
        </button>
      </div>
    </>
  );
}
