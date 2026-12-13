# Plan: Asal-Usul Peraturan (Naskah Akademik, Risalah, Garis Waktu Kelahiran)

Status: rencana, belum ada kode. Disusun 2026-12-13. Semua fakta sumber di bawah berasal dari satu putaran riset
(pencarian web + pembacaan halaman publik) dan **harus diverifikasi ulang sebelum dipakai di produk**.

## 1. Tujuan produk

Setiap UU dapat ditelusuri sebagai garis waktu kelahiran:
Prolegnas -> Naskah Akademik (NA) -> RUU -> pembahasan (risalah rapat) -> pengesahan -> pengundangan ->
perubahan -> putusan MK. Tujuannya belajar (penafsiran historis / original intent), bukan praktik cepat.

## 2. Peta sumber (hasil riset)

| Dokumen | Sumber | Temuan | Status verifikasi |
|---|---|---|---|
| Risalah rapat DPR (Komisi/Panja/Baleg) | `berkas.dpr.go.id/akd/dokumen/<kode>.pdf` | Ada untuk sebagian rapat; nama berkas berupa kode, bukan judul RUU | Contoh ditemukan lewat pencarian; cakupan belum diukur |
| Daftar/halaman RUU, partisipasi | `www.dpr.go.id` (menu Dokumen > JDIH > Undang Undang; Kegiatan > Fungsi Legislasi; SIMASLEG) | Daftar dimuat dinamis; URL per-RUU belum ditemukan | Belum terverifikasi; butuh peramban sungguhan |
| Draf RUU + NA | dpr.go.id, JDIH instansi pemrakarsa, `peraturan.go.id` menu NA (`/napenyusunan`, `/napenyelarasan`) | PSHK: draf/NA diunggah, tetapi sebagian besar RUU tidak disertai dokumen pembahasan | Isi menu peraturan.go.id belum dibuka |
| Risalah perubahan UUD 1945 | `mpr.go.id/risalah` (kategori: Perubahan UUD, Sidang Tahunan, Paripurna, Konstituante, Ketetapan MPR, Tematik; tahun 2001-2026) | Paling lengkap; PDF per buku/tahun sidang | Daftar halaman 1 dibaca (18 item) |
| Risalah sidang uji materi | `mkri.id/public/content/persidangan/risalah/...pdf` | Per perkara; ini sidang MK, bukan pembahasan UU | Contoh ditemukan |
| Pengganti bila risalah tidak ada | Perpustakaan DPR (kliping/e-paper) | Berita, bukan dokumen resmi | Terlihat di hasil pencarian |
| Aturan NA / penyebarluasan | UU 12/2011 (diubah UU 13/2022), Perpres 87/2014 Pasal 170-176 | Dasar hukum penyebarluasan Prolegnas/RUU | Dari pencarian; cek teks resmi |

Aturan akses teknis yang terbaca:
- `www.dpr.go.id/robots.txt`: Allow semua, kecuali `/admin/ /api/ /_next/ /private/`; **Crawl-delay: 1**.
- `berkas.dpr.go.id`: tidak ada robots.txt (404). Tidak ada halaman syarat/ketentuan yang ditemukan di beranda DPR.
- `peraturan.go.id`: robots tidak melarang apa pun; tidak ditemukan API/data terbuka resmi dari beranda.
- `mpr.go.id`: robots hanya menyebut facebookexternalhit; tidak ada larangan umum.
- `jdihn.go.id`: tidak bisa diperiksa (galat sertifikat TLS dari alat baca); kebijakan belum diketahui.
- Hak cipta: UU 28/2014 Pasal 42 (menurut hasil pencarian) menyatakan tidak ada hak cipta atas hasil rapat terbuka
  lembaga negara, peraturan perundang-undangan, dan putusan pengadilan. **Verifikasi teks Pasal 42** sebelum
  dijadikan dasar. Naskah Akademik BUKAN termasuk daftar itu; perlakukan NA dengan hati-hati (tautkan, jangan salin utuh).

Kendala:
- Risalah dibuat untuk rapat resmi, tetapi tidak selalu dipublikasikan (pemantauan IPC untuk RUU PPRT 2025).
- Peraturan di bawah UU umumnya tidak punya risalah publik; NA wajib hanya untuk RUU/Raperda.
- Dokumen lama berupa pindaian; OCR rawan salah.

## 3. Prinsip

1. Simpan **referensi + tautan resmi + metadata**, bukan salinan dokumen. Kutipan pendek hanya dengan halaman asal.
2. Setiap tahap garis waktu berlabel: `TERSEDIA` (tautan resmi) atau `BELUM_TERSEDIA_DI_SUMBER_PUBLIK`. AI tidak mengisi kekosongan.
3. Ekstraksi OCR/teks diberi label "hasil ekstraksi, rujuk dokumen asli".
4. Pengambilan otomatis: patuhi robots, jeda >= 1,5 dtk, User-Agent jelas, tanpa unduh massal, tanpa menulis DB produksi tanpa izin.
5. Pilot di UU saja; perluasan ke PP/Perda hanya bila dokumen ada.

## 4. Model data (usulan)

- `LegislativeStage`: instrumentId, tahap (PROLEGNAS|NA|RUU|PEMBAHASAN|PENGESAHAN|PENGUNDANGAN|PERUBAHAN|PUTUSAN),
  tanggal, ketersediaan (TERSEDIA|BELUM_TERSEDIA), keterangan.
- `LegislativeDocument`: stageId, jenis (NA|DRAF_RUU|RISALAH|PANDANGAN_FRAKSI|DIM|LAPORAN|PUTUSAN_MK), judul, tanggal,
  sumberUrl, sumberLembaga, halaman, tanggalAmbil, statusVerifikasi, catatanOCR.
- `LegislativeExcerpt`: documentId, halaman, kutipan pendek, dikaitkan ke provisionId (opsional) untuk "asal-usul pasal ini".

## 5. Tahapan

- **F0 Verifikasi sumber (1-2 hari, hanya baca):** buka halaman publik 4-5 UU kandidat pilot; isi tabel ketersediaan
  (draf, NA, risalah, tautan); baca ketentuan situs; cek teks UU 28/2014 Pasal 42 dan UU 12/2011 + Perpres 87/2014.
  Keluaran: `docs/KETERSEDIAAN_DOKUMEN_PILOT.md`.
- **F1 Pilih pilot** berdasarkan ketersediaan (kandidat: KUHP 2023, KUHAP 2025, ITE 2024, PDP; plus perubahan UUD 1945 via MPR).
- **F2 Model data + halaman garis waktu** di `/uu/[slug]`, diisi data yang sudah ada (tanggal pengesahan, LN/TLN, perubahan, putusan).
- **F3 Isi pilot** manual-terkurasi (tautan + metadata), kurator memeriksa.
- **F4 AI Mode Belajar** memakai dokumen asal-usul; kutipan wajib dari `LegislativeExcerpt`; abstain bila tidak ada dokumen.
- **F5 Perluasan** semi-otomatis (daftar RUU, pemetaan kode berkas DPR ke RUU), lalu putusan MK, lalu internasional (traktat, travaux préparatoires).

## 6. Risiko

| Risiko | Mitigasi |
|---|---|
| Dokumen publik tidak lengkap | Label ketersediaan jujur; pilot dipilih dari yang lengkap |
| Pemetaan kode berkas DPR ke RUU sulit | Mulai manual untuk pilot; otomatisasi belakangan |
| Hak cipta NA | Tautan ke sumber resmi, kutipan pendek |
| OCR salah | Label ekstraksi + tautan asli + pemeriksaan kurator |
| Perubahan struktur situs sumber | Simpan tanggal ambil; pemeriksaan tautan berkala |

## 6b. Hasil F0 awal (2026-12-13, pembacaan halaman publik oleh alat baca terbatas; BUKAN bukti ketiadaan)

- `peraturan.go.id/napenyusunan` hanya 7 entri NA, `/napenyelarasan` 6 entri; tanpa kolom metadata/pencarian; tiap entri tautan PDF
  (pola `peraturan.go.id/na/<stempel>_<judul>.pdf`). `/prolegnas` dan `/progsun`: ~11 PDF dokumen program/keputusan, tanpa status per RUU.
- `jdih.dpr.go.id` punya daftar "Naskah Akademik" dan "Rancangan Undang-Undang" (statis per tahun). Untuk KUHP 1/2023, ITE 1/2024,
  PDP 27/2022, KUHAP 20/2025: **tidak ditemukan** NA/draf/risalah di daftar yang terbaca (arsip 2022 & 2024 belum dibuka).
  Menu JDIH DPR tidak punya bagian risalah. Naskah UU resmi ada: `jdih.dpr.go.id/setjen/detail-dokumen/tipe/uu/id/<id>` dan
  `berkas.dpr.go.id/jdih/document/uu/<id>.PDF`; KUHAP: `peraturan.go.id/id/uu-no-20-tahun-2025`.
- Gagal dibuka alat baca: `jdihn.go.id` (sertifikat), `mkri.id` (403), `perpustakaan.dpr.go.id` (403), `berkas.dpr.go.id/puupolhukham/` (404).
  Kemungkinan pemblokiran bot; jangan dielakkan. Perlu dicek manual lewat peramban.
- `dpr.go.id/robots.txt` melarang `/api/`: **jangan pakai endpoint API DPR**. Halaman daftar di dpr.go.id dimuat dinamis.
- SIMASLEG (integrasi SILEG + SIMAS PUU) disebut di beranda DPR; URL dan isi per-RUU belum terverifikasi.
- PPID DPR (`ppid.dpr.go.id`) = jalur resmi permohonan informasi bila dokumen tidak dipublikasikan (belum dibaca).
- Kesimpulan: cakupan publik NA/risalah per UU rendah; model garis waktu harus bertingkat dan jujur (lihat 8).

## 8. Model "Jejak Lahir" bertingkat (berdasarkan temuan)

| Tingkat | Isi | Ketersediaan |
|---|---|---|
| T1 selalu ada | Identitas (nomor, tanggal, LN/TLN), konsiderans (Menimbang/Mengingat), Penjelasan Umum, perubahan, relasi, putusan MK | Ada di teks UU/JDIH; sumber resmi |
| T2 sering ada | Posisi di Prolegnas, draf RUU, NA | Hanya bila dipublikasikan |
| T3 jarang | Risalah rapat, DIM, laporan Panja/Pansus | Sering tidak dipublikasikan |
| TK konteks | Keterangan DPR/Presiden dalam sidang uji materi MK (menceritakan proses pembahasan) | Ada bila UU pernah diuji |
| TS sekunder | Jurnal, kajian PSHK, berita (berlabel "bukan dokumen resmi") | Variabel |
| TC kontribusi | Dokumen yang diunggah kurator/dosen dengan bukti asal | Bertahap |

Setiap tahap di UI: `TERSEDIA (tautan resmi)`, `TIDAK DITEMUKAN DI SUMBER PUBLIK (diperiksa tanggal X di Y)`, atau `BELUM DIPERIKSA`.
Jalur tambahan: permohonan informasi via PPID DPR/Kemensetneg untuk dokumen yang tidak terbit.

## 7. Keputusan yang menunggu pemilik

1. Ada dosen/mahasiswa hukum sebagai kurator?
2. Izin menjalankan F0 (hanya membuka halaman publik).
3. Izin menulis tabel baru ke DB (F2) setelah skema disetujui.
