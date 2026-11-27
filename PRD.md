# PRD – Tisoe: Platform Pembelajaran Guru & Murid

**Versi:** 1.1 · **Tanggal:** 27 November 2026 · **Status:** Keputusan Tahap 0 selesai (siap Tahap 1)
**Sumber:** Dokumen konsep tech stack, peran aktor, integrasi Google Drive, dan roadmap

## 1. Ringkasan Eksekutif

Tisoe adalah LMS ringan untuk sekolah yang memungkinkan guru memposting materi, tugas, dan kuis ke satu atau banyak kelas, murid mengerjakan lewat browser atau aplikasi Android, dan guru menilai serta merekap nilai. Prinsip desain: **gratis/berbiaya sangat rendah, ringan di HP spesifikasi rendah, tahan jaringan sekolah yang tidak stabil, dan mudah dioperasikan admin non-teknis.**

## 2. Analisis Dokumen Konsep

### 2.1 Kekuatan konsep

- **Stack modern dan hemat biaya:** React + Vite + TypeScript + Tailwind/shadcn menghasilkan static bundle ringan; Supabase Free Tier cukup untuk skala sekolah.
- **Pemisahan beban file:** File tugas ke Google Drive guru sehingga kuota Supabase (500 MB) tidak terbebani.
- **Kesadaran terhadap kondisi lapangan:** Cache TanStack Query, prefetch soal, autosave lokal, kompresi gambar di client, dan jitter submit menunjukkan pemahaman atas jaringan sekolah yang lemah dan lonjakan beban serentak.
- **Roadmap bertahap dengan pilot** di 1 kelas sebelum rilis penuh – pendekatan yang tepat.
- **Estimasi DB konservatif** (2–5 MB) karena tidak menyimpan file/Base64 dan memakai tipe data hemat.

### 2.2 Celah dan risiko kritis yang harus diputuskan sebelum membangun

| # | Temuan | Dampak | Rekomendasi |
|---|---|---|---|
| 1 | **OAuth Consent Screen mode "Testing"**: refresh token pada aplikasi berstatus Testing kedaluwarsa dalam ±7 hari. | Koneksi Drive guru putus tiap minggu; upload murid gagal. | Gunakan tipe **Internal** jika sekolah punya Google Workspace for Education; jika tidak, ubah ke status **In production**. Scope `drive.file` bersifat non-sensitive sehingga umumnya tidak butuh verifikasi penuh. Tambahkan deteksi token kedaluwarsa + tombol "Hubungkan ulang". |
| 2 | **Kunci jawaban ikut ter-prefetch** ke perangkat murid jika soal diambil utuh. | Murid bisa membaca jawaban lewat DevTools/network. | Endpoint soal **tidak boleh** mengirim kolom kunci jawaban. Penilaian PG dilakukan **di server** (RPC/Edge Function) saat submit. |
| 3 | **Timer hanya di client / localStorage.** | Mudah dimanipulasi (ubah jam HP, hapus storage). | Catat `started_at` dan `deadline_at` di server saat murid memulai; server menolak/menandai submit melewati deadline + grace period. |
| 4 | **Login NISN tanpa email.** Supabase Auth membutuhkan email/telepon. NISN mudah diketahui orang lain. | Akun mudah ditebak; password awal seragam berisiko. | Pakai email sintetis (`nisn@sekolah.local`) di balik layar; password awal acak per murid (dicetak/CSV), **wajib ganti saat login pertama**; rate-limit login. |
| 5 | **Supabase Free Tier otomatis pause** setelah sekitar 1 minggu tanpa aktivitas dan tidak menyediakan backup otomatis yang dapat diunduh. | Aplikasi mati setelah libur sekolah; risiko kehilangan data. | Jadwalkan ping/cron berkala, dan backup mingguan (`pg_dump`) ke penyimpanan sekolah. Rencanakan upgrade ke Pro bila sudah dipakai penuh. |
| 6 | **Upload lewat Edge Function** memiliki batas memori, waktu eksekusi, dan ukuran payload. | File besar (PDF/video) gagal. | Batasi ukuran (mis. foto ≤ 1 MB setelah kompres, dokumen ≤ 10 MB) dan jenis file. Opsi lanjutan: Edge Function hanya menerbitkan *resumable upload session URL* sehingga client mengunggah langsung ke Drive. |
| 7 | **Kepemilikan data di Drive pribadi guru.** | Jika guru pindah/akun dihapus, seluruh arsip tugas hilang; admin tidak punya kontrol. | Gunakan akun Google khusus sekolah (bukan pribadi) dan pedoman serah-terima; simpan metadata penilaian di DB. |
| 8 | **Capacitor `server.url` (hosted)** membuat aplikasi kosong saat offline dan dapat bermasalah di kebijakan Play Store (wrapper web). | UX buruk saat offline; kemungkinan ditolak bila dipublikasi ke Play Store. | Sediakan halaman fallback offline; distribusi awal via APK langsung; simpan data autosave di IndexedDB/Capacitor Preferences (localStorage di WebView dapat terhapus). |
| 9 | **Autosave hanya di localStorage + 1× submit massal.** | Jika HP mati/koneksi gagal di akhir, jawaban hilang. | Antrean submit dengan retry otomatis + autosave berkala ke server (mis. tiap 30–60 detik via upsert ringan) sebagai cadangan. |
| 10 | **Entitas yang belum ada:** mata pelajaran, tahun ajaran/semester, bank soal, log aktivitas, notifikasi. | Fitur tidak bisa dipakai nyata (guru mengajar banyak mapel). | Ditambahkan di PRD ini (lihat Bab 7 dan 10). |
| 11 | **Privasi data anak** (UU PDP No. 27/2022). | Risiko hukum/reputasi. | Kebijakan privasi, minimisasi data, RLS ketat, persetujuan sekolah/orang tua, dan audit log. |
| 12 | Metrik "50.000 MAU" tidak relevan; batas nyata ada pada **egress, invocation Edge Function, dan koneksi DB**. | Salah perencanaan kapasitas. | Pantau egress dan invocation; gunakan REST/PostgREST dengan RLS, hindari polling/realtime berlebih. |

## 3. Latar Belakang & Masalah

- Materi, tugas, dan nilai tersebar di WhatsApp, kertas, dan Drive tanpa struktur sehingga guru kesulitan merekap dan murid sering melewatkan tenggat.
- Platform LMS komersial/berat tidak cocok untuk HP spesifikasi rendah dan kuota terbatas.
- Guru butuh publikasi sekali untuk banyak rombel dan penilaian yang cepat.

## 4. Tujuan dan Metrik Keberhasilan

| Tujuan | Metrik | Target (akhir pilot) |
|---|---|---|
| Memusatkan materi/tugas/kuis | % guru pilot yang memposting ≥ 1 item/minggu | ≥ 80% |
| Mengurangi beban rekap nilai | Waktu rekap nilai per kelas | Turun ≥ 60% |
| Aksesibel di HP murid | Waktu muat halaman utama di 4G/3G | ≤ 3 detik (cache hangat) |
| Kuis andal | Kuis selesai tanpa kehilangan jawaban | ≥ 99% |
| Adopsi murid | Murid aktif mingguan di kelas pilot | ≥ 85% |
| Biaya | Biaya infrastruktur bulanan | Rp 0 (Free Tier) pada fase pilot |

## 5. Non-Goals (di luar lingkup v1)

- Video conference/live class, chat/forum diskusi, dan proctoring berbasis kamera.
- Portal orang tua, absensi, rapor/e-raport resmi, dan integrasi Dapodik.
- Penyimpanan video materi (hanya tautan YouTube).
- Aplikasi iOS dan publikasi Play Store (dipertimbangkan setelah pilot).

## 6. Aktor / Persona

| Aktor | Deskripsi | Kebutuhan utama |
|---|---|---|
| **Admin** (operator/TU/waka kurikulum) | Mengelola data master sekolah | Impor akun massal cepat, plotting guru, reset password 1 klik |
| **Guru** | Mengajar satu/lebih mapel di banyak kelas | Posting sekali ke banyak kelas, kuis auto-grading, rekap nilai |
| **Murid** | HP Android spesifikasi rendah, kuota terbatas | Antarmuka sederhana, ringan, tahan koneksi buruk |

## 7. Kebutuhan Fungsional

Prioritas: **P0** = wajib di v1, **P1** = penting, **P2** = nanti.

### 7.1 Autentikasi & Akun

| ID | Kebutuhan | Prioritas |
|---|---|---|
| AUTH-1 | Login dengan NISN (murid) / username (guru, admin) + password | P0 |
| AUTH-2 | Ganti password wajib pada login pertama | P0 |
| AUTH-3 | Role-based access (admin, guru, murid) ditegakkan dengan RLS | P0 |
| AUTH-4 | Reset password murid oleh admin (1 klik, password acak baru) | P0 |
| AUTH-5 | Pembatasan percobaan login dan sesi persisten di perangkat | P1 |

### 7.2 Manajemen Admin

| ID | Kebutuhan | Prioritas |
|---|---|---|
| ADM-1 | CRUD tahun ajaran/semester, kelas/rombel, dan mata pelajaran | P0 |
| ADM-2 | Impor massal murid/guru via CSV/Excel dengan pratinjau, validasi, dan laporan error per baris | P0 |
| ADM-3 | Generate kredensial (ekspor daftar login untuk dicetak) | P0 |
| ADM-4 | Plotting guru ↔ kelas ↔ mata pelajaran | P0 |
| ADM-5 | Pindah/naik kelas murid dan nonaktifkan akun (soft delete) | P1 |
| ADM-6 | Dashboard ringkas (jumlah pengguna aktif, kuis berjalan) dan audit log | P2 |

### 7.3 Materi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| MAT-1 | Guru membuat materi: judul, teks (rich text sederhana), tautan YouTube, lampiran | P0 |
| MAT-2 | Publikasi ke 1 kelas atau banyak kelas sekaligus (bulk publish) | P0 |
| MAT-3 | Draft, jadwal terbit, dan edit setelah terbit | P1 |
| MAT-4 | Murid melihat daftar materi per mapel, ditandai sudah dibaca | P1 |

### 7.4 Tugas & Penilaian

| ID | Kebutuhan | Prioritas |
|---|---|---|
| TGS-1 | Guru membuat tugas: instruksi, tenggat, jenis file yang diizinkan, skor maksimal; bulk publish ke banyak kelas | P0 |
| TGS-2 | Murid mengunggah foto/dokumen; gambar dikompres di browser sebelum dikirim | P0 |
| TGS-3 | File tersimpan otomatis di Drive guru dengan struktur `[Platform]/[Kelas]/[Judul Tugas]/[NoAbsen]_[NamaMurid]`; tautan disimpan di DB | P0 |
| TGS-4 | Guru melihat daftar pengumpulan per kelas (sudah/belum/terlambat), memberi nilai dan umpan balik | P0 |
| TGS-5 | Murid dapat mengunggah ulang sebelum tenggat; kebijakan keterlambatan dapat diatur guru | P1 |
| TGS-6 | Murid melihat daftar tugas mendekati tenggat dan nilai/feedback | P0 |
| TGS-7 | Pengingat tenggat (notifikasi dalam aplikasi; push P2) | P2 |

### 7.5 Integrasi Google Drive

| ID | Kebutuhan | Prioritas |
|---|---|---|
| GD-1 | Guru menghubungkan Drive lewat OAuth 2.0 (scope `drive.file`) satu kali | P0 |
| GD-2 | Refresh token disimpan terenkripsi di tabel yang hanya dapat diakses Edge Function (service role) | P0 |
| GD-3 | Status koneksi terlihat di profil; deteksi token kedaluwarsa/dicabut dan ajakan hubungkan ulang | P0 |
| GD-4 | Pembuatan folder otomatis saat tugas dibuat; penanganan folder terhapus | P0 |
| GD-5 | Batas ukuran dan tipe file, plus penanganan kuota Drive penuh dengan pesan jelas | P1 |
| GD-6 | Cadangan: jika Drive gagal, unggahan masuk antrean retry (tidak langsung gagal bagi murid) | P1 |

### 7.6 Kuis

| ID | Kebutuhan | Prioritas |
|---|---|---|
| KUI-1 | Pembuat kuis: Pilihan Ganda (auto-grading) dan Esai (penilaian manual) | P0 |
| KUI-2 | Pengaturan: jendela waktu buka/tutup, durasi, acak urutan soal dan opsi, percobaan maksimum | P0 |
| KUI-3 | Timer berbasis server (`started_at`/`deadline_at`); tampilan hitung mundur di client | P0 |
| KUI-4 | Prefetch soal saat membuka detail kuis **tanpa kunci jawaban**; navigasi antarsoal tanpa request | P0 |
| KUI-5 | Autosave lokal (IndexedDB/localStorage) + sinkronisasi berkala ke server; submit akhir massal dengan retry | P0 |
| KUI-6 | Auto-submit saat waktu habis dengan jitter acak 0–3 detik | P0 |
| KUI-7 | Penilaian PG di server; esai dinilai guru; nilai akhir gabungan dengan bobot | P0 |
| KUI-8 | Deteksi keluar layar (`visibilitychange` / Capacitor App state) dicatat sebagai peringatan; guru melihat jumlah pelanggaran | P1 |
| KUI-9 | Guru dapat memberi kesempatan ulang atau perpanjangan waktu per murid | P1 |
| KUI-10 | Bank soal, impor soal dari CSV/Word | P2 |
| KUI-11 | Analisis butir soal (tingkat kesulitan) | P2 |

### 7.7 Rekap Nilai & Ekspor

| ID | Kebutuhan | Prioritas |
|---|---|---|
| REK-1 | Guru melihat rekap nilai tugas + kuis per kelas/mapel | P0 |
| REK-2 | Ekspor CSV/Excel | P0 |
| REK-3 | Murid melihat riwayat nilai miliknya | P0 |
| REK-4 | Pembobotan komponen nilai (tugas, kuis) yang dapat diatur | Ditangguhkan (tidak ada bobot kurikulum khusus) |

## 8. Alur Pengguna Utama

### 8.1 Guru memposting tugas ke banyak kelas

1. Guru login → **Tugas Baru** → mengisi judul, instruksi, tenggat, tipe file.
2. Memilih kelas target → **Publikasikan**.
3. Sistem menyimpan tugas, lalu Edge Function membuat struktur folder di Drive guru.
4. Murid di kelas terkait melihat tugas di dashboard.

### 8.2 Murid mengumpulkan tugas

1. Murid membuka tugas → memilih foto/dokumen.
2. Browser mengompres gambar → dikirim ke Edge Function → diunggah ke folder Drive guru dengan nama `[NoAbsen]_[Nama]`.
3. `webViewLink` disimpan di tabel `submissions`; murid melihat status "Terkirim".

### 8.3 Murid mengerjakan kuis

1. Membuka kuis aktif → **Mulai** (server mencatat `started_at`/`deadline_at`).
2. Soal ter-prefetch (tanpa kunci); jawaban disimpan lokal dan disinkronkan berkala.
3. **Kumpulkan** (manual atau otomatis dengan jitter) → server menilai PG → nilai tampil sesuai pengaturan guru.

### 8.4 Admin menyiapkan tahun ajaran

1. Membuat kelas dan mapel → mengimpor CSV murid dan guru → memeriksa laporan validasi.
2. Mengunduh daftar kredensial → plotting guru ke kelas dan mapel.

## 9. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
|---|---|
| **Performa** | Bundle awal ≤ 300 KB gzip; muat halaman utama ≤ 3 detik pada 3G/4G; navigasi soal kuis tanpa request jaringan |
| **Kompatibilitas** | Android 8+ dengan RAM ≥ 2 GB; browser Chrome/Edge/Firefox terbaru; desain mobile-first |
| **Ketahanan jaringan** | Cache TanStack Query; autosave lokal; antrean retry untuk submit dan upload |
| **Skalabilitas** | Sesuai jumlah murid sekolah; ±40 login serentak per kelas dan lonjakan serentak saat ujian bersama (diuji di load test) |
| **Ketersediaan** | Target ≥ 99% pada jam sekolah; mencegah auto-pause Supabase |
| **Keamanan** | RLS di semua tabel; kunci jawaban tidak pernah dikirim ke client; token Drive terenkripsi; validasi input dan tipe file; HTTPS |
| **Privasi** | Minimisasi data (NISN, nama, no. absen, kelas); kebijakan privasi; kepatuhan UU PDP |
| **Aksesibilitas & bahasa** | Antarmuka Bahasa Indonesia; kontras dan ukuran sentuh memadai |
| **Keterpeliharaan** | Skema migrasi terversi; backup mingguan; dokumentasi operasional untuk admin |

## 10. Arsitektur & Tech Stack

- **Frontend:** React (Vite) + TypeScript, Tailwind CSS, shadcn/ui; TanStack Query untuk cache dan sinkronisasi data.
- **Mobile:** Capacitor (Android) dengan *hosted web app* (`server.url`) atau Live Updates; halaman fallback offline.
- **Backend:** Supabase (PostgreSQL, Auth, Edge Functions, RLS) – Free Tier pada fase pilot.
- **File:** Google Drive API (OAuth 2.0, scope `drive.file`) ke akun guru/sekolah.
- **Library pendukung:** `browser-image-compression`, parser CSV/XLSX untuk impor.

**Edge Functions yang dibutuhkan:** `drive-oauth-callback`, `create-assignment-folder`, `upload-submission`, `submit-quiz` (penilaian server), `admin-bulk-import`, `admin-reset-password`.

## 11. Model Data (Garis Besar)

| Tabel | Isi utama |
|---|---|
| `profiles` | id, role (ENUM), nama, nisn/username, no_absen, aktif |
| `academic_years` | id, nama, semester, aktif |
| `classes` | id, nama, tahun_ajaran_id |
| `class_members` | class_id, student_id |
| `subjects` | id, nama |
| `teaching_assignments` | teacher_id, class_id, subject_id |
| `materials` | id, judul, isi, youtube_url, subject_id, teacher_id, status, publish_at |
| `material_targets` | material_id, class_id |
| `assignments` | id, judul, instruksi, deadline, max_score (SMALLINT), drive_folder_id |
| `assignment_targets` | assignment_id, class_id |
| `submissions` | id, assignment_id, student_id, drive_file_id, web_view_link, submitted_at, score, feedback, status (ENUM) |
| `quizzes` | id, judul, subject_id, duration_min, open_at, close_at, shuffle, max_attempts |
| `questions` | id, quiz_id, tipe (ENUM: pg/esai), teks, opsi (JSONB), poin, urutan (SMALLINT) |
| `question_keys` | question_id, kunci – **tabel terpisah, tidak dapat dibaca client** |
| `quiz_attempts` | id, quiz_id, student_id, started_at, deadline_at, submitted_at, score, violation_count |
| `quiz_answers` | attempt_id, question_id, jawaban, skor |
| `drive_connections` | teacher_id, refresh_token (terenkripsi), status – **hanya service role** |
| `audit_logs` | actor, aksi, target, waktu |

Catatan kapasitas: dengan perkiraan **700–800 murid** (jika ekspansi penuh), 800 murid × 30 kuis × 30 jawaban ≈ 720 ribu baris, ditambah indeks, estimasi ±80–160 MB per semester – masih di bawah batas 500 MB untuk 1–2 semester pertama asalkan semester lama diarsipkan/diekspor rutin, namun penggunaan DB dan egress (5 GB/bulan) perlu dipantau ketat.

## 12. Keamanan & Privasi

- **RLS:** murid hanya membaca data kelasnya dan menulis data miliknya; guru hanya mengakses kelas/mapel yang diampu; admin penuh melalui fungsi terkontrol.
- **Anti-curang (ringan):** server-side timer, kunci jawaban terpisah, pencatatan keluar layar, acak soal/opsi. Disadari bahwa ini bersifat *deterrent*, bukan pencegahan mutlak.
- **Kredensial:** password awal acak, wajib diganti; admin tidak dapat melihat password murid setelah diganti.
- **Token Drive:** disimpan terenkripsi, tidak pernah dikirim ke client; dapat dicabut guru kapan saja.
- **Data pribadi anak:** hanya data minimal; akses terdokumentasi; mekanisme hapus/arsip data akhir tahun ajaran.

## 13. Batasan Free Tier & Rencana Kapasitas

| Sumber daya | Batas (perkiraan, verifikasi ulang saat build) | Strategi |
|---|---|---|
| Database | 500 MB | Tipe data hemat, tanpa file di DB, arsip semester lama |
| Egress | ±5 GB/bulan | Cache agresif, kompres respons, tanpa polling |
| Edge Function invocation | ±500 ribu/bulan | Gunakan REST langsung bila memungkinkan; fungsi hanya untuk operasi sensitif |
| Auto-pause | Setelah ±1 minggu tidak aktif | Cron/ping berkala |
| Backup | Tidak ada backup otomatis yang dapat diunduh | `pg_dump` mingguan |

**Pemicu upgrade ke Pro:** DB > 350 MB, egress > 80% kuota, atau kebutuhan backup/uptime formal.

## 14. Roadmap & Milestone

| Tahap | Cakupan | Kriteria selesai |
|---|---|---|
| **0. Fondasi & keputusan** | Putuskan tipe OAuth (Internal/Production), akun Drive, kebijakan privasi, domain, desain UI dasar | **Selesai** — semua keputusan di Bab 16 terjawab |
| **1. Setup & Auth** | Proyek React, skema + RLS, login, admin CRUD kelas/mapel, impor CSV murid, reset password | Seluruh akun murid hasil impor berhasil dibuat dan dapat login |
| **2. Drive & Tugas** | OAuth Drive, Edge Function folder/upload, materi, tugas, penilaian guru | Murid mengunggah tugas → file muncul di Drive guru → dinilai |
| **3. Kuis** | Pembuat kuis PG + esai, timer server, autosave, deteksi keluar layar, rekap & ekspor CSV | Uji beban 40 HP serentak tanpa kehilangan jawaban |
| **4. Packaging & Pilot** | Capacitor Android, uji di beberapa tipe HP, pilot 1 kelas (2–4 minggu), perbaikan | Metrik pilot (Bab 4) tercapai; keputusan rollout ke seluruh kelas |

## 15. Risiko & Mitigasi

| Risiko | Kemungkinan | Dampak | Mitigasi |
|---|---|---|---|
| Token Drive kedaluwarsa (mode Testing) | Tinggi | Tinggi | Tipe Internal/In production; deteksi dan hubungkan ulang |
| Lonjakan beban saat kuis serentak | Sedang | Tinggi | Jitter, antrean submit, uji beban, jadwalkan kuis bertahap per kelas |
| Jaringan sekolah buruk | Tinggi | Sedang | Cache, autosave, retry, tenggat kuis dengan toleransi |
| Murid curang | Sedang | Sedang | Server timer, acak soal, log pelanggaran, soal bervariasi |
| Kehilangan data (tanpa backup) | Rendah | Tinggi | Backup mingguan, ekspor rekap berkala |
| Adopsi guru rendah | Sedang | Tinggi | Pelatihan singkat, panduan bergambar, pendamping saat pilot |
| Keterbatasan Free Tier | Sedang | Sedang | Monitoring kuota, rencana upgrade |
| Ketergantungan satu pengembang | Sedang | Sedang | Dokumentasi, repositori terstruktur |

## 16. Keputusan Tahap 0 (Sudah Diputuskan)

| # | Pertanyaan | Keputusan | Implikasi Teknis |
|---|---|---|---|
| 1 | Google Workspace for Education | **Tidak ada** | OAuth Consent Screen diset **`External` → `In production`** (agar token tidak kedaluwarsa 7 hari). Scope `drive.file` (*non-sensitive*). |
| 2 | Pemilik akun Drive | **Akun Google pribadi masing-masing guru** | Metadata & rekap nilai tetap di DB Tisoe; perlu panduan serah-terima jika guru pindah/berhenti. |
| 3 | Ekspansi & perkiraan jumlah murid | **Mungkin diperluas** jika pilot lancar; total **700–800 murid** | Skema siap multi-kelas; estimasi DB ±80–160 MB/semester; jadwalkan kuis bertahap & arsip semester lama. |
| 4 | Bobot nilai kurikulum khusus | **Tidak ada** | Rekap nilai sederhana (skor langsung / rata-rata) tanpa bobot Kurikulum Merdeka. |
| 5 | Admin / operator & dukungan teknis | **1 orang (pemilik proyek sendiri)** | Alur admin (impor CSV, cetak kredensial, reset password 1 klik) harus sangat ringkas dan *self-service*. |
| 6 | Domain aplikasi | **`tisoe.my.id`** | Domain custom mempermudah verifikasi dasar OAuth Production (beranda & halaman kebijakan privasi di `https://tisoe.my.id/privacy`). |
| 7 | Persetujuan orang tua | **Tidak perlu persetujuan khusus** | Tetap terapkan minimisasi data murid dan tampilkan halaman kebijakan privasi standar. |
| 8 | Perangkat pengerjaan kuis | **HP / laptop pribadi siswa** | UI harus responsif (mobile & desktop), ringan di HP spek rendah, dan anti-curang bersifat *deterrent*. |

## 17. Rencana Rilis & Pilot

- **Pilot:** 1 kelas dan 2–3 guru selama 2–4 minggu; kumpulkan umpan balik lewat form singkat.
- **Kriteria lanjut:** metrik Bab 4 tercapai, tidak ada insiden kehilangan jawaban kuis, dan koneksi Drive stabil selama ≥ 14 hari.
- **Rollout:** bertahap ke seluruh kelas dengan jadwal kuis disebar untuk menghindari puncak beban, disertai sesi orientasi murid dan pelatihan guru.

## 18. Ringkasan Rekomendasi Prioritas

1. Selesaikan masalah **OAuth Testing 7 hari** sebelum menulis kode Drive.
2. Rancang kuis dengan **kunci jawaban dan timer di server** sejak awal.
3. Siapkan **backup dan anti-pause** untuk Supabase Free Tier.
4. Pakai **password acak** dan ganti-wajib, bukan password seragam.
5. Tambahkan entitas **mapel, tahun ajaran, dan audit log** ke skema.
6. Jalankan **pilot 1 kelas** sebelum rollout penuh.