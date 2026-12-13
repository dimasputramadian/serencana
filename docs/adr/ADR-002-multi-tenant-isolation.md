# ADR-002: Multi-Tenant Isolation

**Status:** Accepted

## Context
A single user can belong to multiple independent workspaces with different roles, and financial/private data must never leak across workspaces.

## Decision
Use **shared-schema row-level multi-tenancy** with mandatory `workspace_id` on all tenant-scoped tables, PostgreSQL RLS, and composite tenant foreign keys `UNIQUE (workspace_id, id)`.

## Alternatives Considered
1. Separate PostgreSQL schema per workspace.
2. Application-layer-only tenant filtering without RLS.

## Rationale
Schema-per-tenant complicates migrations and cross-workspace Personal Dashboard queries (`My Tasks`, `My Finances`). RLS + composite FKs provide database-enforced isolation even if an API query has a bug.

## Consequences
- Every tenant table requires `workspace_id` and indexed RLS helper lookups.
- Child tables carry `workspace_id` for composite FKs.

## Risks
- Recursive RLS policies on `workspace_members` causing PostgreSQL stack-depth errors (mitigated via `SECURITY DEFINER` helpers).

## Validation Requirements
- Integration tests proving non-members, removed members, and cross-workspace IDs are rejected at DB/RPC level.
