"""
Mengisi tabel source_documents (provenance) dari berkas hasil parsing seed/structured/*.json.

Sumber data: field `source.sha256`, `source.url.pdfUrl`, `source.penerbit` yang dicatat saat unduh PDF.
Yang dicatat HANYA yang benar-benar ada di berkas. isVerified tetap FALSE: hash tercatat dari
unduhan otomatis; verifikasi manusia terhadap PDF resmi dilakukan terpisah (kurator).

Pemakaian: python ingest_source_documents.py [--apply]
"""
import argparse, glob, json, sys, uuid
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import pymysql
from extract_provision_refs import db_config  # reuse pembacaan DATABASE_URL

STRUCT = Path(__file__).parent.parent / "seed" / "structured"

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--apply", action="store_true"); a = ap.parse_args()
    conn = pymysql.connect(**db_config(), charset="utf8mb4"); cur = conn.cursor()
    cur.execute("SELECT slug, id FROM legal_instruments WHERE slug IS NOT NULL")
    by_slug = dict(cur.fetchall())
    cur.execute("SELECT legalInstrumentId, fileHashSha256 FROM source_documents")
    have = set(cur.fetchall())
    rows, skipped = [], {"tanpa_instrumen": 0, "tanpa_hash_atau_url": 0, "sudah_ada": 0}
    for f in glob.glob(str(STRUCT / "*.json")):
        if Path(f).name.startswith("_"): continue
        try: d = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        if not isinstance(d, dict): continue
        s = d.get("source")
        if not isinstance(s, dict): skipped["tanpa_hash_atau_url"] += 1; continue
        url = (s.get("url") or {}).get("pdfUrl") if isinstance(s.get("url"), dict) else None
        sha = s.get("sha256")
        iid = by_slug.get(d.get("slug") or Path(f).stem)
        if not iid: skipped["tanpa_instrumen"] += 1; continue
        if not sha or not url: skipped["tanpa_hash_atau_url"] += 1; continue
        if (iid, sha) in have: skipped["sudah_ada"] += 1; continue
        rows.append((uuid.uuid4().hex, iid, url[:190], "", sha, 0, (s.get("penerbit") or "JDIH BPK")[:190]))
    print(f"Siap dimasukkan: {len(rows)} | dilewati: {skipped}")
    if a.apply and rows:
        cur.executemany(
            "INSERT INTO source_documents (id, legalInstrumentId, originalUrl, storagePath, fileHashSha256, fileSizeBytes, sourceInstitution, ingestMethod, isVerified) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,'SCRAPER',0)", rows)
        conn.commit(); print("DITULIS:", len(rows))
    elif not a.apply: print("DRY-RUN (tambahkan --apply untuk menulis)")

if __name__ == "__main__": main()
