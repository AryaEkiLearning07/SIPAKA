"""
Muat relasi resmi hasil panen (seed/relations_cache/*.json) ke instrument_relations
dan hitung status keberlakuan dari relasi tersebut.

Aman: dry-run secara default; --apply untuk menulis. Hanya MENAMBAH relasi baru (tidak
menghapus/mengubah relasi yang sudah ada). Status hanya dinaikkan dari BERLAKU
(tidak menurunkan status yang sudah DICABUT/DIUBAH oleh sumber lain).

Arah relasi: sourceId = peraturan yang melakukan (mengubah/mencabut), targetId = yang dikenai.
Setiap baris menyimpan sumber di kolom sumberKlausa ("JDIH BPK Details/<id> ...").

Aturan status (dari BPK, bukan tebakan):
  dicabut penuh oleh peraturan lain / statusBpk == 'Dicabut'  -> DICABUT
  dicabut sebagian oleh peraturan lain                        -> TIDAK_BERLAKU_SEBAGIAN
  diubah oleh peraturan lain                                  -> DIUBAH
"""
import argparse
import json
import os
import urllib.parse
import uuid
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "seed" / "relations_cache"
# slug seed BPK -> slug di database bila berbeda (data kurasi manual)
ALIAS = {"uu-no-11-tahun-2008": "ite", "uu-no-1-tahun-2023": "uu-1-2023", "uu-no-1-tahun-2024": "uu-1-2024",
         "uu-no-19-tahun-2016": "uu-19-2016", "uu-no-8-tahun-1999": "uu-8-1999"}
for env in [ROOT / ".env", ROOT.parent.parent / ".env", ROOT.parent.parent / "apps" / "api" / ".env"]:
    if env.is_file():
        for line in env.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip("'\""))
        break


def conn():
    p = urllib.parse.urlparse(os.environ["DATABASE_URL"])
    return pymysql.connect(host=p.hostname or "127.0.0.1", port=p.port or 3307, user=p.username or "root",
                           password=p.password or "", database=p.path.lstrip("/"), charset="utf8mb4", autocommit=False)


def clause(did: str, kind: str, pasal: list[str]) -> str:
    s = f"JDIH BPK Details/{did}: {kind}"
    if pasal:
        s += " — " + ", ".join(pasal)
    return s[:190]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    a = ap.parse_args()
    db = conn()
    cur = db.cursor()
    cur.execute("select slug,id,status from legal_instruments where slug is not null")
    inst = {s: (i, st) for s, i, st in cur.fetchall()}
    cur.execute("select sourceId,targetId,jenis from instrument_relations")
    have = set(cur.fetchall())

    new_rel, status_up, unresolved = [], {}, 0
    rank = {"BERLAKU": 0, "DIUBAH": 1, "TIDAK_BERLAKU_SEBAGIAN": 2, "DICABUT": 3}

    def want_status(tid, st):
        cur_st = status_up.get(tid) or inst_by_id[tid]
        if rank[st] > rank.get(cur_st, 0):
            status_up[tid] = st

    inst_by_id = {i: st for _, (i, st) in inst.items()}

    def resolve(slug):
        slug = ALIAS.get(slug, slug)
        return inst.get(slug, (None, None))[0]

    def add(src, tgt, kind, did, pasal):
        nonlocal unresolved
        if not src or not tgt:
            unresolved += 1
            return
        key = (src, tgt, "MENGUBAH" if kind.startswith("Mengubah") else "MENCABUT")
        if key in have:
            return
        have.add(key)
        new_rel.append((str(uuid.uuid4()), key[0], key[1], key[2], clause(did, kind, pasal)))

    for f in sorted(CACHE.glob("*.json")):
        r = json.loads(f.read_text(encoding="utf-8"))
        me = resolve(r["slug"])
        if not me:
            unresolved += 1
            continue
        for x in r.get("diubahOleh", []):
            other = resolve(x["slug"])
            add(other, me, "Mengubah (menurut status peraturan BPK)", r["detailsId"], x["pasalTerdampak"])
            if other:
                want_status(me, "DIUBAH")
        for x in r.get("mengubah", []):
            add(me, resolve(x["slug"]), "Mengubah (menurut status peraturan BPK)", r["detailsId"], [])
        for x in r.get("dicabutOleh", []):
            other = resolve(x["slug"])
            add(other, me, "Mencabut seluruhnya", r["detailsId"], [])
            if other:
                want_status(me, "DICABUT")
        for x in r.get("dicabutSebagianOleh", []):
            other = resolve(x["slug"])
            add(other, me, "Mencabut sebagian", r["detailsId"], x["pasalTerdampak"])
            if other:
                want_status(me, "TIDAK_BERLAKU_SEBAGIAN")
        for x in r.get("mencabut", []):
            other = resolve(x["slug"])
            add(me, other, "Mencabut seluruhnya", r["detailsId"], [])
            if other:
                want_status(other, "DICABUT")
        for x in r.get("mencabutSebagian", []):
            add(me, resolve(x["slug"]), "Mencabut sebagian", r["detailsId"], x["pasalTerdampak"])
        if (r.get("statusBpk") or "").lower() in ("dicabut", "tidak berlaku"):
            want_status(me, "DICABUT")

    from collections import Counter
    print("relasi baru:", dict(Counter(j for _, _, _, j, _ in new_rel)))
    print("status naik:", dict(Counter(status_up.values())), "| tak terpetakan ke DB:", unresolved)
    if not a.apply:
        print("DRY-RUN. Tambahkan --apply untuk menulis.")
        return
    cur.executemany("insert into instrument_relations (id,sourceId,targetId,jenis,sumberKlausa) values (%s,%s,%s,%s,%s)", new_rel)
    for tid, st in status_up.items():
        cur.execute("update legal_instruments set status=%s where id=%s", (st, tid))
    db.commit()
    print(f"DITULIS: {len(new_rel)} relasi, {len(status_up)} status.")


if __name__ == "__main__":
    main()
