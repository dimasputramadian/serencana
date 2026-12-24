# Changelog

Semua perubahan penting pada Serencana dicatat di sini. Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan proyek menggunakan [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

- Fase 15 menambahkan laporan PDF dan ringkasan WhatsApp, analitik anggaran, OCR struk dengan tinjauan draf, templat kustom, dependensi, tugas berulang, dan akses fitur lanjutan yang dikendalikan operator.
- Fase 14 menambahkan kode ruang dengan batas percobaan, halaman privasi, pengaturan deployment manual, serta pemeriksaan preferensi saat mengirim pengingat.

- Fase 11–13 menambahkan anggaran, kalender, catatan, berkas, push dan administrasi, serta penyegaran visual dan navigasi keyboard.

- Fase 08–10 menambahkan pengeluaran dengan pembagian rupiah deterministik, pelunasan dengan konfirmasi penerima, perlindungan saldo, ekspor dan penghapusan akun, serta pengujian konkurensi dan PWA. Migrasi dan persetujuan beta masih diperlukan.

- Fase 07 menambahkan daftar logistik, progres kesiapan, PIC, estimasi rupiah, dan tautan tugas dengan dukungan luring.
- Fase 06 menambahkan kehadiran anggota, unduhan ruang kerja, antrean perubahan per akun, sinkronisasi, dan penanganan konflik.

- Fase 05 menambahkan subtugas, diskusi berutas, sebutan anggota, lampiran privat, riwayat aktivitas, notifikasi, dan daftar subtugas pribadi.

- Fase 04 menghadirkan beberapa papan per ruang kerja, kolom kustom, urutan persisten, dan pemindahan dengan tetikus, sentuhan, papan ketik, atau menu.
- Detail tugas, penanggung jawab, label, prioritas, tanggal, arsip, filter, pengurutan, dan Tugas saya tersedia dalam bahasa Indonesia dan Inggris.
- Dua migrasi baru menambahkan isolasi tenant, validasi versi, penyeimbangan urutan, dan pencatatan operasi. Penerapan Supabase masih menunggu eksekusi manual.

## [0.3.0] — 2026-12-19

- Ruang kerja, templat, preferensi modul, navigasi responsif, undangan privat, anggota, dan alih kepemilikan.
- Isolasi tenant dengan RLS, arsip, pemulihan, dan penghapusan lunak setelah autentikasi ulang.
- Perbaikan pengalihan setelah login serta pengujian integrasi dan peramban dwibahasa.

## [0.2.0] - 2026-12-15

Rilis Phase 02 — Authentication & Personal Account. Kode dibekukan dan verifikasi manual delivery email serta consent Google lulus. Deployment belum dilakukan. Lihat [PHASE_02_FREEZE.md](docs/phases/PHASE_02_FREEZE.md).

### Added

- Tiga migrasi identitas, preferensi, avatar privat, RLS/column grants, dan grant layanan tepercaya.
- Registrasi, konfirmasi email, login email, Google OAuth, logout, lupa/reset kata sandi, dan proteksi rute pribadi dengan Supabase Auth + `@supabase/ssr`.
- Dashboard pribadi, onboarding lima langkah, profil nama/avatar, preferensi bahasa/tema/zona waktu, keamanan kata sandi, dan ekspor data akun.
- Lokalisasi `id`/`en`, pemulihan tema sebelum interaksi, dan fallback offline sesuai locale.
- Lifecycle IndexedDB per akun, peringatan outbox saat logout/pergantian akun, retensi lokal, ekspor perubahan tertunda, dan hapus lokal eksplisit.
- Kontinuitas tujuan lokal (`next`, termasuk undangan) setelah konfirmasi email dan onboarding.

### Changed

- ADR-003 mengoreksi deskripsi cookie `@supabase/ssr` yang tidak HttpOnly dan mencatat mitigasinya.
- Data dictionary menetapkan `avatar_path` sebagai path Storage privat, bukan URL OAuth.
- Timeout Vitest dinaikkan untuk lingkungan lambat; tes live recovery/Google diperbaiki agar stabil.

### Known limitations

- Penghapusan akun (AUTH-07) ditunda ke Phase 10 oleh ADR-013.
- Multi-tab, sesi kedaluwarsa, dan account switching menyeluruh belum diuji dengan dua akun nyata.
- Node 24 LTS dan workflow GitHub Actions belum diverifikasi di GitHub.
- Workspace, Kanban, logistik, keuangan, dan settlement belum dimulai (Phase 03+).

## [0.1.0] - 2026-12-13

Rilis fondasi pertama: Phase 01 — Project Foundation. Belum ada autentikasi, workspace, database, atau sinkronisasi server.

### Added

- **Fondasi aplikasi:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4, ESLint, struktur `src/app`, `src/components`, `src/lib`.
- **Sistem desain Warm Dark Editorial:** token semantik terang/gelap, tema `light`/`dark`/`system` dengan `next-themes`, warna browser mengikuti tema aktif, font lokal Fraunces / DM Sans / IBM Plex Mono via Fontsource.
- **Halaman publik:** landing page Bahasa Indonesia dengan kapabilitas berlabel *direncanakan* (tanpa klaim fitur palsu), header/footer publik, skip link, dan `/api/health`.
- **Komponen UI dasar:** Button, Input, Label, Card, Badge, Separator, Skeleton, Spinner, Alert, Tooltip, ThemeSwitcher, EmptyState, ErrorState.
- **Keamanan environment:** validasi Zod untuk variabel publik dan server; klien Supabase browser/server; klien admin `server-only` yang membutuhkan service role key; helper refresh sesi SSR.
- **Fondasi offline:** database Dexie per akun (`serencana_v1_<user_uuid>`), validasi UUID, serialisasi `BigInt`/IDR yang aman, fingerprint SHA-256, dan outbox operasi persisten berstatus `pending`.
- **Fondasi PWA:** `manifest.webmanifest`, ikon provisional, halaman fallback offline publik, dan Service Worker produksi yang hanya menyimpan aset statis serta fallback publik.
- **Tooling & CI:** Vitest + React Testing Library + `fake-indexeddb`, Playwright + Axe, `vitest.config.ts`, `playwright.config.ts`, dan workflow GitHub Actions (Node 24 LTS: `npm ci`, lint, typecheck, unit, build, E2E Chromium).
- **Dokumentasi:** README lengkap, ADR-001–ADR-015, arsitektur sistem/keamanan/offline/realtime/keuangan, ERD, data dictionary, konvensi database, matriks izin, aturan bisnis, strategi pengujian, laporan Phase 00/01, rencana Phase 02, serta bukti visual Phase 01.

### Changed

- `PRD.md`: pengecualian viewer untuk menyelesaikan kewajiban settlement historisnya sendiri secara online.
- `.gitignore` diperluas untuk build output, log, file environment, database lokal, cache, dan berkas IDE, tanpa mengecualikan `package-lock.json`, `.env.example`, atau konfigurasi CI.
- `playwright.config.ts`: E2E memakai port khusus `3123` (dapat diubah dengan `PLAYWRIGHT_PORT`); `baseURL`, perintah `next start`, dan pemeriksaan kesehatan memakai nilai yang sama.
- README diperbarui: status rilis, stack, versi Node, instalasi, environment, perintah, arsitektur, dan keterbatasan.

### Removed

- Aset template Next.js yang tidak terpakai (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).

### Security

- Pemindaian isi staged Git tidak menemukan kredensial nyata; hanya placeholder pada `.env.example`.
- Pemeriksaan `.next/static` tidak menemukan marker `SUPABASE_SERVICE_ROLE_KEY` atau `createSupabaseAdminClient` pada aset klien.
- Service Worker tidak menyimpan HTML terautentikasi, API, token, URL bertanda tangan, atau data keuangan.
- Database IndexedDB terisolasi per akun; tidak ada database bersama antar pengguna.
- `npm audit` melaporkan 0 kerentanan pada lockfile rilis.

### Deferred

- **Lokalisasi Inggris dan pengalih bahasa** ditunda ke Phase 02 (disetujui pada review Phase 01). Lihat ADR-012 amendment dan `docs/phases/PHASE_01_FREEZE.md`.
- Ikon PWA final, aset merek, domain, dan verifikasi instalasi lintas perangkat.
- Integrasi Supabase nyata, migrasi, RLS, OAuth, dan seluruh fitur Phase 02+.

### Notes

- Versi Node lokal saat audit: `v25.3.0` (di luar LTS). CI menargetkan Node 24 LTS.
- Workflow CI belum pernah berjalan di GitHub; repository belum memiliki commit, remote, atau deployment.
- E2E memakai port khusus `3123` agar tidak benturan dengan dev server lain; hasil aktual ada di `docs/phases/PHASE_01_FREEZE.md`.
