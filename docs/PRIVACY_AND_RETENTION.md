# Data and retention • draft for review

Serencana stores login identity, profile preferences, workspace membership, collaboration history, shared financial entries and uploaded files. A settlement is a record of an external transaction. Serencana does not transfer money.

Workspace records remain shared after a user leaves. Financial entries and audit history retain opaque member IDs for reconciliation. Private receipts require a permitted workspace role. Payment proof is restricted to the parties. A recipient may provide optional payment instructions to a sender for a valid proposal. Avoid entering PINs, passwords or authentication codes.

Downloads use account-specific browser storage on trusted devices. This is not encrypted device storage. A disconnected device can retain information until it reconnects. Remove downloads before handing off a device. Export or synchronize unsent work on every device before requesting account deletion. Browser eviction can destroy unsent changes.

Account settings export personal profile, preferences, membership history, authored tasks and comments, attachment metadata, relevant expenses, shares and transfer records as JSON. Shared file bytes, credentials, private payment details and other members' contact details are excluded. Download needed files separately. Keep exports private.

After identity verification and lifecycle checks, deletion anonymizes the profile, removes preferences and payment details, and retires active memberships. Shared content, evidence, accounting references and audit records are retained. Content can still contain personal information. Review it before deleting the account.

Operators must monitor pending account_erasure_jobs. A server-only cleanup removes avatar objects and requests provider soft deletion. For interrupted jobs independently verify deleted profile status, pending job ID and matching provider ID, remove only avatars under that exact account prefix, check provider erasure and record completion. Never delete shared history or a live account to clear a job. Provide a support channel and approve retention periods for provider records, backups, audit, operations and shared content before public release. No legal compliance or final retention period is asserted.
