"""
Panen relasi resmi dari halaman detail JDIH BPK (peraturan.bpk.go.id/Details/<id>).

Sumber kebenaran relasi: blok "STATUS PERATURAN" di tiap halaman —
  Mengubah / Diubah dengan / Mencabut / Dicabut dengan / Dicabut sebagian dengan
  (+ catatan pasal yang terdampak, mis. "Pasal 27 ayat (1), Pasal 45 ...")
  dan putusan Uji Materi (MK/MA) bila ada.

Aturan main:
  * Hanya membaca halaman publik yang diizinkan robots.txt (/Details/ tidak di-Disallow).
  * Pelan (default 1,2 dtk/permintaan), User-Agent jelas, dapat dilanjutkan (cache per detailsId).
  * TIDAK menulis ke database. Keluaran: seed/relations_cache/<detailsId>.json
    -> dimuat terpisah oleh load_relations.py setelah ditinjau.

Pemakaian:
  python harvest_relations.py --types UU            # urutan prioritas: UU dulu
  python harvest_relations.py --limit 20            # uji kecil
"""
import argparse
import html as htmllib
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

BASE = "https://peraturan.bpk.go.id"
UA = "Mozilla/5.0 (SIPAKA riset akademik; pembacaan halaman publik, 1 permintaan/1,2 dtk)"
ROOT = Path(__file__).resolve().parent.parent
STRUCT = ROOT / "seed" / "structured"
CACHE = ROOT / "seed" / "relations_cache"

LABELS = {
    "Mengubah": "mengubah",
    "Diubah dengan": "diubahOleh",
    "Mencabut": "mencabut",
    "Dicabut dengan": "dicabutOleh",
    "Dicabut sebagian dengan": "dicabutSebagianOleh",
    "Mencabut sebagian": "mencabutSebagian",
}


def strip_tags(s: str) -> str:
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def parse_section(page: str, label: str) -> list[dict]:
    """Ambil daftar <li> di bawah label '<label> :' sampai label berikutnya."""
    m = re.search(rf">\s*{re.escape(label)}\s*:\s*<", page)
    if not m:
        return []
    rest = page[m.end():]
    nxt = re.search(r'class="col-12 fw-semibold bg-light-primary', rest)
    block = rest[: nxt.start()] if nxt else rest[:6000]
    out = []
    for li in re.finditer(r"<li\b.*?</li>", block, re.S):
        li_html = li.group(0)
        a = re.search(r'href="/Details/(\d+)/([a-z0-9-]+)"[^>]*>([^<]+)</a>', li_html, re.I)
        if not a:
            continue
        text = strip_tags(li_html)
        tentang = ""
        t = re.search(r"tentang\s+(.*)$", text, re.I)
        if t:
            tentang = t.group(1)
        # Catatan pasal terdampak: sisa teks setelah judul "tentang ..." yang memuat kata Pasal
        pasal = re.findall(r"Pasal\s+[0-9A-Za-z]+(?:\s+ayat\s+\([0-9a-z]+\))?(?:\s+huruf\s+[a-z])?", text)
        out.append({
            "detailsId": a.group(1),
            "slug": a.group(2),
            "label": a.group(3).strip(),
            "pasalTerdampak": pasal,
            "teks": text[:600],
        })
    return out


def parse_status(page: str) -> str | None:
    txt = strip_tags(page)
    m = re.search(r"\bStatus\s+(Berlaku|Dicabut|Tidak Berlaku|Belum Berlaku)\b", txt)
    return m.group(1) if m else None


def parse_uji_materi(page: str) -> list[str]:
    txt = strip_tags(page)
    out = []
    for m in re.finditer(r"PUTUSAN\s+Nomor\s+[0-9A-Za-z./-]+", txt):
        seg = txt[m.start(): m.start() + 500]
        seg = re.split(r"FILE-FILE|STATUS PERATURAN|PUTUSAN\s+Nomor", seg[10:], maxsplit=1)[0]
        out.append((txt[m.start(): m.start() + 10] + seg).strip())
    return out[:6]


def fetch(details_id: str, slug: str) -> dict | None:
    url = f"{BASE}/Details/{details_id}/{slug}"
    for attempt in range(3):
        try:
            r = requests.get(url, headers={"User-Agent": UA}, timeout=40)
            if r.status_code == 200:
                return {"url": url, "page": r.text}
            if r.status_code in (404, 410):
                return None
            time.sleep(5 * (attempt + 1))
        except requests.RequestException:
            time.sleep(5 * (attempt + 1))
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--types", default="UU", help="UU,PP,PERPRES,... atau ALL")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--delay", type=float, default=1.2)
    args = ap.parse_args()
    want = None if args.types.upper() == "ALL" else {t.strip().upper() for t in args.types.split(",")}

    CACHE.mkdir(parents=True, exist_ok=True)
    jobs = []
    for f in sorted(STRUCT.glob("*.json")):
        if f.name.startswith("_"):
            continue
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            continue
        u = (d.get("source") or {}).get("url")
        if not isinstance(u, dict) or not u.get("detailsId"):
            continue
        typ = str(d.get("type") or d.get("jenis") or f.stem.split("-")[0]).upper()
        if want and typ not in want:
            continue
        jobs.append((u["detailsId"], f.stem, typ))

    done = skipped = failed = 0
    for did, slug, typ in jobs:
        if args.limit and done >= args.limit:
            break
        out = CACHE / f"{did}.json"
        if out.exists():
            skipped += 1
            continue
        res = fetch(did, slug)
        time.sleep(args.delay)
        if not res:
            failed += 1
            print(f"[GAGAL] {slug}", file=sys.stderr)
            continue
        page = res["page"]
        rec = {
            "detailsId": did,
            "slug": slug,
            "url": res["url"],
            "fetchedAt": datetime.now(timezone.utc).isoformat(),
            "statusBpk": parse_status(page),
            "ujiMateri": parse_uji_materi(page),
        }
        for label, key in LABELS.items():
            rec[key] = parse_section(page, label)
        out.write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
        done += 1
        if done % 25 == 0:
            print(f"{done} halaman dipanen (dilewati {skipped}, gagal {failed}) — terakhir {slug}", flush=True)
    print(f"SELESAI: dipanen {done}, sudah ada {skipped}, gagal {failed}, total antrean {len(jobs)}")


if __name__ == "__main__":
    main()
