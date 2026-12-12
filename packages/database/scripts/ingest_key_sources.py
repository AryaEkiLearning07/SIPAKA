"""Unduh PDF resmi untuk UU inti demo (slug manual), hitung SHA-256 sendiri, catat di source_documents.
Memeriksa judul di halaman 1 PDF sebelum mencatat (agar URL salah tidak tercatat)."""
import hashlib, json, sys, urllib.request, uuid, io, re
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import pymysql
from extract_provision_refs import db_config
from pdfminer.high_level import extract_text

KEY = {"ite": "Informasi dan Transaksi Elektronik", "uu-1-2024": "Informasi dan Transaksi Elektronik",
       "uu-19-2016": "Informasi dan Transaksi Elektronik", "uu-1-2023": "Kitab Undang-Undang Hukum Pidana",
       "uu-8-1999": "Perlindungan Konsumen"}
# URL dari crawler (seed/structured/<slug>.json) - bukan dari peta tulis-tangan lama.
OVERRIDE = {
  "ite": "https://peraturan.bpk.go.id/Download/26683/UU%20Nomor%2011%20Tahun%202008.pdf",
  "uu-1-2023": "https://peraturan.bpk.go.id/Download/287456/UU%20Nomor%201%20Tahun%202023.pdf",
  "uu-1-2024": "https://peraturan.bpk.go.id/Download/332870/UU%20Nomor%201%20Tahun%202024.pdf",
  "uu-19-2016": "https://peraturan.bpk.go.id/Download/26676/UU%20Nomor%20%2019%20Tahun%202016.pdf",
}
conn = pymysql.connect(**db_config(), charset="utf8mb4"); cur = conn.cursor()
for slug, kata in KEY.items():
    cur.execute("SELECT id, number, year FROM legal_instruments WHERE slug=%s", (slug,))
    r = cur.fetchone()
    if not r: print(slug, "tidak ada di DB"); continue
    iid, number, year = r
    cur.execute("SELECT 1 FROM source_documents WHERE legalInstrumentId=%s", (iid,))
    if cur.fetchone(): print(slug, "sudah ada"); continue
    import urllib.request as U
    api = json.load(U.urlopen(f"http://localhost:4000/api/v1/instruments/{slug}", timeout=30))
    url = OVERRIDE.get(slug) or None
    if not url:
        print(slug, "tidak ada URL terverifikasi -> dilewati"); continue
    if not url: print(slug, "TANPA pdfUrl di API -> dilewati"); continue
    try:
        data = U.urlopen(U.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=90).read()
        txt = extract_text(io.BytesIO(data), maxpages=2)
    except Exception as e:
        print(slug, "GAGAL unduh:", e, url); continue
    print(slug, "panjang teks hal.1-2:", len(txt.strip()), "| cuplikan:", re.sub(r"\s+"," ",txt)[:140])
    ok = kata.lower() in re.sub(r"\s+", " ", txt).lower() and str(year) in txt
    print(slug, len(data), "judul/tahun cocok:", ok)
    if not ok: continue
    cur.execute("INSERT INTO source_documents (id, legalInstrumentId, originalUrl, storagePath, fileHashSha256, fileSizeBytes, sourceInstitution, ingestMethod, isVerified) VALUES (%s,%s,%s,'',%s,%s,%s,'SCRAPER',0)",
                (uuid.uuid4().hex, iid, url[:190], hashlib.sha256(data).hexdigest(), len(data), "JDIH BPK (peraturan.bpk.go.id)"))
    conn.commit()
