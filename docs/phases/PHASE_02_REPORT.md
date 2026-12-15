# Laporan Phase 02 — 15 Desember 2026

**Putusan: SIAP RILIS SEBAGAI `v0.2.0`; deployment tidak dilakukan.** Implementasi lokal autentikasi dan akun pribadi sudah ditinjau ulang. Tiga migrasi telah diterapkan pada PostgreSQL development oleh pengguna, dan tes integrasi RLS/Storage nyata lulus 5/5 dengan teardown bersih. Konfirmasi email, recovery, dan jangkauan provider Google diuji dengan token/provider development; delivery email nyata dan consent Google penuh dikonfirmasi lulus secara manual oleh pemilik proyek pada 15 Desember 2026. Tidak ada implementasi Phase 03. Lihat [PHASE_02_FREEZE.md](PHASE_02_FREEZE.md).

## 1. Ringkasan, repositori, dan lingkungan

- Akar `F:/Projects/serencana`, cabang `feature/phase-02-auth`, baseline `8a976c9`, remote `origin` GitHub. Working tree bersih saat pekerjaan dimulai. Tidak ada commit, push, merge, tag, atau deployment dari pekerjaan ini.
- Node `v25.3.0`, npm `11.6.2`. Node 24 LTS dan GitHub Actions langsung belum diuji. Port 3123 dipakai khusus untuk browser test; server uji dihentikan setelah tes. Pemeriksaan kapasitas drive lewat `Get-Volume` ditolak oleh sistem, sehingga angka ruang bebas tidak diklaim.
- `.env.local` berisi konfigurasi API Supabase dan diabaikan Git. Pengguna mengonfirmasi proyek tersebut khusus development dan mengizinkan migrasi/tes. Tidak ada URL koneksi PostgreSQL atau CLI PostgreSQL/Supabase/Docker; pengguna memindahkan dua SQL awal secara manual. Pemeriksaan API sesudahnya menunjukkan tabel tersedia dengan akses anonim ditolak (`42501`). Tidak ada kredensial yang dicetak.
- Dokumen yang ditinjau: `AGENTS.md`, `PRD.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`, `README.md`, `CHANGELOG.md`, laporan/rencana Phase 00–02, ERD, data dictionary, konvensi database, permission matrix, business rules, arsitektur keamanan/multi-tenant/offline, ADR terkait, dan strategi tes. Panduan Next.js 16 terpasang dan dokumentasi Supabase SSR/Storage terkini juga diperiksa.

## 2. File dan dependensi

| Area | File utama |
|---|---|
| SQL | `supabase/migrations/20261214000100_phase02_identity.sql`, `20261214000200_phase02_avatars.sql`, `20261214000300_phase02_service_admin.sql` |
| Autentikasi | `src/proxy.ts`, `src/lib/supabase/middleware.ts`, `src/features/auth/*`, `src/app/auth/*`, halaman login/register/recovery |
| Akun | `src/app/(personal)/*`, `src/app/api/account/export/route.ts`, `src/lib/offline/db.ts`, `src/components/providers/account-session-bridge.tsx` |
| Bahasa dan PWA | `src/lib/i18n/*`, locale switcher, landing/header/footer, `public/offline/index.html`, `public/sw.js` |
| Tes dan bukti | `tests/unit/*`, `tests/e2e/phase02-public-auth.spec.ts`, `tests/integration/phase02-rls.test.ts`, `docs/evidence/phase-02/*` |
| Konfigurasi/dokumentasi | `next.config.ts`, `eslint.config.mjs`, `README.md`, `CHANGELOG.md`, roadmap, panduan setup/arsitektur/database/tes dan laporan ini |

Tidak ada dependensi baru atau perubahan versi. `next.config.ts` menaikkan batas body Server Action menjadi 3 MB karena Next.js membatasi 1 MB secara bawaan; validasi avatar tetap membatasi isi file menjadi 2 MB. ESLint mengabaikan cache npm lokal dan hook runtime hasil generasi.

## 3. Migrasi, skema, dan RLS

1. `20261214000100_phase02_identity.sql`: `profiles` terhubung ke `auth.users` dengan UUID dan `ON DELETE RESTRICT`; email normal, nama, avatar path milik pengguna, `app_role`, status, onboarding, versi dan timestamp. `user_preferences` unik per akun, menyimpan `id/en`, tema, zona waktu IANA, preferensi sidebar dan langkah onboarding. Trigger akun baru membuat profil/preferensi secara idempoten dengan role tetap `user`; metadata pengguna tidak dapat menentukan role. Trigger lain mengikuti perubahan email Auth. Fungsi backfill disediakan untuk akun lama, tetapi tidak dapat dipanggil klien.
2. `20261214000200_phase02_avatars.sql`: bucket `avatars` privat, maksimum 2 MB, JPEG/PNG/WebP. Objek berada dalam folder UUID pengguna dan memakai nama UUID v4. Klien biasa hanya dapat membaca, menambah, atau menghapus objek dalam foldernya sendiri.
3. `20261214000300_phase02_service_admin.sql`: grant `SELECT, DELETE` pada `profiles` hanya untuk `service_role` agar operasi layanan tepercaya dapat menghapus profil sebelum akun Auth. File ini disiapkan sesudah tes nyata menemukan hak tabel tersebut belum ada.
4. RLS aktif pada kedua tabel. Pengguna anonim tidak mendapat grant. `profiles` hanya dapat dibaca/diperbarui pemilik; grant UPDATE membatasi kolom yang boleh diubah. `app_role`, status, email, ID, dan timestamp tidak dapat ditulis pengguna. Preferensi hanya milik sendiri. Admin platform tidak memiliki bypass konten privat melalui klien biasa.

**Status SQL:** Ketiga file diterapkan manual oleh pengguna. Tes pertama menemukan kekurangan grant untuk `service_role`; setelah file ketiga, dua akun sintetis lama dibersihkan, suite integrasi lulus 5/5 dengan teardown, dan pemeriksaan Auth menunjukkan nol akun sintetis tersisa. Lihat [skema](../database/PHASE_02_SCHEMA.md), [RLS](../database/PHASE_02_RLS_POLICIES.md), dan [panduan setup](../setup/SUPABASE_SETUP.md).

## 4. Alur autentikasi dan akun

- Supabase SSR memakai cookie, proxy Next.js 16 untuk penyegaran sesi, dan `getUser()` ulang di halaman/aksi yang dilindungi. Redirect `next` harus berupa path lokal. Callback Google memakai pertukaran kode PKCE. Email konfirmasi memakai `token_hash` dan `verifyOtp`; recovery memverifikasi hash sekali pakai sebelum mengganti kata sandi. Perubahan kata sandi akun meminta kata sandi lama.
- Registrasi, login, lupa/reset kata sandi, instruksi verifikasi, pengiriman ulang verifikasi, logout, dashboard pribadi, profil, pengaturan, keamanan dan ekspor data identitas sudah dibuat. Google Cloud dan Supabase provider belum dikonfigurasi/diuji oleh agen; fungsi Google **belum diklaim operasional**.
- Profil mendukung nama dan avatar unggah/ganti/hapus. Validasi server mengecek ukuran, MIME dan tanda awal file; path stabil disimpan di database. URL bertanda tangan hanya dibuat sementara saat tampilan profil. Inisial dipakai tanpa foto.
- Onboarding menyimpan langkah `welcome → profile → language → appearance → finish`; nama dan avatar opsional ditangani pada profil, bahasa/tema pada preferensi, lalu timestamp selesai ditulis pada akhir. Langkah dapat dilanjutkan setelah reload. Login, seluruh langkah onboarding, profil dan logout lulus dalam uji browser dengan database nyata; pemulihan setelah reload di tengah onboarding belum diuji.
- UI publik, autentikasi, profil, pengaturan, onboarding, dashboard, error, dan fallback offline menggunakan kamus `id/en`; `id` tetap default. Cookie locale menentukan atribut `html lang`, dan preferensi akun dipulihkan setelah login terverifikasi. Format tanggal profil memakai locale dan zona waktu akun. Tema `dark/light/system` dipulihkan sebelum provider tema aktif. Pemulihan dari akun nyata masih perlu tes.
- Dashboard hanya menampilkan identitas dan keadaan kosong yang benar: workspace dijadwalkan untuk Phase 03. Tidak ada angka tugas/keuangan fiktif, workspace, atau dashboard admin.
- Penghapusan akun sengaja belum aktif: ADR-013 belum menetapkan retensi final dan fase berikutnya akan menambah kepemilikan workspace serta riwayat keuangan. Ekspor saat ini hanya mencakup identitas/preferensi Phase 02, bukan data modul masa depan.

## 5. Offline, PWA, dan audit keamanan

IndexedDB tetap dipisahkan menurut UUID akun. Peralihan sesi menutup handle akun lama dan membersihkan cache TanStack Query; bug handle tertutup yang sebelumnya tetap tersimpan di cache memori ditemukan oleh unit test dan sudah diperbaiki. Logout memeriksa seluruh outbox dan menawarkan simpan untuk pemulihan, ekspor JSON, atau hapus lokal dengan konfirmasi eksplisit. Sinkronisasi nyata belum dibuat dan tidak pernah ditandai sukses secara palsu. Peralihan akun melalui login memperingatkan bila outbox akun sebelumnya berisi operasi. Browser tanpa IndexedDB membatalkan logout/peralihan yang berisiko, dengan pesan jujur.

Service Worker hanya menyimpan asset statis dan fallback publik versi 2. Halaman login, callback, API privat, token, HTML terautentikasi, dan URL avatar bertanda tangan tidak dicache. Fallback offline mengikuti locale tersimpan. Akses dashboard offline penuh masih Phase 06. Multi-tab dan pemulihan data nyata setelah logout perlu tes dengan akun sungguhan.

Audit kode meninjau open redirect, bypass halaman, IDOR profil, eskalasi role, metadata Auth, CSRF Server Action, upload, bucket privat, cache bersama, token di IndexedDB, dan isolasi akun. Pemeriksaan ini **bukan bukti** RLS yang berjalan. Konflik spesifikasi: ADR-003 menyebut cookie SSR HTTP-only, sedangkan klien browser `@supabase/ssr` perlu membaca/menulis cookie Auth; implementasi mengikuti pola SSR resmi. ADR harus dikoreksi atau arsitektur server-only diputuskan saat review. Data dictionary juga masih mengizinkan URL avatar OAuth, sedangkan implementasi memakai path privat; usulan revisi adalah path privat saja.

## 6. Hasil tes yang benar-benar dijalankan

| Perintah | Hasil |
|---|---|
| `npm ci` | PASS, 519 paket, exit 0. Awalnya sandbox menolak registry dan direktori log npm; pemasangan ulang dengan cache/temp workspace dan akses jaringan yang disetujui berhasil. |
| `npm run lint` | PASS, exit 0, tanpa temuan pada rerun terakhir. |
| `npm run typecheck` | PASS, exit 0. |
| `npm run test -- --maxWorkers=1` | PASS, 8 berkas/22 tes. Sebelumnya ada `DatabaseClosedError` nyata yang sudah diperbaiki dan satu timeout UI saat mesin sibuk; rerun satu worker lulus. |
| `npm run build` | PASS, exit 0, setelah perubahan terbaru. Landing dinamis karena locale per permintaan. |
| `npx playwright test --workers=1 --timeout=60000` | PASS, 21/21 Chromium pada port 3123: 10 regresi Phase 01 dan 11 kasus publik Phase 02. Mencakup lima lebar layar, aksesibilitas landing, pergantian bahasa, tema, fallback offline, dan redirect berbahaya. |
| `PHASE02_LIVE_E2E=1 npx playwright test tests/e2e/phase02-live-auth.spec.ts` | PASS satu kali, lalu PASS 2/2 dengan `--repeat-each=2`: login email nyata, onboarding lima langkah, profil, logout dan redirect setelah logout. Ada satu percobaan yang kembali ke login sebelum pengulangan; penyebab belum terkonfirmasi. Semua fixture bersih. |
| `npm audit --audit-level=low` | PASS, exit 0, 0 kerentanan yang diketahui saat dijalankan. |
| `npm run test:integration:phase02` | PASS, 1 berkas/5 tes pada proyek development dengan teardown berhasil. Tes pertama lulus 5 assertion tetapi teardown gagal `42501`; grant file ketiga memperbaikinya. |
| `PHASE02_LIVE_E2E=1 npx playwright test tests/e2e/phase02-live-links.spec.ts` | PASS 4/4: konfirmasi email dengan `token_hash` Supabase nyata, kontinuitas tujuan undangan setelah onboarding, recovery sekali-pakai, dan jangkauan provider Google. Delivery email dan consent Google penuh tetap manual. |
| `npm run test:integration:phase02` (ulang) | PASS 1 berkas/5 tes; nol akun sintetis tersisa. |

Screenshot pilihan: [login mobile](../evidence/phase-02/login-mobile-390.png) dan [register desktop](../evidence/phase-02/register-desktop-1280.png). `.env.local` diabaikan Git, pemindaian pola kredensial pada sumber tidak menemukan kecocokan, dan `git diff --check` tidak menemukan kesalahan whitespace. Log dan kredensial uji tidak dilacak.

## 7. Setup, keputusan terbuka, dan checklist penerimaan

Variabel publik yang dipakai adalah `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `NEXT_PUBLIC_APP_URL`; kunci service role hanya dipakai tes integrasi/operasi tepercaya dan tidak digunakan pada klien. Set URL aplikasi sesuai port/origin nyata. Ketiga SQL telah diterapkan di development dan fixture sudah dibersihkan. Konfigurasi Site URL, redirect, template email dan Google sesuai [panduan setup](../setup/SUPABASE_SETUP.md) telah dikonfirmasi lulus secara manual pada 15 Desember 2026. Jangan jalankan backfill kecuali ada akun Auth lama tanpa profil. Node 24 LTS dan CI GitHub tetap perlu verifikasi.

- [x] Kode Phase 02, migrasi, dokumentasi, screenshot dan tes lokal tersedia.
- [x] Build, unit, E2E publik, lint, typecheck dan audit lokal lulus.
- [x] Tidak ada workspace/keuangan atau Phase 03 yang diimplementasikan.
- [x] Tiga migrasi berhasil di database development yang terisolasi.
- [x] Grant service role, pembersihan fixture, dan rerun suite integrasi lulus penuh.
- [x] RLS, grant pengguna, role escalation dan Storage diuji dengan dua akun sintetis + anonim; 5 assertion lulus.
- [x] Konfirmasi email, recovery, dan kontinuitas tujuan undangan diuji dengan token Supabase nyata pada proyek development.
- [x] Registrasi/verifikasi email nyata dari kotak masuk, delivery SMTP, dan template email Supabase dikonfirmasi manual.
- [x] Consent Google OAuth penuh dan callback dengan akun Google nyata lulus manual; jangkauan provider juga lulus otomatis.
- [ ] Multi-tab, sesi kedaluwarsa, account switching, serta outbox tertunda diuji dengan dua akun nyata.
- [x] Konflik ADR-003/cookie dikoreksi dan data dictionary avatar diselaraskan dengan path privat.
- [ ] Kebijakan retensi final diputuskan sebelum penghapusan akun (ADR-013, Phase 10).
- [ ] CI GitHub dan Node 24 LTS diverifikasi; tidak ada isu keamanan kritis tersisa.

## 8. Fase berikutnya dan putusan

[Rencana Phase 03](PHASE_03_IMPLEMENTATION_PLAN.md) hanya usulan sesudah gate Phase 02 selesai. Kode Phase 02 siap dirilis sebagai `v0.2.0` setelah delivery email dan consent Google diverifikasi manual; keputusan retensi/penghapusan akun tetap ditunda ke Phase 10. Commit dan push cabang fitur dilakukan sesuai otorisasi, tanpa tag atau deployment. Ini bukan izin memulai Phase 03.

## 9. Tindak lanjut 15 Desember 2026

Setelah laporan pertama, pekerjaan dilanjutkan untuk menutup persyaratan yang belum selesai dan memverifikasi ulang alur eksternal yang tersedia:

- **Kontinuitas tujuan undangan (`AUTH-05`).** Registrasi kini menyimpan tujuan lokal `next` dalam cookie non-sensitif berumur satu jam. `/auth/confirm` memvalidasi dengan allowlist path lokal, mengarahkan akun baru ke onboarding, dan meneruskan tujuan setelah onboarding selesai. Cookie dihapus setelah dipakai; path eksternal jatuh ke `/onboarding`. Login dan Google OAuth tetap membawa `next` melalui `/auth/settle`.
- **Bug fungsional diperbaiki.** Registrasi dengan konfirmasi email nonaktif kini melanjutkan sesi ke `/auth/settle`; `/verify-email?error=invalid` menampilkan pesan kesalahan; label akhir onboarding menyesuaikan tujuan.
- **Stabilitas tes diperbaiki.** Timeout Vitest dinaikkan ke 15 detik untuk mesin lambat, locator recovery tidak lagi bentrok dengan route announcer Next.js, dan tes Google menunggu hingga 20 detik dengan diagnostik.
- **Dokumentasi dikoreksi.** ADR-003 mencatat bahwa cookie `@supabase/ssr` tidak HttpOnly dan menjelaskan mitigasinya; data dictionary menetapkan `avatar_path` sebagai path Storage privat.
- **Verifikasi ulang lulus:** lint, typecheck, 9 berkas/24 unit test, build, 21 tes E2E publik, 2/2 login nyata berulang, 4/4 tes konfirmasi/recovery/invite/Google, 5/5 integrasi RLS/Storage, dan nol akun sintetis tersisa.
- **Gate eksternal ditutup:** pemilik proyek mengonfirmasi pada 15 Desember 2026 bahwa delivery email/template dan consent Google dengan akun nyata lulus. Rincian dan checklist ada di [PHASE_02_FREEZE.md](PHASE_02_FREEZE.md).
