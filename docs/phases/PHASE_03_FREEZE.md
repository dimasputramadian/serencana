# Serencana v0.3.0 — Phase 03 code freeze

19 December 2026 · Dedicated development Supabase and local production build

The owner confirmed all three Phase 03 migrations and the earlier Phase 03A cleanup. No additional migration is needed. Package and lockfile versions are 0.3.0. This code freeze does not establish production readiness or deployment.

## Verification

| Command | Final result |
| --- | --- |
| npm run lint | Passed |
| npm run typecheck | Passed |
| npm test | 24/24 in 9 files on isolated rerun after a worker timeout |
| npm run test:integration:phase02 | 5/5, including Storage and profile RLS |
| npm run test:integration:phase03 | 6/6 against development PostgreSQL |
| npm run build | Passed, 21 static pages generated |
| npm run test:e2e -- --workers=2 --timeout=90000 --trace=off | 27/27 Chromium with PHASE02_LIVE_E2E and PHASE03_LIVE_E2E set to 1 |

The integration scripts now select their respective suites. Database tests covered ownership consistency, cross-tenant references, restricted reads and writes, transfer, removal, rejoining, invitation expiry/revocation/replay, optimistic conflicts, archive, restore and soft deletion. Browser tests covered creation with a template, link issuance and acceptance by a second account, editing and lifecycle actions, Indonesian and English, and navigation at 320, 375, 768, 1024 and 1440 px.

The first browser run exposed a cookie origin change from 127.0.0.1 to localhost. Session settlement now redirects with a local path. Validation rejects normalized double-slash destinations. The delete confirmation test targets the textbox explicitly. The final run exercised both loopback origins.

## Pending sign-off

Release preflight found all five development fixture workspaces still present, with ten profiles, ten memberships, nine invitations and 35 module rows. Cleanup remains pending. The local key and credential pattern scan found no matches in the release changes. Git ignores .env.local.

- One unlinked browser fixture was removed. Run `supabase/maintenance/phase03d_verified_fixtures.sql` once in development SQL Editor. The linked fixtures require a single privileged transaction. The verified set contains 10 synthetic accounts, 5 workspaces and 9 invitations. Stop on any mismatch.
- Manual user acceptance, real inbox delivery and full Google consent were not repeated. Browser coverage was Chromium only. The Google check reached the provider. Token-based confirmation and recovery passed.
- No short room codes or enabled future modules. Keep financial lifecycle guards on the roadmap before introducing obligations.
