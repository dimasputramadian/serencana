# ADR-012: Timezone and Localization

**Status:** Accepted

## Context
Serencana targets Indonesian users first (`id` default, `en` supported) across multiple Indonesian timezones (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) and international travel.

## Decision
1. Store all database timestamps in **UTC** (`timestamptz`).
2. Format dates/times deterministically on client/server using `Intl.DateTimeFormat` with explicit `user_preferences.timezone` (or `workspaces.timezone` for workspace schedules).
3. Default UI locale is Indonesian (`id`), with English (`en`) supported. Format IDR via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

## Alternatives Considered
1. Storing local time strings without timezone.
2. Hardcoding `Rp` string concatenation.

## Rationale
UTC instants prevent DST/timezone drift; explicit timezone formatting avoids React SSR/client hydration mismatches.

## Consequences
- SSR must receive or defer timezone-sensitive rendering cleanly to avoid hydration warnings.

## Risks
- Hydration mismatch if server renders UTC and client immediately renders local browser timezone (mitigated by passing user preference or using consistent client-mounted time formatting).

## Validation Requirements
- Hydration mismatch checks in Phase 01/02/10 E2E tests across both `id` and `en` locales.

## Amendment — 13 December 2026: English localization deferred to Phase 02

**Status:** Approved by the product owner during the Phase 01 final review.

**Decision:** Phase 01 (`v0.1.0`) ships with Indonesian as the only interface language. Full English translation, the UI language switcher, locale persistence, and English copy review are moved to Phase 02, where they are implemented as account preferences (`user_preferences.locale`) alongside profile settings.

**What stays in place:**

- The long-term product requirement for Indonesian and English UI (PRD AUTH-06) is unchanged.
- Default locale remains Indonesian (`id`).
- Formatting helpers continue to accept both `id` and `en` and remain locale-aware (IDR via `Intl.NumberFormat`).
- Deterministic server/client formatting and hydration safety remain Phase 01 requirements.
- No machine-translated or unreviewed English copy is to be shipped.

**Consequences:**

- Phase 01's foundation gate is evaluated on a single, fully reviewed locale.
- Phase 02 acceptance must add the language switcher, `en` copy, locale persistence, and locale-specific hydration tests.
- Phase 10 locale-consistency checks apply to both locales once Phase 02 lands.

See `docs/phases/PHASE_01_FREEZE.md` for the freeze record.
