# Rencana Kelengkapan Data SIPAKA (jalur paralel)

Disusun 2026-12-13. Fokus: konsolidasi, pelacakan perubahan, dampak; lalu risalah & naskah akademik (nasional, internasional).
Prinsip: **tiap data punya sumber (URL + tanggal ambil + hash bila berkas)**; tidak ada data tanpa sumber yang tampil sebagai fakta.

## Kondisi sekarang (angka dari database lokal, 2026-12-13)
| Lapisan | Ada | Kekurangan |
|---|---|---|
| Katalog peraturan | 3.565 (UU 1.163, PP 1.357, Perpres ±500, Perda 257, lain-lain) | Cakupan belum menyeluruh; ±3.000 rujukan relasi menunjuk peraturan yang belum ada di katalog |
| Relasi resmi (mengubah/mencabut/dicabut sebagian) | UU, PP, Perpres, Perppu sudah dipanen dari JDIH BPK; status keberlakuan dihitung dari situ | Permen, Perda, dan jenis lain belum |
| Teks pasal | 2.644 punya pasal; 1.923 berstatus karantina (skor rendah) | Teks belum terverifikasi; 287 UU tanpa pasal |
| Riwayat perubahan per pasal/ayat (version control) | **Hanya UU ITE** | Inti produk; ribuan perubahan belum terstruktur |
| Putusan MK/MA | 3 putusan MK; BPK memuat catatan uji materi pada 94 UU | Belum dimuat sebagai anotasi |
| Naskah akademik, risalah | Belum ada (label "dalam pengembangan") | Seluruhnya |
| Internasional | Belum ada | Seluruhnya |

## Jalur kerja (dapat berjalan bersamaan; tiap jalur punya keluaran terukur)

### Jalur A — Katalog lengkap (otomatis, sedang berjalan)
- Sumber utama: JDIH BPK (peraturan.bpk.go.id), halaman publik yang diizinkan `robots.txt`; sumber pembanding: peraturan.go.id (Kemenkum) dan JDIH Nasional (jdihn.go.id). *Verifikasi syarat penggunaan masing-masing sebelum panen skala besar.*
- Langkah: (1) panen daftar lengkap per jenis dan tahun (sitemap/halaman pencarian), (2) bandingkan dengan katalog untuk menemukan yang belum ada, (3) unduh PDF + hash, (4) panen relasi (`harvest_relations.py`).
- Keluaran terukur: persentase peraturan UU/PP/Perpres di katalog dibanding daftar BPK; ditarget 100% untuk UU dan PP.
- Jenis lain (Permen, Perda) menyusul bertahap, diprioritaskan menurut jumlah rujukan masuk.

### Jalur B — Teks yang benar (otomatis + peninjauan)
1. **Validator teks** (belum ada): urutan pasal tanpa bolong, ayat berurutan, tidak ada pasal ganda, kata terpotong/titik pengisi daftar isi, panjang wajar, jumlah pasal sama dengan yang tertulis di PDF.
2. Hanya yang lolos validator naik dari karantina; sisanya tetap berlabel "belum terverifikasi".
3. **30–50 UU inti** dibaca ulang terhadap PDF resmi dan ditinjau manusia (dosen/mahasiswa hukum) → lencana "Terverifikasi kurator".
4. Temuan awal: teks Pasal 45 ayat (4) UU ITE di database tampak terpotong; masuk daftar perbaikan pertama.

### Jalur C — Pelacakan perubahan tingkat pasal/ayat (inti version control)
- Prasyarat: relasi resmi (sudah) → tahu **UU mana mengubah UU mana**.
- Parser instruksi amandemen: "Pasal I angka N … diubah sehingga berbunyi", "disisipkan", "dihapus", "ditambah" → operasi terstruktur (ADD/REPLACE/REPEAL + klausul sumber + tanggal berlaku).
- Verifikasi: terapkan operasi ke naskah asal, hasilnya harus sama dengan naskah konsolidasi pembanding (mis. versi BPK/JDIH bila tersedia); selisih ditandai untuk peninjauan.
- Urutan kurasi: UU yang paling sering diubah dan dipakai (UU 2/2002 Polri, 23/2014 Pemda, 16/2004 Kejaksaan, 21/2001 Otsus Papua, dsb.), lalu bertahap.
- Jenis perubahan baru yang harus ditambah di skema: ubah frasa, penggantian seluruh peraturan, putusan MA, alasan perubahan (hanya bila bersumber dari Penjelasan/Naskah Akademik).

### Jalur D — Putusan dan uji materi
- BPK menyajikan catatan "Uji Materi" pada 94 UU (nomor putusan + amar ringkas) → muat sebagai anotasi bersumber.
- Sumber putusan lengkap: situs resmi Mahkamah Konstitusi (putusan MK) dan Direktori Putusan Mahkamah Agung. *Cek ketentuan akses/robots sebelum panen.*
- Setiap anotasi menunjuk pasal/ayat yang diuji + amar (dikabulkan/ditolak/inkonstitusional bersyarat) + tautan sumber.

### Jalur E — Naskah akademik dan risalah (nasional)
- Sumber yang lazim memuat dokumen proses legislasi: situs DPR RI (RUU, naskah akademik, risalah rapat), BPHN/Kemenkum (naskah akademik rancangan), JDIH tiap lembaga. *Setiap sumber harus dicek keberadaan, hak penggunaan, dan keteraturan URL sebelum dikerjakan.*
- Model data baru: tabel `legislative_documents` (jenis: NASKAH_AKADEMIK, RISALAH, DIM, LAPORAN_KOMISI; instrumen terkait; URL sumber; hash; tanggal; ringkasan bila dibuat AI diberi label "ringkasan AI").
- Hubungan dengan perubahan: alasan perubahan hanya ditampilkan bila dapat ditunjuk ke dokumen ini.
- Tahap awal: tautan + metadata (tanpa menyalin isi) untuk UU inti; teks penuh bila lisensi mengizinkan.

### Jalur F — Internasional
- Cakupan awal yang realistis: perjanjian internasional yang **diratifikasi dengan UU/Perpres** (UU "Pengesahan …") → tautan ke teks perjanjian di basis resmi organisasi terkait (PBB, ILO, WIPO, WTO, dsb.) plus relasi ke peraturan nasional pelaksananya.
- Perbandingan hukum (negara lain) ditunda; baru dikerjakan setelah A–D stabil.
- Setiap entri wajib menunjuk URL sumber resmi organisasi; tanpa sumber tidak ditampilkan.

### Jalur G — Dampak
1. **Pasti**: dari teks UU pengubah (sudah untuk ITE; ikut jalur C).
2. **Terkait langsung**: rujukan antar-pasal (`provision_references`, 29 ribu lokal / 13 ribu server) + peraturan pelaksana dari bagian "Mengingat" dan delegasi "diatur dengan Peraturan Pemerintah".
3. **Perlu ditinjau**: peringatan, bukan klaim.

### Jalur H — AI (paralel, bergantung data)
- Retrieval berbasis makna (embedding) agar cerita awam menemukan pasal yang benar.
- Set uji 30–50 pertanyaan berjawaban diketahui, dijalankan otomatis setiap perubahan data/prompt.
- Metrik: pasal yang benar masuk di 3 sumber teratas; jawaban ≤ batas kata; tidak ada sitasi di luar sumber.

## Urutan prioritas (ringkas)
1. B (validator + perbaikan UU ITE) dan A (kelengkapan katalog UU/PP) — bersamaan, otomatis.
2. C untuk 5–8 UU inti dengan peninjauan manusia; D (anotasi uji materi dari BPK) karena datanya sudah dipanen.
3. H (embedding + set uji) setelah teks inti terverifikasi.
4. E dan F setelah model data disetujui.

## Yang membutuhkan keputusan pemilik
- Peninjau manusia (dosen/mahasiswa hukum) untuk lencana "Terverifikasi kurator".
- Izin mengakses sumber tambahan (DPR, MK, MA) setelah syarat penggunaan dicek.
- Surat resmi kerja sama data ke BPHN/BPK (lihat `PANDUAN_PENGAJUAN_RESMI_KAMPUS.md`) agar cakupan penuh sah dan berkelanjutan.
