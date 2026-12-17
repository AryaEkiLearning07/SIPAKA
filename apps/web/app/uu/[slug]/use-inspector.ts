'use client';

import React, { useState } from 'react';
import { describeNodeChange } from './change-style';
import { ProvisionNode, ProvisionDiffResult } from '@sipaka/types';
import { API_BASE, InspectorState, InspectorTab, OpsRow, RiwayatVersi } from './reader-types';

/**
 * Hook inspektor norma — seluruh data dari database:
 * operasi amandemen (tabel change_operations) + riwayat bunyi (rekonstruksi titik waktu).
 */
export function useInspector(
  slug: string,
  selectedTimeline: string | null,
  years: string[],
  setActiveNodePath: (path: string) => void,
  operations: OpsRow[]
) {
  const [inspectorNode, setInspectorNode] = useState<InspectorState | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('diff');

  const handleOpenInspector = async (node: ProvisionNode, parentLabel?: string) => {
    if (!selectedTimeline) return;
    setActiveNodePath(node.canonicalPath);

    // Hanya perubahan yang sudah berlaku pada titik waktu yang dipilih (jangan campur dengan perubahan sesudahnya).
    const tahunDipilih = Number(selectedTimeline);
    const relOps = operations.filter((o) => {
      if (!(o.targetCanonicalPath === node.canonicalPath || o.targetCanonicalPath.startsWith(node.canonicalPath + '/'))) return false;
      const tahunOp = o.amenderYear ?? new Date(o.effectiveFrom).getUTCFullYear();
      return !Number.isFinite(tahunDipilih) || tahunOp <= tahunDipilih;
    });
    const hasAmendment =
      relOps.length > 0 || node.isRepealed === true || (node.versionTag ?? '').startsWith('AMEND');

    if (!hasAmendment) {
      setInspectorTab('diff');
      setInspectorNode({
        canonicalPath: node.canonicalPath,
        label: node.label,
        parentLabel,
        status: 'TETAP BERLAKU (NASKAH ASLI)',
        amendedBy: undefined,
        versionTag: node.versionTag,
        isRepealed: false,
        repealBasis: undefined,
        fromText: node.content || 'Norma naskah awal berlaku utuh tanpa amandemen.',
        toText: node.content || 'Norma naskah awal berlaku utuh tanpa amandemen.',
        diff: {
          targetPath: node.canonicalPath,
          sourceVersion: 'ORIGINAL',
          targetVersion: 'CURRENT',
          isContentIdentical: true,
          tokens: [],
          addedCount: 0,
          removedCount: 0,
          unchangedCount: 0,
          similarityRatio: 1.0,
        },
        ops: [],
        loading: false,
      });
      return;
    }

    setInspectorTab('diff');

    const nc = describeNodeChange(node.canonicalPath, relOps);
    const jenis = nc.kind === 'DICABUT' ? 'DICABUT / DIHAPUS' : nc.kind === 'SISIPAN' ? 'SISIPAN BARU' : nc.kind === 'SEBAGIAN' ? 'SEBAGIAN DIUBAH' : 'DIUBAH';
    const amenderNames = [...new Set(relOps.map((o) => o.amender))].join(' jo. ');
    const opLama = relOps.find((o) => o.previousContent);

    setInspectorNode({
      canonicalPath: node.canonicalPath,
      label: node.label,
      parentLabel,
      status: jenis + ' (MEMUAT…)',
      amendedBy: amenderNames,
      versionTag: node.versionTag,
      isRepealed: node.isRepealed,
      repealBasis: node.repealBasis,
      fromText: opLama?.previousContent ?? '…',
      toText: node.content || '…',
      diff: {
        targetPath: node.canonicalPath,
        sourceVersion: '',
        targetVersion: '',
        isContentIdentical: false,
        tokens: [],
        addedCount: 0,
        removedCount: 0,
        unchangedCount: 0,
        similarityRatio: 0,
      } as ProvisionDiffResult,
      ops: relOps,
      loading: true,
    });

    try {
      // Bandingkan dengan versi SEBELUM tahun yang dipilih (2011 -> dari 2008, 2008 -> dari 2000).
      // Versi tertua tidak punya pembanding: tampilkan sebagai naskah awal.
      const sortedYears = [...years].sort();
      const idx = sortedYears.indexOf(selectedTimeline);
      const baseYear = idx > 0 ? sortedYears[idx - 1] : selectedTimeline;
      const [diffRes, histRes] = await Promise.all([
        fetch(
          `${API_BASE}/api/v1/provisions/diff?slug=${slug}&path=${encodeURIComponent(node.canonicalPath)}&fromYear=${baseYear}&toYear=${selectedTimeline}`
        ).catch(() => null),
        fetch(
          `${API_BASE}/api/v1/instruments/${slug}/history?path=${encodeURIComponent(node.canonicalPath)}`
        ).catch(() => null),
      ]);

      const json = diffRes && diffRes.ok ? await diffRes.json() : null;
      const hist = histRes && histRes.ok ? await histRes.json() : { versi: [] };

      setInspectorNode((prev) => {
        if (!prev) return null;
        const baselineMissing = json ? !json.nodeFrom : true;
        const status = prev.status.startsWith('DICABUT') || prev.status.startsWith('SEBAGIAN')
          ? prev.status
          : baselineMissing && relOps.some((o) => o.operationType === 'ADD_PROVISION')
            ? 'SISIPAN BARU'
            : 'DIUBAH';
        return {
          ...prev,
          status,
          amendedBy: amenderNames,
          fromText: json?.textFrom ?? prev.fromText,
          toText: json?.textTo ?? prev.toText,
          diff: json?.diff ?? prev.diff,
          fromYear: idx > 0 ? baseYear : null,
          toYear: selectedTimeline,
          riwayat: (hist?.versi ?? []) as RiwayatVersi[],
          loading: false,
        };
      });
    } catch {
      setInspectorNode((prev) => (prev ? { ...prev, loading: false } : null));
    }
  };

  return { inspectorNode, setInspectorNode, inspectorTab, setInspectorTab, handleOpenInspector };
}
