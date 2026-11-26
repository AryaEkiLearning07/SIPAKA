'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, Loader2 } from 'lucide-react';
import ObsidianLegalGraph from '../components/ObsidianLegalGraph';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function NeuronContent() {
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get('id') || 'ite';

  const [selectedSlug] = useState<string>(initialSlug);
  const [isLoading, setIsLoading] = useState(true);
  const [apiDown, setApiDown] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/instruments`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (!cancelled) setApiDown(false);
      } catch {
        if (!cancelled) setApiDown(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const initialFamily =
    selectedSlug.includes('1-2023') || selectedSlug.includes('kuhp')
      ? 'kuhp'
      : selectedSlug.includes('ite') ||
        selectedSlug.includes('19-2016') ||
        selectedSlug.includes('1-2024') ||
        selectedSlug.includes('27-2022')
      ? 'ite'
      : 'tipikor';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-800">
      {apiDown && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-[11px] font-semibold px-4 py-2 text-center flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          API tidak terjangkau — pastikan server berjalan dan database sudah di-seed.
        </div>
      )}

      <main className="flex-1 w-full flex flex-col">
        {isLoading ? (
          <div className="flex items-center justify-center h-64 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat peta peraturan…</span>
          </div>
        ) : (
          <ObsidianLegalGraph
            initialFamily={initialFamily}
            focusSlug={selectedSlug}
            fullHeight
            backHref={searchParams.get('id') ? `/uu/${selectedSlug}` : '/katalog'}
          />
        )}
      </main>
    </div>
  );
}

export default function LegalNeuronPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-xs">
          Memuat peta peraturan...
        </div>
      }
    >
      <NeuronContent />
    </Suspense>
  );
}
