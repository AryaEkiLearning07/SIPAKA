"""
Parse ulang massal peraturan yang cakupannya rendah menurut laporan verifikasi.
Membaca seed/reports/verifikasi_uu.csv, memilih cakupan < --below (default 95) yang PDF-nya sudah ada,
parse + validasi paralel, tulis structured/<slug>.json, simpan ringkasan ke seed/reports/reparse_hasil.csv.
Tidak menyentuh DB (pemuatan lewat seed/reload-tree.ts, yang punya pagar sendiri).
"""
import argparse, concurrent.futures as cf, csv, hashlib, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
SEED = HERE.parent / "seed"


def kerja(slug: str):
    import parse_general
    from validate import validate
    pdf = SEED / "pdfs" / f"{slug}.pdf"
    if not pdf.exists():
        return slug, None, "PDF tidak ada"
    try:
        doc = parse_general.parse(str(pdf), slug, "", hashlib.sha256(pdf.read_bytes()).hexdigest())
    except Exception as e:  # PDF rusak dsb.
        return slug, None, f"gagal parse: {str(e)[:80]}"
    out = SEED / "structured" / f"{slug}.json"
    if out.exists():
        try:
            u = json.loads(out.read_text(encoding="utf-8")).get("source", {}).get("url")
            if u:
                doc["source"]["url"] = u
        except Exception:
            pass
    r = validate(doc)
    doc["validation"] = {"skor": r["skor"], "keputusan": r["keputusan"], "issues": r["issues"],
                         "publishMode": "AUTO_PUBLISH" if r["keputusan"] == "PASS" else "QUARANTINE"}
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    st = doc["stats"]
    return slug, (st["pasal"], st["pasal_di_pdf"], st["cakupan"], r["skor"], r["keputusan"]), ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=str(SEED / "reports" / "verifikasi_uu.csv"))
    ap.add_argument("--below", type=int, default=95)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--slugs-dari-csv-kosong", action="store_true", help="pilih yang cakupannya kosong (judul pasal tidak terdeteksi)")
    ap.add_argument("--min-pdf", type=int, default=3, help="abaikan dokumen dengan judul pasal PDF < ini")
    a = ap.parse_args()
    target = []
    for r in csv.DictReader(open(a.csv, encoding="utf-8")):
        if a.slugs_dari_csv_kosong:
            if r["cakupan_persen"] == "":
                target.append(r["slug"])
            continue
        try:
            pct, pdfn = int(r["cakupan_persen"]), int(r["pdf"])
        except ValueError:
            continue
        if pct < a.below and pdfn >= a.min_pdf:
            target.append(r["slug"])
    print(f"{len(target)} dokumen akan diparse ulang", flush=True)
    hasil = SEED / "reports" / "reparse_hasil.csv"
    hasil.write_text("slug,pasal,pasal_di_pdf,cakupan,skor,keputusan,catatan\n", encoding="utf-8")
    with cf.ProcessPoolExecutor(max_workers=a.workers) as ex, hasil.open("a", encoding="utf-8") as f:
        for slug, res, cat in ex.map(kerja, target):
            f.write(f"{slug},{','.join(str(x) for x in res) if res else ',,,,'},{cat}\n")
            f.flush()
            print(slug, res or cat, flush=True)


if __name__ == "__main__":
    main()
