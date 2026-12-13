# Changelog

Semua perubahan penting pada Serencana dicatat di sini. Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan proyek menggunakan [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

Belum ada perubahan. Phase 02 (Authentication & Profile) belum dimulai.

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
