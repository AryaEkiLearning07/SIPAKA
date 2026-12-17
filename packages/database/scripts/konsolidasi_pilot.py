"""Pilot konsolidasi per pasal (lokal, tanpa tulis DB): naskah dasar + urutan UU pengubah -> naskah gabungan.
Pemakaian: python konsolidasi_pilot.py <slug-dasar> <slug-pengubah-berurutan...> --out laporan.md"""
import os, re, sys
from urllib.parse import urlparse
import pymysql
sys.path.insert(0, os.path.dirname(__file__))
import parse_amendments as pa

def db():
    u = urlparse(os.environ['DATABASE_URL'])
    return pymysql.connect(host=u.hostname, port=u.port or 3306, user=u.username, password=u.password or '', database=u.path.lstrip('/'))

def pasal_dasar(cur, slug):
    cur.execute("select p.id,p.parentId,p.type,p.label,p.orderIndex,(select r.content from provision_revisions r where r.provisionId=p.id order by r.createdAt limit 1) from provisions p join legal_instruments i on i.id=p.legalInstrumentId where i.slug=%s order by p.orderIndex", (slug,))
    rows = cur.fetchall()
    kids = {}
    for r in rows: kids.setdefault(r[1], []).append(r)
    def teks(n):
        out = [n[5] or ''] if n[2] != 'PASAL' else []
        for k in kids.get(n[0], []):
            if k[2] in ('AYAT','HURUF','ANGKA'): out.append((k[3].replace('Ayat ','').replace('Huruf ','') + ' ' + (k[5] or '')).strip())
            for g in kids.get(k[0], []): out.append(teks(g) if g[2]!='HURUF' else (g[3].replace('Huruf ','')+'. '+(g[5] or '')))
        return '\n'.join(x for x in out if x)
    res = {}
    for r in rows:
        if r[2] == 'PASAL':
            res[re.sub(r'(?i)^pasal\s+', '', r[3]).strip().upper()] = teks(r)
    return res

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    out = sys.argv[sys.argv.index('--out')+1]; a.remove(out)
    base, amenders = a[0], a[1:]
    cur = db().cursor()
    naskah = pasal_dasar(cur, base)
    L = [f'# Pilot konsolidasi {base}\nPasal dasar: {len(naskah)}\n']
    for am in amenders:
        r = pa.proses(am)
        L.append(f'\n## Pengubah {am}: angka {r["angka_total"]}, terbaca {r["angka_terbaca"]} ({r["cakupan"]*100:.0f}%)\n')
        for o in r['operasi']:
            p = o['pasal'].upper(); sebelum = naskah.get(p)
            if o['op'] == 'ADD':
                st = 'GAGAL: pasal sudah ada' if sebelum is not None else 'OK'
                if st == 'OK': naskah[p] = o['isi']
            elif o['op'] == 'REPEAL':
                st = 'OK' if sebelum is not None else 'GAGAL: pasal tidak ada'
                if st == 'OK': naskah[p] = '(dihapus)'
            else:
                st = 'OK' if sebelum is not None else 'GAGAL: pasal tidak ada'
                if st == 'OK': naskah[p] = o['isi']
            L.append(f'### angka {o["angka"]} {o["op"]} Pasal {p} [{st}]')
            if o['op'] != 'ADD' and sebelum is not None: L.append('**Sebelum:**\n> ' + sebelum[:500].replace('\n', '\n> '))
            if o['op'] != 'REPEAL': L.append('**Sesudah:**\n> ' + o['isi'][:500].replace('\n', '\n> '))
        L.append('\nTidak didukung (perlu tinjauan): ' + '; '.join(f'angka {t["angka"]}' for t in r['tidak_didukung']))
    open(out, 'w', encoding='utf-8').write('\n'.join(L))
    print('pasal akhir', len(naskah))
