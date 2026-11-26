'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  BookOpen,
  ArrowRight,
  ExternalLink,
  Info,
  ShieldCheck,
  AlertOctagon,
  FileText,
  Sparkles,
  GitFork,
  Search,
  CheckCircle2,
  X,
  Layers,
  Sun,
  Moon
} from 'lucide-react';

export type NodeType = 'MERAH' | 'KUNING' | 'BIRU' | 'HIJAU';

export interface LegalGraphNode {
  id: string;
  label: string;
  subLabel: string;
  type: NodeType; // MERAH: Dicabut/Tidak Berlaku, KUNING: UU Pokok Pengganti, BIRU: UU Pengubah, HIJAU: UU Terkait/Rujukan
  year: number;
  status: 'BERLAKU' | 'TIDAK_BERLAKU' | 'DIUBAH' | 'DICABUT' | 'TERKAIT';
  slug?: string;
  description: string;
  pasalImpact?: string;
  changedLocation?: string;
  changeAction?: string;
  causalReason?: string;
  targetFocusPath?: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

export interface LegalGraphEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  type: 'MENCABUT' | 'MENGUBAH' | 'MERUJUK' | 'MELAKSANAKAN';
}

export interface LegalGraphDataset {
  id: string;
  title: string;
  category: string;
  nodes: LegalGraphNode[];
  edges: LegalGraphEdge[];
}

// Data Preset Komprehensif Berdasarkan Sketsa Obsidian Pengguna
export const GRAPH_PRESETS: Record<string, LegalGraphDataset> = {
  tipikor: {
    id: 'tipikor',
    title: 'Pohon Hukum Tindak Pidana Korupsi (Tipikor)',
    category: 'Hukum Pidana Khusus',
    nodes: [
      // KUNING: UU Pokok Pengganti Aktif (Tengah)
      {
        id: 'uu-31-1999',
        label: 'UU No. 31 Tahun 1999',
        subLabel: 'UU Pokok Pemberantasan Tindak Pidana Korupsi',
        type: 'KUNING',
        year: 1999,
        status: 'BERLAKU',
        slug: 'uu-no-31-tahun-1999',
        description:
          'Undang-undang pokok penegakan hukum tipikor yang menggantikan aturan lama dan menjadi pilar pemberantasan korupsi di Indonesia.',
        pasalImpact: 'Memuat delik pokok korupsi (Pasal 2, 3), suap, dan ancaman pidana minimum khusus.',
        x: 460,
        y: 280,
      },
      // MERAH: UU Yang Tidak Berlaku / Dicabut (Kiri)
      {
        id: 'uu-3-1971',
        label: 'UU No. 3 Tahun 1971',
        subLabel: 'Pemberantasan Tindak Pidana Korupsi (Lama)',
        type: 'MERAH',
        year: 1971,
        status: 'DICABUT',
        description:
          'Dicabut dan dinyatakan tidak berlaku seluruhnya oleh Pasal 44 UU No. 31 Tahun 1999.',
        pasalImpact: 'Seluruh pasal dinyatakan tidak berlaku sejak 16 Agustus 1999.',
        x: 140,
        y: 190,
      },
      {
        id: 'uu-24-prp-1960',
        label: 'UU Prp No. 24 Tahun 1960',
        subLabel: 'Pengusutan, Penuntutan, & Pemeriksaan TPK',
        type: 'MERAH',
        year: 1960,
        status: 'DICABUT',
        description:
          'Regulasi darurat masa transisi yang telah dicabut oleh UU 3/1971 dan dipertegas kembali dalam UU 31/1999.',
        pasalImpact: 'Instrumen sejarah hukum pidana korupsi yang telah kedaluwarsa.',
        x: 140,
        y: 380,
      },
      // BIRU: UU Pengubah / Amandemen Pasal (Kanan / Atas)
      {
        id: 'uu-20-2001',
        label: 'UU No. 20 Tahun 2001',
        subLabel: 'Perubahan atas UU No. 31 Tahun 1999',
        type: 'BIRU',
        year: 2001,
        status: 'BERLAKU',
        slug: 'uu-no-20-tahun-2001',
        description:
          'Undang-undang amandemen pertama yang mengubah, menambah, dan mempertegas definisi gratifikasi dan pembuktian terbalik.',
        pasalImpact:
          'Menambah Pasal 12B, 12C (Gratifikasi), mengubah Pasal 5, 6, 7, 8, 9, 10, 11, 12, dan 13 UU 31/1999.',
        x: 780,
        y: 200,
      },
      // HIJAU: UU Terkait / Rujukan dalam UU Pokok (Bawah)
      {
        id: 'uu-30-2002',
        label: 'UU No. 30 Tahun 2002',
        subLabel: 'Komisi Pemberantasan Tindak Pidana Korupsi',
        type: 'HIJAU',
        year: 2002,
        status: 'BERLAKU',
        slug: 'uu-no-30-tahun-2002',
        description:
          'Membentuk Komisi Pemberantasan Korupsi (KPK) sebagai lembaga independen penyelidik, penyidik, dan penuntut perkara tipikor.',
        pasalImpact: 'Merujuk pada kewenangan penegakan Pasal 2, 3, dan pasal suap UU Tipikor.',
        x: 320,
        y: 470,
      },
      {
        id: 'kuhp-lama',
        label: 'KUHP (Wetboek van Strafrecht)',
        subLabel: 'Kitab Undang-Undang Hukum Pidana',
        type: 'HIJAU',
        year: 1946,
        status: 'BERLAKU',
        slug: 'kuhp',
        description:
          'Dirujuk langsung dalam Bab Ketentuan Penutup UU Tipikor mengenai ketentuan suap Pasal 209, 210, 387, 388 KUHP.',
        pasalImpact: 'Adopsi tindak pidana suap dan perbuatan curang menjadi tindak pidana korupsi.',
        x: 580,
        y: 470,
      },
      {
        id: 'pp-71-2000',
        label: 'PP No. 71 Tahun 2000',
        subLabel: 'Peran Serta Masyarakat & Penghargaan TPK',
        type: 'HIJAU',
        year: 2000,
        status: 'BERLAKU',
        description:
          'Peraturan Pemerintah turunan langsung dari amanat Pasal 41 dan 42 UU No. 31 Tahun 1999 mengenai hak masyarakat melapor tipikor.',
        pasalImpact: 'Peraturan pelaksana teknis perlindungan saksi dan pelapor tipikor.',
        x: 800,
        y: 380,
      },
    ],
    edges: [
      {
        id: 'e-merah-1',
        from: 'uu-3-1971',
        to: 'uu-31-1999',
        label: 'Dicabut & Digantikan',
        type: 'MENCABUT',
      },
      {
        id: 'e-merah-2',
        from: 'uu-24-prp-1960',
        to: 'uu-31-1999',
        label: 'Dicabut',
        type: 'MENCABUT',
      },
      {
        id: 'e-biru-1',
        from: 'uu-20-2001',
        to: 'uu-31-1999',
        label: 'Mengubah 9 Pasal & Menambah Gratifikasi',
        type: 'MENGUBAH',
      },
      {
        id: 'e-hijau-1',
        from: 'uu-31-1999',
        to: 'uu-30-2002',
        label: 'Menjadi Objek Penegakan KPK',
        type: 'MERUJUK',
      },
      {
        id: 'e-hijau-2',
        from: 'uu-31-1999',
        to: 'kuhp-lama',
        label: 'Merujuk Delik Suap Asal',
        type: 'MERUJUK',
      },
      {
        id: 'e-hijau-3',
        from: 'uu-31-1999',
        to: 'pp-71-2000',
        label: 'Amanat Pasal 41 (Regulasi Pelaksana)',
        type: 'MELAKSANAKAN',
      },
    ],
  },
  ite: {
    id: 'ite',
    title: 'Pohon Hukum Informasi dan Transaksi Elektronik (UU ITE)',
    category: 'Hukum Siber & Teknologi',
    nodes: [
      {
        id: 'uu-11-2008',
        label: 'UU No. 11 Tahun 2008',
        subLabel: 'Undang-Undang Pokok ITE',
        type: 'KUNING',
        year: 2008,
        status: 'BERLAKU',
        slug: 'ite',
        description: 'Undang-undang pokok pertama yang mengatur ruang siber dan transaksi digital di Indonesia.',
        pasalImpact: 'Memuat norma perbuatan terlarang Pasal 27 (asusila, judi, penghinaan, pemerasan), 28, 29.',
        x: 460,
        y: 280,
      },
      {
        id: 'uu-19-2016',
        label: 'UU No. 19 Tahun 2016',
        subLabel: 'Perubahan Pertama UU ITE',
        type: 'BIRU',
        year: 2016,
        status: 'BERLAKU',
        slug: 'ite',
        description: 'Amandemen pertama yang menurunkan ancaman pidana Pasal 27 ayat 3 dari 6 tahun menjadi 4 tahun.',
        pasalImpact: 'Mengubah Pasal 27 ayat (3), Pasal 31, Pasal 40, dan Pasal 45 UU 11/2008.',
        changedLocation: 'Bab VII · Pasal 27 ayat (3), Pasal 31, Pasal 40, Pasal 45',
        changeAction: 'DIREVISI',
        causalReason: 'Merevisi rumusan delik penghinaan menjadi delik aduan dan menurunkan ancaman pidana agar selaras dengan asas proporsionalitas.',
        targetFocusPath: 'uu-11-2008/pasal-27/ayat-3',
        x: 780,
        y: 190,
      },
      {
        id: 'uu-1-2024',
        label: 'UU No. 1 Tahun 2024',
        subLabel: 'Perubahan Kedua UU ITE',
        type: 'BIRU',
        year: 2024,
        status: 'BERLAKU',
        slug: 'ite',
        description: 'Amandemen kedua yang merestrukturisasi pasal pencemaran nama baik, perlindungan anak, dan bukti elektronik.',
        pasalImpact: 'Mengubah Pasal 27 ayat 1, 3, 4; menambah Pasal 27A, 27B, serta Pasal 40A.',
        changedLocation: 'Bab VII · Pasal 27A, Pasal 27B, Pasal 28, Pasal 40A',
        changeAction: 'DISISIPKAN & DIREVISI',
        causalReason: 'Menyisipkan Pasal 27A & 27B serta menghapus ketentuan lama Pasal 27 ayat (3) agar harmonis dengan KUHP Baru dan pedoman MK.',
        targetFocusPath: 'uu-11-2008/pasal-27a',
        x: 780,
        y: 370,
      },
      {
        id: 'uu-27-2022',
        label: 'UU No. 27 Tahun 2022',
        subLabel: 'Perlindungan Data Pribadi (PDP)',
        type: 'HIJAU',
        year: 2022,
        status: 'BERLAKU',
        slug: 'uu-27-2022',
        description: 'Mengambil alih ketentuan perlindungan data pribadi yang sebelumnya diatur secara umum di Pasal 26 UU ITE.',
        pasalImpact: 'Rezim hukum data pribadi terspesialisasi (lex specialis derogat legi generali).',
        changedLocation: 'Bab VI · Pasal 26 UU ITE -> UU PDP Pasal 1–76',
        changeAction: 'DIHARMONISASIKAN',
        causalReason: 'Karena Pasal 26 UU No. 11 Tahun 2008 hanya mengatur persetujuan data secara umum, UU PDP dibentuk sebagai aturan khusus yang merinci hak subjek data.',
        targetFocusPath: 'uu-27-2022/pasal-1',
        x: 200,
        y: 450,
      },
      {
        id: 'skb-pedoman-ite',
        label: 'SKB Pedoman Kriteria UU ITE',
        subLabel: 'Menkominfo, Jaksa Agung, Kapolri 2021',
        type: 'HIJAU',
        year: 2021,
        status: 'BERLAKU',
        slug: 'ite',
        description: 'Pedoman implementasi bersama agar penegak hukum tidak multi-tafsir menerapkan Pasal 27, 28, dan 29.',
        pasalImpact: 'Rujukan operasional sebelum diundangkannya UU 1/2024.',
        changedLocation: 'Pedoman Implementasi Pasal 27, 28, 29 UU ITE',
        changeAction: 'DILAKSANAKAN',
        causalReason: 'Diterbitkan karena multi-tafsir atas Pasal 27 dan 28 UU No. 11 Tahun 2008 sebelum substansinya dikodifikasikan ke dalam UU No. 1 Tahun 2024.',
        targetFocusPath: 'uu-11-2008/pasal-27',
        x: 460,
        y: 470,
      },
    ],
    edges: [
      {
        id: 'e-ite-1',
        from: 'uu-19-2016',
        to: 'uu-11-2008',
        label: 'Amandemen I (Merubah Pasal 27, 45)',
        type: 'MENGUBAH',
      },
      {
        id: 'e-ite-2',
        from: 'uu-1-2024',
        to: 'uu-11-2008',
        label: 'Amandemen II (Menambah Pasal 27A, 27B)',
        type: 'MENGUBAH',
      },
      {
        id: 'e-ite-3',
        from: 'uu-11-2008',
        to: 'uu-27-2022',
        label: 'Diharmonisasikan dengan Rezim PDP',
        type: 'MERUJUK',
      },
      {
        id: 'e-ite-4',
        from: 'uu-11-2008',
        to: 'skb-pedoman-ite',
        label: 'Pedoman Penafsiran Operasional',
        type: 'MELAKSANAKAN',
      },
    ],
  },
  kuhp: {
    id: 'kuhp',
    title: 'Pohon Kodifikasi KUHP Nasional Baru',
    category: 'Kodifikasi Pidana Materiil',
    nodes: [
      {
        id: 'uu-1-2023',
        label: 'UU No. 1 Tahun 2023',
        subLabel: 'Kitab Undang-Undang Hukum Pidana (KUHP Baru)',
        type: 'KUNING',
        year: 2023,
        status: 'BERLAKU',
        slug: 'uu-1-2023',
        description: 'Masterpiece kodifikasi hukum pidana nasional pertama yang menggantikan WvS kolonial Belanda.',
        pasalImpact: 'Mencabut WvS 1915, UU 1/1946, dan merekodifikasi ratusan delik pidana umum & khusus.',
        x: 460,
        y: 280,
      },
      {
        id: 'wvs-1915',
        label: 'Wetboek van Strafrecht (WvS)',
        subLabel: 'KUHP Kolonial Belanda (Stb. 1915 No. 732)',
        type: 'MERAH',
        year: 1915,
        status: 'DICABUT',
        description: 'Dicabut dan dinyatakan tidak berlaku oleh Pasal 622 UU No. 1 Tahun 2023.',
        pasalImpact: 'Berhenti berlaku saat masa transisi KUHP Nasional rampung Januari 2026.',
        x: 140,
        y: 190,
      },
      {
        id: 'uu-1-1946',
        label: 'UU No. 1 Tahun 1946',
        subLabel: 'Peraturan Hukum Pidana',
        type: 'MERAH',
        year: 1946,
        status: 'DICABUT',
        description: 'UU yang memberlakukan WvS di seluruh wilayah RI yang dicabut oleh Bab Penutup KUHP Baru.',
        pasalImpact: 'Pasal 14 dan 15 mengenai berita bohong direkodifikasi ke Pasal 263 dan 264 KUHP 1/2023.',
        x: 140,
        y: 380,
      },
      {
        id: 'uu-20-2025',
        label: 'RUU Penyesuaian KUHP',
        subLabel: 'Harmonisasi Sektoral Transisi KUHP',
        type: 'BIRU',
        year: 2025,
        status: 'BERLAKU',
        description: 'Instrumen penyesuaian pasal pidana dalam puluhan undang-undang sektoral menjelang 2026.',
        pasalImpact: 'Mengharmonisasikan delik tipikor, narkotika, dan siber dengan Buku I KUHP Baru.',
        x: 780,
        y: 240,
      },
      {
        id: 'kuhap-1981',
        label: 'UU No. 8 Tahun 1981 (KUHAP)',
        subLabel: 'Hukum Acara Pidana',
        type: 'HIJAU',
        year: 1981,
        status: 'BERLAKU',
        description: 'Pedoman hukum acara formil untuk menjalankan ketentuan pidana materiil KUHP Baru.',
        pasalImpact: 'Hukum formil pelaksana penyelidikan, penyidikan, dan peradilan pidana.',
        x: 460,
        y: 480,
      },
    ],
    edges: [
      {
        id: 'e-kuhp-1',
        from: 'wvs-1915',
        to: 'uu-1-2023',
        label: 'Dicabut Pasal 622 UU 1/2023',
        type: 'MENCABUT',
      },
      {
        id: 'e-kuhp-2',
        from: 'uu-1-1946',
        to: 'uu-1-2023',
        label: 'Dicabut & Direkodifikasi',
        type: 'MENCABUT',
      },
      {
        id: 'e-kuhp-3',
        from: 'uu-20-2025',
        to: 'uu-1-2023',
        label: 'Sinkronisasi Ketentuan Pidana Sektoral',
        type: 'MENGUBAH',
      },
      {
        id: 'e-kuhp-4',
        from: 'uu-1-2023',
        to: 'kuhap-1981',
        label: 'Dijalankan Melalui Hukum Acara KUHAP',
        type: 'MERUJUK',
      },
    ],
  },
};

// Palet Warna Persis Gambar Pengguna
const COLOR_CONFIG = {
  MERAH: {
    bg: 'bg-red-500/15',
    border: 'border-red-500',
    borderHover: 'hover:border-red-400',
    ring: 'ring-red-500/40',
    glow: 'shadow-[0_0_25px_rgba(239,68,68,0.45)]',
    text: 'text-red-400',
    badge: 'bg-red-950/80 text-red-300 border-red-700/60',
    stroke: '#EF4444',
    particle: '#F87171',
    name: 'Tidak Berlaku / Dicabut',
    subtext: 'Kotak Merah: UU yang sudah dicabut/tidak berlaku',
  },
  KUNING: {
    bg: 'bg-amber-400/20',
    border: 'border-amber-400',
    borderHover: 'hover:border-amber-300',
    ring: 'ring-amber-400/50',
    glow: 'shadow-[0_0_35px_rgba(251,191,36,0.6)]',
    text: 'text-amber-300',
    badge: 'bg-amber-950/90 text-amber-300 border-amber-600/70',
    stroke: '#FBBF24',
    particle: '#FDE047',
    name: 'UU Pokok Pengganti (Aktif)',
    subtext: 'Kotak Kuning: UU yang menggantikan UU yang merah',
  },
  BIRU: {
    bg: 'bg-sky-500/15',
    border: 'border-sky-400',
    borderHover: 'hover:border-sky-300',
    ring: 'ring-sky-400/40',
    glow: 'shadow-[0_0_25px_rgba(56,189,248,0.45)]',
    text: 'text-sky-300',
    badge: 'bg-sky-950/80 text-sky-300 border-sky-700/60',
    stroke: '#38BDF8',
    particle: '#7DD3FC',
    name: 'UU Pengubah / Amandemen',
    subtext: 'Kotak Biru: UU yang merubah pasal di kotak kuning',
  },
  HIJAU: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-400',
    borderHover: 'hover:border-emerald-300',
    ring: 'ring-emerald-400/40',
    glow: 'shadow-[0_0_25px_rgba(52,211,153,0.45)]',
    text: 'text-emerald-300',
    badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60',
    stroke: '#34D399',
    particle: '#6EE7B7',
    name: 'UU Rujukan / Terkait',
    subtext: 'Kotak Hijau: UU/Regulasi lain yang disebut/dirujuk di kotak kuning',
  },
};

export default function ObsidianLegalGraph({
  initialFamily = 'tipikor',
  compact = false,
  focusSlug,
  fullHeight = false,
}: {
  initialFamily?: string;
  compact?: boolean;
  focusSlug?: string;
  fullHeight?: boolean;
}) {
  const [activeFamilyKey, setActiveFamilyKey] = useState<string>(initialFamily);
  const currentDataset = GRAPH_PRESETS[activeFamilyKey] || GRAPH_PRESETS.tipikor;

  // Node Positions State (editable via drag)
  const [nodes, setNodes] = useState<LegalGraphNode[]>(currentDataset.nodes);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    (focusSlug && currentDataset.nodes.find((n) => n.slug === focusSlug)?.id) ||
      currentDataset.nodes.find((n) => n.type === 'KUNING')?.id ||
      currentDataset.nodes[0]?.id
  );

  // Canvas Viewport Pan & Zoom
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(true);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [showInspector, setShowInspector] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Update nodes when family or focusSlug changes
  useEffect(() => {
    const dataset = GRAPH_PRESETS[activeFamilyKey] || GRAPH_PRESETS.tipikor;
    setNodes(dataset.nodes);
    const focused = focusSlug ? dataset.nodes.find((n) => n.slug === focusSlug) : null;
    const root = focused || dataset.nodes.find((n) => n.type === 'KUNING');
    if (root) setSelectedNodeId(root.id);
  }, [activeFamilyKey, focusSlug]);

  // Selected Node Data
  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  }, [nodes, selectedNodeId]);

  // Connected Edges for Selected Node
  const connectedEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return currentDataset.edges.filter(
      (e) => e.from === selectedNodeId || e.to === selectedNodeId
    );
  }, [currentDataset.edges, selectedNodeId]);

  // Zoom handlers
  const handleZoom = (delta: number) => {
    setScale((prev) => Math.min(Math.max(prev + delta, 0.4), 2.2));
  };

  const handleResetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  // Dragging Nodes
  const handleNodeMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDragNodeId(id);
    setSelectedNodeId(id);
    const node = nodes.find((n) => n.id === id);
    if (node && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left - pan.x) / scale;
      const mouseY = (e.clientY - rect.top - pan.y) / scale;
      dragOffsetRef.current = {
        x: mouseX - (node.x || 0),
        y: mouseY - (node.y || 0),
      };
    }
  };

  // Canvas Pan Handlers
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragNodeId && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const currentMouseX = (e.clientX - rect.left - pan.x) / scale;
      const currentMouseY = (e.clientY - rect.top - pan.y) / scale;
      setNodes((prevNodes) =>
        prevNodes.map((n) => {
          if (n.id === dragNodeId) {
            return {
              ...n,
              x: Math.round(currentMouseX - dragOffsetRef.current.x),
              y: Math.round(currentMouseY - dragOffsetRef.current.y),
            };
          }
          return n;
        })
      );
    } else if (isPanning) {
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDragNodeId(null);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? -0.1 : 0.1;
    handleZoom(zoomFactor);
  };

  return (
    <div
      className={`relative w-full rounded-3xl overflow-hidden border transition-all ${
        isDarkTheme
          ? 'bg-[#090D16] border-slate-800 text-slate-100 shadow-2xl'
          : 'bg-slate-50 border-slate-200 text-slate-900 shadow-xl'
      }`}
    >
      {/* ── Top Bar: Kontrol Preset, Pencarian Simpul, & Tooling ── */}
      <div
        className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 backdrop-blur-md z-30 relative ${
          isDarkTheme ? 'bg-[#0E1424]/90 border-slate-800' : 'bg-white/90 border-slate-200'
        }`}
      >
        {/* Left: Family Selector */}
        <div className="flex items-center gap-3">
          {/* Preset Selector */}
          <div
            className={`flex items-center gap-1.5 p-1 rounded-xl border text-xs ${
              isDarkTheme ? 'bg-black/30 border-white/10' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <span className={`text-[11px] font-semibold px-2 ${isDarkTheme ? 'text-slate-400' : 'text-slate-600'}`}>
              Keluarga UU:
            </span>
            {Object.keys(GRAPH_PRESETS).map((key) => {
              const item = GRAPH_PRESETS[key];
              const isActive = activeFamilyKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveFamilyKey(key)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : isDarkTheme
                      ? 'text-slate-300 hover:text-white hover:bg-white/10'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {item.title.split('(')[1]?.replace(')', '') || item.title.slice(0, 14)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Kontrol Zoom, Reset, Theme Toggle */}
        <div className="flex items-center gap-2">
          {/* Zoom Controls */}
          <div
            className={`flex items-center rounded-xl border p-0.5 text-xs ${
              isDarkTheme ? 'bg-black/30 border-white/10' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => handleZoom(0.15)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDarkTheme
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
              title="Perbesar (Zoom In)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span
              className={`font-mono text-[11px] px-2 font-semibold select-none ${
                isDarkTheme ? 'text-slate-400' : 'text-slate-700'
              }`}
            >
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoom(-0.15)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDarkTheme
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
              title="Perkecil (Zoom Out)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ml-0.5 ${
                isDarkTheme
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
              title="Reset Tampilan (Pusatkan)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => setIsDarkTheme(!isDarkTheme)}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isDarkTheme
                ? 'bg-black/30 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
            }`}
            title={isDarkTheme ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap Obsidian'}
          >
            {isDarkTheme ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>

          {/* Toggle Panel Detail */}
          <button
            type="button"
            onClick={() => setShowInspector(!showInspector)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              showInspector
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                : isDarkTheme
                ? 'bg-black/30 hover:bg-white/10 border-white/10 text-slate-300'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
            }`}
            title="Buka / Tutup Panel Inspeksi Detail"
          >
            <Info className="w-3.5 h-3.5" />
            <span>{showInspector ? 'Tutup Detail' : 'Detail Simpul'}</span>
          </button>
        </div>
      </div>

      {/* ── Main Canvas Area: Full 100% Width Immersive Canvas ── */}
      <div
        ref={containerRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        className={`w-full relative overflow-hidden select-none cursor-grab active:cursor-grabbing ${
          isDarkTheme ? 'bg-[#080C15]' : 'bg-[#F4F6F9]'
        }`}
        style={{
          minHeight: compact ? '480px' : fullHeight ? 'calc(100vh - 180px)' : '640px',
          height: compact ? '480px' : fullHeight ? 'calc(100vh - 180px)' : '640px',
        }}
      >
          {/* Subtle Ambient Grid Background */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage: isDarkTheme
                ? 'radial-gradient(circle, #38BDF8 1px, transparent 1px)'
                : 'radial-gradient(circle, #0F172A 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* Floating Instructions Pill */}
          <div className="absolute top-4 left-4 z-20 pointer-events-none">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 border border-white/10 backdrop-blur-md text-[11px] text-slate-300 font-medium shadow-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Tarik (drag) kotak untuk memindahkan posisi nodus</span>
            </div>
          </div>

          {/* SVG & Node Elements Layer with Scale & Pan Transform */}
          <div
            className="w-full h-full absolute inset-0 transition-transform duration-75 ease-out"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            {/* SVG Edges Layer */}
            <svg className="w-[1400px] h-[900px] pointer-events-none absolute inset-0 overflow-visible">
              <defs>
                {/* Marker Arrowheads */}
                <marker
                  id="arrow-merah"
                  viewBox="0 0 10 10"
                  refX="18"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#EF4444" />
                </marker>
                <marker
                  id="arrow-kuning"
                  viewBox="0 0 10 10"
                  refX="18"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#FBBF24" />
                </marker>
                <marker
                  id="arrow-biru"
                  viewBox="0 0 10 10"
                  refX="18"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
                </marker>
                <marker
                  id="arrow-hijau"
                  viewBox="0 0 10 10"
                  refX="18"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
                </marker>
              </defs>

              {/* Render Connection Edges */}
              {currentDataset.edges.map((edge) => {
                const source = nodes.find((n) => n.id === edge.from);
                const target = nodes.find((n) => n.id === edge.to);
                if (!source || !target) return null;

                const sx = source.x || 0;
                const sy = source.y || 0;
                const tx = target.x || 0;
                const ty = target.y || 0;

                // Bezier Curve Path
                const dx = tx - sx;
                const dy = ty - sy;
                const cx1 = sx + dx * 0.45;
                const cy1 = sy;
                const cx2 = sx + dx * 0.55;
                const cy2 = ty;
                const pathD = `M ${sx} ${sy} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${tx} ${ty}`;

                const centerNodeId = nodes.find((n) => n.type === 'KUNING')?.id;
                const selectedTouchesCenter = currentDataset.edges.some(
                  (e) =>
                    (e.from === selectedNodeId && e.to === centerNodeId) ||
                    (e.to === selectedNodeId && e.from === centerNodeId)
                );
                const isDirect = edge.from === selectedNodeId || edge.to === selectedNodeId;
                const isDownstreamFromCenter =
                  Boolean(centerNodeId) &&
                  selectedTouchesCenter &&
                  edge.from === centerNodeId &&
                  (edge.type === 'MERUJUK' || edge.type === 'MELAKSANAKAN' || edge.type === 'MENCABUT');
                const isConnected = isDirect || isDownstreamFromCenter;

                let strokeColor = '#475569';
                let markerId = 'arrow-kuning';
                if (edge.type === 'MENCABUT') {
                  strokeColor = '#EF4444';
                  markerId = 'arrow-merah';
                } else if (edge.type === 'MENGUBAH') {
                  strokeColor = '#38BDF8';
                  markerId = 'arrow-biru';
                } else if (edge.type === 'MERUJUK' || edge.type === 'MELAKSANAKAN') {
                  strokeColor = '#34D399';
                  markerId = 'arrow-hijau';
                }

                return (
                  <g key={edge.id} className="transition-opacity duration-300">
                    {/* Shadow / Glow Line */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isConnected ? '7' : '2'}
                      strokeOpacity={isConnected ? 0.45 : 0.1}
                    />
                    {/* Main Edge Line */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isConnected ? '3.2' : '1.5'}
                      strokeDasharray={edge.type === 'MENCABUT' ? '6 4' : isConnected ? '8 4' : 'none'}
                      markerEnd={`url(#${markerId})`}
                      opacity={isConnected ? 1 : 0.25}
                    />
                    {/* Edge Label Pill */}
                    <text
                      x={(sx + tx) / 2}
                      y={(sy + ty) / 2 - 10}
                      fill={isDarkTheme ? '#CBD5E1' : '#334155'}
                      fontSize="10"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="select-none font-mono tracking-tight"
                    >
                      {edge.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* DOM Nodes Layer */}
            {nodes.map((node) => {
              const cfg = COLOR_CONFIG[node.type];
              const isSelected = node.id === selectedNodeId;
              const isCenter = node.type === 'KUNING';

              return (
                <div
                  key={node.id}
                  onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    setShowInspector(true);
                  }}
                  className={`absolute p-4 rounded-2xl border-2 transition-transform cursor-pointer select-none ${
                    cfg.border
                  } ${cfg.borderHover} ${
                    isSelected
                      ? `${cfg.glow} ring-4 ${cfg.ring} scale-105 z-30`
                      : 'hover:scale-102 z-10'
                  } ${
                    isDarkTheme
                      ? 'bg-[#0E1528]/95 backdrop-blur-md text-white'
                      : 'bg-white/95 backdrop-blur-md text-slate-900 shadow-md'
                  }`}
                  style={{
                    left: `${(node.x || 0) - 110}px`,
                    top: `${(node.y || 0) - 50}px`,
                    width: isCenter ? '240px' : '210px',
                  }}
                >
                  {/* Judul Simpul */}
                  <h4 className="font-sans font-black text-xs leading-snug line-clamp-2">
                    {node.label}
                  </h4>

                  {/* Subjudul */}
                  <p className="text-[10px] text-slate-400 mt-1 leading-tight line-clamp-1">
                    {node.subLabel}
                  </p>

                  {/* Dot status indikator di sudut */}
                  <div
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full border-2 border-[#090D16]"
                    style={{ backgroundColor: cfg.stroke }}
                  />
                </div>
              );
            })}
          </div>

          {/* ── Floating Minimalist Legend Bar (Centered at Bottom) ── */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-full bg-slate-900/85 backdrop-blur-md border border-white/10 text-[11px] shadow-lg pointer-events-auto">
            <div className="flex items-center gap-1.5 font-bold text-red-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]" />
              <span>Dicabut</span>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-center gap-1.5 font-bold text-amber-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]" />
              <span>UU Pokok</span>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-center gap-1.5 font-bold text-sky-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]" />
              <span>Amandemen</span>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-center gap-1.5 font-bold text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
              <span>Regulasi Terkait</span>
            </div>
          </div>

          {/* ── Floating Inspector Card (Slide-In Glass Panel) ── */}
          {showInspector && selectedNode && (
            <div
              onWheel={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className={`absolute top-4 right-4 z-40 w-80 sm:w-96 max-h-[calc(100%-2rem)] p-5 rounded-2xl border shadow-2xl overflow-y-auto overscroll-contain backdrop-blur-xl animate-in fade-in slide-in-from-right-4 duration-200 pointer-events-auto ${
                isDarkTheme
                  ? 'bg-[#0A0F1E]/95 border-slate-700/80 text-white'
                  : 'bg-white/95 border-slate-200 text-slate-900'
              }`}
              style={{ filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.45))' }}
            >
              {/* Header Card Detail dengan Tombol Tutup [X] */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-700/40">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-full border ${
                        COLOR_CONFIG[selectedNode.type].badge
                      }`}
                    >
                      {COLOR_CONFIG[selectedNode.type].name}
                    </span>
                    <span className={`text-xs font-mono font-bold ${isDarkTheme ? 'text-slate-400' : 'text-slate-600'}`}>
                      Tahun {selectedNode.year}
                    </span>
                  </div>

                  <h3 className="text-base font-bold font-serif leading-snug">
                    {selectedNode.label}
                  </h3>
                  <p className={`text-[11px] font-medium mt-0.5 ${isDarkTheme ? 'text-amber-300/90' : 'text-amber-700'}`}>
                    {selectedNode.subLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInspector(false)}
                  className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                    isDarkTheme
                      ? 'text-slate-400 hover:text-white hover:bg-white/10'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  title="Tutup Panel Detail (Jadikan Kanvas Bersih)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Deskripsi Yuridis */}
              <div
                className={`p-3 rounded-xl border text-xs leading-relaxed mt-3.5 ${
                  isDarkTheme ? 'bg-black/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 font-bold mb-1 text-[10px] uppercase tracking-wider font-mono ${
                    isDarkTheme ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  <Info className={`w-3.5 h-3.5 ${isDarkTheme ? 'text-amber-400' : 'text-amber-600'}`} />
                  Konteks &amp; Posisi Yuridis
                </div>
                {selectedNode.description}
              </div>

              {/* Lokasi & Alasan Perubahan (Padat & Jelas) */}
              {(selectedNode.changedLocation || selectedNode.pasalImpact || selectedNode.causalReason) && (
                <div
                  className={`p-3 rounded-xl border text-xs leading-relaxed mt-2.5 space-y-2 ${
                    selectedNode.type === 'MERAH'
                      ? isDarkTheme
                        ? 'bg-red-950/20 border-red-800/50 text-red-300'
                        : 'bg-red-50 border-red-200 text-red-900'
                      : selectedNode.type === 'BIRU'
                      ? isDarkTheme
                        ? 'bg-sky-950/20 border-sky-800/50 text-sky-300'
                        : 'bg-sky-50 border-sky-200 text-sky-900'
                      : selectedNode.type === 'HIJAU'
                      ? isDarkTheme
                        ? 'bg-emerald-950/20 border-emerald-800/50 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : isDarkTheme
                      ? 'bg-amber-950/20 border-amber-800/50 text-amber-300'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[10px] uppercase tracking-wider font-mono flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Perubahan &amp; Dampak Pasal
                    </div>
                    {selectedNode.changeAction && (
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/20 border border-current/20">
                        {selectedNode.changeAction}
                      </span>
                    )}
                  </div>
                  {selectedNode.changedLocation && (
                    <div className="font-mono text-[11px] font-semibold">
                      Lokasi: {selectedNode.changedLocation}
                    </div>
                  )}
                  <div>{selectedNode.causalReason || selectedNode.pasalImpact}</div>
                  {selectedNode.slug && selectedNode.targetFocusPath && (
                    <Link
                      href={`/uu/${selectedNode.slug}?focus=${encodeURIComponent(selectedNode.targetFocusPath)}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 hover:opacity-80 pt-0.5"
                    >
                      <span>Buka Pasal Perubahan</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              {/* Hubungan Terhubung (Connected Relations) */}
              <div className="mt-3.5">
                <h5
                  className={`text-[10px] font-mono font-bold uppercase tracking-wider mb-1.5 ${
                    isDarkTheme ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  Hubungan Silsilah ({connectedEdges.length}):
                </h5>
                <div className="space-y-1">
                  {connectedEdges.map((edge) => {
                    const isOutgoing = edge.from === selectedNode.id;
                    const otherNode = nodes.find(
                      (n) => n.id === (isOutgoing ? edge.to : edge.from)
                    );
                    return (
                      <div
                        key={edge.id}
                        onClick={() => otherNode && setSelectedNodeId(otherNode.id)}
                        className={`p-2 rounded-xl border text-[11px] flex items-center justify-between cursor-pointer transition-all ${
                          isDarkTheme
                            ? 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{
                              backgroundColor: otherNode
                                ? COLOR_CONFIG[otherNode.type].stroke
                                : '#94A3B8',
                            }}
                          />
                          <span className="font-bold">{otherNode?.label || 'Simpul Hukum'}</span>
                        </div>
                        <span className={`text-[10px] font-mono ${isDarkTheme ? 'text-slate-400' : 'text-slate-600'}`}>
                          {edge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Button: Baca [Nama Peraturan] */}
              {selectedNode.slug && (
                <div className="pt-3 mt-3 border-t border-slate-700/40">
                  <Link
                    href={`/uu/${selectedNode.slug}`}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#94191C] to-[#B91C1C] hover:from-[#861619] hover:to-[#94191C] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Baca {selectedNode.label}</span>
                    <ArrowRight className="w-3 h-3 ml-auto shrink-0" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
  );
}
