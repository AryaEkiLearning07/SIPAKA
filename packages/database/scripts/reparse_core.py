"""
Parse ulang PDF resmi -> structured/<slug>.json (+ validasi dengan pagar kelengkapan).
Tidak menyentuh DB. Setelah ini pakai seed/reload-tree.ts untuk memuat ke DB lokal.

  python reparse_core.py uu-no-35-tahun-2009 uu-no-7-tahun-2017 ...
PDF dibaca dari seed/pdfs/<slug>.pdf (diunduh oleh verify_against_pdf.py).
"""
import hashlib, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import parse_general
from validate import validate

SEED = Path(__file__).resolve().parent.parent / "seed"

def main():
    for slug in sys.argv[1:]:
        pdf = SEED / "pdfs" / f"{slug}.pdf"
        if not pdf.exists():
            print(f"{slug}: PDF tidak ada"); continue
        sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
        doc = parse_general.parse(str(pdf), slug, "", sha)
        # pertahankan URL sumber dari file lama bila ada
        old = SEED / "structured" / f"{slug}.json"
        if old.exists():
            try:
                u = json.loads(old.read_text(encoding="utf-8")).get("source", {}).get("url")
                if u: doc["source"]["url"] = u
            except Exception:
                pass
        r = validate(doc)
        doc["validation"] = {"skor": r["skor"], "keputusan": r["keputusan"], "issues": r["issues"],
                             "publishMode": "AUTO_PUBLISH" if r["keputusan"] == "PASS" else "QUARANTINE"}
        old.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
        st = doc["stats"]
        print(f"{slug}: pasal {st['pasal']}/{st['pasal_di_pdf']} cakupan {st['cakupan']} skor {r['skor']} {r['keputusan']}")
        for i in r["issues"][:3]:
            print("    -", i[:140])

if __name__ == "__main__":
    main()
