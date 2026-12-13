# ADR-010: Attachment Storage and Privacy

**Status:** Accepted

## Context
Task attachments, expense receipts, and settlement payment proofs contain private group data and must never be publicly accessible via guessable URLs.

## Decision
Store all user uploads in a **private Supabase Storage bucket** (`workspace-files`) under `<workspace_id>/<entity_type>/<entity_id>/<uuid>-<sanitized_name>`. Enforce explicit typed parent FKs on `attachments` (`task_id`, `expense_id`, `settlement_id`, `note_id` with `num_nonnulls = 1`), MIME/size allowlists, and short-lived signed URLs issued only after membership verification.

## Alternatives Considered
1. Public bucket with random UUID filenames.
2. Unconstrained polymorphic `(entity_type, entity_id)` in `attachments`.

## Rationale
Public URLs leak if shared or cached; private buckets + RLS Storage policies + signed URLs enforce true authorization. Typed nullable parent FKs preserve PostgreSQL referential integrity.

## Consequences
- Signed URLs must never be stored in Service Worker Cache Storage.
- Offline receipt blob capture is deferred to P1 (`FILE-02`/`EXP-05`).

## Risks
- Signed URL expiration during long offline sessions (mitigated by refreshing URLs when online).

## Validation Requirements
- Security tests verifying non-members cannot read/upload/sign URLs for another workspace's attachments.
