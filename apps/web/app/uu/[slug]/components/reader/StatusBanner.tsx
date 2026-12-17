'use client';

import React from 'react';
import Link from 'next/link';
import { InstrumentMeta, InstrumentRelationsData, InstrumentRelationItem } from '../../reader-types';

const lab = (r?: InstrumentRelationItem['source']) => (r ? `${r.type} ${r.number}/${r.year}` : '');

/** Banner status keberlakuan. Setiap pernyataan disertai pelaku + rujukan sumber (kolom sumberKlausa dari relasi resmi). */
export default function StatusBanner({ meta, relations }: { meta: InstrumentMeta | null; relations: InstrumentRelationsData | null }) {
  if (!meta || meta.status === 'BERLAKU' || !relations) return null;
  const inc = relations.incoming ?? [];
  const cabut = inc.filter((r) => r.jenis === 'MENCABUT');
  const ubah = inc.filter((r) => r.jenis === 'MENGUBAH');
  const full = cabut.filter((r) => !/sebagian/i.test(r.sumberKlausa ?? ''));
  const part = cabut.filter((r) => /sebagian/i.test(r.sumberKlausa ?? ''));

  let tone = 'bg-amber-50 border-amber-300 text-amber-950';
  let title = 'Peraturan ini telah diubah';
  let rows: InstrumentRelationItem[] = ubah;
  let verb = 'Diubah oleh';
  if (meta.status === 'DICABUT') { tone = 'bg-rose-50 border-rose-300 text-rose-950'; title = 'Peraturan ini telah dicabut dan tidak berlaku'; rows = full.length ? full : cabut; verb = 'Dicabut oleh'; }
  else if (meta.status === 'TIDAK_BERLAKU_SEBAGIAN') { tone = 'bg-orange-50 border-orange-300 text-orange-950'; title = 'Sebagian ketentuan peraturan ini sudah tidak berlaku'; rows = part.length ? part : cabut; verb = 'Dicabut sebagian oleh'; }
  if (rows.length === 0) return null;

  return (
    <div role="status" className={`mb-4 p-3.5 rounded-xl border text-xs space-y-2 ${tone}`}>
      <div className="font-bold">{title}</div>
      <ul className="space-y-2">
        {rows.slice(0, 4).map((r) => (
          <li key={r.id} className="leading-relaxed">
            <span className="font-semibold">{verb} </span>
            {r.source ? (
              <Link href={`/uu/${r.source.slug}`} className="underline font-bold hover:opacity-80">{lab(r.source)}</Link>
            ) : null}
            {r.source?.shortTitle || r.source?.title ? <span className="opacity-80"> — {(r.source.shortTitle || r.source.title).slice(0, 110)}</span> : null}
            {r.sumberKlausa && (
              <span className="block text-[10.5px] opacity-75 mt-0.5 break-words">Sumber: {r.sumberKlausa}{r.sumberKlausa && r.sumberKlausa.length >= 90 && !/[.)]$/.test(r.sumberKlausa) ? '…' : ''}</span>
            )}
          </li>
        ))}
      </ul>
      {rows.length > 4 && <div className="text-[10.5px] opacity-75">+{rows.length - 4} peraturan lain</div>}
    </div>
  );
}
