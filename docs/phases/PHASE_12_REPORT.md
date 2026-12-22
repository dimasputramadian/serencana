# Phase 12 • Notifications and platform administration

Apply `20261222000200_phase12_notifications_admin.sql` after Phase 11. Keep all delivery credentials server-only except the public VAPID key.

- Generate a dedicated VAPID key pair using `npx web-push generate-vapid-keys` in a trusted environment. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` with the operational mailto address or HTTPS contact URI. Rebuild after changing the public key. Existing devices may need to unregister and register again.
- Set `CRON_SECRET` to at least 32 high-entropy characters. Schedule an HTTPS POST to `/api/cron/notifications` every five minutes with `Authorization: Bearer <CRON_SECRET>`. The route uses the server-only Supabase service role, claims at most 15 jobs per run, and retries transient delivery errors. Inbox counts represent push-service acceptance. Test device display separately.
- Deadline reminders use the workspace calendar date. They are deduplicated per task, assignee, and due date. Push payloads contain a notification identifier only. The worker opens the authenticated inbox.
- Grant platform roles through trusted database administration. The admin surface exposes aggregate usage and storage metrics, account status, submitted feedback, and moderation audit entries. Workspace contents still require normal workspace permissions. Verify separate admin and member test accounts before release.
