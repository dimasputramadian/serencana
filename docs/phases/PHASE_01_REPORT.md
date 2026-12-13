# Phase 01 — Project Foundation

**Tanggal:** 13 Desember 2026  
**Status:** Implementasi lokal selesai; direview dan dibekukan sebagai `v0.1.0` (13 Desember 2026). Bukti audit akhir ada di `docs/phases/PHASE_01_FREEZE.md`.  
**Batas fase:** Fondasi aplikasi publik; belum ada autentikasi, workspace, migrasi database, atau sinkronisasi server.

## 1. Ringkasan eksekutif

Fondasi Next.js App Router, TypeScript strict, Tailwind, sistem desain Warm Dark Editorial, halaman publik, komponen UI, batas klien Supabase, IndexedDB per akun, outbox persisten, PWA publik, pengujian, dan CI sudah disiapkan. Dokumen spesifikasi awal dipertahankan. Phase 02 belum dimulai.

## 2. Audit lingkungan

Workspace `F:\Projects\serencana` di Windows, Node.js `v25.3.0`, npm `11.6.2`, Git `2.47.1.windows.1`. Git tersedia dan `.git` sudah ada; `git status --short` berhasil. Kegagalan `git log -1` disebabkan cabang `main` belum memiliki commit. Laporan Phase 00 menggambarkan keadaan sebelum repositori lokal dibuat. Node 25 bukan jalur LTS; CI memakai Node 24 LTS. Kapasitas kosong drive F tidak dapat diukur secara andal oleh akun ini (`Get-PSDrive` mengembalikan 0; `fsutil` menolak akses). Tidak ada konfigurasi sistem yang diubah.

Rujukan kompatibilitas: [jadwal rilis Node.js](https://nodejs.org/en/about/previous-releases) dan [persyaratan Next.js App Router](https://nextjs.org/docs/app/getting-started/installation).

## 3. Dependensi

Versi inti di `package.json`/lockfile: Next.js `16.5.1`, React/React DOM `19.3.1`, Tailwind CSS `4.3.3`, TypeScript `^5`, Supabase JS `^2.120.0`, Supabase SSR `^0.12.7`, Dexie `^4.4.7`, TanStack Query `^5.108.7`, Zod `^4.6.7`, Vitest `^4.1.12`, Playwright `^1.66.0`, ESLint `^9.39.5`. Fontsource Fraunces `^5.3.2`, DM Sans `^5.3.1`, IBM Plex Mono `^5.3.2` menyediakan font lokal. Radix, next-themes, Lucide, clsx, tailwind-merge, dan class-variance-authority mendukung primitif UI fondasi. Dependensi modul masa depan belum dipasang. Instalasi terakhir melaporkan 0 kerentanan npm; ini bukan audit keamanan aplikasi. ESLint 9 dipilih karena batas peer dependency plugin lint, meski npm menandai rilis itu tidak lagi didukung; tinjau kompatibilitas plugin sebelum menaikkan ke ESLint 10. `@supabase/ssr` masih berstatus beta menurut dokumentasi Supabase, tetapi merupakan paket resmi yang direkomendasikan untuk SSR berbasis cookie.

Pola klien SSR mengikuti [panduan resmi Supabase](https://supabase.com/docs/guides/auth/server-side/creating-a-client); status paket dijelaskan di [ringkasan SSR Supabase](https://supabase.com/docs/guides/auth/server-side).

## 4. Berkas dibuat dan diubah

- Aplikasi: `src/app`, `src/components/ui`, `src/components/layout`, `src/components/providers`.
- Infrastruktur: `src/lib/env`, `src/lib/supabase`, `src/lib/offline`, `src/lib/query`, `src/lib/utils`.
- PWA: `public/sw.js`, `public/offline/index.html`, `public/icons/icon-provisional.svg`, `src/app/manifest.ts`.
- Pengujian/CI: `tests/unit`, `tests/e2e`, `vitest.config.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`.
- Dokumentasi yang diperbarui: `PRD.md` (pengecualian viewer untuk settlement historis), arsitektur tenant/offline, konvensi database, ADR PWA, `README.md`, dan laporan ini. `package.json` serta `package-lock.json` diperbarui untuk font lokal dan ESLint.

## 5. Struktur direktori

Struktur runtime dibatasi pada `src/app`, `src/components`, dan `src/lib`, dengan `public`, `tests`, `docs`, serta `.github/workflows` di akar proyek. Folder fitur dan migrasi database dibuat saat fase pemiliknya dimulai; tidak dibuat berkas kosong hanya untuk meniru struktur akhir.

## 6. Implementasi desain

Token semantik gelap/terang ada di `src/app/globals.css`, dengan font Fraunces, DM Sans, IBM Plex Mono yang dibundel lokal. Pemeriksaan Axe halaman publik lulus; kontras seluruh komponen masa depan tetap perlu dinilai saat komponen itu dibuat.

## 7. Implementasi tema

Tema gelap, terang, dan sistem menggunakan `next-themes`, preferensi tersimpan, render awal aman terhadap hydration, dan warna browser mengikuti tema aktif di klien. Playwright memeriksa pergantian tema sistem dan persistensi setelah reload.

## 8. Halaman publik

Halaman `/` memuat identitas Serencana, tagline, penjelasan, kapabilitas yang diberi label *direncanakan*, serta footer. Tidak ada tombol fitur palsu atau testimoni fiktif. Bahasa antarmuka awal adalah Indonesia; fungsi format menerima `id`/`en`. Pengalih bahasa dan terjemahan lengkap belum diterapkan. **Keputusan review (13 Desember 2026):** penundaan ke Phase 02 disetujui, sehingga gerbang bahasa Phase 01 dinilai pada satu locale Indonesia yang sudah direview. Lihat ADR-012 (amendment) dan `PHASE_01_FREEZE.md`.

## 9. Fondasi Supabase

Klien browser/server memakai `@supabase/ssr`; klien istimewa diberi `server-only` dan memerlukan environment server. Halaman publik dapat berjalan tanpa proyek Supabase. Belum ada sesi autentikasi atau akses database produksi.

## 10. Fondasi IndexedDB dan outbox

IndexedDB memakai nama `serencana_v1_<canonical_user_uuid>`, skema Dexie v1, metadata umum, dan outbox. ID akun/workspace/entitas/operasi diverifikasi sebagai UUID; nominal `BigInt` diserialisasi sebagai string dan angka tidak aman ditolak. Fingerprint payload wajib SHA-256; bila Web Crypto tidak tersedia, operasi tidak diantrikan. Operasi tetap `pending` sampai server mengakuinya pada fase sinkronisasi. Logout/account switch belum tersedia; kebijakan pemulihan atau pembuangan eksplisit didokumentasikan untuk Phase 02. PostgreSQL tetap sumber data terkonfirmasi; Dexie menyimpan data lokal/outbox, TanStack Query cache server, dan state UI sementara tidak diduplikasi ke penyimpanan domain.

## 11. Fondasi PWA

Manifest, ikon SVG provisional, fallback offline publik, dan Service Worker produksi tersedia. Worker hanya menaruh aset statis dan fallback publik dalam Cache Storage; respons autentikasi, API, HTML terautentikasi, token, URL bertanda tangan, dan catatan keuangan tidak masuk cache. Pembersihan cache dibatasi ke cache Serencana. Navigasi offline saat Phase 01 menampilkan fallback umum, bukan workspace offline.

## 12. Pengujian dan CI

Vitest/React Testing Library memakai `fake-indexeddb` untuk isolasi akun, outbox, serialisasi, environment, dan komponen. Playwright menguji halaman/health, aksesibilitas dan tautan lewati konten, tema, ukuran 360/390/768/1280/1440, manifest, dan fallback offline. Tangkapan layar 390px serta 1280px tersimpan di `test-results/` (diabaikan Git) dan telah ditinjau secara visual. CI menjalankan `npm ci`, lint, typecheck, unit, build, lalu Playwright Chromium di Node 24. Tidak ada tes yang memakai database produksi.

## 13. Hasil verifikasi aktual

| Pemeriksaan | Hasil aktual |
|---|---|
| `npm run typecheck` | PASS (exit 0) |
| `npm run lint` | PASS (exit 0) |
| `npm run test` | PASS (4 file, 15 tes; exit 0). Pool thread tunggal mengatasi timeout startup worker Windows pada percobaan awal. |
| `npm run build` | PASS (exit 0; `/`, `/_not-found`, `/api/health`, `/manifest.webmanifest`). Font lokal mengatasi kegagalan fetch Google Fonts pada percobaan awal. |
| `npm run test:e2e` | PASS (10 tes Chromium; exit 0). Browser Playwright dipasang lokal untuk verifikasi. |
| `npm audit --audit-level=low` | PASS (0 vulnerability; exit 0). Temuan kompatibilitas ESLint dan status beta SSR tetap dicatat terpisah dari CVE. |
| Pindaian `.next/static` untuk marker service role/admin | PASS: tidak ada `SUPABASE_SERVICE_ROLE_KEY` atau `createSupabaseAdminClient` pada aset klien. Ini bukan pemeriksaan terhadap kredensial nyata karena tidak ada kredensial Supabase yang dikonfigurasi. |
| `npm ci` | NOT RUN lokal saat laporan awal; **dijalankan pada audit akhir** — lihat §21 |
| Integrasi Supabase/RLS | NOT APPLICABLE pada Phase 01; tidak ada proyek uji atau migrasi |
| Deployment/produksi | NOT RUN |

Catatan: hasil audit akhir dan instalasi bersih setelah review dicatat pada §21 dan `PHASE_01_FREEZE.md`; angka pada tabel di atas adalah hasil verifikasi saat laporan awal ditulis.

## 14. Temuan keamanan dan keputusan bisnis

Viewer tetap hanya-baca pada operasi biasa tetapi dapat menyelesaikan kewajiban historisnya sendiri secara online. Finansial tidak boleh dinonaktifkan saat saldo belum selesai atau settlement terbuka. Riwayat keuangan dipertahankan saat keluar/hapus keanggotaan; saldo terbuka memblokir keluar biasa, dengan pengecualian revokasi keamanan yang diaudit. Submission mengunci perubahan expense terdahulu; koreksi setelah lock membutuhkan adjustment yang diaudit pada P1. IDR satu-satunya mata uang MVP. Keunikan owner dijaga oleh indeks parsial **dan** transaksi agar owner aktif selalu ada. Fungsi `SECURITY DEFINER` masa depan memakai referensi skema eksplisit, search path aman, dan grant sempit. Idempotensi server masa depan wajib memeriksa kesamaan payload. Monetisasi ditunda sampai sesudah validasi beta; domain dan merek dagang belum dinyatakan aman.

## 15. Keterbatasan yang diketahui

- Node lokal `v25.3.0` berada di luar LTS; gunakan Node 24 LTS untuk kesetaraan CI. Tidak ada perubahan otomatis pada Node sistem.
- Ikon PWA masih aset provisional SVG. Validasi instalasi lintas perangkat dan aset final dijadwalkan pada fase PWA/polish.
- Bahasa Inggris belum diterjemahkan di halaman awal; keputusan batas fase diperlukan saat review.
- Build dan E2E Chromium lulus pada Node 25 lokal. CI Node 24 dan instalasi bersih belum dijalankan di GitHub karena workflow belum dipush.
- Vitest mengeluarkan peringatan kompatibilitas konfigurasi ESM untuk mode loader Vite masa depan; 15 tes saat ini tetap lulus.

## 16. Tindakan manual dari pengguna

- Untuk Phase 02, siapkan proyek Supabase **uji**, URL/key publik, dan kunci server hanya bila alur istimewa benar-benar diperlukan. Jangan pakai kredensial produksi untuk tes otomatis.
- Domain dan merek dagang serta retensi data legal tetap keputusan sebelum peluncuran.

## 17. Perintah menjalankan aplikasi

Jalankan `npm ci`, lalu `npm run dev`; halaman ada di `http://localhost:3000`. Gunakan `.env.example` untuk variabel opsional tanpa memasukkan nilai nyata ke Git.

## 18. Checklist penerimaan Phase 01

- [x] Next.js App Router, TypeScript strict, Tailwind, komponen UI dan halaman publik.
- [x] Token gelap/terang, tema sistem, preferensi tema tersimpan, font lokal.
- [x] Environment bertipe, batas klien Supabase dan server-only.
- [x] IndexedDB per akun, outbox persisten, validasi ID, serialisasi aman.
- [x] Manifest, fallback publik dan cache statis terbatas.
- [x] Vitest, Playwright, CI tersedia; tidak ada tabel/migrasi masa depan.
- [x] Lint, typecheck, 15 uji unit, build, dan 10 uji E2E lulus pada lingkungan ini.
- [x] Keputusan pengalih bahasa Phase 01 versus preferensi Phase 02 ditinjau — **disetujui: ditunda ke Phase 02**.

## 19. Rencana Phase 02 yang direkomendasikan

Migrasi profil/preferensi dan RLS, alur auth email/OAuth dengan redirect aman, proteksi route lewat `proxy.ts`, pengaturan bahasa/tema, serta logout/account switch yang menjaga outbox tanpa pembuangan diam-diam. Uji dengan dua akun dan proyek Supabase uji. Tidak ada implementasi Phase 02 dalam laporan ini.

## 20. Verdict kesiapan

**Verdict historis (saat laporan awal): READY FOR REVIEW.** Keputusan minimal yang diminta adalah batas bahasa Phase 01. Keputusan tersebut sudah diambil dan disetujui; status akhir ada pada §21.

## 21. Audit akhir dan freeze Phase 01 (13 Desember 2026)

- **Keputusan bahasa:** disetujui — Bahasa Inggris dan pengalih bahasa ditunda ke Phase 02; lihat ADR-012 (amendment).
- **Instalasi bersih `npm ci`:** dijalankan pada audit akhir; hasil aktual, regresi lengkap, pemindaian rahasia, dan readiness Git dicatat di `docs/phases/PHASE_01_FREEZE.md`.
- **Pembersihan repositori:** aset template Next.js yang tidak terpakai dihapus, `.gitignore` diperluas, dan bukti screenshot Phase 01 dipindahkan ke `docs/evidence/phase-01/`.
- **Batas fase tetap:** tidak ada autentikasi, workspace, Kanban, atau fitur keuangan yang diimplementasikan pada audit ini. Phase 02 belum dimulai.

**Verdict akhir Phase 01: READY TO COMMIT** — menunggu otorisasi pengguna untuk commit/tag/push. Verdict ini tidak memberi izin untuk memulai fase berikutnya.
