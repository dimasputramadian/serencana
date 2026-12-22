# Phase 10 • Development and beta gates

The project owner applied Phase 08–10 migrations on the development Supabase project. Live checks passed for integer allocation, idempotency, RLS, receipt privacy, account deletion guards, concurrent confirmations, and an offline expense synced to a second Chromium session. Two synthetic workspaces were soft-deleted, six fixture accounts were disabled, and the uploaded test receipt was removed. Full provider erasure and production UAT remain pending. Do not replay migrations. Check migration history on the target development project and execute complete files individually in Supabase SQL Editor. Stop at the first error.

## Migration order from Phase 07

1. `supabase/migrations/20261221000300_phase08_finance.sql`
2. `supabase/migrations/20261221000400_phase09_settlements.sql`
3. `supabase/migrations/20261221000500_phase10_account_safety.sql`

For a fresh environment apply the migrations directory in ascending filename order. The maintenance directory is separate. Take and restore-test a backup first. Deploy only compatible application builds after schema verification. If validation fails, keep the prior build offline for financial writes, retain audit records and roll forward with a reviewed correction. Never drop populated financial tables for rollback.

## Security and financial review

| Boundary | Control and remaining verification |
|---|---|
| Tenant access | Authenticated member read policies, composite parent keys and fixed search paths. Recheck anon, viewer, member, admin, owner, removed and suspended identities against actual REST endpoints and any additional hosted policies. |
| Writes | Workspace row lock precedes validation. Submitted amounts reserve both sides. Only the recipient confirms or rejects. Ledger revision freezes prior expenses. Verify receipt reuse, abandoned proposals and manual reconciliation for changed exposure. |
| Audit | Operation fingerprint, actor, revision and resulting record share a transaction. No direct client DML grants. Database owners still require controlled access and reviewed backups. |
| Files | Private workspace-files objects, typed parent links, restricted proof readers and 60-second signed download links. Test real object types, maximum sizes, signed URL expiry and orphan handling after failed linking. |
| Personal data | Fresh password or OAuth authentication and matching email required. Transfer owned workspaces and resolve balances and open settlements before deletion. Privileged accounts require administrative resolution. See privacy notes. |
| Sync | Queued creations bind account, tenant and operation. Explicit conflict decisions. Payment information, proofs, submission and confirmation stay online. Test mobile storage eviction, reconnect and access changes. |

## Verification procedure

Use `npm ci` on Node 24. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration:phase04`, `npm run build`, then `npm run test:e2e` with Chromium installed. The integration script now covers Phase 02–10 in PGlite with substitute roles and schemas. CI additionally runs `bash tests/integration/phase10-concurrency.sh` as an unprivileged Linux user with PostgreSQL tools. It starts an isolated cluster over a temporary Unix socket. The Chromium suite records login DOM timing and document bytes, checks selected axe rules, manifest icons and the offline shell. It cannot validate actual installation, assistive technology, or production network timing.

## Production configuration and manual sign-off

- [ ] Separate development, staging and production projects. Use HTTPS origin in NEXT_PUBLIC_APP_URL, the corresponding NEXT_PUBLIC_SUPABASE_URL and public anon key, and server-only SUPABASE_SERVICE_ROLE_KEY for verified cleanup. Keep secrets out of builds, traces and logs. Verify secret rotation, provider callback URLs, mail delivery, rate limits and a real Google login.
- [ ] Confirm private Realtime channels, workspace_changes publication, private Storage limits, absence of permissive inherited policies, authentication expiry, monitoring redaction, quotas and restore drill evidence.
- [ ] Verify two users in separate devices with different languages. Check invitation and revocation, keyboard and touch, offline download, cold reload, edit, reconnect, automatic catch-up and sign-out/account switching.
- [ ] Check all split modes and Rp1 remainders. Compare totals for a doubly linked expense. Try parallel partial settlements, recipient-only responses, stale confirmations, proof visibility and archive guards. Never use real bank data or transfer money.
- [ ] Test safe export, account erasure, interrupted provider cleanup and retained membership history on disposable accounts only. Approve retention, privacy notice and recovery procedure before public beta.
- [ ] Install on Android and iOS, test update and storage pressure. Review narrow screens, 200% zoom, keyboard focus, screen readers, reduced motion and cold-load metrics on representative devices. Sign off on privacy, reliability, accessibility and performance before any release tag.
