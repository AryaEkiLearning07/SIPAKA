# Rencana Perbaikan SIPAKA — Fokus Konsolidasi & Keterlacakan Sumber

Dibuat 2026-12-12 dari audit empiris (DB `sipaka_db`, API :4000, web :3000, tangkapan layar desktop 1440px & mobile 390px).

## Prinsip
1. **Setiap informasi yang tampil harus punya sumber yang bisa dilacak** (baris DB / klausul UU pengubah / PDF resmi). Bila tidak ada sumber: tidak ditampilkan, atau diberi label jelas "belum tersedia".
2. Tidak ada teks hukum, nomor putusan, atau nomor DIM yang ditulis tangan tanpa sumber.
3. Perbaiki bertahap, tiap tahap diverifikasi (tsc, tes, build, uji layar) sebelum lanjut.

## Hasil audit (angka dari DB)
- 3.565 instrumen; UU 1.163 (876 punya pasal, **287 kosong**); 231.885 pasal.
- Change set konsolidasi: **2** (hanya UU ITE, 6 operasi). UU berjudul "Perubahan…": 118, terhubung sebagai pengubah: 12.
- Relasi: MERUJUK 1.802, MENCABUT 148, MENGUBAH 18, DASAR_HUKUM 1. Status: 3.564 BERLAKU, 1 DIUBAH (status tidak dihitung dari relasi).
- Tampilan: tanpa scroll horizontal di 7 halaman (desktop & mobile). Katalog: urutan awal menampilkan PERBUP; filter Perda "(0)"; galat React key ganda.

## Temuan sumber informasi (pelanggaran prinsip 1)
| Lokasi | Masalah |
|---|---|
| `InspectorPanel.tsx:227` | "Disahkan oleh: Presiden RI & DPR RI" ditulis langsung, bukan dari data |
| `uu/[slug]/impact-data/*` (tab Dampak) | Narasi dampak ditulis tangan, hanya untuk ~27 jalur pasal ITE; tidak bersumber DB |
| `legal-intelligence-data.ts` | Naskah Akademik, "nomor DIM", ringkasan risalah MK, dan benchmark internasional ditulis tangan; nomor DIM dan kutipan tidak punya sumber terverifikasi |
| Sidebar pasal | Lencana level pasal diambil dari operasi ayat ("Dicabut" padahal hanya ayat 3), teks "tidak berubah" bertentangan dengan lencana |

## Tahap
**T1 — Fondasi sumber (hari ini)**
- Hapus/nonaktifkan konten tulis-tangan tanpa sumber dari tab Dampak & Original Intent; ganti dengan data turunan DB (operasi, klausul, UU pengubah, LN/TLN dari `publications`).
- Ganti "Disahkan oleh" dengan data nyata dari DB atau sembunyikan.
- Setiap blok sidebar memuat baris "Sumber:" (klausul + tautan UU pengubah / PDF).

**T2 — Logika sidebar kanan**
- Status pasal diturunkan dari operasi pada pasal dan ayat/huruf anaknya: "Sebagian diubah (ayat 3 dicabut)".
- Perbandingan sebelum/sesudah dari `previousContent`/`newContent`; kasus "ditambah/dicabut" diberi teks yang tepat.
- Tata letak bersih, sama di desktop dan mobile.

**T3 — Data konsolidasi**
- Hitung ulang status keberlakuan dari relasi MENCABUT/MENGUBAH.
- Bangun change set untuk 5–8 UU rantai kuat dengan parsing teks UU pengubah (Pasal I angka …), tiap operasi menyimpan `sourceReference`. Kandidat: UU 2/2002 (dg UU 5/2026), UU 23/2014 (dg 2/2015, 9/2015), UU 16/2004, UU 21/2001, UU 4/2009, UU 31/2004, UU 18/2009.
- Verifikasi tiap hasil terhadap PDF/naskah resmi; golden test tambahan.
- UU tanpa pasal diberi label "naskah belum tersedia".

**T4 — Peta & katalog**
- Garis waktu per UU terhubung ke pengubah/yang diubah/dicabut; perbaikan urutan katalog, hitungan Perda, key ganda.

**T5 — AI (dua jenis)**
- Muat `.env`, indikator "AI aktif / fallback", jawaban wajib mengutip pasal DB.
- Mode 1: jelaskan kasus (halaman `/asisten-ai`). Mode 2: copilot di reader dengan konteks pasal yang dibuka.

**T6 — Uji akhir** desktop & mobile, build produksi, catat ke memory.md.
