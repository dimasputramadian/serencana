# Phase 06 ? Realtime & offline

Development baseline. Apply `20261221000100_phase06_realtime.sql` after Phase 05 in SQL Editor. Requires the Supabase Realtime publication and private channels. Disable public Realtime channels in the project settings and review existing policies on realtime.messages for broader grants. No remote SQL run by the agent.

- Workspace revision events invalidate state. Presence is advisory. Membership checks on reconnect, focus and polling cover missed events. Server authorization is mandatory on every write.
- Download on trusted devices only. Account-scoped IndexedDB holds plaintext snapshots and queued edits. Browser storage can be evicted. Logout locks the offline view. Remove downloads before relinquishing a device. Revocation can only be detected when connected.
- Keep a supported browser with Web Locks open for sync. Offline tasks, checks and comments use a serialized per-workspace queue. Administration and file transfer require connectivity. The service worker stores a generic offline reader with public assets. Rebuild via npm run build after offline client changes.
- After conflict, copy the draft, compare with the server, discard explicitly and reapply against current data. Verify multiple tabs, airplane mode with reload, expired sessions, revocation, private channel policies, retry after lost acknowledgement and account switching on real browsers before release.
