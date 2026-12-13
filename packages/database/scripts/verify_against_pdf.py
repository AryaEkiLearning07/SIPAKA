"""
Pembanding teks DB vs PDF resmi (hanya MEMBACA DB; tidak menulis ke DB).

Untuk tiap slug:
  1. Ambil alamat unduh resmi dari source_documents (JDIH BPK), unduh PDF sekali ke seed/pdfs/<slug>.pdf
     (folder ini di-gitignore). Pengunduhan pelan (--delay), User-Agent jelas, hanya URL /Download/ publik.
  2. Ekstrak teks (PyMuPDF), kumpulkan judul pasal yang berdiri sendiri pada satu baris ("Pasal 27A").
  3. Bandingkan dengan label PASAL di DB -> cakupan, pasal hilang di DB, pasal ekstra di DB.

Catatan: UU perubahan memuat kutipan pasal UU induk, jadi perbandingan 1:1 hanya bermakna untuk UU induk.
Hasil ini indikator kelengkapan, BUKAN bukti kebenaran isi pasal.
"""
import argparse, os, re, sys, time, urllib.parse, urllib.request
import pymysql

HERE = os.path.dirname(os.path.abspath(__file__))
PDF_DIR = os.path.normpath(os.path.join(HERE, "..", "seed", "pdfs"))
UA = "SIPAKA-verifier/1.0 (riset hukum non-komersial; sipaka.my.id)"

CORE = """uu-1-2023 uu-no-20-tahun-2025 uu-no-1-tahun-2026 ite uu-1-2024 uu-19-2016 uu-no-27-tahun-2022
uu-no-35-tahun-2014 uu-no-23-tahun-2002 uu-no-35-tahun-2009 uu-no-31-tahun-1999 uu-no-20-tahun-2001 uu-8-1999
uu-no-13-tahun-2003 uu-no-6-tahun-2023 uu-no-1-tahun-1974 uu-no-16-tahun-2019 uu-no-5-tahun-1960 uu-no-8-tahun-2010
uu-no-7-tahun-2017 uu-no-23-tahun-2014 uu-no-40-tahun-2007 uu-no-2-tahun-2002 uu-no-17-tahun-2023
uu-no-30-tahun-2014 uu-no-12-tahun-2011 uu-no-37-tahun-2004 uu-no-20-tahun-2003 uu-no-2-tahun-2012
uu-no-4-tahun-1979 uu-no-24-tahun-2003""".split()

def conn():
    p = urllib.parse.urlparse(os.environ["DATABASE_URL"])
    return pymysql.connect(host=p.hostname, port=p.port or 3307, user=p.username or "root",
                           password=p.password or "", database=p.path.lstrip("/"), charset="utf8mb4")

def fetch(url, dest, delay):
    if os.path.exists(dest) and os.path.getsize(dest) > 1000:
        return True
    time.sleep(delay)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        data = urllib.request.urlopen(req, timeout=60).read()
    except Exception as e:
        print(f"  gagal unduh: {e}")
        return False
    if not data.startswith(b"%PDF"):
        print("  bukan PDF")
        return False
    os.makedirs(PDF_DIR, exist_ok=True)
    open(dest, "wb").write(data)
    return True

HEAD = re.compile(r"^\s*Pasal\s+(\d+)\s*([A-Z]?)\s*\.?\s*$")

def pdf_pasal(path):
    import fitz
    doc = fitz.open(path)
    labels, chars = set(), 0
    for page in doc:
        t = page.get_text()
        chars += len(t)
        for line in t.splitlines():
            m = HEAD.match(line)
            if m:
                suf = m.group(2)
                num = m.group(1)
                # salah baca OCR: "Pasal 2I" = 21, "Pasal 7O" = 70 (I/O bukan sufiks pasal yang sah)
                if suf in ("I", "O"):
                    num, suf = num + ("1" if suf == "I" else "0"), ""
                labels.add(f"Pasal {int(num)}{suf}")
    return labels, chars, len(doc)

def key(lbl):
    m = re.match(r"Pasal (\d+)([A-Z]?)", lbl)
    return (int(m.group(1)), m.group(2)) if m else (10**9, lbl)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--slugs", nargs="*")
    ap.add_argument("--delay", type=float, default=1.5)
    ap.add_argument("--type", help="periksa SEMUA peraturan bertipe ini (mis. UU) yang punya URL unduh resmi")
    ap.add_argument("--csv", help="tulis hasil ke berkas CSV (resumable: slug yang sudah ada dilewati)")
    a = ap.parse_args()
    db = conn(); cur = db.cursor()
    if a.type:
        cur.execute("select distinct i.slug from legal_instruments i join source_documents s on s.legalInstrumentId=i.id "
                    "where i.type=%s and s.originalUrl like %s order by i.year desc, i.number desc", (a.type, "%/Download/%"))
        slugs = [r[0] for r in cur.fetchall()]
    else:
        slugs = a.slugs or CORE
    sudah = set()
    if a.csv and os.path.exists(a.csv):
        sudah = {l.split(",")[0] for l in open(a.csv, encoding="utf-8").read().splitlines()[1:]}
    elif a.csv:
        open(a.csv, "w", encoding="utf-8").write("slug,pdf,db,cakupan_persen,hilang,ekstra,catatan\n")
    print(f"{'slug':<24}{'pdf':>5}{'db':>5}{'cakupan':>9}{'hilang':>8}{'ekstra':>8}  catatan")
    for slug in slugs:
        if slug in sudah:
            continue
        cur.execute("select s.originalUrl from source_documents s join legal_instruments i on i.id=s.legalInstrumentId "
                    "where i.slug=%s and s.originalUrl like %s limit 1", (slug, "%/Download/%"))
        r = cur.fetchone()
        if not r:
            print(f"{slug:<24}{'-':>5}{'-':>5}{'-':>9}{'-':>8}{'-':>8}  tidak ada URL unduh resmi di DB"); continue
        dest = os.path.join(PDF_DIR, slug + ".pdf")
        if not fetch(r[0], dest, a.delay):
            print(f"{slug:<24}  gagal mengambil PDF"); continue
        labels, chars, pages = pdf_pasal(dest)
        cur.execute("select p.label from provisions p join legal_instruments i on i.id=p.legalInstrumentId "
                    "where i.slug=%s and p.type='PASAL'", (slug,))
        dbl = set()
        for (l,) in cur.fetchall():
            m = re.match(r"^Pasal\s+(\d+)\s*([A-Za-z]?)", l.strip())
            if m: dbl.add(f"Pasal {int(m.group(1))}{m.group(2).upper()}")
        note = ""
        if chars < 200 * pages: note = "PDF pindaian/teks sedikit (perlu OCR)"
        if not labels: note = note or "judul pasal tidak terdeteksi di PDF"
        inter = labels & dbl
        cov = f"{100*len(inter)//len(labels)}%" if labels else "-"
        miss = sorted(labels - dbl, key=key); extra = sorted(dbl - labels, key=key)
        print(f"{slug:<24}{len(labels):>5}{len(dbl):>5}{cov:>9}{len(miss):>8}{len(extra):>8}  {note}", flush=True)
        if a.csv:
            pct = (100 * len(inter) // len(labels)) if labels else ""
            open(a.csv, "a", encoding="utf-8").write(f"{slug},{len(labels)},{len(dbl)},{pct},{len(miss)},{len(extra)},{note}\n")
        if miss: print(f"    hilang di DB (contoh): {', '.join(miss[:8])}")

if __name__ == "__main__":
    main()
