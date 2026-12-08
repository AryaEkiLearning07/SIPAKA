'use client';

import React from 'react';
import Link from 'next/link';
import {
  Scale, X, FileText, ExternalLink, ArrowRight, Printer, Columns2,
  Bookmark, BookmarkCheck, MessageSquare
} from 'lucide-react';
import { ProvisionNode } from '@sipaka/types';
import { InspectorState, InspectorTab, OpsRow, InstrumentRelationsData, InstrumentMeta, API_BASE } from '../../reader-types';
import InspectorTabs from './InspectorTabs';

interface InspectorPanelProps {
  inspectorNode: InspectorState;
  setInspectorNode: React.Dispatch<React.SetStateAction<InspectorState | null>>;
  setActiveNodePath: (path: string) => void;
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
  setShowSplitDiffModal: (v: boolean) => void;
  meta?: InstrumentMeta | null;
}

/** Strip status ringkas atas node (taksonomi UU 12/2011). */
function StatusBadge({ ops }: { ops: OpsRow[] }) {
  if (!ops || ops.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
        Utuh / Berlaku
      </span>
    );
  }
  const dicabut = ops.some((o) => o.operationType === 'REPEAL_PROVISION');
  const disisipkan = ops.some((o) => o.operationType === 'ADD_PROVISION') && !dicabut;
  if (dicabut) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
        🔴 Dicabut / Dihapus
      </span>
    );
  }
  if (disisipkan) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
        🟢 Sisipan Baru
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
      🟡 Diubah
    </span>
  );
}

export default function InspectorPanel(p: InspectorPanelProps) {
  const node = p.inspectorNode;
  const ops = node.ops ?? [];
  const sortedOps = [...ops].sort(
    (a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime()
  );
  const opUtama = sortedOps[0];
  const amenderSlug = opUtama?.amenderSlug ?? null;

  const [isBookmarked, setIsBookmarked] = React.useState<boolean>(false);
  const [bookmarkLoading, setBookmarkLoading] = React.useState<boolean>(false);

  // Cek status bookmark saat node berganti
  React.useEffect(() => {
    let cancelled = false;
    if (!p.currentUser || !node.canonicalPath) {
      setIsBookmarked(false);
      return;
    }
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/bookmarks?canonicalPath=${encodeURIComponent(node.canonicalPath)}`, {
          credentials: 'include',
        });
        if (res.ok && !cancelled) {
          const json = await res.json();
          setIsBookmarked(Array.isArray(json?.data) && json.data.length > 0);
        }
      } catch {
        // Abaikan
      }
    })();
    return () => { cancelled = true; };
  }, [node.canonicalPath, p.currentUser]);

  const handleToggleBookmark = async () => {
    if (!p.currentUser) {
      p.setShowLoginPrompt(true);
      return;
    }
    setBookmarkLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          canonicalPath: node.canonicalPath,
          label: node.label,
          instrumentSlug: node.canonicalPath.split('/')[0] || 'general',
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setIsBookmarked(json.action === 'CREATED');
      }
    } catch {
      // Abaikan
    } finally {
      setBookmarkLoading(false);
    }
  };

  return (
    <aside className="fixed inset-0 z-40 w-full md:static md:w-84 lg:w-96 md:z-10 bg-white border-l border-slate-200/80 flex flex-col shrink-0 overflow-hidden shadow-xl animate-in slide-in-from-right duration-200">
      {/* Header Atas Panel */}
      <div className="h-12 px-4 border-b border-slate-200/70 flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#94191C]" />
          <span className="font-sans font-bold text-xs uppercase tracking-wider text-slate-900">
            Detail Pasal
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              p.setInspectorNode(null);
              p.setActiveNodePath('');
            }}
            className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer"
            title="Tutup Panel Inspeksi"
          >
            <X className="w-3.5 h-3.5" />
            <span>Tutup</span>
          </button>
          <button
            onClick={() => window.print()}
            title="Cetak Naskah Dokumen"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Isi Panel Scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
        <div className="space-y-3.5 animate-in fade-in duration-150">
          {/* 1. Identitas & Status Ringkas + Tombol Markah */}
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-sans font-extrabold text-base text-slate-900 leading-snug">
                  {node.label}
                </h3>
                <StatusBadge ops={ops} />
              </div>
              {node.parentLabel && (
                <p className="text-[11px] text-slate-500 font-medium">{node.parentLabel}</p>
              )}
            </div>

            {/* Tombol Simpan Markah Buku (Bookmark) */}
            <button
              onClick={handleToggleBookmark}
              disabled={bookmarkLoading}
              title={isBookmarked ? 'Hapus dari Markah Buku' : 'Simpan ke Markah Buku Pribadi'}
              className={`px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                isBookmarked
                  ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-2xs'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-500 hover:text-slate-900'
              }`}
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                  <span className="text-[11px] font-bold text-amber-900">Ditandai</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[11px] font-semibold text-slate-600">Tandai</span>
                </>
              )}
            </button>
          </div>

          {/* 2. Asal-Usul Perubahan (ringkas & dapat diklik) */}
          {opUtama && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-500 block">
                    Diubah Oleh
                  </span>
                  <h5 className="font-sans font-bold text-xs text-slate-900 leading-snug mt-0.5">
                    {opUtama.amender}
                  </h5>
                </div>
                <span className="text-[10px] font-mono font-semibold text-slate-600 shrink-0">
                  {new Date(opUtama.effectiveFrom).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <div className="space-y-1.5 pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
                <div><span className="text-slate-400">Klausul:</span> {opUtama.sourceReference}</div>
                {(opUtama.amenderLnNumber || opUtama.amenderTlnNumber) && (
                  <div className="font-mono text-[10.5px]">
                    <span className="text-slate-400 font-sans">Lembaran Negara:</span>{' '}
                    {opUtama.amenderLnNumber ? `LN ${opUtama.amenderYear ?? ''} No. ${opUtama.amenderLnNumber}` : ''}
                    {opUtama.amenderTlnNumber ? `, TLN No. ${opUtama.amenderTlnNumber}` : ''}
                  </div>
                )}
                <div><span className="text-slate-400">Disahkan oleh:</span> Presiden RI &amp; DPR RI</div>
                {amenderSlug && (
                  <div className="pt-0.5">
                    <Link
                      href={`/uu/${amenderSlug}`}
                      className="text-[11px] font-bold text-[#94191C] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Buka UU Pengubah ({opUtama.amender})</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Tab Switcher (3 Tab Utama Clean) */}
          <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-medium">
            <button
              onClick={() => p.setInspectorTab('diff')}
              className={`py-1.5 px-1.5 rounded-lg text-center transition-all cursor-pointer ${
                p.inspectorTab === 'diff'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Perbandingan
            </button>
            <button
              onClick={() => p.setInspectorTab('affected_list')}
              className={`py-1.5 px-1.5 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                p.inspectorTab === 'affected_list' || p.inspectorTab === 'relasi'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Dampak</span>
              {(p.operations.length + (p.relations?.incoming.length ?? 0) + (p.relations?.outgoing.length ?? 0)) > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-100 text-[#94191C] text-[9px] font-bold">
                  {p.operations.length + (p.relations?.incoming.length ?? 0) + (p.relations?.outgoing.length ?? 0)}
                </span>
              )}
            </button>
            <button
              onClick={() => p.setInspectorTab('tanya')}
              className={`py-1.5 px-1.5 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                p.inspectorTab === 'tanya'
                  ? 'bg-white text-[#94191C] font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Tanya AI</span>
            </button>
            <button
              onClick={() => p.setInspectorTab('catatan')}
              className={`py-1.5 px-1.5 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                p.inspectorTab === 'catatan'
                  ? 'bg-white text-[#94191C] font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-3 h-3" />
              <span>Catatan Saya</span>
            </button>
          </div>

          {/* Isi Tab */}
          <InspectorTabs
            inspectorNode={node}
            inspectorTab={p.inspectorTab}
            setInspectorTab={p.setInspectorTab}
            handleOpenInspector={p.handleOpenInspector}
            scrollToNode={p.scrollToNode}
            operations={p.operations}
            relations={p.relations}
            copiedCitation={p.copiedCitation}
            salinSitasi={p.salinSitasi}
            currentUser={p.currentUser}
            setShowLoginPrompt={p.setShowLoginPrompt}
            setShowAiModal={p.setShowAiModal}
            setShowSplitDiffModal={p.setShowSplitDiffModal}
            meta={p.meta}
          />
        </div>
      </div>
    </aside>
  );
}
