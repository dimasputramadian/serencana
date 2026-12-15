# Phase 02 — Release Freeze Record

**Version:** `v0.2.0` (package.json `0.2.0`)

**Date:** 15 Desember 2026

**Milestone:** V0.2 Authentication & Personal Account

**Status:** **FROZEN dan gate manual autentikasi telah ditandatangani pada 15 Desember 2026.** Commit dan push cabang fitur dilakukan setelah freeze ini; tidak ada tag, merge, deployment, atau migrasi ulang.
**Scope boundary:** Phase 02 saja. Tidak ada workspace, Kanban, logistik, keuangan, settlement, atau implementasi Phase 03.

## 1. Putusan freeze

Kode Phase 02 dibekukan sebagai `v0.2.0` setelah implementasi, perbaikan bug, verifikasi ulang lokal, dan dua pemeriksaan manual eksternal berikut dinyatakan lulus oleh pemilik proyek pada 15 Desember 2026:

1. Pengiriman email nyata (konfirmasi dan pemulihan) melalui SMTP/template proyek Supabase.
2. Penyelesaian penuh Google OAuth dengan akun Google nyata (consent, callback, akun baru dan akun yang sudah ada).

Handler konfirmasi email, recovery, dan callback juga telah diuji dengan token yang dihasilkan server Supabase. Rincian hasil otomatis ada di bagian 4 dan catatan sign-off manual di bagian 7.

## 2. Cakupan yang dibekukan

- Migrasi `profiles`, `user_preferences`, bucket avatar privat, grant `service_role`, RLS/column grants, dan trigger identitas.
- Halaman `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/confirm`, `/auth/callback`, `/auth/settle`.
- Dashboard pribadi, onboarding lima langkah, profil, avatar, preferensi bahasa/tema/zona waktu, keamanan kata sandi, dan ekspor data akun.
- Lifecycle IndexedDB per akun, peringatan outbox saat logout/pergantian akun, retensi lokal, ekspor perubahan tertunda, dan hapus lokal eksplisit.
- Lokalisasi `id`/`en`, pemulihan tema sebelum interaksi, fallback offline, dan perlindungan cache Service Worker.
- Dokumentasi arsitektur, database, setup, tes, laporan, dan bukti tangkapan layar Phase 02.

Penghapusan akun (`AUTH-07`) tetap **ditunda** oleh ADR-013 sampai retensi final dan lifecycle workspace/keuangan ada. UI menyatakan penundaan itu secara eksplisit; tidak ada klaim bahwa penghapusan akun sudah aktif.

## 3. Perbaikan pada tindak lanjut ini

1. **Kontinuitas tujuan setelah konfirmasi email.** Registrasi kini menyimpan tujuan lokal yang diminta (`next`, misalnya `/join/[token]`) dalam cookie non-sensitif berumur satu jam. `/auth/confirm` memvalidasi nilai itu dengan allowlist path lokal, mengarahkan akun baru ke onboarding, lalu meneruskan tujuan setelah onboarding selesai. Cookie dihapus setelah dipakai, dan percobaan path eksternal jatuh ke `/onboarding`.
2. **Registrasi saat konfirmasi email dimatikan.** Jika `signUp` langsung mengembalikan sesi, pengguna diarahkan ke `/auth/settle` alih-alih melihat instruksi “periksa email” yang menyesatkan.
3. **Status tautan verifikasi tidak valid.** `/verify-email?error=invalid` sekarang menampilkan pesan kesalahan yang dapat dibaca, bukan hanya instruksi generik.
4. **Label onboarding.** Tombol akhir onboarding menampilkan “Lanjut ke dashboard” hanya jika tujuan akhirnya dashboard; jika ada tujuan lain, labelnya “Lanjut”.
5. **Stabilitas tes.** Timeout Vitest dinaikkan ke 15 detik untuk lingkungan Windows yang lambat; locator tes recovery diperbaiki agar tidak bentrok dengan route announcer Next.js; tes Google menunggu hingga 20 detik dan mencetak diagnostik bila gagal.

## 4. Hasil verifikasi yang benar-benar dijalankan

Lingkungan: Windows, Node `v25.3.0`, npm `11.6.2`, proyek Supabase development terisolasi, port E2E `3123`.

| Perintah | Hasil |
|---|---|
| `npm run lint` | PASS, exit 0, tanpa temuan |
| `npm run typecheck` | PASS, exit 0 |
| `npm run test -- --maxWorkers=1` | PASS, 9 berkas/24 tes |
| `npm run build` | PASS, exit 0, Next.js 16.5.1 |
| `npx playwright test --workers=1 --timeout=60000` | PASS, 21 tes publik/regresi; 5 tes live dilewati sesuai desain |
| `PHASE02_LIVE_E2E=1 npx playwright test tests/e2e/phase02-live-auth.spec.ts --workers=1 --repeat-each=2` | PASS, 2/2 login email nyata, onboarding, profil, logout |
| `PHASE02_LIVE_E2E=1 npx playwright test tests/e2e/phase02-live-links.spec.ts --workers=1` | PASS, 4/4 konfirmasi email, kontinuitas invite, recovery, jangkauan provider Google |
| `npm run test:integration:phase02` | PASS, 1 berkas/5 tes RLS, role escalation, preferensi, dan Storage privat |
| Pemeriksaan akun sintetis tersisa | 0 akun `serencana-phase02-*` |
| `npm audit --audit-level=low` | PASS, 0 kerentanan saat dijalankan |

Verifikasi live menggunakan `admin.generateLink` untuk menghasilkan `token_hash` konfirmasi/recovery. Ini membuktikan handler aplikasi, sekali-pakai token, pembuatan sesi, dan perubahan kata sandi. Pengiriman email nyata dan konfigurasi template dashboard Supabase diverifikasi terpisah secara manual (bagian 7).

Tes Google otomatis membuktikan tombol memulai alur OAuth dan mencapai `accounts.google.com`. Penyelesaian consent dan callback dengan akun Google nyata diverifikasi manual (bagian 7).

## 5. Keputusan dan koreksi dokumentasi

- **ADR-003 dikoreksi.** Kalimat “HTTP-only cookies” tidak akurat untuk `@supabase/ssr`: cookie sesi Auth perlu dibaca/ditulis klien browser untuk refresh dan PKCE. Mitigasi: tidak ada token Auth di localStorage/IndexedDB, otorisasi selalu divalidasi ulang di server dan RLS, cookie `Secure` pada HTTPS, allowlist redirect lokal, dan CSP pada fase hardening. Desain server-only penuh tidak dipilih untuk Phase 02.
- **Data dictionary dikoreksi.** `profiles.avatar_path` adalah path Storage privat, bukan URL OAuth.
- **Penghapusan akun ditunda** sesuai ADR-013. Ini tetap item P0 AUTH-07 untuk Phase 10, bukan blocker diam-diam.

## 6. Checklist penerimaan Phase 02

- [x] Migrasi development diterapkan pengguna; tidak ada migrasi ulang dalam tindak lanjut ini.
- [x] RLS, grant pengguna, role escalation, preferensi, dan Storage privat lulus 5/5.
- [x] Trigger identitas membuat tepat satu profil dan preferensi dengan role minimum.
- [x] Login email, onboarding, profil, logout, dan redirect setelah logout lulus dengan akun nyata.
- [x] Konfirmasi email (token nyata Supabase), recovery (token nyata Supabase), dan kontinuitas tujuan lulus.
- [x] Provider Google dapat dijangkau dari tombol login.
- [x] Redirect callback berbahaya ditolak; tidak ada open redirect.
- [x] Isolasi IndexedDB per akun, peringatan outbox, retensi, ekspor, dan hapus eksplisit tercakup unit/E2E.
- [x] Lint, typecheck, unit, build, E2E publik, dan integrasi lulus.
- [x] Dokumentasi, ADR, data dictionary, README, CHANGELOG, dan roadmap diperbarui.
- [x] Pengiriman email nyata dan template Supabase diverifikasi manual.
- [x] Google OAuth consent + callback penuh dengan akun Google nyata diverifikasi manual.
- [ ] Multi-tab, sesi kedaluwarsa, dan account switching dengan dua akun nyata diuji menyeluruh.
- [ ] Penghapusan akun dengan guard workspace/keuangan diimplementasikan (Phase 10).
- [ ] Node 24 LTS dan workflow GitHub Actions diverifikasi di GitHub.
- [x] Commit `v0.2.0` dan push `feature/phase-02-auth` diotorisasi; push dijalankan setelah commit ini.
- [ ] Tag `v0.2.0` dan deployment — **tidak diminta dan tidak dilakukan**.

## 7. Hasil verifikasi manual autentikasi

Pemilik proyek mengonfirmasi pada 15 Desember 2026 bahwa seluruh pemeriksaan manual autentikasi **PASS**:

1. **Email konfirmasi:** email nyata tiba melalui proyek Supabase development; tautan konfirmasi membuka handler aplikasi, membuat sesi, dan akun dapat menyelesaikan onboarding.
2. **Email recovery:** email reset tiba; tautan recovery mengubah kata sandi dan token tidak dapat dipakai ulang.
3. **Google OAuth:** consent dan callback penuh dengan akun Google nyata berhasil, termasuk profil/preferensi akun.
4. **Template dan konfigurasi:** Site URL, redirect allowlist, dan template email sesuai [panduan setup](../setup/SUPABASE_SETUP.md).

Tidak ada kredensial, token, atau isi email yang dicatat di dokumen ini.

## 8. Putusan akhir

**SIAP RILIS SEBAGAI `v0.2.0`; DEPLOYMENT TIDAK DILAKUKAN.**

Tidak ada blocker kode Phase 02 yang diketahui. Dua gate eksternal (delivery email dan penyelesaian Google OAuth) sudah lulus. Multi-tab/session-expiry, penghapusan akun (ditunda ke Phase 10 oleh ADR-013), dan verifikasi CI/Node 24 tetap dicatat sebagai batasan non-blocker untuk rilis terkontrol. Commit dan push cabang fitur dilakukan sesuai otorisasi; tidak ada tag, merge, deployment, atau pekerjaan Phase 03.
