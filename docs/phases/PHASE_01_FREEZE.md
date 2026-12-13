# Phase 01 — Release Freeze Record

**Version:** `v0.1.0` (package.json `0.1.0`)  
**Date:** 13 Desember 2026  
**Milestone:** V0.1 Groupware Core — foundation only  
**Status:** **FROZEN locally.** No commit, tag, push, remote, or deployment has been created; explicit authorization is required.  
**Scope boundary:** Phase 01 foundation only. No authentication, workspace, Kanban, logistics, expense, or settlement implementation was added during this audit.

## 1. Freeze decision

Phase 01 is accepted as the project's initial foundation and frozen for release as `v0.1.0`.

The following was approved during final review:

- **English localization and language switching are deferred to Phase 02.** Phase 01 ships with Indonesian only. The decision is recorded in `docs/adr/ADR-012-timezone-and-localization.md` (amendment) and does not change the long-term PRD requirement for `id`/`en` support.
- Formatting helpers remain locale-aware (`id`/`en`), and no unreviewed machine-translated English copy is shipped.
- Phase 02 must deliver the language switcher, `en` copy, locale preference persistence, and locale-specific hydration tests.

No product requirement in `PRD.md`, `DESIGN_SYSTEM.md`, or `DEVELOPMENT_ROADMAP.md` was removed or weakened.

## 2. Repository audit

| Item | Result |
|---|---|
| Repository root | `F:/Projects/serencana` (confirmed with `git rev-parse --show-toplevel`) |
| Git initialization | `.git` present |
| Branch | `main` |
| Commits | None before this freeze; initial commit not created |
| Remotes | None |
| Trackable files prepared | 101 staged files, 14.977 insertions (documentation, source, tests, CI, two evidence screenshots, favicon) |
| Real `.env` files | None; only `.env.example` with placeholders |
| `node_modules`, `.next` | Present locally, ignored by Git |
| Build artifacts | `.next/`, `tsconfig.tsbuildinfo`, `test-results/` present locally, all ignored |
| Logs / browser caches / local DB files | None found in the project tree |
| Playwright reports | None present; `/playwright-report`, `/blob-report`, `/test-results` ignored |
| IDE temporary files | None found; `.idea/`, `.vscode/`, swap files, `.history/` now ignored |
| Unnecessary generated assets | Removed five unused create-next-app SVGs |

### Files cleaned, moved, or modified

- **Removed:** `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg` (unused template assets).
- **Moved into version control:** `docs/evidence/phase-01/landing-mobile-390.png`, `docs/evidence/phase-01/landing-desktop-1280.png`, plus `docs/evidence/phase-01/README.md`, so reviewed Playwright screenshots survive `test-results/` cleanup.
- **`.gitignore`:** expanded with build output, environment files, logs, local databases, caches, OS files, and IDE temporary files. `package-lock.json`, `.env.example`, `.github/`, and all source/docs remain trackable. `/.tmp/` covers the redirected temporary workspace used on this machine.
- **`playwright.config.ts`:** E2E now uses a dedicated port, default `3123`, overridable with `PLAYWRIGHT_PORT`; `baseURL`, the `next start` command, and the `/api/health` readiness check all derive from that single value.
- **Documentation:** rewrote `README.md`; added `CHANGELOG.md` and this freeze record; updated `DEVELOPMENT_ROADMAP.md`, `docs/phases/PHASE_01_REPORT.md`, and `docs/adr/ADR-012-timezone-and-localization.md` to record the approved deferral and final review.
- **Not changed:** application behavior, UI copy, dependencies, lockfile, CI workflow, Supabase boundaries, offline schema, or PWA caching rules.

## 3. Secret scanning

Methods:

1. Regular-expression scan over all staged blobs with `git grep --cached` for JWT-shaped strings, private keys, AWS/GitHub/Slack/Google/Supabase tokens, credential-bearing database URLs, and hardcoded password/token assignments.
2. Explicit check for real `NEXT_PUBLIC_SUPABASE_*` / `SUPABASE_SERVICE_ROLE_KEY` values.
3. Production bundle scan of `.next/static` for `SUPABASE_SERVICE_ROLE_KEY`, `createSupabaseAdminClient`, and `service_role`.
4. Lockfile inspection for registry auth tokens.

Result: **PASS.**

- No real credential or access token found in any staged file.
- The only matched assignment is the intentional placeholder `NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co` in `.env.example`.
- No service-role marker in client assets.
- `package-lock.json` contains only public `https://registry.npmjs.org/...` resolutions; no `_authToken`.
- No binary secrets: staged binaries are two reviewed screenshots and `favicon.ico`.

## 4. Dependency and environment verification

| Check | Actual result |
|---|---|
| `package.json` / `package-lock.json` version | Both `0.1.0`; lockfile version 3 |
| Manifest summary | 21 dependencies, 17 devDependencies |
| `npm ci` (clean install) | **PASS** — removed existing `node_modules`, added 519 packages, audited 520, 0 vulnerabilities (exit 0) |
| Lockfile reproducibility | **PASS** — clean install completed solely from `package-lock.json`; no manual installs or overrides |
| `npm audit` | **PASS** — `found 0 vulnerabilities` (exit 0) |
| Local Node.js | `v25.3.0` (non-LTS) |
| Local npm | `11.6.2` |
| CI Node.js | `24` LTS (`actions/setup-node`), npm from the Node 24 toolchain |
| System Node configuration | Not modified |

Installation notes:

- npm warns that `eslint@9.39.5` is no longer supported upstream. It is retained because the current `eslint-config-next` peer range does not accept ESLint 10; evaluate an upgrade in a later maintenance window.
- The clean install took roughly 14 minutes on this machine, dominated by network/disk conditions.
- This Windows machine has very little free space on `C:` (about 190 MB during the audit) while `F:` has ample space. `npm ci`, Vitest, the build, and Playwright were run with `TEMP`/`TMP` redirected to an ignored local folder. This is an environment workaround, not a repository change.

## 5. Actual regression results

Environment: Windows, Node `v25.3.0`, npm `11.6.2`, local `TEMP` redirected to `F:/Projects/serencana/.tmp`.

| Command | Result | Details |
|---|---|---|
| `npm ci` | **PASS** (exit 0) | 519 packages, 0 vulnerabilities |
| `npm run lint` | **PASS** (exit 0) | ESLint, no findings |
| `npm run typecheck` | **PASS** (exit 0) | `tsc --noEmit`; also verified with `next-env.d.ts` and `.next` absent to simulate a fresh clone |
| `npm run test` | **PASS** (exit 0) | 4 files, **15 tests passed**, 39.38 s, after redirecting `TEMP`/`TMP` |
| `npm run build` | **PASS** (exit 0) | Next.js 16.5.1 Turbopack; routes `/`, `/_not-found`, `/api/health`, `/manifest.webmanifest` |
| `npm run test:e2e` | **PASS** (exit 0) | Default port 3123; **10/10 Chromium tests passed**, 15.9 s |
| `CI=true npm run test:e2e` | **PASS** (exit 0) | CI mode (1 worker, no server reuse, retries enabled); **10/10 passed**, 12.8 s |
| `PLAYWRIGHT_PORT=3124 npm run test:e2e` | **PASS** (exit 0) | Port override validated; **10/10 passed**, 20.1 s |
| `npm audit` | **PASS** (exit 0) | 0 vulnerabilities |
| Production bundle secret scan | **PASS** | No admin/service-role markers in `.next/static` |

### Unit-test environment finding

The first two `npm run test` attempts failed before any assertion ran: Vitest could not start its `threads` workers within the startup timeout ("Timeout waiting for worker to respond"), and one auxiliary process hit OS error 112 (`There is not enough space on the disk`) because `C:` was nearly full. After pointing `TEMP`/`TMP` to `F:`, the identical unmodified command passed 4/4 files and 15/15 tests. No test was skipped, changed, or deleted, and `vitest.config.ts` was not altered.

### E2E port isolation and GitHub Actions compatibility

The initial audit found port 3000 occupied by an unrelated running project (`sobatQuran` dev server) that answers `/api/health` with 404. The user's process was not stopped. Instead, `playwright.config.ts` now runs E2E on a dedicated port:

- Default port: `3123`.
- Override: `PLAYWRIGHT_PORT` (validated as an integer between 1 and 65535).
- `use.baseURL`, the `next start` command, and the web server readiness check all use the same derived value, so a mismatch cannot occur.

The committed command now works without any untracked configuration:

```text
npm run test:e2e
10 passed (15.9s)
```

GitHub Actions compatibility was exercised locally with `CI=true`, which disables server reuse and selects the CI worker/retry settings:

```text
CI=true npm run test:e2e
10 passed (12.8s)
```

The override was also verified independently:

```text
PLAYWRIGHT_PORT=3124 npm run test:e2e
10 passed (20.1s)
```

All 10 Chromium tests passed in both modes: health endpoint, landing render and console-error check, theme switching/persistence (dark/light/system), Axe accessibility, skip link focus, five responsive widths (360/390/768/1280/1440), manifest and offline fallback reachability, and Service Worker offline fallback with cache-scope assertions. The GitHub Actions workflow is unchanged and needs no port configuration because it runs on a clean runner where `3123` is free. The workflow itself still has not executed on GitHub.

Lint and typecheck were re-run after the Playwright change and both passed (exit 0).

### Verified Phase 01 behaviors

| Behavior | Evidence |
|---|---|
| Production landing page | `/` builds statically and renders the Warm Dark Editorial identity; E2E checks H1 and capabilities |
| Theme switching | E2E switches dark → light → system, asserts `data-theme`, `theme-color`, and persistence after reload |
| Responsive layout | E2E checks no unintended horizontal overflow at 360, 390, 768, 1280, 1440 px; screenshots reviewed |
| IndexedDB foundation | Unit tests cover UUID validation, account-scoped database names, BigInt-safe payload serialization, hashing, and pending outbox entries under `fake-indexeddb` |
| Account-scoped isolation | `getAccountDbName()` derives `serencana_v1_<uuid>`; unit tests assert different accounts never share a database |
| Durable outbox | Unit tests assert operations persist as `pending` with dependency, version, and hash validation; no false sync claim |
| PWA fallback | E2E confirms offline navigation serves the generic fallback and Cache Storage contains only static/icons/fallback paths |
| Hydration stability | E2E collects console/page errors during render and theme changes and requires an empty list; `suppressHydrationWarning` scoped to `<html>` |

Not tested in this phase and not claimed:

- Real Supabase authentication, database, RLS, Realtime, or Storage (no project, migration, or credentials).
- GitHub Actions execution on GitHub itself; CI-mode E2E was simulated locally with `CI=true`.
- Deployment, hosting, custom domain, TLS, or production smoke tests.
- Real device PWA installation, push notifications, or offline workspace data.
- Node 24 LTS execution on this machine (CI target only).

## 6. Security review (Phase 01 scope)

- **Secret separation:** `SUPABASE_SERVICE_ROLE_KEY` is validated only through `getServerEnv()`, and `src/lib/supabase/admin.ts` imports `server-only`. Client bundle scan found no admin marker.
- **Environment validation:** Zod schemas distinguish public (`NEXT_PUBLIC_*`) and server-only variables; public pages run without Supabase configuration.
- **Network/auth boundaries:** No authentication, session, or protected route is implemented; nothing claims otherwise. The SSR session helper is inert unless Supabase is configured.
- **PWA cache safety:** Service Worker caches only `/_next/static/`, `/icons/`, and `/offline/index.html`; navigation requests fall back to a public offline page. API and `/auth/` paths are excluded. Cache cleanup is limited to `serencana-shell-*`.
- **Local data isolation:** IndexedDB databases are named per canonical user UUID. No shared database, no localStorage of domain data.
- **Outbox integrity:** UUID validation, safe-integer checks, bigint-to-string serialization, SHA-256 payload fingerprints, dependency validation, and explicit `pending` status; operations are not marked synced locally.
- **Dependency posture:** `npm audit` reports 0 vulnerabilities. This is not a full application security audit.
- **No tenant data exists yet:** Cross-tenant SQL/RLS invariants cannot be tested until Phase 02–03 migrations exist.

## 7. Known limitations

1. English UI and the language switcher are not implemented (deferred to Phase 02).
2. No authentication, profile, workspace, membership, Kanban, logistics, finance, or settlement features.
3. No database schema or migrations; Supabase/RLS is untested.
4. No server synchronization; outbox entries remain pending by design.
5. PWA assets are provisional (SVG icon only); cross-device installation is unverified.
6. No deployment, domain, production environment, or rollback evidence.
7. CI workflow has not run on GitHub; the repository has no commit or remote yet.
8. Local verification used Node 25.3.0, not the supported Node 24 LTS.
9. Local regression required a `TEMP` redirect for low `C:` disk space; E2E now uses dedicated port `3123` to avoid dev-server contention. Neither workaround changes application code.
10. ESLint 9 is upstream-deprecated; an upgrade must wait for compatible Next.js lint configuration.
11. Brand assets, legal/privacy retention policy, account deletion policy, and trademark/domain clearance remain open pre-production decisions.

## 8. Deferred and pending external work

- **Phase 02:** authentication, profile/preferences, `id`/`en` locale switcher, protected routes, account-scoped local-storage lifecycle, logout/account switch.
- **External:** Supabase test project and credentials, Google OAuth client, GitHub repository/remote, CI execution, Vercel/hosting, custom domain, final PWA icons and brand assets.
- **Later phases:** workspace/RLS, realtime, full offline sync, logistics, finance engine, settlement, hardening, performance/UAT.

## 9. Release acceptance checklist

- [x] Phase 01 scope reviewed against `PRD.md`, `DESIGN_SYSTEM.md`, and `DEVELOPMENT_ROADMAP.md`.
- [x] English localization deferral approved and documented.
- [x] Repository contains no real credentials, `.env.local`, build output, caches, logs, or local databases in tracked files.
- [x] `.gitignore` protects generated/sensitive files without excluding `package-lock.json`, `.env.example`, or CI.
- [x] Secret scan of staged content and client bundle passed.
- [x] `package.json` and `package-lock.json` are consistent at `0.1.0`; clean `npm ci` succeeded.
- [x] Lint, typecheck, 15 unit tests, and production build pass.
- [x] 10 Playwright E2E/accessibility/responsive/PWA tests pass on the dedicated configurable port (default `3123`), including a `CI=true` simulation.
- [x] `npm audit` reports 0 vulnerabilities.
- [x] Reviewed screenshots preserved under `docs/evidence/phase-01/`.
- [x] README, CHANGELOG, roadmap status, ADR-012, and Phase 01 report updated.
- [x] Git initialization and repository root verified; no commit/tag/push/remote created.
- [ ] Initial commit created — **pending explicit authorization**.
- [ ] `v0.1.0` annotated tag created — **pending explicit authorization**.
- [ ] GitHub remote created/pushed and CI verified — **pending external action**.
- [ ] Deployment and production smoke test — **out of scope / not authorized**.

## 10. Git preparation

Verified state: root `F:/Projects/serencana`, branch `main`, no commits, no remotes, 101 files staged for the initial commit.

Recommended initial commit message:

```text
feat: initialize Serencana project foundation
```

Recommended annotated tag:

```text
v0.1.0
```

Recommended commands after explicit authorization:

```bash
git add -A
git commit -m "feat: initialize Serencana project foundation"
git tag -a v0.1.0 -m "Serencana v0.1.0 — Phase 01 Project Foundation"
# after creating the GitHub repository:
git remote add origin <repository-url>
git push -u origin main
git push origin v0.1.0
```

Do not commit, tag, push, create a remote, or deploy without explicit authorization. The CI workflow should be observed after the first push; until then, CI results are unverified.

## 11. Freeze verdict

**READY TO COMMIT.**

Phase 01 is complete, documented, cleaned, and locally verified within its declared scope. The only unexecuted release steps require explicit authorization or external infrastructure (initial commit, tag, GitHub remote, CI run, deployment). Phase 02 has not started.
