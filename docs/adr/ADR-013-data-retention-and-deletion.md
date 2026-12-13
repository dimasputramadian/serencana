# ADR-013: Data Retention and Deletion

**Status:** Proposed (Exact Legal Retention Period Pending Before Production)

## Context
Financial records, audit logs, and membership attribution must remain consistent even when a user leaves a workspace or deletes their account, while respecting user privacy and deletion rights.

## Decision
1. **Workspace Membership:** Leaving/removal marks `workspace_members.status = 'left' | 'removed'`; rows are never hard-deleted.
2. **Account Deletion (`AUTH-07`):** Guarded if user is sole `owner` of an active workspace or has unresolved balances/open settlements. Once eligible, `profiles` is anonymized (`full_name = 'Deleted User'`, email/avatar/payment_methods purged, `status = 'deleted'`), preserving `workspace_members.id` references for historical accounting integrity.
3. **Sync Operations:** Retain `sync_operations` idempotency records for a bounded retry window (e.g., 30 days) before scheduled cleanup.
4. **Pending Decision:** Exact legal retention duration for financial/audit logs and Indonesian PDP Law (UU PDP) compliance review must be finalized before Phase 10/14 public launch.

## Alternatives Considered
1. `ON DELETE CASCADE` on `profiles` (destroys shared workspace financial history).

## Rationale
Cascading deletes would corrupt balances for all remaining members in a shared workspace. Anonymization satisfies privacy while preserving ledger integrity.

## Consequences
- UI must gracefully render `"Pengguna terhapus"` / `"Deleted User"` for anonymized historical payers/creators.

## Risks
- Legal retention requirements may mandate specific export formats or shorter/longer audit windows.

## Validation Requirements
- Integration tests for account deletion guards and historical balance preservation after anonymization.
