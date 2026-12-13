# Rencana Pengerjaan SIPAKA — Konsolidasi, Pelacakan Versi, & Pencarian AI

Disusun 2026-12-12 dari audit empiris dan diskusi dengan pemilik. Dokumen hidup: centang tiap tahap saat selesai & terverifikasi.

## Prinsip (tidak boleh dilanggar)
1. **Setiap informasi yang tampil harus bersumber** (baris DB, klausul UU pengubah, PDF resmi + hash). Tanpa sumber = tidak tampil / diberi label "dalam pengembangan".
2. **Tidak ada klaim "nol salah baca".** Yang dijamin: teks tidak tampil sebagai naskah sebelum lolos pemeriksaan berlapis, dan status verifikasinya selalu terlihat.
3. **Terdampak ≠ berubah.** Peraturan di bawah hierarki tidak otomatis berubah ketika induknya berubah; dampak dibagi 3 tingkat (lihat T6).
4. Tidak mengklaim naskah resmi. Rujukan resmi = Lembaran Negara / PDF sumber.
5. Perubahan ke database produksi dan rilis dilakukan eksplisit, dengan backup lebih dulu.

## Status data saat ini (audit)
- 3.565 instrumen; 1.639 AUTO_PUBLISH (skor ~99), **1.923 KARANTINA (skor ~29)**; 287 UU tanpa pasal.
- Change set: 2 (hanya UU ITE; 6 operasi). UU "Perubahan…" 118, terhubung 12.
- `source_documents` kosong (lokal kini terisi 3.470; **server belum**), `provision_references` lokal 29.009 (**server belum**).
- Server punya DB berbeda (707 instrumen, data hidup: pengguna & forum, 5 change set) — JANGAN ditimpa dari lokal.


## Kesiapan pipeline perolehan data (dinilai 2026-12-12)
| Tahap | Alat | Status | Catatan jujur |
|---|---|---|---|
| Katalog & metadata | `catalog_crawler.py`, `scrape_details.py` (BPK) | **Siap** | 3.585 peraturan; PDF resmi + hash SHA-256 tercatat (3.470 lokal, 660 server) |
| Relasi resmi (diubah/mencabut/dicabut sebagian + pasal) | `harvest_relations.py` → `load_relations.py` | **Siap, baru dijalankan** | Sumber: blok "Status Peraturan" JDIH BPK. Scraper lama melewatkannya (hanya 222 berkas terisi, semua kosong). Panen UU berjalan, lalu PP/Perpres |
| Teks pasal dari PDF | `parse_uu.py`, `parallel_pipeline.py` | **Belum layak otomatis** | 54% karantina (skor rata-rata 29). Hanya tampil dengan label "belum terverifikasi" |
| Kualitas teks | `validate.py`, `revalidate.py` | Sebagian | Perlu pemeriksa penomoran & rekonstruksi pohon (T4) |
| Instruksi amandemen -> operasi | `seed_changesets.py` (manual) | **Belum ada parser** | Baru 2 UU (ITE); butuh T4 |
| Putusan MK | `crawl_putusan_mk.py`, `seed_judicial_annotations.py` | Sebagian | 3 putusan; BPK memuat "Uji Materi" -> sumber tambahan |

Kesimpulan: **metadata & relasi siap berjalan**; **teks pasal dan operasi perubahan belum siap otomatis** — jalurnya tetap kurasi (tingkat A) + label verifikasi (T4).

## Jenis perubahan yang harus didukung
| # | Jenis | Warna | Status sistem |
|---|---|---|---|
| 1 | Sisipan baru (pasal/ayat/huruf/bab) | Hijau | ada |
| 2 | Diubah — bunyi diganti | Kuning | ada |
| 3 | Diubah sebagian frasa | Kuning + tanda frasa | **belum** (`REPLACE_PHRASE`) |
| 4 | Dihapus/dicabut ketentuan | Merah | ada |
| 5 | Penomoran ulang | Abu | skema ada, belum dipakai |
| 6 | Pencabutan seluruh peraturan | Merah (level instrumen) | relasi saja; **belum memengaruhi status** |
| 7 | Penggantian seluruh peraturan | Merah + tautan pengganti | **belum** |
| 8 | Putusan MK (batal / inkonstitusional bersyarat / konstitusional bersyarat) | Ungu | sebagian (3 putusan) |
| 9 | Putusan MA (uji materi di bawah UU) | Ungu | **belum** |
Perubahan implisit (lex posterior, bertentangan tanpa dicabut) tidak ditampilkan sebagai fakta; paling jauh "perlu ditinjau".

## Tahap kerja (bertahap; tiap tahap: tsc + tes + uji layar desktop & mobile)

### T0 — Fondasi AI & rilis (SEDANG)
- [x] Kunci AI Studio dimuat lewat `apps/api/.env`; model `gemini-3.5-flash-lite` (cadangan `gemini-flash-lite-latest`); log kegagalan AI; terbukti aktif.
- [x] Kunci terpasang di server; data produksi (sumber 660, rujukan 13.303) terisi setelah backup. AI live (provider gemini).
- [ ] Rotasi kunci bila pernah terlihat di luar pemilik.

### T1 — Keamanan tampilan data
- [x] (selesai) Peraturan KARANTINA: lencana "Teks belum terverifikasi", tidak tampil sebagai naskah konsolidasi; di katalog bisa difilter/ditandai.
- [x] (selesai) Katalog: urutan awal UU populer/inti dulu, hitungan Perda benar, perbaiki key ganda.
- [x] Status keberlakuan dihitung dari relasi resmi BPK (UU, PP; Perpres menyusul). Server: 159 dicabut, 137 diubah, 19 dicabut sebagian.

### T2 — Versi & pembaca
- [x] (selesai) Header: dropdown versi di belakang nama UU (default = berlaku sekarang, label "berlaku sejak …"); tiap versi membuka bacaan tahun itu.
- [~] Konsistensi warna di seluruh halaman (naskah, sidebar, katalog, peta); mobile diuji penuh.

### T3 — Model perubahan & skema
- [ ] Tambah jenis operasi 3, 6, 7, 9; kolom alasan perubahan (hanya dari Penjelasan/NA bersumber); tabel sumber pendukung (NA/DIM/risalah, wajib URL).
- [x] Relasi resmi dari BPK (mengubah/diubah oleh/mencabut/dicabut oleh) untuk 118 UU "Perubahan" sebagai kerangka rantai amandemen.

### T4 — Parser amandemen + verifikasi (UU tingkat A dulu, 5–8 UU)
- [ ] Parser perintah ("Pasal I angka N … diubah sehingga berbunyi / disisipkan / dihapus") → operasi.
- [ ] Pemeriksaan wajib: urutan pasal tanpa bolong; rekonstruksi pohon = teks PDF; deteksi rusak OCR; bandingkan sumber kedua; terapkan operasi ke naskah asal lalu validasi hasil.
- [ ] Kurator membaca 100% UU pengubah terhadap PDF resmi → lencana "Terverifikasi kurator". Tingkat B otomatis ("Hasil mesin"); tingkat C katalog + tautan PDF.

### T5 — Sidebar kanan: paket perubahan
- [x] Klik bagian → tampil khusus bagian itu: jenis, bagian (bab/pasal/ayat), UU pengubah + klausul, tanggal, alasan (bila bersumber).
- [x] "Perubahan satu paket" (mis. Pasal I angka 2–3 → Pasal 27, 27A, 27B) ditampilkan bersama.
- [ ] Bila satu bagian dipengaruhi >1 perubahan: urutan kronologis per bagian.

### T6 — Dampak 3 tingkat (semua bersumber)
1. **Perubahan pasti** — tertulis di UU pengubah.
2. **Terkait langsung** — rujukan antar-pasal (sudah ada), peraturan pelaksana (dari "Mengingat" & delegasi "diatur dengan PP").
3. **Perlu ditinjau** — turunan yang mungkin terpengaruh; peringatan, bukan klaim.

### T7 — Pencarian & AI (search engine hukum)
- [x] `/cari`: jawaban singkat di atas dengan nama UU sebagai tautan ("Diatur dalam [UU …] Pasal X ayat Y tentang …"); referensi & katalog di bawah.
- [ ] Mode kasus: narasi kasus → peraturan relevan + analisis (IRAC) bersitasi.
- [ ] Retrieval lebih baik (full-text → embedding), versi-sadar-waktu ("pada tanggal X").
- [ ] Mode pengguna (mahasiswa / dosen-peneliti / praktisi); copilot di reader dengan konteks pasal.
- [ ] Set uji 30–50 pertanyaan berjawaban diketahui, dijalankan tiap perubahan.

### T8 — Pembersihan & jalur resmi
- [ ] `/neuron` & ObsidianLegalGraph: buang narasi tulis-tangan tanpa sumber.
- [ ] Surat resmi ke BPHN/BPK soal API/kerja sama data (panduan: `PANDUAN_PENGAJUAN_RESMI_KAMPUS.md`).
- [ ] Update `memory.md` tiap tahap.

## Urutan eksekusi
T0 → T1 → T2 → T3 → T5 → T4 (paralel kurasi) → T6 → T7 → T8. Demo besok memakai UU ITE sebagai contoh lengkap.

## Temuan data yang butuh kurasi (dicatat 2026-12-13)
- **UU ITE (kurasi manual lama)**: teks Pasal 45 ayat (4) di database tampak terpotong (tanpa kalimat pembuka, angka pidana tidak cocok dengan UU 1/2024). Harus diverifikasi terhadap PDF resmi sebelum dipakai AI/demo. Ini bagian T4.
- 132 (UU) dan ~2.200 (PP, server) rujukan BPK belum terpetakan karena peraturannya belum ada di katalog database; bukan galat.
- Belum dikerjakan: parser instruksi amandemen (T4), validator teks karantina, jenis perubahan frasa/penggantian/MA (T3), dampak tingkat 2-3 (T6), set uji AI, naskah akademik/risalah (hanya label).
