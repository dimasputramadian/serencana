# ADR-004: Database Conventions

**Status:** Accepted

## Context
The 33-table conceptual model spans multiple phases and requires consistent naming, keys, timestamps, and delete behavior to protect financial and audit integrity.

## Decision
Standardize on `uuid` PKs, `snake_case` naming, `bigint` for integer IDR, UTC `timestamptz`, integer `version` columns for optimistic concurrency, `ON DELETE RESTRICT` for accounting/audit tables, and incremental phase-scoped migrations.

## Alternatives Considered
1. `numeric(15,2)` for money; `ON DELETE CASCADE` everywhere; creating all 33 tables in Phase 01.

## Rationale
`bigint` avoids floating-point rounding; `RESTRICT` + soft-delete preserves financial history; incremental migrations keep each phase reviewable and safe.

## Consequences
- Application must format `bigint`/safe integers to IDR display strings and convert UTC instants to user/workspace timezone.
- PostgreSQL `bigint` and JavaScript `BigInt` / safe integers must use explicit, documented string or safe-integer serialization across API/RPC/JSON boundaries (never implicit float coercion).

## Risks
- JavaScript `Number` overflow if amounts exceed `Number.MAX_SAFE_INTEGER` (mitigated by `<= 1_000_000_000_000` IDR cap).

## Validation Requirements
- Migration review per phase and DB constraint tests for check/unique/FK rules.
