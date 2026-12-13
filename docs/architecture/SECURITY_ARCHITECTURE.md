# Serencana — Security Architecture & Threat Model

Version 1.0 · Phase 00 Planning Baseline

## 1. Core Security Principles
- **Defense in Depth:** UI gating + Zod validation + Server Actions/RPC checks + PostgreSQL RLS + Composite Tenant FKs.
- **Zero Client Secrets:** `SUPABASE_SERVICE_ROLE_KEY`, VAPID private keys, and admin tokens never enter browser bundles or `NEXT_PUBLIC_*` vars.
- **RLS Always Enabled:** Every table in `public` has RLS enabled (`DENY` by default). Never disable RLS to make tests pass.
- **Admin Privacy Boundary:** Platform `admin`/`super_admin` roles access aggregated operational metadata and moderation tools only—never private workspace content or financial records.

## 2. Threat Model & Mitigations

| Threat | Vector | Mitigation & Control |
|---|---|---|
| **Broken Access Control / IDOR** | Tampering `workspace_id`, `task_id`, `expense_id` in requests | RLS `is_active_member(workspace_id)` + composite tenant FKs `(workspace_id, id)` + RPC actor checks. |
| **Role Escalation** | Client `UPDATE` on `profiles.app_role` or `workspace_members.role` | Column-level / trigger protection on `app_role`; `workspace_members` updates restricted to owner-only RPCs. |
| **Invitation Abuse** | Brute-forcing room codes or guessing invite tokens | 256-bit random tokens stored as SHA-256 `token_hash`; room codes rate-limited & short-lived; private details hidden until authorized. |
| **XSS / Injection** | Malicious task descriptions, comments, or workspace names | Parameterized SQL/Supabase queries; React auto-escaping; strict sanitization/plain-text rendering for Markdown/rich text. |
| **Open Redirect / CSRF** | Malicious `next=` param in `/auth/callback` | Strict allowlist validation on redirect paths (relative `/` paths only, no `//` or external origins); validate actual Supabase SSR cookie attributes and CSRF controls in Phase 02. |
| **Unsafe File Uploads & Exposure** | Public bucket URLs, oversized files, executable MIME types | Private Supabase Storage bucket (`workspace-files`); path prefix `<workspace_id>/...`; server-validated MIME allowlist & size limits; short-lived signed URLs after membership check. |
| **Financial Manipulation & Duplicates** | Floating-point rounding, negative splits, retry double-spend | `bigint` IDR, server-side split sum check, `UNIQUE (actor_id, operation_id)` idempotency, transactional row locking on settlement confirm. |
| **Offline Cache Leakage** | Shared device / logout / removed member retaining data | Account-scoped IndexedDB (`serencana_v1_<canonical_user_uuid>`); lock old-account access on logout/switch, preserve unsent drafts for explicit recovery/discard, purge revoked workspace snapshots; never cache payment details or signed URLs in SW Cache Storage. |
| **Unauthorized Realtime** | Subscribing to another workspace's channel | Supabase Realtime RLS authorization on `postgres_changes`; immediate unsubscribe on membership revocation. |
| **Secret / PII Leakage in Logs** | Logging auth headers, bank accounts, or tokens | Structured logger with explicit redaction list (`authorization`, `token`, `password`, `account_number`, `signedUrl`). |

## 3. Mandatory Security Test Cases
- Non-member, `viewer`, and `removed` member attempting `SELECT`/`INSERT`/`UPDATE`/`DELETE` and RPC calls across workspaces.
- Cross-tenant linking attempt (e.g., `expense` in Workspace A referencing `task_id` in Workspace B).
- Payer attempting to confirm their own `settlement`, or `owner` attempting to confirm a settlement where they are not `recipient_id`.
- Unauthenticated or non-member requesting a signed Storage URL for a private receipt.
- Account switch/logout verifying the next account cannot read prior local data and unsent operations are retained or discarded only by an explicit choice.
