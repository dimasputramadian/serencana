# Serencana release report

## Release decision

Phase 14 and Phase 15 are release candidates. Hosted migration verification, multi-account and real-device acceptance, restore evidence, and production smoke still gate production and a stable tag. Git-based Vercel deployments are disabled in the repository. See the [manual setup checklist](MANUAL_SETUP_CHECKLIST.md).

## Phase 14

Production-readiness changes include rate-limited room codes sharing the existing invitation lifecycle, browser security headers, bilingual privacy information, current preference checks for deadline push, and explicit deployment configuration. See [Phase 14 changes](docs/phases/PHASE_14_REPORT.md).

| Check | Evidence |
|---|---|
| Lint, typecheck, unit, production build | Passed on Node 24 CI. The local Node 25 unit runner hit worker timeouts. Local Node 24 retry passed 37/37. |
| PostgreSQL migration and regression tests | 14/14 passed using the isolated PGlite fixture, with a longer setup timeout for the local host. |
| PostgreSQL concurrency and Chromium | Passed on [Phase 14 CI for 3cfa619](https://github.com/dimasputramadian/serencana/actions/runs/51602066725). Chromium coverage includes axe, 320 px privacy navigation, simulated offline PWA, drag inputs and unauthorized Cron rejection. |
| Hosted Supabase and device verification | Pending isolated staging and real-device evidence. |
| Production deployment, URL and tag | Pending release approval and production verification. |

## Phase 15

Reporting, PDF, WhatsApp summaries, receipt review, reusable workspace templates, task dependencies, recurring tasks, plan entitlements, and OCR quotas are feature-gated. All advanced flags begin disabled. Workspace entitlements and OCR usage are controlled on the server. Existing financial history and settlement remain available under their existing role permissions. See [Phase 15 behavior and limits](docs/phases/PHASE_15_REPORT.md).

| Check | Evidence |
|---|---|
| Lint, typecheck and production build | Passed on Windows with Node 24.24.0. |
| Unit and component | 40/40 passed on Node 24, including exact report arithmetic, PDF structure, and explicit OCR review. |
| Embedded PostgreSQL | 17/17 passed after the Realtime follow-up. Covers role, tenant and plan isolation, existing finance after expiry, cycle rejection, template and schedule replay, a single Realtime signal per recurring occurrence, calendar and document validation, OCR quota, and queued deadline preferences. |
| OCR adapter HTTP smoke | Loopback verified 401 without authorization, 415 for unsupported content type, and 413 for oversized input. |
| Chromium | 29 scenarios passed and six hosted Auth/workspace scenarios were skipped. Axe and responsive checks ran on selected public routes. |
| Local performance sample | Cold Chromium login DOM ready in 130 ms, 14,218 document transfer bytes and 15 script resources. The offline workspace bundle measured 111.35 kB gzip. |
| Linux check suite | [Phase 15 CI for 69f94a2](https://github.com/dimasputramadian/serencana/actions/runs/51671660027) covers Node 24 build, isolated PostgreSQL concurrency and Chromium. |

## New migration files

Apply in this order after the Phase 11 and 12 migrations. Confirm the actual history for each target project. The complete bootstrap order is in the manual checklist.

1. `20261223000100_phase14_room_codes.sql`
2. `20261223000200_phase14_push_preferences.sql`
3. `20261224000100_phase15_entitlements.sql`
4. `20261224000200_phase15_templates_and_tasks.sql`
5. `20261224000300_phase15_reports.sql`
6. `20261225000100_phase15_recurring_task_realtime.sql`

## Open acceptance checklist

- [ ] Apply the pending SQL files to isolated staging and record results. Verify actual RLS, tenant access, private Storage, Realtime propagation, Auth and account erasure with separate synthetic accounts.
- [ ] Verify installed PWA behavior and native push delivery on real Android and iOS devices. Validate OAuth, email delivery, a real OCR provider or Tesseract pipeline, and the selected Supabase Cron jobs in staging.
- [ ] Complete multi-account flows, accessible and bilingual desktop/mobile UAT, large-workspace performance and production network baselines. The local lab tests cover selected routes and fixtures. They do not certify all screens or field Web Vitals.
- [ ] Restore-test backups and agree on privacy and retention, support contact, production domain, and monitoring. Obtain release approval before deployment, production smoke, and stable tagging.

No hosted SQL was executed by this work. External billing and premium activation are outside this release candidate.
