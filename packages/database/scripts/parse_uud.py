"""
Parser UUD 1945 "Dalam Satu Naskah" (Sekretariat Jenderal MPR) -> structured/uud-1945.json

Dua salinan resmi dipakai saling-silang:
  A (utama, ada tanda perubahan * ** *** ****): jdih.bkn.go.id/common/dokumen/UUD NEGARA RI 1945.pdf
  B (pembanding, tanda hubung utuh)           : jdih.kemenkeu.go.id/.../UUD1945dlmsatunaskah.pdf
Salinan A kehilangan tanda hubung ("UndangUndang"). Tanda hubung dipulihkan HANYA untuk kata
yang bertanda hubung di salinan B (kamus dari B sendiri). Lalu setiap pasal dibandingkan A vs B
(abaikan spasi/tanda baca); ketidakcocokan dilaporkan, bukan ditutupi.

Catatan: ini naskah konsolidasi "dalam satu naskah" (bukan naskah resmi yang diundangkan; naskah
resmi = naskah asli + 4 perubahan). Penanda perubahan disimpan di field `diubahOleh` per node.

  python parse_uud.py <A.pdf> <B.pdf>
"""
import json, re, subprocess, sys
from pathlib import Path

SEED = Path(__file__).resolve().parent.parent / "seed" / "structured"
SLUG = "uud-1945"

MARK = {"*": "Perubahan Pertama", "**": "Perubahan Kedua", "***": "Perubahan Ketiga", "****": "Perubahan Keempat"}


def teks(pdf):
    return subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, encoding="utf-8").stdout


def bersih(raw):
    out, mulai = [], False
    for l in raw.splitlines():
        if re.match(r"^\s*\*{1,4}\)\s*:\s*Perubahan", l):
            continue
        if re.match(r"^\s*PEMBUKAAN\s*$", l):
            mulai = True
        # kop sampul (sebelum PEMBUKAAN) dibuang; setelahnya judul BAB tidak boleh ikut terbuang
        if not mulai:
            continue
        out.append(l.rstrip())
    return out


RE_MARK_END = re.compile(r"\s*((?:\*{1,4}/?)+)\)\s*$")


def ambil_tanda(s):
    m = RE_MARK_END.search(s)
    if not m:
        return s, []
    marks = [MARK.get(x) for x in m.group(1).split("/") if MARK.get(x)]
    return s[: m.start()].rstrip(), marks


def parse(lines):
    nodes, bab, pasal, ayat = [], None, None, None
    mode_roman = False
    ord_bab = ord_pasal = 0
    pembukaan = None
    i = 0
    title_next = False

    def tambah_teks(node, s, marks):
        s = s.strip()
        if s:
            node["content"] = (node["content"] + " " + s).strip()
        for m in marks:
            if m not in node["diubahOleh"]:
                node["diubahOleh"].append(m)

    def baru(path, tipe, order, label, content="", title=None):
        return {"canonicalPath": path, "type": tipe, "orderIndex": order, "label": label, "title": title,
                "content": content, "versionTag": "ORIGINAL", "diubahOleh": [], "children": []}

    for raw in lines:
        s = raw.strip()
        if not s:
            continue
        if s.upper() == "PEMBUKAAN":
            pembukaan = baru(f"{SLUG}/pembukaan", "BAB", 0, "PEMBUKAAN", title="Pembukaan (Preambule)")
            nodes.append(pembukaan); bab, pasal, ayat = pembukaan, None, None
            continue
        m = re.match(r"^BAB\s+([IVX]+A?)\s*((?:\*{1,4}/?)+\))?\s*$", s)
        if m:
            ord_bab += 1
            bab = baru(f"{SLUG}/bab-{m.group(1).lower()}", "BAB", ord_bab, f"BAB {m.group(1)}")
            if m.group(2):
                _, mk = ambil_tanda("x " + m.group(2)); bab["diubahOleh"] += mk
            nodes.append(bab); pasal = ayat = None; title_next = True; mode_roman = False
            continue
        m = re.match(r"^(ATURAN PERALIHAN|ATURAN TAMBAHAN)\s*$", s)
        if m:
            ord_bab += 1
            kode = "peralihan" if "PERALIHAN" in s else "tambahan"
            bab = baru(f"{SLUG}/aturan-{kode}", "BAB", ord_bab, m.group(1), title=None)
            nodes.append(bab); pasal = ayat = None; title_next = False; mode_roman = True
            continue
        if title_next and bab is not None and pasal is None and not re.match(r"^Pasal\b", s):
            t, mk = ambil_tanda(s)
            bab["title"] = ((bab["title"] or "") + " " + t).strip(); bab["diubahOleh"] += [x for x in mk if x not in bab["diubahOleh"]]
            continue
        m = re.match(r"^Pasal\s+(\d+[A-Z]?|[IVX]+)\s*$", s)
        if m and bab is not None:
            title_next = False
            ord_pasal += 1
            kode = m.group(1)
            pasal = baru(f"{bab['canonicalPath']}/pasal-{kode.lower()}", "PASAL", ord_pasal, f"Pasal {kode}")
            bab["children"].append(pasal); ayat = None
            continue
        if pasal is None and bab is not None and bab["label"] == "PEMBUKAAN":
            t, mk = ambil_tanda(s)
            tambah_teks(bab, t, mk)
            continue
        if pasal is None:
            continue
        m = re.match(r"^\((\d+[a-z]?)\)\s+(.*)$", s)
        if m:
            t, mk = ambil_tanda(m.group(2))
            ayat = baru(f"{pasal['canonicalPath']}/ayat-{m.group(1)}", "AYAT", int(re.match(r"\d+", m.group(1)).group(0)),
                        f"Ayat ({m.group(1)})", t)
            ayat["diubahOleh"] += mk
            pasal["children"].append(ayat)
            continue
        t, mk = ambil_tanda(s)
        tambah_teks(ayat or pasal, t, mk)
    return nodes


def kamus_hubung(raw_b):
    """joined-lower -> {True: bentuk berawal kapital, False: bentuk berawal kecil} dari salinan B (huruf asli dipertahankan)."""
    k = {}
    for w in set(re.findall(r"[A-Za-z]+(?:-[A-Za-z]+)+", raw_b)):
        k.setdefault(w.replace("-", "").lower(), {}).setdefault(w[0].isupper(), set()).add(w)
    out = {}
    for j, d in k.items():
        bentuk = {cap: next(iter(v)) for cap, v in d.items() if len(v) == 1}
        if bentuk:
            out[j] = bentuk
    return out


def pulihkan_hubung(s, kamus):
    def ganti(m):
        w = m.group(0)
        d = kamus.get(w.lower())
        if not d:
            return w
        if w[0].isupper() and True in d:
            return d[True]
        if not w[0].isupper() and False in d:
            return d[False]
        h = (d.get(True) or d.get(False)).lower()
        return h.capitalize() if w[0].isupper() else h
    return re.sub(r"[A-Za-z]{6,}", ganti, s)


def semua_node(ns):
    for n in ns:
        yield n
        yield from semua_node(n["children"])


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    a, b = sys.argv[1], sys.argv[2]
    ra, rb = teks(a), teks(b)
    kamus = kamus_hubung(rb)
    nodes = parse(bersih(ra))
    for n in semua_node(nodes):
        n["content"] = pulihkan_hubung(n["content"], kamus)
        if n["title"]:
            n["title"] = pulihkan_hubung(n["title"], kamus)
    # pembanding: parse B dengan parser yang sama, bandingkan per pasal
    nb = parse(bersih(rb))
    def peta(ns):
        d = {}
        for top in ns:
            bagian = top["canonicalPath"].split("/")[-1] if "aturan" in top["canonicalPath"] else "uud"
            for n in top["children"]:
                if n["type"] == "PASAL":
                    d[f"{bagian}:{n['label']}"] = norm(" ".join(x["content"] for x in [n] + n["children"]))
        return d
    pa, pb = peta(nodes), peta(nb)
    import difflib
    def sama(x, y):  # sama persis, atau >= 97% mirip (artefak lapisan teks PDF: "Kemerdekaa n", huruf hilang)
        return x == y or (len(x) > 20 and (x in y or y in x)) or difflib.SequenceMatcher(None, x, y).ratio() >= 0.97
    cocok = sum(1 for k in pa if k in pb and sama(pa[k], pb[k]))
    beda = [k for k in pa if k in pb and not sama(pa[k], pb[k])]
    hanya_a = [k for k in pa if k not in pb]; hanya_b = [k for k in pb if k not in pa]
    n_pasal = sum(1 for n in semua_node(nodes) if n["type"] == "PASAL")
    n_ayat = sum(1 for n in semua_node(nodes) if n["type"] == "AYAT")
    doc = {
        "slug": SLUG, "preamble": None, "penutup": None,
        "source": {"url": "https://jdih.bkn.go.id/common/dokumen/UUD NEGARA RI 1945.pdf",
                   "pembanding": "https://jdih.kemenkeu.go.id/api/download/9d9e91bd-e9f0-4e8c-86f1-c6841cf834f3/UUD1945dlmsatunaskah.pdf",
                   "penerbit": "Sekretariat Jenderal MPR RI (salinan JDIH BKN & JDIH Kemenkeu)",
                   "metode": "pdftotext + parser UUD + silang dua salinan",
                   "status": "KONSOLIDASI_SATU_NASKAH_NON_RESMI"},
        "stats": {"bab": len(nodes), "pasal": n_pasal, "ayat_angka": n_ayat, "huruf": 0,
                  "pasal_cocok_dua_salinan": cocok, "pasal_beda": len(beda)},
        "nodes": nodes,
    }
    skor = 100 if (n_pasal >= 70 and not beda and not hanya_a and not hanya_b) else 80
    doc["validation"] = {"skor": skor, "keputusan": "PASS" if skor == 100 else "QUARANTINE",
                         "issues": ([f"BEDA A/B: {beda[:6]}"] if beda else []) + ([f"HANYA DI A: {hanya_a[:6]}"] if hanya_a else []) + ([f"HANYA DI B: {hanya_b[:6]}"] if hanya_b else []),
                         "publishMode": "AUTO_PUBLISH" if skor == 100 else "QUARANTINE"}
    (SEED / f"{SLUG}.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"BAB/bagian {len(nodes)}, pasal {n_pasal}, ayat {n_ayat}; cocok A=B: {cocok}/{len(pa)}; beda {len(beda)}; hanya A {len(hanya_a)}, hanya B {len(hanya_b)}")
    print("issues:", doc["validation"]["issues"])


if __name__ == "__main__":
    main()
