import { Suspense } from 'react';
import CariClient from './CariClient';

export const metadata = { title: 'Pencarian — SIPAKA' };

export default function CariPage() {
  return (
    <Suspense fallback={<div className="flex-1 bg-slate-50" />}>
      <CariClient />
    </Suspense>
  );
}
