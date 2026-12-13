/**
 * Tingkat hierarki peraturan perundang-undangan (UU 12/2011 Pasal 7 ayat (1); jenis lain Pasal 8).
 * Dihitung dari jenis peraturan di database, bukan ditulis tangan per peraturan.
 *   1 UUD 1945 | 2 TAP MPR | 3 UU/Perppu | 4 PP | 5 Perpres | 6 Perda Provinsi | 7 Perda Kabupaten/Kota
 *   0 = di luar 7 tingkat (Permen, peraturan kepala daerah, dll.; berlaku bila diperintahkan peraturan lebih tinggi, Pasal 8)
 */
export interface HierarchyInfo { level: number; label: string }

const MAP: Record<string, HierarchyInfo> = {
  UUD1945: { level: 1, label: 'UUD 1945' },
  TAP_MPR: { level: 2, label: 'Ketetapan MPR' },
  UU: { level: 3, label: 'Undang-Undang' },
  PERPPU: { level: 3, label: 'Perppu (setingkat UU)' },
  PP: { level: 4, label: 'Peraturan Pemerintah' },
  PERPRES: { level: 5, label: 'Peraturan Presiden' },
  PERDA_PROV: { level: 6, label: 'Perda Provinsi' },
  QANUN: { level: 6, label: 'Qanun (Perda khusus Aceh)' },
  PERDA_KABKOT: { level: 7, label: 'Perda Kabupaten/Kota' },
  PERMEN: { level: 0, label: 'Peraturan Menteri (di luar 7 tingkat, Pasal 8)' },
  PERGUB: { level: 0, label: 'Peraturan Gubernur (di luar 7 tingkat, Pasal 8)' },
  PERBUP: { level: 0, label: 'Peraturan Bupati (di luar 7 tingkat, Pasal 8)' },
  PERWALI: { level: 0, label: 'Peraturan Wali Kota (di luar 7 tingkat, Pasal 8)' },
};

export function hierarchyOf(type: string | null | undefined): HierarchyInfo {
  return MAP[String(type)] ?? { level: 0, label: String(type ?? 'tidak diketahui') };
}
