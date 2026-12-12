export interface DiffRun {
  type: 'unchanged' | 'added' | 'removed';
  value: string;
}

const wordCount = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) ?? []).length;

/**
 * Pembersihan semantik diff: potongan "tetap" yang pendek (<= maxGapWords kata) di antara dua perubahan
 * digabung ke dalam perubahan itu, lalu hapusan ditampilkan lebih dulu dan tambahan sesudahnya.
 * Tanpa ini, diff per kata pada kalimat yang banyak berubah tampak seperti kata-kata yang diselang-seling
 * dan sulit dibaca. Teks hasil tetap sama persis: yang digabung hanya cara penandaannya.
 */
export function tidyDiff(runs: DiffRun[], maxGapWords = 3): DiffRun[] {
  // Gabungkan token bertipe sama yang berurutan
  const merged: DiffRun[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.type === r.type) last.value += r.value;
    else merged.push({ type: r.type, value: r.value });
  }

  const out: DiffRun[] = [];
  let cluster: { rem: string; add: string } | null = null;
  const flush = () => {
    if (!cluster) return;
    if (cluster.rem) out.push({ type: 'removed', value: cluster.rem });
    if (cluster.add) out.push({ type: 'added', value: cluster.add });
    cluster = null;
  };

  merged.forEach((run, i) => {
    if (run.type !== 'unchanged') {
      cluster ??= { rem: '', add: '' };
      if (run.type === 'removed') cluster.rem += run.value;
      else cluster.add += run.value;
      return;
    }
    const nextIsChange = i < merged.length - 1 && merged[i + 1].type !== 'unchanged';
    if (cluster && nextIsChange && wordCount(run.value) <= maxGapWords) {
      cluster.rem += run.value;
      cluster.add += run.value;
      return;
    }
    flush();
    out.push(run);
  });
  flush();
  return out;
}
