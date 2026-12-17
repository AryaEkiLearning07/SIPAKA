"""
Pengurai instruksi perubahan UU/PP pengubah (pilot konsolidasi per pasal).

Membaca PDF resmi peraturan pengubah, mengambil bagian "Pasal I" lalu memecah
per angka instruksi. Hanya mengenali pola yang pasti (deterministik):
  - "Ketentuan Pasal X diubah sehingga berbunyi ..."  -> REPLACE (seluruh pasal)
  - "Pasal X dihapus"                                  -> REPEAL
  - "Di antara Pasal X dan Pasal Y disisipkan ..."     -> ADD (pasal baru XA, XB)
Semua pola lain (ayat/huruf/frasa/penjelasan/bagian/bab) dicatat sebagai
UNSUPPORTED, TIDAK ditebak. Keluaran: JSON + laporan cakupan. Tidak menulis DB.

Pemakaian:
  python parse_amendments.py <slug-pengubah> [...] [--out file.json]
"""
import json
import re
import sys
from pathlib import Path

from pdfminer.high_level import extract_text

PDF_DIR = Path(__file__).resolve().parent.parent / "seed" / "pdfs"

NOISE = re.compile(
    r"^(PRESIDEN|REPUBLIK\s+INDONESIA|SK\s+No.*|-\s*\d+\s*-|www\..*|PRESIDEN\s+REPUBLIK.*)$", re.I)


def fix_num(s: str) -> str:
    """Koreksi salah-OCR pada token angka (O->0, l/I->1) hanya di dalam token angka pasal."""
    return s.replace("O", "0").replace("o", "0").replace("l", "1").replace("I", "1")


def normalisasi(teks: str) -> list[str]:
    baris = []
    for b in teks.splitlines():
        b = re.sub(r"\s+", " ", b).strip()
        if not b or NOISE.match(b):
            continue
        if re.fullmatch(r"\S+\s*(\.\s*){2,}", b):  # catchword halaman: "Penjelasan . . ."
            continue
        b = re.sub(r"^(\S+)\s+([0-9lIO]{1,3}\s*\.\s+)\1\b", r"\2\1", b)  # "Ketentuan 1. Ketentuan Pasal" -> "1. Ketentuan Pasal"
        b = re.sub(r"\b(Pasal\s+\d)\s(\d{1,2}[A-Z]?)\b(?!\s*(?:dan|ayat|huruf|sampai))", r"\1\2", b)  # OCR: 'Pasal 2 1' -> 'Pasal 21'
        baris.append(b)
    return baris


# nomor pasal: 9, 42A, 4O (OCR), 2Ol1 tidak mungkin; ambil token [0-9OlI]+[A-Z]?
TOK = r"([0-9OlI]{1,4}[A-Z]?)"
RE_ANGKA = re.compile(r"^([0-9lIO]{1,3})\s*[.,]\s*(\S.*)$")
KATA_INSTRUKSI = re.compile(
    r"^(Ketentuan|Di\s*antara|Diantara|Setelah|[PF]enjelasan|Judul|Bab|Bagian|Paragraf|Lampiran|Ayat|Huruf|Angka|"
    r"Frasa|Kata|Pasal\s+\S+\s+(dihapus|diubah)|Di\s+bawah|Pasal\s+\S+\s+ayat)", re.I)
RE_REPLACE = re.compile(r"^Ketentuan\s+Pasal\s+" + TOK + r"\s+diubah\b", re.I)
RE_REPEAL = re.compile(r"^(?:Ketentuan\s+)?Pasal\s+" + TOK + r"\s+(?:dihapus|dicabut)\b", re.I)
RE_ADD = re.compile(r"^Di\s+antara\s+Pasal\s+" + TOK + r"\s+dan\s+Pasal\s+" + TOK + r"\s+disisipkan\b", re.I)
RE_HEAD = re.compile(r"^Pasal\s+" + TOK + r"$")


def ambil_pasal_I(baris: list[str]):
    mulai = None
    for i, b in enumerate(baris):
        if b == "Pasal I":
            mulai = i + 1
            break
    if mulai is None:
        return None
    akhir = len(baris)
    for i in range(mulai, len(baris)):
        if baris[i] == "Pasal II":
            akhir = i
            break
    return baris[mulai:akhir]


def pecah_angka(baris: list[str]):
    """Pecah per angka urut. Toleran: boleh meloncat (angka hilang karena OCR dicatat),
    dan '77' dibaca sebagai 17 bila itu yang diharapkan (salah-OCR 1->7)."""
    items = []
    harap = 1
    for b in baris:
        m = RE_ANGKA.match(b)
        if m and KATA_INSTRUKSI.match(m.group(2)):
            n = fix_num(m.group(1))
            if n.isdigit():
                cands = {int(n)}
                if n.startswith("7"):
                    cands.add(int("1" + n[1:]))
                pilih = [c for c in sorted(cands) if harap <= c <= harap + 2]
                if pilih:
                    c = pilih[0]
                    items.append({"angka": c, "baris": [m.group(2)], "hilang": list(range(harap, c))})
                    harap = c + 1
                    continue
        if items:
            items[-1]["baris"].append(b)
    return items


def badan_pasal(baris: list[str], pasal: str):
    """Ambil blok mulai baris 'Pasal <pasal>' sampai akhir item."""
    for i, b in enumerate(baris):
        m = RE_HEAD.match(b)
        if m and fix_num(m.group(1)) == pasal:
            return "\n".join(baris[i + 1:]).strip()
    return None


def blok_sisipan(baris: list[str]):
    """Pecah beberapa pasal sisipan: {nomor: isi}."""
    hasil = {}
    cur = None
    buf = []
    for b in baris:
        m = RE_HEAD.match(b)
        if m:
            if cur:
                hasil[cur] = "\n".join(buf).strip()
            cur, buf = fix_num(m.group(1)), []
        elif cur:
            buf.append(b)
    if cur:
        hasil[cur] = "\n".join(buf).strip()
    return hasil


def proses(slug: str):
    pdf = PDF_DIR / f"{slug}.pdf"
    if not pdf.is_file():
        return {"slug": slug, "error": "PDF tidak ada"}
    baris = normalisasi(extract_text(str(pdf)))
    pI = ambil_pasal_I(baris)
    if pI is None:
        return {"slug": slug, "error": "Pasal I tidak ditemukan"}
    items = pecah_angka(pI)
    ops = []
    tak = []
    for it in items:
        head = " ".join(it["baris"][:3])
        h0 = it["baris"][0]
        m = RE_REPLACE.match(h0)
        hdr = " ".join(it["baris"][:4])
        if re.search(r"\b(diubah|disisipkan|ditambahkan)\b", hdr, re.I) and not RE_ADD.match(h0):
            # sasaran = Pasal yang disebut di header; pasal "dimuat penuh" bila ada baris heading "Pasal X" di isi
            kand = [fix_num(x) for x in re.findall(r"Pasal\s+" + TOK, hdr)]
            for p in kand:
                isi = badan_pasal(it["baris"][1:], p)
                if isi:
                    ops.append({"angka": it["angka"], "op": "REPLACE", "pasal": p, "isi": isi,
                                "bentuk": "seluruh-pasal" if (m and not re.search(r"\b(ayat|huruf)\b", h0[:90], re.I)) else "ayat-dimuat-ulang-seluruh-pasal"})
                    break
            else:
                kand = []
                # format lama: pasal dimuat penuh tanpa baris judul "Pasal X"
                mk = re.search(r"(?:keseluruhan|seluruh)\s+Pasal\s+" + TOK + r"\s+(?:berbunyi|menjadi)", hdr, re.I)
                if mk:
                    p = fix_num(mk.group(1))
                    idx = next((i for i, b in enumerate(it["baris"][:8]) if re.search(r"sebagai\s+berikut\s*[:;]?$", b, re.I)), None)
                    isi = "\n".join(it["baris"][idx + 1:]).strip() if idx is not None else ""
                    if len(isi) > 20:
                        ops.append({"angka": it["angka"], "op": "REPLACE", "pasal": p, "isi": isi, "bentuk": "tanpa-heading"})
                        continue
            if kand and ops and ops[-1]["angka"] == it["angka"]:
                continue
        m = RE_REPEAL.match(h0)
        if m:
            ops.append({"angka": it["angka"], "op": "REPEAL", "pasal": fix_num(m.group(1))})
            continue
        m = RE_ADD.match(h0)
        if m:
            blok = blok_sisipan(it["baris"])
            nomor = [k for k in blok if re.fullmatch(r"\d+[A-Z]", k)]
            if nomor:
                for k in nomor:
                    ops.append({"angka": it["angka"], "op": "ADD", "pasal": k,
                                "setelah": fix_num(m.group(1)), "isi": blok[k]})
                continue
        tak.append({"angka": it["angka"], "header": head[:160]})
    hilang = [h for it in items for h in it["hilang"]]
    total = len(items)
    didukung = len({o["angka"] for o in ops})
    return {"slug": slug, "angka_total": total, "angka_terbaca": didukung,
            "cakupan": round(didukung / total, 3) if total else 0,
            "angka_hilang": hilang, "operasi": ops, "tidak_didukung": tak}


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out = None
    if "--out" in sys.argv:
        out = sys.argv[sys.argv.index("--out") + 1]
        args = [a for a in args if a != out]
    semua = [proses(s) for s in args]
    for r in semua:
        if "error" in r:
            print(r["slug"], "ERROR", r["error"])
        else:
            print(f'{r["slug"]}: angka {r["angka_total"]}, terbaca {r["angka_terbaca"]} '
                  f'({r["cakupan"]*100:.0f}%), operasi {len(r["operasi"])}, tidak didukung {len(r["tidak_didukung"])}')
    if out:
        Path(out).write_text(json.dumps(semua, ensure_ascii=False, indent=1), encoding="utf-8")
