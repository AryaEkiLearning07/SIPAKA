/** Memuat apps/api/.env (atau .env di root repo) ke process.env tanpa dependensi tambahan. Variabel yang sudah ada tidak ditimpa. */
import fs from 'node:fs';
import path from 'node:path';

for (const p of [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '../../.env')]) {
  if (!fs.existsSync(p)) continue;
  for (const raw of fs.readFileSync(p, 'utf-8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}
