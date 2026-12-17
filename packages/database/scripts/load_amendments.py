"""
Memuat hasil urai perubahan (parse_amendments.py) ke ChangeSet/ChangeOperation untuk satu keluarga UU,
agar pembaca menampilkan naskah gabungan per tahun. Hanya pola pasti; sisanya dicatat, tidak ditebak.

  python load_amendments.py <slug-dasar> <slug-pengubah-berurutan...>            # DRY RUN
  python load_amendments.py <slug-dasar> <slug-pengubah-berurutan...> --apply    # tulis
  python load_amendments.py <slug-dasar> --hapus --apply   # hapus ChangeSet buatan skrip ini (tanda: "[otomatis]")
Butuh DATABASE_URL. Idempoten: pengubah yang sudah dimuat dilewati.
"""
import json
import os
import re
import sys
import uuid
from urllib.parse import urlparse

import pymysql

sys.path.insert(0, os.path.dirname(__file__))
import parse_amendments as pa

TANDA = "[otomatis]"
CACHE = {}
if os.environ.get("AMEND_CACHE") and os.path.isfile(os.environ["AMEND_CACHE"]):
    CACHE = {x["slug"]: x for x in json.load(open(os.environ["AMEND_CACHE"], encoding="utf-8")) if "error" not in x}


def koneksi():
    u = urlparse(os.environ["DATABASE_URL"])
    return pymysql.connect(host=u.hostname, port=u.port or 3306, user=u.username, password=u.password or "",
                           database=u.path.lstrip("/"), autocommit=False)


def uid():
    return "am" + uuid.uuid4().hex[:24]


def label_inst(tipe, nomor, tahun):
    return f"UU {nomor}/{tahun}" if tipe == "UU" else f"{tipe} {nomor}/{tahun}"


RE_AYAT = re.compile(r"^\(([0-9lIO]{1,2}[a-z]?)(?:\)|[1lI](?=\s))\s*(.*)$")
RE_HURUF = re.compile(r"^([a-z])[.)]\s+(.*)$")


def bangun_node(slug, nomor, isi, tag, orde):
    """Ubah teks pasal -> ProvisionNode (pasal -> ayat -> huruf). Baris lain disambung ke node terakhir."""
    path = f"{slug}/pasal-{nomor.lower()}"
    pasal = {"canonicalPath": path, "type": "PASAL", "orderIndex": orde, "label": f"Pasal {nomor}",
             "content": "", "versionTag": tag, "isRepealed": False, "children": []}
    ayat = huruf = None
    for b in isi.split("\n"):
        b = b.strip()
        if not b:
            continue
        m = RE_AYAT.match(b)
        if m:
            n = m.group(1).replace("l", "1").replace("I", "1").replace("O", "0")
            mm = re.fullmatch(r"(\d+)([a-z]?)", n)
            num, suf = int(mm.group(1)), mm.group(2)
            dup = [c for c in pasal["children"] if c["label"] == f"Ayat ({n})"]
            if dup and len(re.sub(r"[\s.…]+$", "", dup[0]["content"])) <= 40:  # catchword halaman: "(2) Terjemahan..."
                pasal["children"].remove(dup[0])
                dup = []
                ok = True
            elif ayat is None:
                ok = True
            else:
                lm = re.fullmatch(r"(\d+)([a-z]?)", re.search(r"\((\w+)\)", ayat["label"]).group(1))
                ln, ls = int(lm.group(1)), lm.group(2)
                ok = (num == ln + 1 and suf == "") or (num == ln and suf > ls)
            if ok and not dup:
                ayat = {"canonicalPath": f"{path}/ayat-{n}", "type": "AYAT", "orderIndex": len(pasal["children"]) + 1,
                        "label": f"Ayat ({n})", "content": m.group(2), "versionTag": tag, "isRepealed": False, "children": []}
                pasal["children"].append(ayat)
                huruf = None
                continue
            # bukan ayat berikutnya yang wajar -> lanjutan kalimat sebelumnya
        m = RE_HURUF.match(b)
        if m and ayat is not None:
            h = m.group(1)
            dh = [c for c in ayat["children"] if c["label"] == f"Huruf {h}"]
            if dh and len(re.sub(r"[\s.…]+$", "", dh[0]["content"])) <= 25:  # catchword halaman
                ayat["children"].remove(dh[0])
            elif dh:
                raise ValueError(f"huruf {h} ganda pada Pasal {nomor}")
            huruf = {"canonicalPath": f"{ayat['canonicalPath']}/huruf-{h}", "type": "HURUF",
                     "orderIndex": len(ayat["children"]) + 1, "label": f"Huruf {h}", "content": m.group(2),
                     "versionTag": tag, "isRepealed": False, "children": []}
            ayat["children"].append(huruf)
            continue
        tujuan = huruf or ayat or pasal
        tujuan["content"] = (tujuan["content"] + " " + b).strip()
    return pasal


def semua_node(n):
    yield n
    for c in n["children"]:
        yield from semua_node(c)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    apply = "--apply" in sys.argv
    base = args[0]
    amenders = args[1:]
    db = koneksi()
    cur = db.cursor()
    cur.execute("select id,type,number,year from legal_instruments where slug=%s", (base,))
    row = cur.fetchone()
    if not row:
        sys.exit("naskah dasar tidak ada")
    base_id, b_tipe, b_no, b_th = row

    if "--hapus" in sys.argv:
        cur.execute("select id from change_sets where targetInstrumentId=%s and title like %s", (base_id, TANDA + "%"))
        ids = [r[0] for r in cur.fetchall()]
        print("ChangeSet otomatis:", len(ids))
        if apply and ids:
            f = ",".join(["%s"] * len(ids))
            cur.execute(f"select distinct targetProvisionId from change_operations where changeSetId in ({f})", ids)
            tp = [r[0] for r in cur.fetchall()]
            cur.execute(f"delete from provision_revisions where changeSetId in ({f})", ids)
            cur.execute(f"delete from change_operations where changeSetId in ({f})", ids)
            cur.execute(f"delete from change_sets where id in ({f})", ids)
            # hapus provision sisipan yatim (tanpa revisi lagi)
            for p in tp:
                cur.execute("select count(*) from provision_revisions where provisionId=%s", (p,))
                if cur.fetchone()[0] == 0:
                    cur.execute("delete from provisions where id=%s", (p,))
            db.commit()
            print("dihapus")
        return

    # peta pasal dasar: nomor -> info
    cur.execute("select p.id,p.label,p.orderIndex,p.canonicalPath,par.canonicalPath,p.parentId from provisions p "
                "left join provisions par on par.id=p.parentId where p.legalInstrumentId=%s and p.type='PASAL'", (base_id,))
    info = {}
    for pid, lab, orde, path, ppath, parent_id in cur.fetchall():
        info[re.sub(r"(?i)^pasal\s+", "", lab).strip().upper()] = {
            "id": pid, "order": orde, "path": path, "parent_path": ppath, "parent_id": parent_id}

    for am in amenders:
        cur.execute("select id,type,number,year from legal_instruments where slug=%s", (am,))
        a = cur.fetchone()
        if not a:
            print(am, "tidak ada di DB"); continue
        a_id, a_tipe, a_no, a_th = a
        cur.execute("select count(*) from change_sets where amendingInstrumentId=%s and targetInstrumentId=%s", (a_id, base_id))
        if cur.fetchone()[0]:
            print(am, "SUDAH ADA changeset, dilewati")
            continue  # info pasal sisipan sudah terbaca dari tabel provisions
        r = CACHE.get(am) or pa.proses(am)
        if "error" in r:
            print(am, "ERROR", r["error"]); break
        tag = f"AMENDMENT_{a_th}"
        lab_a = label_inst(a_tipe, a_no, a_th)
        ops, gagal = [], []
        nodes_baru = []  # (node, parent_id, parent_path)
        for o in r["operasi"]:
            p = o["pasal"].upper()
            ref = f"Pasal I angka {o['angka']} {lab_a}"
            if o["op"] == "ADD":
                if p in info:
                    gagal.append((o["angka"], p, "pasal sisipan sudah ada")); continue
                s = info.get(o["setelah"].upper())
                if not s:
                    gagal.append((o["angka"], p, f"pasal acuan {o['setelah']} tidak ada")); continue
                huruf = ord(p[-1]) - 64
                orde = s["order"] + 0.001 * huruf
                try:
                    node = bangun_node(base, p, o["isi"], tag, orde)
                except ValueError as e:
                    gagal.append((o["angka"], p, str(e))); continue
                info[p] = {"id": None, "order": orde, "path": node["canonicalPath"], "parent_path": s["parent_path"],
                           "parent_id": s["parent_id"], "baru": node}
                ops.append(("ADD_PROVISION", p, ref, node, info[p]))
            elif o["op"] == "REPLACE":
                s = info.get(p)
                if not s:
                    gagal.append((o["angka"], p, "pasal tidak ada")); continue
                try:
                    node = bangun_node(base, p, o["isi"], tag, s["order"])
                except ValueError as e:
                    gagal.append((o["angka"], p, str(e))); continue
                ops.append(("ADD_PROVISION", p, ref, node, s))
            else:
                s = info.get(p)
                if not s:
                    gagal.append((o["angka"], p, "pasal tidak ada")); continue
                ops.append(("REPEAL_PROVISION", p, ref, None, s))
        print(f"{am}: operasi {len(ops)}, gagal {len(gagal)} {gagal[:5]}, tidak didukung {[t['angka'] for t in r['tidak_didukung']]}, hilang {r['angka_hilang']}")
        if not apply:
            continue
        cs = uid()
        cur.execute("select effectiveFrom from legal_instruments where id=%s", (a_id,))
        eff = cur.fetchone()[0]
        catatan = (f"{TANDA} Pasal I; {r['angka_terbaca']} dari {r['angka_total']} angka diurai otomatis"
                   f"; belum diproses: {len(r['tidak_didukung']) + len(r['angka_hilang']) + len({g[0] for g in gagal})} angka")[:190]
        cur.execute("insert into change_sets (id,amendingInstrumentId,targetInstrumentId,title,legalBasisNote,status,createdAt,updatedAt) "
                    "values (%s,%s,%s,%s,%s,'PUBLISHED',now(3),now(3))",
                    (cs, a_id, base_id, f"{TANDA} Perubahan oleh {lab_a}", catatan, ))
        for i, (tipe, p, ref, node, s) in enumerate(ops, 1):
            if tipe == "ADD_PROVISION" and s.get("id") is None:
                # buat provision baru (pasal + anak) bersama revisinya
                for n in semua_node(node):
                    pid = uid()
                    n["_id"] = pid
                    ppid = s["parent_id"] if n is node else None
                    cur.execute("insert into provisions (id,legalInstrumentId,parentId,type,orderIndex,label,title,canonicalPath,createdAt) "
                                "values (%s,%s,%s,%s,%s,%s,%s,%s,now(3))",
                                (pid, base_id, ppid, n["type"], n["orderIndex"], n["label"], None, n["canonicalPath"]))
                # parentId untuk anak
                def sambung(n):
                    for c in n["children"]:
                        cur.execute("update provisions set parentId=%s where id=%s", (n["_id"], c["_id"]))
                        sambung(c)
                sambung(node)
                for n in semua_node(node):
                    cur.execute("insert into provision_revisions (id,provisionId,versionTag,content,explanation,effectiveFrom,changeSetId,createdAt) "
                                "values (%s,%s,%s,%s,NULL,%s,%s,now(3))", (uid(), n["_id"], tag, n["content"], eff, cs))
                s["id"] = node["_id"]
            payload = {"id": f"op-{cs[-8:]}-{i}", "orderInSet": i, "operationType": tipe, "sourceReference": ref,
                       "targetCanonicalPath": s["path"]}
            if tipe == "ADD_PROVISION":
                payload["parentCanonicalPath"] = s["parent_path"]
                payload["newNode"] = node
            else:
                payload["repealNote"] = ref
            cur.execute("insert into change_operations (id,changeSetId,targetProvisionId,operationType,sourceReference,previousContent,newContent,payloadJson,orderInSet) "
                        "values (%s,%s,%s,%s,%s,NULL,%s,%s,%s)",
                        (uid(), cs, s["id"], tipe, ref, (node or {}).get("content"), json.dumps(payload, ensure_ascii=False), i))
        cur.execute("update legal_instruments set status='DIUBAH' where id=%s and status='BERLAKU'", (base_id,))
        db.commit()
        print("  DITULIS changeset", cs)


if __name__ == "__main__":
    main()
