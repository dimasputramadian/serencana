# Phase 15 • Advanced features

## Features and decisions

- The workspace’s advanced view provides PDF download, a WhatsApp-ready clipboard summary, date filters, category and month breakdowns, and lifetime budget variance. Reports use server-accepted, non-void expenses. Confirmed and submitted settlement totals are distinct and do not enter spending. The PDF uses a built-in Latin font and substitutes unsupported characters.
- Opt-in receipt OCR can use the browser detector or a configured HTTPS provider, with a Tesseract adapter available for self-hosting. Pasted text is a fallback. Reviewed suggestions only populate the existing expense draft. Its normal save flow validates the allocation, members and amount.
- Owner and admin can save a workspace’s icon and enabled modules as a reusable template. Each workspace created from it starts with the creator as owner and no copied content or plan entitlement.
- Task dependencies are planning links with prerequisite status and cycle prevention. They preserve existing Kanban move behavior. Recurrence supports a 1–365 day interval in the workspace timezone. The job creates a task using the current source title, description, priority and scheduled due date. Each date produces at most one occurrence. Schedules pause when the module, creator or entitlement is no longer eligible.
- Each generated occurrence advances the workspace revision through the existing Realtime signal. Retrying an already generated date leaves the revision unchanged.
- Free and Premium are workspace entitlements maintained by a trusted operator. All advanced flags are off initially. The external OCR request path reserves a monthly usage unit transactionally. Finance history and settlement use their existing authorization rules.

## Setup and release gate

Apply the Phase 15 migrations after Phase 14. Staging pilots need an explicit flag and, by default, a valid premium entitlement. Recurrence requires its database Cron job. OCR provider use requires the service configuration, a quota and privacy review. See the [manual setup checklist](../../MANUAL_SETUP_CHECKLIST.md).

Hosted and real-device acceptance, operator privacy sign-off, product demand and pricing validation, and explicit production release approval remain separate gates. This implementation has no billing integration.
