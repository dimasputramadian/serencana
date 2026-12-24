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

- Di **Authentication → URL Configuration**, set **Site URL** ke origin HTTPS resmi. Masukkan URL callback yang digunakan aplikasi pada allowlist, termasuk `https://<origin>/auth/callback` dan `https://<origin>/auth/confirm`, dengan origin staging atau localhost hanya pada proyek masing-masing. Cek template konfirmasi dan reset dari panduan Phase 02 agar `token_hash` diteruskan ke `/auth/confirm`. Konfigurasi SMTP, sender, rate limit dan email verifikasi pada dashboard Supabase. Di Google Cloud OAuth, masukkan callback provider `https://<project-ref>.supabase.co/auth/v1/callback`, lalu simpan Client ID dan Client Secret pada provider Google di Supabase Auth. [Redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
- Pada **Realtime**, gunakan kanal privat dan periksa publikasi `supabase_realtime` untuk `public.workspace_changes` sesuai laporan Phase 06. Uji pengiriman setelah perubahan peran dan pencabutan akses.
- Pada **Storage**, periksa bucket privat `avatars` dan `workspace-files`, MIME dan batas byte dari migrasi, serta policy READ/WRITE untuk peran yang sesuai. Uji tautan bertanda tangan dan kedaluwarsanya. Uji struk, lampiran tugas, berkas workspace, dan bukti transfer dengan dua anggota dan satu nonanggota. [Bucket Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals)

### 4. Vercel, UAT, dan putuskan rilis

1. Konfigurasi proyek Next.js dengan Node.js 24, root repo, dan skrip `npm run build`. `vercel.json` menonaktifkan deployment otomatis dari Git. Verifikasi commit yang lulus CI. Dari checkout commit tersebut, operator dengan izin deployment dapat menjalankan `vercel deploy` untuk Preview menggunakan proyek Supabase staging. Jalankan tahapan di bawah sebelum promosi produksi. [Git dan Vercel](https://vercel.com/docs/project-configuration/git-configuration)
2. Gunakan akun sintetis terpisah sebagai owner, admin, member, viewer, dan nonanggota pada dua workspace. Uji daftar/konfirmasi email, login Google, pemulihan, undangan link dan kode, revokasi, transfer owner, RLS, Storage privat, ekspor dan penghapusan akun. Pastikan admin platform tanpa keanggotaan tidak bisa membaca isi ruang kerja.
3. Uji drag dengan keyboard dan layar sentuh, bahasa Indonesia/Inggris, tema gelap/terang, zoom 200%, reduced motion, dan lebar mulai 320 px. Coba browser Chrome, Edge, Firefox, Safari dan catat versi. Ambil hasil pengukuran LCP, INP, CLS dan propagasi realtime pada jaringan yang dicatat.
4. Instal dari Chrome Android dan Safari iOS di perangkat asli. Unduh ruang kerja, matikan jaringan, tutup dan buka PWA, edit tugas dan catat pengeluaran, lalu sambungkan kembali. Uji dua tab, konflik versi, revokasi saat offline, penyimpanan penuh/tergusur dan pindah akun. Gunakan data sintetis di semua pengujian.
5. Uji semua mode split, sisa Rp1, expense yang tertaut task dan logistik, pengulangan permintaan, dua settlement paralel, dan hanya penerima yang dapat mengonfirmasi. Periksa saldo berjumlah nol dan konfirmasi offline ditolak. Uji bukti transfer dan batas arsip. Lakukan pemulihan cadangan di proyek terpisah dan simpan bukti.
6. Sebelum rilis, setujui domain dan merek, identitas operator, kontak bantuan, retensi dan penghapusan, respons insiden, serta kriteria monitoring. Periksa semua gate di laporan akhir. Promosikan commit yang disetujui hanya setelah izin peluncuran.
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
