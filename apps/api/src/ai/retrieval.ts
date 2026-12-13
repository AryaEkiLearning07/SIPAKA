import { prisma } from '@sipaka/database';
import { hierarchyOf } from '../hierarchy';

export interface LegalSource {
  id: string; // "S1"
  label: string; // "Pasal 27A"
  instrumentTitle: string;
  instrumentSlug: string | null;
  canonicalPath: string;
  status: string;
  /** jenis peraturan (UU, PP, PERPRES, ...) */
  instrumentType: string;
  text: string;
}

const STOPWORDS = new Set([
  'yang', 'dan', 'atau', 'untuk', 'dengan', 'dari', 'pada', 'dalam', 'adalah', 'apa', 'apakah', 'bagaimana',
  'tentang', 'terhadap', 'oleh', 'akan', 'dapat', 'bisa', 'saya', 'kami', 'kita', 'ini', 'itu', 'ada', 'tidak',
  'jika', 'maka', 'karena', 'sebagai', 'atas', 'para', 'seorang', 'sudah', 'telah', 'harus', 'boleh', 'mau',
  'tolong', 'jelaskan', 'bagaimanakah', 'pasal', 'ayat', 'undang', 'hukum', 'menurut',
]);

/** Singkatan UU populer -> kata kunci judul agar "UU ITE" menemukan instrumen yang benar. */
const ALIASES: Record<string, string[]> = {
  ite: ['informasi dan transaksi elektronik'],
  kuhp: ['kitab undang-undang hukum pidana', 'hukum pidana'],
  kuhap: ['hukum acara pidana'],
  kuhperdata: ['kitab undang-undang hukum perdata'],
  tipikor: ['pemberantasan tindak pidana korupsi'],
  pdp: ['pelindungan data pribadi'],
  ciptakerja: ['cipta kerja'],
  ketenagakerjaan: ['ketenagakerjaan'],
  perkawinan: ['perkawinan'],
  pp: ['peraturan pemerintah'],
};

export function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !STOPWORDS.has(w))
    )
  ).slice(0, 8);
}

/** Deteksi rujukan eksplisit "Pasal 27A" dan sebutan UU (nomor/tahun atau singkatan). */
export function parseExplicitRefs(text: string): { pasal: string[]; uu: Array<{ number: number; year: number }>; titleHints: string[] } {
  const pasal = Array.from(text.matchAll(/pasal\s+(\d+[a-z]?)/gi)).map((m) => `Pasal ${m[1]}`);
  const uu = Array.from(text.matchAll(/(?:uu|undang-undang)\s*(?:no\.?|nomor)?\s*(\d{1,3})\s*(?:\/|tahun)\s*(\d{4})/gi)).map((m) => ({
    number: Number(m[1]),
    year: Number(m[2]),
  }));
  const lower = text.toLowerCase().replace(/\s+/g, '');
  const titleHints: string[] = [];
  for (const [alias, hints] of Object.entries(ALIASES)) {
    if (new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`).test(text.toLowerCase()) || lower.includes(`uu${alias}`)) {
      titleHints.push(...hints);
    }
  }
  return { pasal: Array.from(new Set(pasal)), uu, titleHints };
}

/** "uu-11-2008/pasal-45/ayat-1" -> "Pasal 45 ayat (1)"; untuk pasal biasa tetap memakai label aslinya. */
function fullLabel(path: string, label: string): string {
  const segs = path.split('/').slice(1);
  if (segs.length < 2) return label;
  return segs
    .map((seg) => {
      const m = seg.match(/^(bab|pasal|ayat|huruf|angka)-(.+)$/i);
      if (!m) return seg;
      const k = m[1].toLowerCase();
      if (k === 'ayat') return `ayat (${m[2].toUpperCase()})`;
      if (k === 'huruf') return `huruf ${m[2].toLowerCase()}`;
      if (k === 'angka') return `angka ${m[2]}`;
      return `${k === 'bab' ? 'BAB' : 'Pasal'} ${m[2].toUpperCase()}`;
    })
    .join(' ');
}

const SNIPPET_LEN = 700;
const MAX_SOURCES = 8;

type Row = {
  content: string;
  provision: {
    label: string;
    canonicalPath: string;
    legalInstrument: { title: string; slug: string | null; status: string; number: number; year: number; type: string };
  };
};

const SELECT = {
  content: true,
  provision: {
    select: {
      label: true,
      canonicalPath: true,
      legalInstrument: { select: { title: true, slug: true, status: true, number: true, year: true, type: true } },
    },
  },
} as const;

/**
 * Retrieval berperingkat: (1) rujukan eksplisit pasal+UU, (2) kecocokan kata kunci pada isi,
 * skor = jumlah kata kunci berbeda yang cocok + bonus bila UU disebut. Hanya revisi aktif.
 */
export async function retrieveSources(question: string, opts?: { canonicalPath?: string; content?: string }): Promise<LegalSource[]> {
  const found = new Map<string, { row: Row; score: number }>();
  const add = (row: Row, score: number) => {
    const key = row.provision.canonicalPath;
    const prev = found.get(key);
    if (!prev || prev.score < score) found.set(key, { row, score });
  };

  try {
    // Konteks pasal yang sedang dibuka di reader -> sumber utama
    if (opts?.canonicalPath) {
      const rows = (await prisma.provisionRevision.findMany({
        where: { effectiveUntil: null, provision: { canonicalPath: opts.canonicalPath } },
        take: 1,
        select: SELECT,
      })) as unknown as Row[];
      rows.forEach((r) => add(r, 100));
    }

    const refs = parseExplicitRefs(question);

    // (1) Pasal eksplisit pada UU yang disebut
    if (refs.pasal.length > 0 && (refs.uu.length > 0 || refs.titleHints.length > 0)) {
      const instrumentFilters = [
        ...refs.uu.map((u) => ({ number: u.number, year: u.year })),
        ...refs.titleHints.map((h) => ({ title: { contains: h } })),
      ];
      const rows = (await prisma.provisionRevision.findMany({
        where: {
          effectiveUntil: null,
          provision: {
            type: 'PASAL',
            label: { in: refs.pasal },
            legalInstrument: { OR: instrumentFilters },
          },
        },
        take: 8,
        select: SELECT,
      })) as unknown as Row[];
      rows.forEach((r) => add(r, 90));
    }

    // (2) Kata kunci isi pasal, dibatasi ke UU yang disebut bila ada
    const keywords = extractKeywords(question);
    if (keywords.length > 0) {
      const instrumentScope =
        refs.uu.length > 0 || refs.titleHints.length > 0
          ? {
              legalInstrument: {
                OR: [
                  ...refs.uu.map((u) => ({ number: u.number, year: u.year })),
                  ...refs.titleHints.map((h) => ({ title: { contains: h } })),
                ],
              },
            }
          : {};
      const rows = (await prisma.provisionRevision.findMany({
        where: {
          effectiveUntil: null,
          provision: { type: 'PASAL', ...instrumentScope },
          OR: keywords.map((kw) => ({ content: { contains: kw } })),
        },
        take: 60,
        select: SELECT,
      })) as unknown as Row[];
      for (const r of rows) {
        const hay = r.content.toLowerCase();
        const hits = keywords.filter((kw) => hay.includes(kw)).length;
        add(r, hits * 10 + (refs.uu.length || refs.titleHints.length ? 5 : 0));
      }
    }
  } catch {
    // DB tidak tersedia: kembalikan apa yang sudah terkumpul
  }

  // (3) Pertanyaan tentang pidana/sanksi: ketentuan pidana biasanya ada di pasal lain yang MENYEBUT pasal larangan
  // ("setiap orang yang memenuhi unsur dalam Pasal 27A ... dipidana ..."). Tarik pasal itu dari UU yang sama.
  try {
    if (/pidana|ancam|sanksi|hukuman|denda|penjara|dipenjara|kurungan/i.test(question) && found.size > 0) {
      const top = Array.from(found.values()).sort((a, b) => b.score - a.score).slice(0, 12);
      for (const t of top) {
        const slug = t.row.provision.legalInstrument.slug;
        const m = t.row.provision.label.match(/^Pasal\s+(\d+[A-Za-z]?)$/);
        if (!slug || !m) continue;
        const rows = (await prisma.provisionRevision.findMany({
          where: {
            effectiveUntil: null,
            provision: { type: { in: ['PASAL', 'AYAT'] }, legalInstrument: { slug } },
            AND: [{ OR: Array.from(new Set([m[1], m[1].replace(/[A-Za-z]$/, '')])).map((n) => ({ content: { contains: `Pasal ${n}` } })) }, { OR: [{ content: { contains: 'dipidana' } }, { content: { contains: 'pidana penjara' } }] }],
          },
          take: 2,
          select: SELECT,
        })) as unknown as Row[];
        rows.forEach((r) => add(r, 28));
      }
    }
  } catch {
    // abaikan: sumber utama tetap dipakai
  }

  const ranked = Array.from(found.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SOURCES);

  const sources: LegalSource[] = ranked.map(({ row }, i) => ({
    id: `S${i + 1}`,
    label: fullLabel(row.provision.canonicalPath, row.provision.label),
    instrumentTitle: row.provision.legalInstrument.title,
    instrumentSlug: row.provision.legalInstrument.slug,
    canonicalPath: row.provision.canonicalPath,
    status: row.provision.legalInstrument.status,
    instrumentType: row.provision.legalInstrument.type,
    text: row.content.length > SNIPPET_LEN ? `${row.content.slice(0, SNIPPET_LEN)}…` : row.content,
  }));

  // Teks pasal yang dikirim dari reader tetapi tidak ditemukan di DB tetap dipakai sebagai sumber
  if (opts?.content && opts.content.trim().length > 20 && !sources.some((s) => s.canonicalPath === opts.canonicalPath)) {
    sources.unshift({
      id: 'S0',
      label: 'Pasal yang sedang dibuka',
      instrumentTitle: '',
      instrumentSlug: null,
      canonicalPath: opts.canonicalPath || '',
      status: 'BERLAKU',
      instrumentType: '',
      text: opts.content.trim().slice(0, SNIPPET_LEN),
    });
    sources.forEach((s, i) => (s.id = `S${i + 1}`));
  }
  return sources;
}

export function formatSourcesBlock(sources: LegalSource[]): string {
  if (sources.length === 0) return 'SUMBER: (tidak ada pasal relevan ditemukan di basis data SIPAKA untuk pertanyaan ini)';
  return (
    'SUMBER (kutipan pasal dari basis data SIPAKA):\n' +
    sources
      .map(
        (s) =>
          `[${s.id}] ${s.instrumentTitle ? s.instrumentTitle + ' - ' : ''}${s.label} (status UU: ${s.status}; tingkat: ${s.instrumentType ? (hierarchyOf(s.instrumentType).level ? `${hierarchyOf(s.instrumentType).level}/7 - ` : '') + hierarchyOf(s.instrumentType).label : 'tidak diketahui'})\n${s.text}`
      )
      .join('\n\n')
  );
}
