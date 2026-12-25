# Checklist setup Serencana

## Wajib sebelum rilis

### 1. Migrasi Supabase

1. Siapkan proyek Supabase terpisah untuk development, staging, dan production. Catat commit aplikasi, riwayat skema, serta cadangan database dan objek Storage. Uji pemulihan ke proyek terpisah.
2. Buka **SQL Editor** pada proyek yang dituju. Bandingkan catatan eksekusi sebelumnya dan objek skema dengan berkas di bawah. SQL Editor tidak mencatat migrasi CLI secara otomatis. Status staging dan production perlu dicek di masing-masing proyek. Laporan development mengonfirmasi Phase 08–10. Periksa Phase 11 dan seterusnya sebelum melanjutkan.
3. Jalankan isi lengkap satu berkas yang belum diterapkan per eksekusi. Pertahankan urutan berikut. Berhenti pada error dan investigasi sebelum melanjutkan. Simpan nama berkas, waktu, dan hasil yang telah disamarkan. Direktori `supabase/maintenance` berisi skrip khusus fixture dan dikecualikan dari urutan ini.

| Urutan | Berkas pada `supabase/migrations/` |
|---:|---|
| 1 | `20261214000100_phase02_identity.sql` |
| 2 | `20261214000200_phase02_avatars.sql` |
| 3 | `20261214000300_phase02_service_admin.sql` |
| 4 | `20261219000100_phase03a_workspace_schema.sql` |
| 5 | `20261219000200_phase03a_workspace_security.sql` |
| 6 | `20261219000300_phase03bc_workspace_lifecycle.sql` |
| 7 | `20261219000400_phase04_boards.sql` |
| 8 | `20261219000500_phase04_board_commands.sql` |
| 9 | `20261219000600_phase05_collaboration.sql` |
| 10 | `20261219000700_phase05_private_files.sql` |
| 11 | `20261221000100_phase06_realtime.sql` |
| 12 | `20261221000200_phase07_logistics.sql` |
| 13 | `20261221000300_phase08_finance.sql` |
| 14 | `20261221000400_phase09_settlements.sql` |
| 15 | `20261221000500_phase10_account_safety.sql` |
| 16 | `20261222000100_phase11_productivity.sql` |
| 17 | `20261222000200_phase12_notifications_admin.sql` |
| 18 | `20261223000100_phase14_room_codes.sql` |
| 19 | `20261223000200_phase14_push_preferences.sql` |
| 20 | `20261224000100_phase15_entitlements.sql` |
| 21 | `20261224000200_phase15_templates_and_tasks.sql` |
| 22 | `20261224000300_phase15_reports.sql` |
| 23 | `20261225000100_phase15_recurring_task_realtime.sql` |

### 2. Variabel lingkungan aplikasi

Gunakan `.env.local` untuk pengembangan lokal. Di Vercel, isi **Project → Settings → Environment Variables** per environment. Setiap lingkungan memakai proyek Supabase yang sesuai. Bangun ulang aplikasi setelah perubahan nilai `NEXT_PUBLIC_*`. Simpan nilai privat di pengelola rahasia.

| Variabel | Kegunaan dan asal nilai | Tempat pemasangan |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Origin HTTPS resmi aplikasi tanpa path, dari domain yang dikonfigurasi di Vercel. Gunakan origin lokal untuk pengembangan. | `.env.local`, Vercel Preview dan Production |
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek dari dialog Connect atau Settings → API di Supabase. | `.env.local`, Vercel Preview dan Production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Kunci publik/anon Supabase untuk proyek yang sama. | `.env.local`, Vercel Preview dan Production |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci `service_role` dari Supabase Settings → API Keys. Digunakan untuk operasi server tepercaya seperti penyelesaian penghapusan akun dan Cron. | `.env.local` lokal tepercaya, variabel privat Vercel Preview dan Production |

Untuk uji lokal, `PLAYWRIGHT_PORT` opsional (default 3123). Aktifkan `PHASE02_LIVE_E2E=1` atau `PHASE03_LIVE_E2E=1` hanya pada mesin uji dengan proyek khusus fixture. Suite integrasi live juga menggunakan variabel Supabase di atas. Vercel mengelola `NODE_ENV`.

### 3. Auth, Realtime, dan Storage

- Di **Authentication → URL Configuration**, set **Site URL** ke origin HTTPS resmi. Ganti `<host>` dengan nama host aplikasi dan tambahkan `https://<host>/auth/callback`, `https://<host>/auth/confirm`, serta `https://<host>/reset-password` ke allowlist. Gunakan origin staging atau localhost pada proyek masing-masing. Di **Authentication → Email Templates**, arahkan **Confirm signup** ke `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` dan **Reset password** ke `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`. Konfigurasi SMTP, sender, rate limit dan email verifikasi pada dashboard Supabase. Di Google Cloud OAuth, masukkan callback provider `https://<project-ref>.supabase.co/auth/v1/callback`, lalu simpan Client ID dan Client Secret pada provider Google di Supabase Auth. [Redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
- Pada **Realtime**, gunakan kanal privat dan periksa publikasi `supabase_realtime` untuk `public.workspace_changes` sesuai laporan Phase 06. Uji pengiriman setelah perubahan peran dan pencabutan akses.
- Pada **Storage**, periksa bucket privat `avatars` dengan batas 2.097.152 byte dan tipe JPEG, PNG, WebP. Bucket privat `workspace-files` memakai batas 3.145.728 byte dan tipe JPEG, PNG, PDF. Pertahankan policy baca dan tulis bawaan migrasi. Uji tautan bertanda tangan dan kedaluwarsanya. Uji struk, lampiran tugas, berkas workspace, dan bukti transfer dengan dua anggota dan satu nonanggota. [Bucket Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals)

### 4. Vercel, UAT, dan putuskan rilis

1. Konfigurasi proyek Next.js dengan Node.js 24, root repo, dan skrip `npm run build`. `vercel.json` menonaktifkan deployment otomatis dari Git. Verifikasi commit yang lulus CI. Dari checkout commit tersebut, operator dengan izin deployment dapat menjalankan `vercel deploy` untuk Preview menggunakan proyek Supabase staging. Jalankan tahapan di bawah sebelum promosi produksi. [Git dan Vercel](https://vercel.com/docs/project-configuration/git-configuration)
2. Gunakan akun sintetis terpisah sebagai owner, admin, member, viewer, dan nonanggota pada dua workspace. Uji daftar/konfirmasi email, login Google, pemulihan, undangan link dan kode, revokasi, transfer owner, RLS, Storage privat, ekspor dan penghapusan akun. Pastikan admin platform tanpa keanggotaan tidak bisa membaca isi ruang kerja.
3. Uji drag dengan keyboard dan layar sentuh, bahasa Indonesia/Inggris, tema gelap/terang, zoom 200%, reduced motion, dan lebar mulai 320 px. Coba browser Chrome, Edge, Firefox, Safari dan catat versi. Ambil hasil pengukuran LCP, INP, CLS dan propagasi realtime pada jaringan yang dicatat.
4. Instal dari Chrome Android dan Safari iOS di perangkat asli. Unduh ruang kerja, matikan jaringan, tutup dan buka PWA, edit tugas dan catat pengeluaran, lalu sambungkan kembali. Uji dua tab, konflik versi, revokasi saat offline, penyimpanan penuh/tergusur dan pindah akun. Gunakan data sintetis di semua pengujian.
5. Uji semua mode split, sisa Rp1, expense yang tertaut task dan logistik, pengulangan permintaan, dua settlement paralel, dan hanya penerima yang dapat mengonfirmasi. Periksa saldo berjumlah nol dan konfirmasi offline ditolak. Uji bukti transfer dan batas arsip. Lakukan pemulihan cadangan di proyek terpisah dan simpan bukti.
6. Sebelum rilis, setujui domain dan merek, identitas operator, kontak bantuan, retensi dan penghapusan, respons insiden, serta kriteria monitoring. Periksa semua gate di laporan akhir. Operator bisa menjalankan `vercel deploy --prod --skip-domain` dari commit yang disetujui untuk menyiapkan build dengan konfigurasi Production. Setelah verifikasi dan izin peluncuran, jalankan `vercel promote <url-deployment>` untuk mengarahkan domain. [Promosi deployment Vercel](https://vercel.com/docs/deployments/promoting-a-deployment)
7. Setelah persetujuan promosi, jalankan smoke di URL produksi yang tercatat. Periksa HTTPS, `/api/health`, landing, login, pemulihan email, ruang privat, rute utama, dan service worker dengan akun khusus verifikasi. Gunakan data sintetis dan periksa log yang telah disamarkan. Catat URL, commit, waktu, migration state, hasil, dan penanggung jawab.
8. Jika smoke gagal, hentikan promosi/tugas Cron terkait bila perlu. Di Vercel pilih deployment kompatibel sebelumnya untuk rollback. Tinjau kompatibilitas skema dan service worker sebelum mengaktifkan penulisan finansial. Pertahankan riwayat dan audit, lalu perbaiki skema dengan migrasi lanjutan yang direview. Jangan hapus tabel berisi data. Ulangi smoke dan periksa hasil restore jika insiden melibatkan data. [Rollback di Vercel](https://vercel.com/docs/instant-rollback)

## Opsional — Web Push dan pengingat

1. Jalankan PowerShell berikut dari root repo tepercaya setelah dependensi terpasang. Nilai privat tetap di variabel proses sampai disalin ke pengelola rahasia. Simpan pasangan terpisah per environment.

   ```powershell
   $serencanaVapid = & .\node_modules\.bin\web-push.cmd generate-vapid-keys --json | ConvertFrom-Json
   $serencanaCronSecret = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
   Set-Clipboard -Value $serencanaVapid.publicKey
   # Tempel ke NEXT_PUBLIC_VAPID_PUBLIC_KEY, lalu jalankan baris privat satu per satu.
   Set-Clipboard -Value $serencanaVapid.privateKey
   # Tempel ke VAPID_PRIVATE_KEY.
   Set-Clipboard -Value $serencanaCronSecret
   # Tempel ke CRON_SECRET dan Vault, lalu bersihkan clipboard.
   Set-Clipboard -Value ''
   Remove-Variable serencanaVapid, serencanaCronSecret
   ```

   | Variabel | Sumber dan tujuan |
   |---|---|
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Kunci publik untuk pendaftaran browser. Isi `.env.local` atau Vercel dan bangun ulang. |
   | `VAPID_PRIVATE_KEY` | Kunci privat pasangan yang sama untuk pengirim push. Simpan privat di environment server. |
   | `VAPID_SUBJECT` | Kontak operasional yang dikelola pemilik, berupa URI `mailto:` atau HTTPS. Simpan di environment server. |
   | `CRON_SECRET` | Nilai acak dari perintah di atas (minimum 32 karakter). Simpan di environment server dan Supabase Vault. |

2. Aktifkan `pg_cron` dan `pg_net` pada proyek Supabase yang sesuai. Pada **Vault**, buat `serencana_app_origin` dan `serencana_cron_secret` melalui dashboard. Gunakan origin HTTPS untuk deployment yang dapat dijangkau job. Buat jadwal berikut di SQL Editor setelah endpoint tersedia. [Cron Supabase](https://supabase.com/docs/guides/cron/quickstart) · [Vault Supabase](https://supabase.com/docs/guides/database/vault)

   ```sql
   select cron.schedule('serencana-push', '*/5 * * * *', $job$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'serencana_app_origin')
         || '/api/cron/notifications',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' ||
           (select decrypted_secret from vault.decrypted_secrets where name = 'serencana_cron_secret')
       ),
       body := '{}'::jsonb,
       timeout_milliseconds := 20000
     );
   $job$);
   ```

3. Periksa riwayat job dan status HTTP tanpa menyalin header, isi Vault, atau endpoint push pengguna. Uji penolakan tanpa token, deduplikasi deadline, retry, dan preferensi. Pasang langganan pada perangkat asli, picu tugas sintetis, pastikan notifikasi tampil tanpa data privat dan membuka inbox setelah login. Uji penolakan izin, pencabutan langganan, serta rotasi kunci di staging. Penerimaan oleh layanan push dan tampilan di perangkat dicatat terpisah.

## Opsional — Uji fitur lanjutan di staging

Paket awal setiap workspace adalah Gratis. Seluruh flag lanjutan mulai dalam keadaan mati. Harga, pembayaran, dan pemberian premium untuk pelanggan memerlukan keputusan tersendiri. Langkah ini menggunakan workspace sintetis dan akses SQL Editor tepercaya.

1. Untuk menguji, pilih flag yang dibutuhkan dalam tabel `public.advanced_feature_flags` dan ubah `enabled` menjadi `true`. Pilihan `feature` adalah `reports`, `receipt_ocr`, `templates`, `dependencies`, dan `recurrence`. Pertahankan `premium_only=true` untuk pilot terbatas.
2. Untuk workspace pilot, masukkan UUID yang benar ke `public.workspace_plans.workspace_id`, set `plan='premium'`, dan tentukan `expires_at` sesuai masa uji. Gunakan tanggal UTC dengan zona eksplisit. Uji bahwa akun nonanggota dan viewer tidak bisa menjalankan mutasi terlarang. Setelah uji, matikan flag atau biarkan masa pilot berakhir. Cek riwayat pengeluaran dan pelunasan masih bisa dipakai oleh anggota berwenang.
3. Laporan memerlukan modul Keuangan. Uji laporan tanpa data, periode inklusif, agregat kategori/bulan, perbandingan anggaran, unduhan PDF banyak halaman, dan salin ringkasan WhatsApp. Periksa angka PDF dan ringkasan terhadap buku besar. Tanggal transaksi mengikuti tanggal pengeluaran, sedangkan pembaruan pelunasan difilter menurut tanggal UTC.
4. Dari Fitur lanjutan, simpan dan pakai templat pada workspace sintetis. Periksa ikon, modul, kepemilikan, serta workspace baru yang kosong. Tambahkan dependensi antar tugas, periksa status prasyarat, dan coba membentuk siklus. Dependensi membantu perencanaan tanpa mengubah aturan pemindahan kartu Kanban.
5. Jika menguji tugas berulang, aktifkan `pg_cron` dan jadwalkan di SQL Editor. Cek jadwal dari zona workspace, percobaan berulang, modul Papan mati, akses pembuat dicabut, dan kedaluwarsa paket. Untuk menghentikan job, nonaktifkan dari dashboard Cron. Tugas yang sudah terbentuk tetap berada di papan.

   ```sql
   select cron.schedule(
     'serencana-recurring-tasks', '*/15 * * * *',
     'select public.generate_recurring_tasks()'
   );
   ```

### OCR struk

- **Tanpa kredensial berbayar.** Aktifkan flag untuk pilot. Pemindaian lokal memakai `TextDetector` pada browser/perangkat yang mendukung. Pada browser lain, tempel teks hasil pemindaian perangkat atau isi draf secara manual. Kedua alur tetap memakai tombol tinjau sebelum pengeluaran dapat disimpan melalui formulir yang ada.
- **Penyedia HTTPS opsional.** Siapkan endpoint yang menerima `POST` JPEG/PNG mentah hingga 2 MiB dengan autentikasi Bearer dan mengembalikan JSON `{"text":"hasil OCR"}`. Tetapkan kebijakan operator, pemrosesan, retensi dan penghapusan sebelum mengirim struk asli. Isi `monthly_limit` khusus baris `receipt_ocr` menggunakan batas uji yang disetujui. Kuota dihitung per workspace per bulan UTC untuk permintaan yang diteruskan ke penyedia, termasuk kegagalan penyedia setelah reservasi.
- **Penyedia mandiri tanpa API berbayar.** Pasang Tesseract dan paket bahasa `ind` dan `eng` pada host yang Anda kelola, lalu verifikasi `tesseract --list-langs`. Siapkan token acak minimal 32 karakter melalui pengelola rahasia, masukkan ke environment proses, lalu jalankan `node scripts/receipt-ocr.mjs`. Proses mendengar di `127.0.0.1:8115` secara default. Publikasikan hanya path `/recognize` lewat reverse proxy HTTPS tepercaya dengan batas ukuran, waktu, dan sumber daya host. Gunakan akun sistem tanpa hak administrator. Uji dengan gambar sintetis. [Panduan CLI Tesseract](https://tesseract-ocr.github.io/tessdoc/Command-Line-Usage.html)

| Variabel opsional | Sumber, kegunaan dan tujuan |
|---|---|
| `RECEIPT_OCR_URL` | URL HTTPS endpoint yang disetujui, termasuk path `/recognize` untuk adaptor mandiri. Isi `.env.local` atau environment server Vercel yang sesuai. |
| `RECEIPT_OCR_TOKEN` | Token Bearer dari penyedia, atau token acak yang dipasang pada proses adaptor mandiri dan aplikasi. Isi `.env.local` atau variabel privat Vercel. |
| `RECEIPT_OCR_PORT` | Port loopback adaptor mandiri bila berbeda dari 8115. Isi hanya pada environment host adaptor. |

Jangan catat gambar, teks struk atau header autentikasi pada reverse proxy, Vercel atau penyedia. Uji JPEG/PNG valid, ukuran berlebih, kuota habis, timeout, hasil ambigu, dan penolakan akses antar-tenant. Pengguna harus memilih kirim ke penyedia, memeriksa hasil, lalu menyimpan pengeluaran sendiri.
