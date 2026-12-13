# ADR-015: PWA Caching Strategy

**Status:** Accepted

## Context
Serencana is an installable offline-first PWA handling sensitive multi-tenant financial and personal data. Blanket caching of authenticated pages or API responses risks cross-account data leakage.

## Decision
1. **Service Worker (`public/sw.js`):** Cache **only** versioned static assets (`/_next/static/*`, fonts, icons, manifest) and a generic unauthenticated offline shell fallback.
2. **Strict Exclusion:** Never cache `/api/*`, Supabase REST/RPC/Auth endpoints, signed Storage URLs, or authenticated HTML documents in Service Worker Cache Storage.
3. **Private Data:** Future account snapshots and outbox records use account-scoped IndexedDB (`serencana_v1_<canonical_user_uuid>`). Phase 02 must lock old-account access at logout/account switch, then retain pending data for recovery or purge after acknowledgement or explicit discard.
4. **Phase 01 Update Strategy:** The minimal worker auto-activates because it caches only a generic fallback and static assets. Revisit activation and prompt behavior when authenticated offline application shells are introduced in Phase 06.

## Alternatives Considered
1. Workbox `NetworkFirst` caching on all `/w/*` HTML and Supabase GET requests.

## Rationale
Caching authenticated responses in shared Cache Storage creates severe risk of exposing private workspace data or payment details across account switches on shared devices.

## Consequences
- Phase 01 offline navigation shows a generic public fallback. Workspace shell hydration from account-scoped IndexedDB begins in Phase 06.

## Risks
- Browser storage eviction or Safari 7-day ITP eviction if app is unused (mitigated by `navigator.storage.persisted()` request and truthful sync status).

## Validation Requirements
- Verify Cache Storage contains zero private API/auth/signed-URL entries in Phase 06 & Phase 10 security audits.
