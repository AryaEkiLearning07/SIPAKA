/**
 * Ganti POHON PASAL saja untuk peraturan yang sudah ada (tanpa menghapus peraturannya).
 *
 * Beda dengan ingest-json.ts --force (yang menghapus + membuat ulang peraturan dan menghilangkan
 * status, relasi, dan dokumen sumber), skrip ini MEMPERTAHANKAN: status, relasi, source_documents,
 * metadata. Yang diganti hanya provisions + revisinya, plus skor/mode/konsiderans/penutup.
 *
 * Pagar keselamatan (menolak, bukan memaksa):
 *  - peraturan harus sudah ada (slug cocok);
 *  - ditolak bila ada changeset (target/pengubah) atau anotasi putusan yang menempel pada pasalnya;
 *  - ditolak bila JSON baru memuat lebih sedikit pasal daripada yang ada di DB, kecuali --izinkan-lebih-sedikit.
 *
 * Pemakaian:  npx tsx ./seed/reload-tree.ts [--dry] [--izinkan-lebih-sedikit] <slug> [<slug> ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/index';
import type { ProvisionNode } from '@sipaka/types';

const STRUCT = path.join(__dirname, '..', 'seed', 'structured');

async function seedTree(instId: string, nodes: ProvisionNode[], parentId: string | null, seen = new Set<string>()): Promise<number> {
  let count = 0;
  for (const node of nodes) {
    let cPath = node.canonicalPath;
    if (seen.has(cPath)) {
      let k = 2;
      while (seen.has(`${cPath}-dup${k}`)) k++;
      cPath = `${cPath}-dup${k}`;
    }
    seen.add(cPath);
    const row = await prisma.provision.create({
      data: { legalInstrumentId: instId, parentId, type: node.type, orderIndex: node.orderIndex,
              label: node.label, title: node.title ?? null, canonicalPath: cPath },
    });
    await prisma.provisionRevision.create({
      data: { provisionId: row.id, versionTag: node.versionTag || 'ORIGINAL', content: node.content || '',
              effectiveFrom: new Date(), changeSetId: null },
    });
    count += 1 + (await seedTree(instId, node.children ?? [], row.id, seen));
  }
  return count;
}

async function one(slug: string, dry: boolean, boleh: boolean): Promise<string> {
  const file = path.join(STRUCT, `${slug}.json`);
  if (!fs.existsSync(file)) return `LEWATI ${slug}: JSON tidak ada`;
  const doc = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const inst = await prisma.legalInstrument.findUnique({ where: { slug }, select: { id: true } });
  if (!inst) return `LEWATI ${slug}: belum ada di DB (pakai ingest-json.ts)`;

  const cs = await prisma.changeSet.count({ where: { OR: [{ targetInstrumentId: inst.id }, { amendingInstrumentId: inst.id }] } });
  if (cs > 0) return `TOLAK ${slug}: ${cs} changeset menempel`;
  const ann = await prisma.judicialAnnotation.count({ where: { provision: { legalInstrumentId: inst.id } } });
  if (ann > 0) return `TOLAK ${slug}: ${ann} anotasi putusan menempel`;

  const lama = await prisma.provision.count({ where: { legalInstrumentId: inst.id, type: 'PASAL' } });
  const baru: number = doc.stats?.pasal ?? 0;
  if (baru < lama && !boleh) return `TOLAK ${slug}: pasal baru ${baru} < lama ${lama}`;
  if (dry) return `DRY ${slug}: pasal ${lama} -> ${baru}, skor ${doc.validation?.skor}, mode ${doc.validation?.publishMode}`;

  await prisma.provision.deleteMany({ where: { legalInstrumentId: inst.id } });
  const n = await seedTree(inst.id, doc.nodes, null);
  await prisma.legalInstrument.update({
    where: { id: inst.id },
    data: {
      confidenceScore: doc.validation?.skor ?? null,
      publishMode: doc.validation?.publishMode === 'AUTO_PUBLISH' ? 'AUTO_PUBLISH' : 'QUARANTINE',
      preambleJson: (doc.preamble ?? null) as unknown as object,
      penutupTeks: doc.penutup ?? null,
    },
  });
  return `GANTI ${slug}: pasal ${lama} -> ${baru}, ${n} provisions, skor ${doc.validation?.skor}, mode ${doc.validation?.publishMode}`;
}

async function main() {
  const args = process.argv.slice(2);
  const dry = args.includes('--dry');
  const boleh = args.includes('--izinkan-lebih-sedikit');
  for (const slug of args.filter((a) => !a.startsWith('--'))) {
    try { console.log('  ' + (await one(slug, dry, boleh))); }
    catch (e) { console.log(`  GAGAL ${slug}: ${(e as Error).message.slice(0, 160)}`); }
  }
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
