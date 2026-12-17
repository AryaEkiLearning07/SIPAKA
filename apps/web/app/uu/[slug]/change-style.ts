import type { OpsRow } from './reader-types';

/**
 * STANDAR WARNA & ISTILAH PERUBAHAN SIPAKA (satu-satunya sumber kebenaran).
 * Dipakai oleh naskah, sidebar kanan, legenda, dan halaman lain.
 *
 *  Hijau  = Sisipan baru   (pasal/ayat ditambahkan: "disisipkan", "ditambahkan")
 *  Kuning = Diubah         (bunyi diganti: "diubah sehingga berbunyi")
 *  Merah  = Dicabut        (dihapus: "dihapus", "dicabut dan dinyatakan tidak berlaku")
 *  Ungu   = Putusan MK     (norma berubah karena putusan pengadilan, teks tidak berubah)
 *  Abu    = Utuh           (belum pernah diubah sejak naskah awal)
 */
export type ChangeKind = 'SISIPAN' | 'DIUBAH' | 'DICABUT' | 'MK' | 'SEBAGIAN' | 'UTUH';

export interface ChangeStyle {
  label: string;
  /** Penjelasan singkat untuk legenda. */
  hint: string;
  dot: string;
  badge: string;
  bar: string;
  tint: string;
}

export const CHANGE_STYLE: Record<ChangeKind, ChangeStyle> = {
  SISIPAN: {
    label: 'Sisipan baru',
    hint: 'Ditambahkan oleh UU pengubah',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    bar: 'border-emerald-500',
    tint: 'bg-emerald-50/60',
  },
  DIUBAH: {
    label: 'Diubah',
    hint: 'Bunyi diganti oleh UU pengubah',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    bar: 'border-amber-500',
    tint: 'bg-amber-50/60',
  },
  DICABUT: {
    label: 'Dicabut / dihapus',
    hint: 'Tidak berlaku lagi',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    bar: 'border-rose-500',
    tint: 'bg-rose-50/60',
  },
  MK: {
    label: 'Putusan MK',
    hint: 'Dimaknai/dibatalkan oleh Mahkamah Konstitusi',
    dot: 'bg-purple-500',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    bar: 'border-purple-500',
    tint: 'bg-purple-50/60',
  },
  SEBAGIAN: {
    label: 'Sebagian diubah',
    hint: 'Pasal masih berlaku; ada ayat/huruf di dalamnya yang berubah',
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    bar: 'border-amber-400',
    tint: 'bg-amber-50/40',
  },
  UTUH: {
    label: 'Utuh / berlaku',
    hint: 'Sama dengan naskah awal',
    dot: 'bg-slate-300',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    bar: 'border-transparent',
    tint: 'bg-transparent',
  },
};

export function kindOfOperation(type: string): Exclude<ChangeKind, 'SEBAGIAN' | 'UTUH'> {
  if (type === 'REPEAL_PROVISION' || type === 'PARTIAL_REPEAL') return 'DICABUT';
  if (type === 'ADD_PROVISION') return 'SISIPAN';
  if (type === 'JUDICIAL_OVERRIDE') return 'MK';
  return 'DIUBAH';
}

export interface NodeChange {
  kind: ChangeKind;
  /** Operasi yang menyasar node ini langsung. */
  direct: OpsRow[];
  /** Operasi yang menyasar bagian di dalam node (ayat/huruf). */
  inner: OpsRow[];
  /** True bila semua perubahan langsung hanya menyentuh Penjelasan (bunyi norma tetap). */
  penjelasanSaja?: boolean;
}

/** Status node diturunkan dari operasi pada node itu sendiri DAN pada anak-anaknya. */
export function describeNodeChange(nodePath: string, ops: OpsRow[]): NodeChange {
  const direct = ops.filter((o) => o.targetCanonicalPath === nodePath);
  const inner = ops.filter((o) => o.targetCanonicalPath.startsWith(nodePath + '/'));
  let kind: ChangeKind = 'UTUH';
  if (direct.length > 0) {
    // Operasi terbaru menentukan keadaan node saat ini.
    const latest = [...direct].sort(
      (a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime()
    )[0];
    kind = kindOfOperation(latest.operationType);
  } else if (inner.length > 0) {
    kind = 'SEBAGIAN';
  }
  const penjelasanSaja = direct.length > 0 && direct.every((o) => o.operationType === 'REPLACE_PROVISION' && o.normUnchanged === true);
  return { kind, direct, inner, penjelasanSaja };
}

/** Label bagian dari path: ".../pasal-27/ayat-3" -> "Ayat (3)". */
export function partLabel(op: OpsRow): string {
  return op.targetLabel || op.targetCanonicalPath.split('/').slice(-1)[0];
}

/** Label lengkap dari path kanonik: "uu-11-2008/pasal-45/ayat-1" -> "Pasal 45 ayat (1)". */
export function fullPartLabel(op: OpsRow): string {
  const segs = op.targetCanonicalPath.split('/').slice(1);
  const out = segs.map((seg, i) => {
    const m = seg.match(/^(bab|pasal|ayat|huruf|angka)-(.+)$/i);
    if (!m) return seg;
    const kind = m[1].toLowerCase();
    const val = m[2].toUpperCase().replace(/-/g, ' ');
    if (kind === 'ayat') return `ayat (${val})`;
    if (kind === 'huruf') return `huruf ${m[2].toLowerCase()}`;
    if (kind === 'angka') return `angka ${val}`;
    return `${kind === 'bab' ? 'BAB' : 'Pasal'} ${val}`;
  });
  return out.length ? out.join(' ') : partLabel(op);
}

export const OPERATION_VERB: Record<string, string> = {
  ADD_PROVISION: 'disisipkan',
  REPLACE_PROVISION: 'diubah',
  REPEAL_PROVISION: 'dicabut',
  PARTIAL_REPEAL: 'sebagian frasa dicabut',
  RENUMBER: 'dinomori ulang',
  JUDICIAL_OVERRIDE: 'diputus MK',
};
