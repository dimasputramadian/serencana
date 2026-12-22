# Phase 13 • Visual polish

The application uses Warm Dark Editorial tokens with Fraunces, DM Sans, and IBM Plex Mono. The landing page includes a clearly identified sample workspace. The shared wordmark, responsive workspace rail, and page treatments carry the same typography and hierarchy across modules.

Ctrl+K or Command+K opens the available destinations in a lazy-loaded native dialog. Esc closes it. Workspace routes use a loading placeholder. Motion uses short transitions and respects the reduced-motion setting.

## Apply after Phase 10

1. `supabase/migrations/20261222000100_phase11_productivity.sql`
2. `supabase/migrations/20261222000200_phase12_notifications_admin.sql`

Phase 13 changes presentation only. See the Phase 12 report for VAPID, Cron, and scoped admin setup. On development Supabase, verify module settings, note conflicts, private files, receipt retry after reconnect, and deadline deduplication before UAT. Verify both themes, device installation, keyboard and touch interaction, and native push display before beta.
