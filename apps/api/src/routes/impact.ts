import { FastifyInstance } from 'fastify';
import { prisma } from '@sipaka/database';

/**
 * DAMPAK sebuah pasal/ayat — murni dari data (tabel provision_references, hasil ekstraksi rujukan
 * dari bunyi pasal). Setiap butir membawa kutipan bunyi sumbernya agar bisa diverifikasi.
 *  - masuk  : pasal lain yang MERUJUK pasal ini (ikut terdampak bila pasal ini berubah)
 *  - keluar : pasal yang dirujuk oleh pasal ini
 */
export function registerImpactRoutes(server: FastifyInstance): void {
  server.get('/api/v1/provisions/impact', async (request, reply) => {
    const { path } = request.query as { path?: string };
    if (!path || path.length > 300) return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'path wajib diisi.' });
    const like = path.replace(/[\\%_]/g, (c) => '\\' + c) + '/%';
    try {
      const incoming = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT sp.canonicalPath AS fromPath, sp.label AS fromLabel, li.slug AS instrumentSlug,
                li.title AS instrumentTitle, li.shortTitle AS instrumentShortTitle,
                pr.targetPath AS targetPath, pr.keterangan AS keterangan,
                (SELECT LEFT(r.content, 240) FROM provision_revisions r WHERE r.provisionId = sp.id
                   ORDER BY (r.effectiveUntil IS NULL) DESC, r.effectiveFrom DESC LIMIT 1) AS excerpt
           FROM provision_references pr
           JOIN provisions sp ON sp.id = pr.sourceProvisionId
           JOIN legal_instruments li ON li.id = sp.legalInstrumentId
          WHERE (pr.targetPath = ? OR pr.targetPath LIKE ?) AND sp.canonicalPath <> ?
          ORDER BY li.year, sp.orderIndex LIMIT 60`,
        path, like, path
      );
      const outgoing = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT pr.targetPath AS targetPath, pr.keterangan AS keterangan,
                tp.label AS targetLabel, li.slug AS instrumentSlug, li.title AS instrumentTitle, li.shortTitle AS instrumentShortTitle
           FROM provision_references pr
           JOIN provisions sp ON sp.id = pr.sourceProvisionId
           LEFT JOIN provisions tp ON tp.canonicalPath = pr.targetPath
           LEFT JOIN legal_instruments li ON li.id = tp.legalInstrumentId
          WHERE sp.canonicalPath = ? OR sp.canonicalPath LIKE ?
          ORDER BY pr.targetPath LIMIT 60`,
        path, like
      );
      return {
        path,
        source: 'provision_references (ekstraksi otomatis dari bunyi pasal; setiap butir menyertakan kutipan)',
        incoming,
        outgoing,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({ error: 'IMPACT_QUERY_FAILED' });
    }
  });
}
