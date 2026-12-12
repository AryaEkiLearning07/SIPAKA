"""
Extractor Rujukan Antar-Pasal (Mesin 3b) — mengisi provision_references.

Mendeteksi di isi pasal:
  - "Pasal 27A"                          -> rujukan ke pasal pada UU YANG SAMA
  - "Pasal 5 ayat (2)"                   -> rujukan ke ayat (path pasal-5/ayat-2) bila ada
  - "Pasal 5 sampai dengan Pasal 9"      -> rentang (dikembangkan, maks 30 pasal)
  - "Pasal 12 Undang-Undang Nomor 8 Tahun 1981" -> rujukan ke UU LAIN (bila ada di DB)

Keselamatan:
  - Default DRY-RUN: hanya mencetak statistik & contoh. Tulis ke DB hanya dengan --apply.
  - Idempoten: baris (sourceProvisionId, targetPath, jenis) yang sudah ada dilewati.
  - Rujukan ke pasal yang TIDAK ada di database dibuang (tidak membuat tautan rusak).

Pemakaian:
  python extract_provision_refs.py              # uji kering
  python extract_provision_refs.py --apply      # tulis ke database
  python extract_provision_refs.py --slug uu-no-11-tahun-2008 --limit-examples 15
"""
import argparse
import os
import re
import urllib.parse
import uuid
from pathlib import Path

import pymysql

for env_path in [Path(__file__).parent.parent / ".env", Path(__file__).parents[3] / ".env", Path.cwd() / ".env"]:
    if env_path.is_file():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip("'").strip('"'))
        break


def db_config():
    url = os.environ.get("DATABASE_URL")
    if url:
        p = urllib.parse.urlparse(url)
        return dict(host=p.hostname or "127.0.0.1", port=p.port or 3307, user=p.username or "root",
                    password=urllib.parse.unquote(p.password or ""), database=p.path.lstrip("/") or "sipaka_db")
    return dict(host=os.environ.get("DB_HOST", "127.0.0.1"), port=int(os.environ.get("DB_PORT", 3307)),
                user=os.environ.get("DB_USER", "root"), password=os.environ.get("DB_PASS", ""),
                database=os.environ.get("DB_NAME", "sipaka_db"))


NUM = r"(\d{1,4}[A-Za-z]?)"
# "Pasal 5", "Pasal 5 ayat (2)", "Pasal 5 sampai dengan Pasal 9", opsional diikuti "Undang-Undang Nomor X Tahun Y"
RE_PASAL = re.compile(
    rf"Pasal\s+{NUM}(?:\s+ayat\s+\((\d{{1,2}})\))?"
    rf"(?:\s+(?:sampai\s+dengan|s\.?d\.?|hingga)\s+Pasal\s+{NUM})?"
    rf"(?:\s+(?:Undang-Undang|UU)\s+(?:Nomor|No\.?)\s*(\d{{1,4}})\s+Tahun\s+(\d{{4}}))?",
    re.IGNORECASE,
)


def pasal_slug(n: str) -> str:
    return "pasal-" + n.lower()


def expand_range(a: str, b: str):
    ma, mb = re.fullmatch(r"(\d+)([A-Za-z]?)", a), re.fullmatch(r"(\d+)([A-Za-z]?)", b)
    if not ma or not mb or ma.group(2) or mb.group(2):
        return [a, b]
    lo, hi = int(ma.group(1)), int(mb.group(1))
    if hi < lo or hi - lo > 30:
        return [a, b]
    return [str(i) for i in range(lo, hi + 1)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="tulis ke database (default: dry-run)")
    ap.add_argument("--slug", help="batasi ke satu instrumen (slug)")
    ap.add_argument("--limit-examples", type=int, default=8)
    args = ap.parse_args()

    conn = pymysql.connect(**db_config(), charset="utf8mb4")
    cur = conn.cursor()

    cur.execute("SELECT id, slug, number, year FROM legal_instruments")
    inst = cur.fetchall()
    by_numyear = {(int(n), int(y)): i for i, _s, n, y in inst}
    slug_of = {i: s for i, s, _n, _y in inst}

    # Indeks target: exists untuk cek cepat, by_suffix untuk pasal yang bersarang di bawah BAB/BAGIAN.
    cur.execute("SELECT legalInstrumentId, canonicalPath FROM provisions WHERE type IN ('PASAL','AYAT')")
    exists = set()
    by_suffix = {}  # (instrumentId, "pasal-5") -> canonicalPath pertama
    for iid, path in cur.fetchall():
        exists.add((iid, path))
        last = path.rsplit("/", 1)[-1]
        if last.startswith("pasal-"):
            by_suffix.setdefault((iid, last), path)

    where = ""
    params = []
    if args.slug:
        where = "AND i.slug = %s"
        params.append(args.slug)
    cur.execute(
        "SELECT p.id, p.legalInstrumentId, p.canonicalPath, pr.content "
        "FROM provisions p "
        "JOIN provision_revisions pr ON pr.provisionId = p.id AND pr.effectiveUntil IS NULL "
        "JOIN legal_instruments i ON i.id = p.legalInstrumentId "
        f"WHERE p.type IN ('PASAL','AYAT') {where}",
        params,
    )
    rows = cur.fetchall()

    cur.execute("SELECT sourceProvisionId, targetPath, jenis FROM provision_references")
    already = {(a, b, c) for a, b, c in cur.fetchall()}

    new_rows, examples = [], []
    dropped_missing = dropped_self = 0

    for pid, iid, path, content in rows:
        if not content:
            continue
        base = path.split("/")[0]
        for m in RE_PASAL.finditer(content):
            # Catchword cetak PDF ("Pasal 20 . . .") = penanda halaman, BUKAN rujukan norma -> abaikan.
            if re.match(r"\s*(?:\.\s*){2,}", content[m.end():m.end() + 12]):
                continue
            a, ayat, b, uu_n, uu_y = m.group(1), m.group(2), m.group(3), m.group(4), m.group(5)
            target_inst = iid
            target_base = base
            if uu_n and uu_y:
                tid = by_numyear.get((int(uu_n), int(uu_y)))
                if not tid:
                    dropped_missing += 1
                    continue
                target_inst, target_base = tid, slug_of[tid]
            pasals = expand_range(a, b) if b else [a]
            for pn in pasals:
                # Pencarian lewat indeks (awalan path tiap UU bisa berbeda dari slug; pasal bisa bersarang di bawah BAB)
                cand = by_suffix.get((target_inst, pasal_slug(pn)))
                if not cand:
                    dropped_missing += 1
                    continue
                if ayat and (target_inst, f"{cand}/ayat-{ayat}") in exists:
                    cand = f"{cand}/ayat-{ayat}"
                if cand == path and target_inst == iid:
                    dropped_self += 1
                    continue
                key = (pid, cand, "MERUJUK")
                if key in already:
                    continue
                already.add(key)
                ket = m.group(0)[:200]
                new_rows.append((str(uuid.uuid4()).replace("-", "")[:25], pid, cand, "MERUJUK", ket))
                if len(examples) < args.limit_examples:
                    examples.append((path, cand, ket))

    print(f"Pasal/ayat dipindai : {len(rows)}")
    print(f"Rujukan baru valid  : {len(new_rows)}")
    print(f"Dibuang (target tidak ada di DB): {dropped_missing}")
    print(f"Dibuang (rujuk diri sendiri)    : {dropped_self}")
    for s, t, k in examples:
        print(f"  {s}  ->  {t}   «{k}»")

    if not args.apply:
        print("\nDRY-RUN: tidak ada yang ditulis. Jalankan dengan --apply untuk menyimpan.")
        conn.close()
        return

    BATCH = 500
    for i in range(0, len(new_rows), BATCH):
        cur.executemany(
            "INSERT INTO provision_references (id, sourceProvisionId, targetPath, jenis, keterangan) VALUES (%s,%s,%s,%s,%s)",
            new_rows[i : i + BATCH],
        )
    conn.commit()
    print(f"\nDITULIS: {len(new_rows)} baris ke provision_references.")
    conn.close()


if __name__ == "__main__":
    main()
