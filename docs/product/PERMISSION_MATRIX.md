# Serencana — Permission Matrix

Version 1.0 · Phase 00 Planning Baseline

## 1. Application-Level Roles (`profiles.app_role`)

Application roles govern platform operations only. They do **not** grant implicit read/write access to private workspace content, tasks, logistics, receipts, payment details, or financial records.

| Capability | `user` | `admin` | `super_admin` |
|---|---|---|---|
| Use personal dashboard & join/create workspaces | Yes | Yes | Yes |
| Submit feedback | Yes | Yes | Yes |
| View operational metadata & aggregate metrics (P1) | No | Yes | Yes |
| View/triage user feedback & sync health logs (P1) | No | Yes | Yes |
| Account moderation (suspend/unsuspend) with audit (P1) | No | Yes | Yes |
| Manage feature flags (P1) | No | Limited | Yes |
| Assign/revoke `admin` or `super_admin` roles (P1) | No | No | Yes |
| Read private workspace tasks/notes/receipts/expenses | **No** | **No** | **No** |

*Rule:* `profiles.app_role` cannot be modified by the user via direct client `UPDATE`; only trusted server-side `super_admin` procedures can elevate roles.

---

## 2. Workspace-Level Roles (`workspace_members.role`)

Workspace membership is scoped per `(workspace_id, user_id)` with `status` (`active`, `removed`, `left`). Exactly one active `owner` exists per workspace.

| Action / Resource | `owner` | `admin` | `member` | `viewer` | Non-member / Removed |
|---|---|---|---|---|---|
| **Workspace & Modules** | | | | | |
| Read workspace metadata & activity | Yes | Yes | Yes | Yes | No |
| Edit workspace title, icon, description | Yes | Yes | No | No | No |
| Configure enabled modules | Yes | No | No | No | No |
| Archive / unarchive workspace | Yes | No | No | No | No |
| Delete workspace (reauth + 0 balance guard) | Yes | No | No | No | No |
| **Membership & Invitations** | | | | | |
| View member directory (without payment details) | Yes | Yes | Yes | Yes | No |
| Create / revoke invite links & room codes | Yes | Yes | No | No | No |
| Remove `member` / `viewer` (subject to finance guard) | Yes | Yes | No | No | No |
| Remove `admin` | Yes | No | No | No | No |
| Change member roles | Yes | No | No | No | No |
| Transfer ownership (atomic to active member) | Yes | No | No | No | No |
| Leave workspace (subject to finance guard) | No (must transfer first) | Yes | Yes | Yes | N/A |
| **Kanban & Tasks** | | | | | |
| Create / edit / reorder / delete boards & columns | Yes | Yes | No | No | No |
| Create / edit / move / archive tasks | Yes | Yes | Yes | No | No |
| Assign valid active members / labels / checklists | Yes | Yes | Yes | No | No |
| Add comments / edit or delete **own** comments | Yes | Yes | Yes | No | No |
| Delete another member's comment (moderation) | Yes | Yes | No | No | No |
| Upload / delete task attachments | Yes | Yes | Yes | No | No |
| **Logistics** | | | | | |
| Create / edit / update status / delete items | Yes | Yes | Yes | No | No |
| **Expenses & Splits** | | | | | |
| View expenses, splits, balances, receipts | Yes | Yes | Yes | Yes | No |
| Create expense (online or offline queued) | Yes | Yes | Yes | No | No |
| Edit / void **own** expense (before settlement lock) | Yes | Yes | Yes | No | No |
| Void another member's expense (before settlement lock, audited) | Yes | Yes | No | No | No |
| Edit / void expense **after** settlement submission | Blocked (P0) | Blocked (P0) | Blocked (P0) | No | No |
| **Settlements & Payment Methods** | | | | | |
| Manage **own** payment methods (`payment_methods`) | Yes | Yes | Yes | Yes (if creditor) | No |
| View recipient payment details | Counterparty only | Counterparty only | Counterparty only | Counterparty only | No |
| Submit settlement (`pending → submitted`) | **Payer (`sender_id`) only** | **Payer only** | **Payer only** | **Payer only** (if debtor) | No |
| Cancel `pending`/`submitted` settlement | **Payer only** | **Payer only** | **Payer only** | **Payer only** | No |
| Confirm / reject `submitted` settlement | **Recipient (`recipient_id`) only** | **Recipient only** | **Recipient only** | **Recipient only** | No |

### Key Permission Overrides
1. **Finance Actor Overrides:** Role hierarchy (`owner`/`admin`) does **not** allow confirming a settlement on behalf of another member, nor submitting a settlement as another member's payer.
2. **Viewer Historical Obligations:** A `viewer` cannot create new tasks/expenses, but if they have an existing historical debt/credit from when they were a `member`, they may submit (as payer) or confirm (as recipient) their own settlement online.
3. **Module Gating:** If a module (e.g., `logistics` or `finance`) is disabled in `workspace_modules`, write operations to that module are blocked, while historical read access remains available to authorized members as required by `PRD.md` Section 4.
