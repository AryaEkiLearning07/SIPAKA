"""
Tambahkan UU inti yang belum ada di katalog: parse PDF resmi -> validasi -> structured JSON ->
metadata katalog -> (ingest ke DB lokal via ingest-json.ts) -> catat source_documents.

  python add_missing_uu.py            # siapkan JSON + metadata saja (tidak menulis DB)
  python add_missing_uu.py --db       # + ingest ke DB lokal dan catat sumber

Sumber PDF: JDIH BPK (dari _akuisisi-log.json) atau peraturan.go.id/files/... (diunduh pelan).
Status awal BERLAKU (default ingest) -> WAJIB diverifikasi: load_relations.py untuk yang punya
detailsId BPK; sisanya ditandai manual di laporan.
"""
import hashlib, json, os, subprocess, sys, time, urllib.parse, uuid
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import parse_general
from validate import validate

SEED = HERE.parent / "seed"
PDFS = SEED / "pdfs"
STRUCT = SEED / "structured"
UA = "SIPAKA-verifier/1.0 (riset hukum non-komersial; sipaka.my.id)"

# (nomor, tahun, tentang, url_pdf_cadangan atau None bila ada di _akuisisi-log)
DAFTAR = [
    (12, 2022, "Tindak Pidana Kekerasan Seksual", None),
    (23, 2004, "Penghapusan Kekerasan dalam Rumah Tangga", None),
    (14, 2008, "Keterbukaan Informasi Publik", None),
    (39, 1999, "Hak Asasi Manusia", "https://peraturan.go.id/files/uu39-1999.pdf"),
    (11, 2012, "Sistem Peradilan Pidana Anak", None),
    (28, 2014, "Hak Cipta", "https://peraturan.go.id/files/uu28-2014bt.pdf"),
    (18, 2003, "Advokat", None),
]


def unduh(url: str, dest: Path):
    time.sleep(2.0)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    data = urllib.request.urlopen(req, timeout=90).read()
    if not data.startswith(b"%PDF"):
        raise RuntimeError("bukan PDF")
    dest.write_bytes(data)


def main():
    pakai_db = "--db" in sys.argv
    log = json.loads((STRUCT / "_akuisisi-log.json").read_text(encoding="utf-8"))
    log_by = {(int(e["nomor"]), int(e["tahun"])): e for e in log}
    rich_path = STRUCT / "catalog-rich.jsonl"
    rich_ada = {json.loads(l).get("slug") for l in rich_path.read_text(encoding="utf-8").splitlines() if l.strip()}
    laporan = []
    for nomor, tahun, tentang, url_cad in DAFTAR:
        slug = f"uu-no-{nomor}-tahun-{tahun}"
        pdf = PDFS / f"{slug}.pdf"
        e = log_by.get((nomor, tahun))
        if not pdf.exists():
            lama = Path(e["pdf"]) if e and Path(e["pdf"]).exists() else None
            if lama:
                pdf.write_bytes(lama.read_bytes())
            elif url_cad:
                unduh(url_cad, pdf)
            else:
                print(f"{slug}: PDF tidak tersedia"); continue
        sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
        sumber = (e["details"] if e else url_cad)
        doc = parse_general.parse(str(pdf), slug, sumber, sha)
        r = validate(doc)
        doc["source"]["url"] = sumber
        doc["validation"] = {"skor": r["skor"], "keputusan": r["keputusan"], "issues": r["issues"],
                             "publishMode": "AUTO_PUBLISH" if r["keputusan"] == "PASS" else "QUARANTINE"}
        (STRUCT / f"{slug}.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
        if slug not in rich_ada:
            did = sumber.rstrip("/").split("/")[-1] if "bpk.go.id/Details" in str(sumber) else None
            meta = {"detailsId": did, "slug": slug, "nomor": nomor, "tahun": tahun, "jenis": "UU",
                    "judul": f"Undang-Undang Nomor {nomor} Tahun {tahun} tentang {tentang}",
                    "tentang": tentang, "pdfUrl": url_cad or (e["pdf"] if e else None),
                    "sumberPdf": sumber, "scrapedAt": time.strftime("%Y-%m-%dT%H:%M:%S+00:00", time.gmtime())}
            with rich_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(meta, ensure_ascii=False) + "\n")
        st = doc["stats"]
        print(f"{slug}: pasal {st['pasal']}/{st['pasal_di_pdf']} cakupan {st['cakupan']} skor {r['skor']} {r['keputusan']}")
        laporan.append((slug, sumber, sha, pdf.stat().st_size))

    if not pakai_db:
        print("Selesai tanpa DB. Jalankan lagi dengan --db untuk ingest."); return

    root = HERE.parent.parent.parent
    tsx = root / "apps/api/node_modules/tsx/dist/cli.mjs"
    slugs = [s for s, *_ in laporan]
    out = subprocess.run(["node", str(tsx), str(SEED / "ingest-json.ts"), "--force", *slugs],
                         cwd=str(root), capture_output=True, text=True, timeout=600)
    print((out.stdout or "")[-1500:], (out.stderr or "")[-300:])

    import pymysql
    p = urllib.parse.urlparse(os.environ["DATABASE_URL"])
    db = pymysql.connect(host=p.hostname, port=p.port or 3307, user=p.username or "root",
                         password=p.password or "", database=p.path.lstrip("/"), charset="utf8mb4")
    cur = db.cursor()
    for slug, sumber, sha, size in laporan:
        cur.execute("select id from legal_instruments where slug=%s", (slug,))
        r = cur.fetchone()
        if not r:
            print(f"{slug}: belum ada di DB, lewati source_documents"); continue
        cur.execute("select count(*) from source_documents where legalInstrumentId=%s", (r[0],))
        if cur.fetchone()[0]:
            continue
        inst = "JDIH BPK (peraturan.bpk.go.id)" if "bpk.go.id" in str(sumber) else "peraturan.go.id (Kementerian Hukum)"
        cur.execute(
            "insert into source_documents (id,legalInstrumentId,originalUrl,storagePath,mimeType,fileHashSha256,"
            "fileSizeBytes,sourceInstitution,ingestMethod,downloadedAt,isVerified,createdAt) "
            "values (%s,%s,%s,'','application/pdf',%s,%s,%s,'SCRAPER',NOW(3),0,NOW(3))",
            (uuid.uuid4().hex, r[0], str(sumber), sha, size, inst))
    db.commit()
    print("source_documents dicatat.")


if __name__ == "__main__":
    main()
