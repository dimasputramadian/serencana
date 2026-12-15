# Serencana

> **Banyak kepala. Satu rencana.**  
> *Plan. Work. Split. Together.*

Serencana adalah aplikasi groupware kolaboratif *offline-capable* untuk merencanakan kegiatan, membagi tanggung jawab, mengelola logistik, mencatat pengeluaran bersama, dan menyelesaikan utang-piutang dalam satu ruang kerja. Produk menyatukan pekerjaan operasional dan keuangan bersama, bukan sekadar menambah modul.

**Status rilis:** `v0.2.0` — Phase 02 Authentication & Personal Account, dibekukan (*release freeze*) pada 15 Desember 2026. Verifikasi manual delivery email dan consent Google lulus; deployment belum dilakukan. Lihat [PHASE_02_FREEZE.md](docs/phases/PHASE_02_FREEZE.md), [SUPABASE_SETUP.md](docs/setup/SUPABASE_SETUP.md), [CHANGELOG.md](CHANGELOG.md), dan [PHASE_01_FREEZE.md](docs/phases/PHASE_01_FREEZE.md).

## Ikhtisar Produk

- **Target awal:** mahasiswa, organisasi kampus, komunitas luar ruang, teman/keluarga, dan tim kecil di Indonesia.
- **Nilai utama:** rencanakan kegiatan, bagi tanggung jawab, catat pengeluaran bersama, lalu selesaikan kewajiban secara transparan — termasuk saat koneksi tidak stabil.
- **Batasan produk MVP:** IDR saja (integer rupiah), tanpa wallet, payment gateway, atau integrasi bank. Settlement dikonfirmasi oleh penerima secara online.
- **Prinsip:** isolasi tenant, otorisasi server, data offline per akun, dan status sinkronisasi yang jujur (tidak ada klaim sinkronisasi palsu).

## Status Pengembangan Saat Ini

**Phase 01 — Project Foundation: selesai, direview, dan dibekukan sebagai `v0.1.0`.**

**Phase 02 — Authentication & Personal Account: implementasi selesai dan kode dibekukan sebagai kandidat `v0.2.0`.**

Sudah tersedia:

- Fondasi Next.js App Router dengan TypeScript strict, Tailwind CSS, ESLint, sistem desain **Warm Dark Editorial**, halaman publik, `/api/health`, PWA shell aman, dan harness Vitest/Playwright.
- Registrasi, verifikasi email, login email, Google OAuth, logout, lupa/reset kata sandi, dan proteksi rute pribadi dengan Supabase Auth + `@supabase/ssr`.
- Profil nama/avatar privat, preferensi bahasa `id`/`en`, tema `light`/`dark`/`system`, zona waktu, dan onboarding lima langkah.
- Dashboard pribadi dengan keadaan kosong yang jujur (workspace dijadwalkan Phase 03), pengaturan keamanan kata sandi, dan ekspor data akun.
- RLS dan column grants untuk `profiles`/`user_preferences`, bucket avatar privat, serta lifecycle IndexedDB per akun dengan peringatan outbox saat logout/pergantian akun.
- Lokalisasi Indonesia/Inggris, pemulihan tema sebelum interaksi, fallback offline sesuai locale, dan cache Service Worker yang tidak menyimpan halaman privat.

Belum tersedia (fase berikutnya, belum dimulai):

| Kebutuhan | Fase |
|---|---|
| Workspace, keanggotaan, undangan, peran | Phase 03 |
| Kanban, kolaborasi tugas, logistik | Phase 04–05, 07 |
| Realtime, offline sync penuh, outbox processor | Phase 06 |
| Pengeluaran, split engine, settlement | Phase 08–09 |
| Hardening, beta, modul produktivitas | Phase 10+ |
| Penghapusan akun dengan guard workspace/keuangan (AUTH-07) | Phase 10, ditunda oleh ADR-013 |

**Bahasa:** antarmuka mendukung Bahasa Indonesia (default) dan Inggris, termasuk pengalih bahasa dan preferensi akun tersimpan. Lihat [ADR-012](docs/adr/ADR-012-timezone-and-localization.md).

## Stack Teknologi

- **Framework & UI:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Radix UI, `next-themes`, Lucide Icons.
- **State & penyimpanan lokal:** TanStack Query (cache server online), Dexie.js / IndexedDB (snapshot lokal & outbox per akun), Zustand hanya untuk state UI sementara.
- **Backend platform (Phase 02+):** Supabase (PostgreSQL, Auth, RLS, Realtime, private Storage).
- **Validasi:** Zod.
- **Pengujian:** Vitest, React Testing Library, `fake-indexeddb`, Playwright, `@axe-core/playwright`.
- **CI:** GitHub Actions, Node.js 24 LTS.

## Prasyarat

- **Node.js 24 LTS** — versi yang didukung dan dipakai CI (`node-version: "24"`).
- **npm** (dipakai dengan `package-lock.json`; gunakan `npm ci`, bukan `npm install`, untuk reproduksi bersih).
- Git.

Mesin pengembangan lokal saat audit ini memakai Node.js `v25.3.0` (di luar jalur LTS) dan npm `11.6.2`. Perbedaan ini dicatat; tidak ada perubahan konfigurasi Node sistem yang dilakukan. Gunakan Node 24 LTS untuk kesetaraan dengan CI dan rilis.

## Instalasi & Pengembangan Lokal

```bash
git clone <repository-url> serencana
cd serencana
npm ci
cp .env.example .env.local   # opsional pada Phase 01; jangan commit nilai nyata
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Halaman fondasi publik dan `/api/health` berjalan tanpa kredensial Supabase aktif.

Di Windows PowerShell, gunakan `Copy-Item .env.example .env.local` sebagai pengganti `cp`.

Font Fraunces, DM Sans, dan IBM Plex Mono dibundel dari paket Fontsource sehingga build tidak menghubungi Google Fonts.

## Variabel Lingkungan

Salin [.env.example](.env.example) menjadi `.env.local`. Semua nilai pada `.env.example` adalah placeholder.

| Variabel | Lingkup | Wajib Phase 01 | Keterangan |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Publik | Tidak (default `http://localhost:3000`) | URL publik aplikasi untuk metadata, manifest, dan validasi origin callback |
| `NEXT_PUBLIC_SUPABASE_URL` | Publik | Tidak | URL proyek Supabase; wajib mulai Phase 02 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publik | Tidak | Anon key Supabase; aman untuk bundle browser |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Tidak | Hanya untuk operasi istimewa. Jangan pernah memberi prefix `NEXT_PUBLIC_` atau mengimpor di komponen klien |

Aturan: jangan commit `.env.local`, kunci nyata, atau token apa pun. `.gitignore` hanya mengizinkan `.env.example`.

## Perintah Pengembangan

```bash
npm run dev        # Next.js dev server
npm run build      # Production build
npm run start      # Jalankan hasil build produksi
```

## Perintah Pengujian & Kualitas

```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript (tsc --noEmit)
npm run test        # Unit & component tests (Vitest, sekali jalan)
npm run test:watch  # Vitest watch mode
npm run test:e2e    # E2E, aksesibilitas, responsive & PWA (Playwright, Chromium)
npm audit           # Audit kerentanan dependensi
```

E2E memakai `next start` pada port khusus `3123` (bukan port dev `3000`) agar tidak bentrok dengan dev server lain; ubah bila perlu dengan `PLAYWRIGHT_PORT`. Jalankan `npm run build` lebih dulu. Browser Playwright perlu dipasang sekali dengan `npx playwright install chromium`.

## Arsitektur Proyek

Struktur aktual Phase 01:

```text
serencana/
├── src/
│   ├── app/                     # App Router: /, /api/health, manifest, error/not-found
│   ├── components/
│   │   ├── ui/                  # Primitif UI (Button, Card, Alert, ThemeSwitcher, ...)
│   │   ├── layout/              # Public header/footer
│   │   └── providers/           # Theme, TanStack Query, Tooltip, Service Worker registrar
│   └── lib/
│       ├── env/                 # Validasi environment Zod (publik vs server-only)
│       ├── supabase/            # Klien browser/server/admin + middleware SSR
│       ├── offline/             # Dexie per akun, tipe, outbox persisten
│       ├── query/               # Query client default
│       └── utils/               # cn(), format IDR/tanggal
├── public/                      # sw.js, offline fallback, ikon provisional
├── tests/
│   ├── unit/                    # Vitest: env, format, IndexedDB/outbox, komponen UI
│   └── e2e/                     # Playwright: halaman, tema, a11y, responsive, PWA
├── docs/                        # ADR, arsitektur, database, produk, testing, fase, evidence
└── .github/workflows/ci.yml     # CI baseline Node 24 LTS
```

Prinsip boundary:

- `src/lib/supabase/admin.ts` mengimpor `server-only` dan tidak boleh masuk bundle klien.
- Data domain offline dimiliki IndexedDB per akun (`serencana_v1_<user_uuid>`); tidak ada database bersama antar akun.
- PostgreSQL (fase berikutnya) adalah sumber data terkonfirmasi. Dexie menyimpan snapshot/outbox; TanStack Query menyimpan cache server; Zustand hanya state UI.
- Service Worker hanya menyimpan shell statis dan fallback publik; tidak pernah menyimpan HTML terautentikasi, API, token, atau data keuangan.

Detail lengkap: [PROJECT_STRUCTURE.md](docs/architecture/PROJECT_STRUCTURE.md), [SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md), dan [ADR](docs/adr/).

## Keterbatasan yang Diketahui

- **Bahasa Inggris belum tersedia.** Antarmuka Indonesia saja; penerjemahan dan pengalih bahasa ditunda ke Phase 02.
- **Belum ada autentikasi, workspace, database, atau sinkronisasi server.** Outbox hanya mengantrekan operasi lokal; operasi tetap `pending` sampai fase sinkronisasi.
- **PWA masih fondasi.** Ikon provisional SVG; instalasi lintas perangkat dan aset final belum diverifikasi. Offline fallback bersifat umum, bukan workspace offline.
- **Node lokal di luar LTS.** Audit ini dijalankan pada Node `v25.3.0`; CI menargetkan Node 24 LTS.
- **CI belum pernah berjalan di GitHub.** Workflow tersedia lokal; repository belum memiliki commit atau remote.
- **Supabase/RLS belum diuji.** Tidak ada proyek Supabase uji, migrasi, atau kredensial pada fase ini.
- **Belum ada deployment.** Tidak ada URL produksi, domain, atau verifikasi hosting.
- **Aset merek final belum ada.** Logo, OG image, dan keputusan domain/merek dagang belum disetujui.

## Dokumentasi Perencanaan

Sumber kebenaran proyek (dibaca sebelum mengubah kode):

- [PRD.md](PRD.md) — persyaratan produk
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) — sistem desain Warm Dark Editorial
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) — batas fase dan gate
- [AGENTS.md](AGENTS.md) — aturan kerja agen/kontributor

Laporan & keputusan fase:

- [PHASE_00_REPORT.md](docs/phases/PHASE_00_REPORT.md)
- [PHASE_01_IMPLEMENTATION_PLAN.md](docs/phases/PHASE_01_IMPLEMENTATION_PLAN.md)
- [PHASE_01_REPORT.md](docs/phases/PHASE_01_REPORT.md)
- [PHASE_01_FREEZE.md](docs/phases/PHASE_01_FREEZE.md)
- [PHASE_02_IMPLEMENTATION_PLAN.md](docs/phases/PHASE_02_IMPLEMENTATION_PLAN.md)
- [CHANGELOG.md](CHANGELOG.md)
- [Bukti visual Phase 01](docs/evidence/phase-01/)

Arsitektur & database:

- [SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md), [SECURITY_ARCHITECTURE.md](docs/architecture/SECURITY_ARCHITECTURE.md), [OFFLINE_SYNC_ARCHITECTURE.md](docs/architecture/OFFLINE_SYNC_ARCHITECTURE.md)
- [ERD.md](docs/database/ERD.md), [DATA_DICTIONARY.md](docs/database/DATA_DICTIONARY.md), [DATABASE_CONVENTIONS.md](docs/database/DATABASE_CONVENTIONS.md)

## Lisensi

Proyek privat. Belum ada lisensi open source yang diberikan; jangan mengasumsikan izin redistribusi.
