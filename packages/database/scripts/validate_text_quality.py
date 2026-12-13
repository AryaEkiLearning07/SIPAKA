"""
Validator kualitas teks (hanya MEMBACA database; tidak mengubah apa pun).

Per peraturan, periksa:
  - bolong: nomor pasal tidak berurutan (1,2,4 -> hilang 3) -- sisipan huruf (27A) diperbolehkan
  - ganda: label pasal yang sama muncul lebih dari satu kali
  - kosong: pasal tanpa isi dan tanpa ayat
  - pengisi daftar isi: isi mengandung ". . . ." (sisa catchword PDF)
  - terpotong: ayat yang diawali huruf kecil / tanpa kalimat pembuka (indikasi potongan)

Keluaran: ringkasan + daftar peraturan terburuk. Pakai --slug untuk satu peraturan.
"""
import argparse, os, re, sys, urllib.parse
from collections import defaultdict
import pymysql

def conn():
    p = urllib.parse.urlparse(os.environ["DATABASE_URL"])
    return pymysql.connect(host=p.hostname, port=p.port or 3307, user=p.username or "root",
                           password=p.password or "", database=p.path.lstrip("/"), charset="utf8mb4")

def num(label):
    m = re.match(r"^Pasal\s+(\d+)([A-Za-z]?)$", label.strip())
    return (int(m.group(1)), m.group(2).upper()) if m else None

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--slug"); ap.add_argument("--top", type=int, default=15)
    ap.add_argument("--type", default="UU")
    a = ap.parse_args()
    db = conn(); cur = db.cursor()
    q = ("select i.slug,i.type,p.type,p.label,p.canonicalPath,coalesce(r.content,'') "
         "from provisions p join legal_instruments i on i.id=p.legalInstrumentId "
         "left join provision_revisions r on r.provisionId=p.id and r.effectiveUntil is null "
         "where i.type=%s" + (" and i.slug=%s" if a.slug else ""))
    cur.execute(q, (a.type, a.slug) if a.slug else (a.type,))
    data = defaultdict(lambda: {"pasal": [], "ayat_bad": 0, "filler": 0, "ayat": 0, "empty_pasal": set(), "has_ayat": set()})
    for slug, _, ptype, label, path, content in cur.fetchall():
        d = data[slug]
        if ptype == "PASAL":
            n = num(label)
            if n: d["pasal"].append((n, path, content))
        elif ptype == "AYAT":
            d["ayat"] += 1
            d["has_ayat"].add(path.rsplit("/", 1)[0])
            c = content.strip()
            if c and (c[0].islower() or c.startswith("dipidana")): d["ayat_bad"] += 1
        if re.search(r"(?:\.\s){3,}\.", content): d["filler"] += 1
    rows = []
    for slug, d in data.items():
        if not d["pasal"]: continue
        nums = sorted(set(n for n, _, _ in d["pasal"]))
        ints = sorted(set(n[0] for n in nums))
        gaps = [x for x in range(ints[0], ints[-1] + 1) if x not in set(ints)] if ints else []
        paths = [p for _, p, _ in d["pasal"]]
        dup = len(paths) - len(set(paths))
        empty = sum(1 for _, p, c in d["pasal"] if not c.strip() and p not in d["has_ayat"])
        score = len(gaps) * 3 + dup * 3 + empty * 2 + d["filler"] + d["ayat_bad"]
        rows.append((score, slug, len(ints), len(gaps), dup, empty, d["filler"], d["ayat_bad"]))
    rows.sort(reverse=True)
    clean = sum(1 for r in rows if r[0] == 0)
    print(f"Diperiksa {len(rows)} peraturan bertipe {a.type}: {clean} bersih ({100*clean//max(1,len(rows))}%), {len(rows)-clean} bermasalah")
    print("skor  slug                              pasal bolong ganda kosong pengisi ayat-curiga")
    for r in rows[: a.top]:
        print(f"{r[0]:>4}  {r[1][:32]:<32} {r[2]:>5} {r[3]:>6} {r[4]:>5} {r[5]:>6} {r[6]:>7} {r[7]:>11}")

if __name__ == "__main__":
    main()
