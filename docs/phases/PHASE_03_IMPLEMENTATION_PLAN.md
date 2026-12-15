# Proposed Phase 03 plan — pending Phase 02 review

1. Validate Phase 02 migration and RLS with two real accounts; resolve Phase 02 release blockers first.
2. Add workspace, member, invite and module tables from the approved dictionary with composite tenant foreign keys and RLS.
3. Implement trusted create-with-owner, invite acceptance, role changes and ownership transfer transactions.
4. Build workspace creation, invitation and membership UI, with truthful empty/error states and tenant-safe authorization.
5. Test cross-tenant ID injection, revoked membership, duplicate invites, and exactly-one-owner invariants in a disposable database.

No Phase 03 implementation is authorized by this plan.
