# Phase 14 • Production readiness

## Changes

- Workspace managers can issue an invitation link and room code together. Both share one expiration, role, revocation state and use limit. The database allows five code attempts per signed-in account per 15 minutes. Rejected attempts commit their counter without granting membership. Invite redemption retains previous membership and workspace checks.
- Public privacy information is available in Indonesian and English. The release owner must approve the formal retention policy, operator identity and support contact before launch.
- Application responses include browser security headers. Invite pages exclude referrers and search indexing.
- The push delivery worker checks current deadline preferences and drops expired reminders from its eligible queue.
- Vercel Git deployments are disabled in the versioned configuration so merging code does not automatically promote a release. See [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration).

## Verification boundary

The local PostgreSQL suite substitutes Supabase Auth, Storage and Realtime. Chromium can check the service worker and offline shell. Hosted RLS and Storage policies, actual Web Push, provider reauthentication and erasure, restore, real-device UAT and production smoke require separate recorded evidence. Production release and stable tagging remain gated.
