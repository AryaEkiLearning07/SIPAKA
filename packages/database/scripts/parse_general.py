"""
Parser Naskah Generik (M2 tahap 1) — membaca PDF UU/PP/Perpres mana pun dari JDIH BPK
dan memecahnya menjadi pohon BAB -> PASAL -> AYAT/ANGKA -> HURUF.

Pemakaian:
  python parse_general.py --pdf ../seed/pdfs/uu-1-2023.pdf --slug uu-1-2023 \
      --url "https://..." [--sha <sha256>]

Prinsip:
- Status keluaran selalu PARSED_AUTO_MENUNGGU_KURASI — kejujuran di atas segalanya.
- Normalisasi HANYA merapikan spasi & artefak layout; tidak ada kata yang diubah.
- Mode penomoran per pasal ditentukan otomatis: butir pertama "N." = ANGKA (definisi),
  butir pertama "(N)" = AYAT.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

from pdfminer.high_level import extract_text

HERE = Path(__file__).resolve().parent.parent / "seed" / "structured"

ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8,
         "IX": 9, "X": 10, "XI": 11, "XII": 12, "XIII": 13, "XIV": 14, "XV": 15,
         "XVI": 16, "XVII": 17, "XVIII": 18, "XIX": 19, "XX": 20, "XXI": 21,
         "XXII": 22, "XXIII": 23, "XXIV": 24, "XXV": 25, "XXVI": 26, "XXVII": 27,
         "XXVIII": 28, "XXIX": 29, "XXX": 30}


def roman_to_int(r: str) -> int:
    return ROMAN.get(r.upper(), 99)


def normalisasi(s: str) -> str:
    s = s.replace("\u00a0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    tokens = s.split(" ")
    out, i = [], 0
    while i < len(tokens):
        j = i
        while j < len(tokens) and re.fullmatch(r"[a-z]", tokens[j]):
            j += 1
        if j - i >= 3:
            out.append("".join(tokens[i:j]))
            i = j
        else:
            out.append(tokens[i])
            i += 1
    return " ".join(out)


def buang_derau(lines):
    drop = re.compile(
        r"^(-\s*\d+\s*-\s*$"
        r"|\d{1,4}\s*$"
        r"|PRES\s?IDEN\s*$|PRESIDEN REPUBLIK INDONESIA\s*$|REPUBLIK INDONESIA\s*$"
        r"|www\..*|http[s]?://\S*)$",
        re.IGNORECASE,
    )
    return [ln for ln in lines if ln.strip() and not drop.match(ln.strip())]


def butir(block: str, pola_item: str) -> list:
    """Pecah blok konsiderans menjadi butir (a., b., ... / 1., 2., ...)."""
    matches = list(re.finditer(pola_item, block))
    if not matches:
        return [normalisasi(block)] if block.strip() else []
    items = []
    for i, m in enumerate(matches):
        akhir = matches[i + 1].start() if i + 1 < len(matches) else len(block)
        items.append(normalisasi(block[m.end():akhir]))
    return items


def temukan_awal_body(teks: str) -> int:
    """Awal batang tubuh: kemunculan PERTAMA 'MEMUTUSKAN' / 'Menetapkan' sebagai judul sendiri
    (bukan kata di dalam kalimat atau di bagian Penjelasan); fallback BAB pertama."""
    for pola in (r"^\s*MEMUTUSKAN\s*:?\s*$", r"^\s*Menetapkan\s*:?", r"^\s*MEMUTUSKAN"):
        m = re.search(pola, teks, re.MULTILINE)
        if m:
            return m.start()
    m = re.search(r"BAB\s+[IVXLCDM]+\s*$", teks, re.MULTILINE)
    return m.start() if m else 0


def temukan_akhir_body(teks: str, awal: int) -> int:
    """Akhir batang tubuh: judul 'PENJELASAN' / 'LAMPIRAN' yang berdiri sendiri SETELAH
    blok pengesahan ('Diundangkan di'). Kata 'Lampiran' di dalam kalimat pasal diabaikan."""
    m_pengesahan = re.search(r"Diundangkan\s+di", teks[awal:])
    mulai = awal + (m_pengesahan.start() if m_pengesahan else 0)
    kandidat = []
    for pola in (r"^\s*PENJELASAN\s*$", r"^\s*LAMPIRAN\b[^\n]{0,40}$"):
        m = re.search(pola, teks[mulai:], re.MULTILINE)
        if m:
            kandidat.append(mulai + m.start())
    return min(kandidat) if kandidat else len(teks)


_RE_JUDUL_OCR = re.compile(r"^Pasal\s*([0-9OIl]+(?:\s[0-9OIl])*)\s*([A-Za-z]?)\s*\.?\s*$")


def norm_judul_pasal(baris: str) -> str:
    """Perbaiki salah baca OCR HANYA pada baris judul pasal ("Pasal  7O" -> "Pasal 70",
    "Pasal 5l" -> "Pasal 51", "Pasal  2 I" -> "Pasal 21"). Isi pasal tidak disentuh."""
    m = _RE_JUDUL_OCR.match(baris)
    if not m:
        return baris
    angka = m.group(1).replace(" ", "").replace("O", "0").replace("I", "1").replace("l", "1")
    if not angka.isdigit():
        return baris
    return f"Pasal {int(angka)}{m.group(2)}"


def pilih_batang_tubuh(teks: str):
    """Pilih (awal, akhir) batang tubuh: dari semua kandidat judul 'Menetapkan:'/'MEMUTUSKAN'
    pilih yang rentangnya memuat judul pasal terbanyak. Menangani UU penetapan Perppu
    (isi sebenarnya ada pada Perppu yang dilampirkan) tanpa tersesat ke bagian Penjelasan."""
    kand = [m.start() for m in re.finditer(r"^\s*(?:MEMUTUSKAN\s*:?\s*$|Menetapkan\s*(?::|$))", teks, re.MULTILINE)]
    if not kand:
        a = temukan_awal_body(teks)
        return a, temukan_akhir_body(teks, a)
    judul = re.compile(r"^\s*Pasal\s+\d+\s*[A-Za-z]?\s*\.?\s*$", re.MULTILINE)
    terbaik = None
    for a in kand:
        z = temukan_akhir_body(teks, a)
        n = len(judul.findall(teks[a:z]))
        if terbaik is None or n > terbaik[0]:
            terbaik = (n, a, z)
    return terbaik[1], terbaik[2]


def parse(pdf_path: str, slug: str, url: str = "", sha256: str = "") -> dict:
    teks = extract_text(pdf_path)
    awal, akhir = pilih_batang_tubuh(teks)

    # Konsiderans (Menimbang/Mengingat): blok SEBELUM batang tubuh
    preamble = {"menimbang": [], "mengingat": []}
    try:
        i_menimbang = teks.rfind("Menimbang", 0, awal)
        i_mengingat = teks.rfind("Mengingat", 0, awal)
        i_menetapkan = teks.rfind("Menetapkan", 0, awal)
        if i_menimbang >= 0 and i_mengingat > i_menimbang:
            blok_m = teks[i_menimbang:i_mengingat]
            blok_m = blok_m.split(":", 1)[1] if ":" in blok_m else blok_m
            preamble["menimbang"] = butir(blok_m, r"\n\s*[a-z][.\)]\s*")
        if i_mengingat >= 0 and i_menetapkan > i_mengingat:
            blok_i = teks[i_mengingat:i_menetapkan]
            blok_i = blok_i.split(":", 1)[1] if ":" in blok_i else blok_i
            preamble["mengingat"] = butir(blok_i, r"\n\s*\d+[.\)]\s*")
    except Exception:
        pass

    # Blok pengesahan (penutup) setelah batang tubuh terakhir
    penutup = ""
    m_diundang = re.search(r"Diundangkan", teks[akhir:])
    if m_diundang:
        penutup = normalisasi(teks[akhir + m_diundang.start():])[:1200]

    lines = buang_derau(teks[awal:akhir].split("\n"))

    nodes, bab, pasal, ayat, huruf = [], None, None, None, None
    buku = None
    caps_run: list[str] = []
    pasal_index: dict[str, ProvisionNode] = {}  # global lintas-bab (artefak layout)

    re_bab = re.compile(r"^BAB\s+([IVXLCDM]+)\s*$")
    re_buku = re.compile(r"^BUKU\s+([IVXLCDM]+)\s*$")
    re_pasal = re.compile(r"^Pasal\s+(\d+[a-z]?)\s*\.?\s*$")
    re_ayat = re.compile(r"^\((\d+[a-z]?)\)\s+(.*)$")
    re_angka = re.compile(r"^(\d+)\.\s+(.*)$")
    re_huruf = re.compile(r"^([a-z])\.\s+(.*)$")
    re_caps = re.compile(r"^[A-Z0-9,.\-()/&' ]+$")

    def judul_dari_run():
        kandidat = [l for l in caps_run if not l.startswith("BAB") and not l.endswith(".")]
        return normalisasi(" ".join(kandidat))

    for ln in lines:
        s = norm_judul_pasal(ln.strip())
        m = re_buku.match(s)
        if m:
            roman = m.group(1).upper()
            path = f"{slug}/buku-{roman.lower()}"
            existing = next((n for n in nodes if n["canonicalPath"] == path), None)
            if existing:
                buku = existing
            else:
                buku = {"canonicalPath": path, "type": "BUKU",
                        "orderIndex": roman_to_int(roman), "label": f"BUKU {roman}",
                        "title": "", "content": "", "versionTag": "ORIGINAL", "children": []}
                nodes.append(buku)
            caps_run = []
            bab = pasal = ayat = huruf = None
            continue
        m = re_bab.match(s)
        if m:
            roman = m.group(1).upper()
            bab_path = f"{slug}/{'buku-' + re.match(r'buku-([ivxlcdm]+)', buku['canonicalPath']).group(1) + '/' if buku else ''}bab-{roman.lower()}"
            existing_bab = next((n for n in (buku["children"] if buku else nodes) if n["canonicalPath"] == bab_path), None)
            if existing_bab:
                bab = existing_bab
            else:
                bab = {"canonicalPath": bab_path, "type": "BAB",
                   "orderIndex": roman_to_int(roman), "label": f"BAB {roman}",
                   "title": judul_dari_run(), "content": "", "versionTag": "ORIGINAL",
                   "children": []}
            caps_run = []
            if existing_bab is None:
                (buku["children"] if buku else nodes).append(bab)
            pasal = ayat = huruf = None
            continue
        if re_pasal.match(s):
            caps_run = []
        elif re_caps.match(s):
            caps_run.append(s)
        else:
            caps_run = []
        if buku is not None and buku["title"] == "" and re_caps.match(s) and not s.endswith(".") and not re_pasal.match(s) and not re_bab.match(s):
            buku["title"] = s
            continue
        if bab is not None and pasal is None:
            if re_pasal.match(s):
                pass
            elif bab["title"] == "" and re_caps.match(s) and not s.endswith("."):
                bab["title"] = (bab["title"] + " " + s).strip()
                continue
            else:
                continue
        m = re_pasal.match(s)
        if m:
            n = m.group(1)
            path = f"{slug}/pasal-{n}"
            container = bab["children"] if bab is not None else nodes
            existing = pasal_index.get(path) or next((c for c in container if c["canonicalPath"] == path), None)
            if existing:
                # artefak pindah halaman: judul pasal terulang — sambung kontinuitas
                pasal = existing
                ayat = huruf = None
                continue
            order = float(n[:-1]) + 0.1 if not n.isdigit() else int(n)
            pasal = {"canonicalPath": path, "type": "PASAL",
                     "orderIndex": order, "label": f"Pasal {n}", "content": "",
                     "versionTag": "ORIGINAL", "children": []}
            pasal_index[path] = pasal
            container.append(pasal)
            ayat = huruf = None
            continue
        if pasal is None:
            continue
        m = re_ayat.match(s)
        if m:
            n = m.group(1)
            path = f"{pasal['canonicalPath']}/ayat-{n}"
            existing = next((c for c in pasal["children"] if c["canonicalPath"] == path), None)
            if existing:
                existing["content"] = normalisasi((existing["content"] + " " + m.group(2)).strip())
                ayat = existing; huruf = None
                continue
            order = float(n[:-1]) + 0.1 if not n.isdigit() else int(n)
            ayat = {"canonicalPath": path, "type": "AYAT", "orderIndex": order,
                    "label": f"Ayat ({n})", "content": normalisasi(m.group(2)),
                    "versionTag": "ORIGINAL", "children": []}
            pasal["children"].append(ayat); huruf = None
            continue
        m = re_angka.match(s)
        if m:
            n = int(m.group(1))
            path = f"{pasal['canonicalPath']}/angka-{n}"
            existing = next((c for c in pasal["children"] if c["canonicalPath"] == path), None)
            if existing:
                existing["content"] = normalisasi((existing["content"] + " " + m.group(2)).strip())
                ayat = existing; huruf = None
                continue
            ayat = {"canonicalPath": path, "type": "ANGKA", "orderIndex": n,
                    "label": f"Angka {n}", "content": normalisasi(m.group(2)),
                    "versionTag": "ORIGINAL", "children": []}
            pasal["children"].append(ayat); huruf = None
            continue
        m = re_huruf.match(s)
        if m and ayat is not None:
            h = m.group(1)
            path = f"{ayat['canonicalPath']}/huruf-{h}"
            existing = next((c for c in ayat["children"] if c["canonicalPath"] == path), None)
            if existing:
                existing["content"] = normalisasi((existing["content"] + " " + m.group(2)).strip())
                huruf = existing
                continue
            huruf = {"canonicalPath": path, "type": "HURUF", "orderIndex": ord(h) - 96,
                     "label": f"Huruf {h}", "content": normalisasi(m.group(2)),
                     "versionTag": "ORIGINAL", "children": []}
            ayat["children"].append(huruf)
            continue
        if s:
            target = huruf or ayat or pasal
            target["content"] = normalisasi((target["content"] + " " + s).strip())

    for b in nodes:
        if "title" in b:
            b["title"] = normalisasi(b["title"]).upper()

    # Hitung per JENIS node secara rekursif (PP/Perpres pendek tanpa BAB punya Pasal di tingkat atas)
    hit = {"bab": 0, "pasal": 0, "ayat": 0, "huruf": 0}

    def _hitung(ns):
        for nd in ns:
            t = nd["type"]
            if t in ("BUKU", "BAB", "BAGIAN", "PARAGRAF"):
                hit["bab"] += 1
            elif t == "PASAL":
                hit["pasal"] += 1
            elif t in ("AYAT", "ANGKA"):
                hit["ayat"] += 1
            elif t == "HURUF":
                hit["huruf"] += 1
            _hitung(nd.get("children", []))

    _hitung(nodes)
    n_bab, n_pasal, n_ayat, n_huruf = hit["bab"], hit["pasal"], hit["ayat"], hit["huruf"]

    # Pagar kelengkapan: bandingkan pasal yang berhasil diparse dengan SEMUA judul pasal
    # yang terlihat di teks PDF (termasuk Penjelasan). Mencegah dokumen terpotong lolos.
    def _label_pasal(txt: str):
        m2 = re.match(r"^Pasal\s+(\d+)([A-Za-z]?)\s*\.?$", txt)
        return f"{int(m2.group(1))}{m2.group(2).upper()}" if m2 else None

    di_pdf = {x for x in (_label_pasal(norm_judul_pasal(l.strip())) for l in teks.split("\n")) if x}
    di_tree = set()

    def _kumpul(ns):
        for nd in ns:
            if nd["type"] == "PASAL":
                x = _label_pasal(nd["label"])
                if x:
                    di_tree.add(x)
            _kumpul(nd.get("children", []))

    _kumpul(nodes)
    cakupan = round(len(di_tree & di_pdf) / len(di_pdf), 3) if di_pdf else None

    return {
        "slug": slug,
        "preamble": preamble,
        "penutup": penutup,
        "preamble": preamble,
        "penutup": penutup,
        "source": {
            "url": url, "sha256": sha256,
            "penerbit": "JDIH BPK (peraturan.bpk.go.id)",
            "metode": "pdfminer.six + parser generik",
            "status": "PARSED_AUTO_MENUNGGU_KURASI",
        },
        "stats": {"bab": n_bab, "pasal": n_pasal, "ayat_angka": n_ayat, "huruf": n_huruf,
                  "pasal_di_pdf": len(di_pdf), "cakupan": cakupan},
        "nodes": nodes,
    }


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--slug", required=True)
    ap.add_argument("--url", default="")
    ap.add_argument("--sha", default="")
    args = ap.parse_args()

    sha = args.sha or hashlib.sha256(Path(args.pdf).read_bytes()).hexdigest()
    hasil = parse(args.pdf, args.slug, args.url, sha)
    out = HERE / f"{args.slug}.json"
    out.write_text(json.dumps(hasil, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{args.slug}: {hasil['stats']} -> {out.name}")
