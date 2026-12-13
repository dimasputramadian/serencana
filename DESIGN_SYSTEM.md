# Serencana — Design System & UI/UX Specification

Version 1.0 · 13 December 2026 · Companion to `PRD.md`

## 1. Brand direction

**Name:** Serencana. Wordmark: `serencana.` (lowercase in logo; Serencana in prose). Tagline: **Banyak kepala. Satu rencana.** English positioning: Plan. Work. Split. Together.

Personality: warm, calm, capable, collaborative, premium without being corporate. Visual direction: **Warm Dark Editorial**. Based on the previously agreed reference: midnight surfaces, warm ivory text, gold accents, expressive serif headline, restrained subtle grid, clean operational interface. Do not reproduce another brand or copy its entire layout.

Landing page is expressive; authenticated workspace is practical and dense enough for everyday work. No generic purple-blue SaaS gradients, excessive rounded cards, gratuitous glassmorphism, decorative stock imagery, giant empty sections, icon-only ambiguous actions or heavy animations. Use Indonesian as default initial locale, English as supported alternative. Actual copy must be concise and human, not literal machine translation.

## 2. Color tokens

These are design baseline tokens; verify contrast for every final pairing. Accent colors may need adjustments for small text, especially in light mode.

| Semantic token | Midnight (dark) | Daylight (light) | Purpose |
|---|---|---|---|
| background | #1B1F2B | #F5F1E8 | App canvas |
| surface | #272D3D | #FFFFFF | Panels, dialogs, cards |
| surface-raised | #303647 | #F0ECE3 | Hover/secondary panel |
| border | #414758 | #D9D3C7 | Decorative separators |
| control-border | #778196 | #8B8173 | Input/control boundary when required |
| text-primary | #F1EDDD | #292D35 | Main text |
| text-secondary | #B4BAC8 | #545A63 | Secondary text |
| text-muted | #A4ABBA | #666B74 | Metadata, readable labels |
| primary | #D5AA73 | #80521F | Primary actions and links |
| on-primary | #1B1F2B | #FFFFFF | Button text |
| brand-gold | #D5AA73 | #D5AA73 | Decorative brand accent |
| rose | #CA8292 | #9E4059 | Debt / brand accent |
| sage | #91B7A5 | #28684F | Success / receivables |
| warning | #E3B878 | #87530C | Pending / warning |
| danger | #F1A0A1 | #A62E38 | Destructive / error |
| focus-ring | #E3B878 | #80521F | Keyboard focus |

Use semantic CSS variables, not raw hex in individual features. Do not rely on red/green alone. Debt and receivable must use text and icon/sign. Dark is the brand's default landing presentation; authenticated theme follows saved selection (light/dark/system). Ensure SSR and first client render agree; theme init must not cause hydration mismatch or flash.

Example baseline:

```css
:root {
  --background: #F5F1E8;
  --surface: #FFFFFF;
  --surface-raised: #F0ECE3;
  --foreground: #292D35;
  --muted-foreground: #666B74;
  --border: #D9D3C7;
  --primary: #80521F;
  --primary-foreground: #FFFFFF;
  --success: #28684F;
  --danger: #A62E38;
  --warning: #87530C;
  --ring: #80521F;
}
[data-theme="dark"] {
  --background: #1B1F2B;
  --surface: #272D3D;
  --surface-raised: #303647;
  --foreground: #F1EDDD;
  --muted-foreground: #A4ABBA;
  --border: #414758;
  --primary: #D5AA73;
  --primary-foreground: #1B1F2B;
  --success: #91B7A5;
  --danger: #F1A0A1;
  --warning: #E3B878;
  --ring: #E3B878;
}
```

Integrate with Tailwind/shadcn tokens consistently; snippet is illustrative, not a complete CSS file.

## 3. Typography

| Role | Typeface | Scale |
|---|---|---|
| Landing hero / brand headline | Fraunces | 42–76px responsive, line-height 1.05–1.15 |
| Editorial section title | Fraunces | 28–44px, line-height 1.15–1.25 |
| Application page title | DM Sans | 24–32px, weight 600–700 |
| Section / dialog title | DM Sans | 18–22px, weight 600 |
| Body | DM Sans | 14–16px, line-height 1.5 |
| Labels / secondary text | DM Sans | 12–14px, avoid tiny interactive text |
| Financial values | IBM Plex Mono (or tabular DM Sans) | 14–28px depending on hierarchy |

Use only necessary font weights; self-host or use an approved optimized Next.js font strategy. Provide serif/sans/mono fallbacks, avoid blocking render, and verify fonts offline. Font choice is a direction, not a requirement to download all weights. No font file redistribution in project docs. Use tabular figures and right alignment for finance tables; display IDR through locale-aware formatting, not manually concatenated raw digits. Use deterministic server/client locale and timezone formatting.

## 4. Layout, spacing and surfaces

- 4px base grid; spacing scale 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.
- Radius: 6px controls/labels, 10px cards, 14–16px dialogs/major panels; pill only for compact status/avatar where useful.
- Prefer subtle borders; shadows only for raised overlays, popovers, drag state. Avoid nesting cards without a functional reason.
- Desktop content max width for prose/landing ~1120–1280px; boards may use full available width. App sidebar ~240–256px, collapsed ~64–72px; header ~56–64px.
- Breakpoints as baseline: 320–639 mobile, 640–1023 tablet, ≥1024 desktop. Use content-driven adaptations rather than hardcoded device sizes.
- Mobile padding 16px; tablet 20–24px; desktop 24–32px. Support safe area insets. Bottom navigation must not cover content or keyboard.
- Minimum interactive hit area target 44×44 CSS px where feasible; no critical target below WCAG minimum without valid spacing exception. Compact table interactions remain keyboard accessible.
- Board horizontal scroll contained in board region with clear affordance; no unintended page overflow. Mobile may offer list view/fallback move menu even before full P1 list view.

## 5. Screen specifications

### 5.1 Landing

1. Header: Serencana wordmark, Features, How it works, Login, primary CTA `Mulai gratis`. Mobile accessible menu.
2. Hero: serif headline `Banyak kepala. Satu rencana.` with italic warm gold accent for second phrase. Description: `Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran bersama — dalam satu ruang.` Primary CTA `Buat workspace`, secondary `Lihat cara kerja`.
3. Product preview: lightweight static or interactive demo with board cards, linked expense and offline badge. Explicit demo data, never imply actual synchronization.
4. Feature narrative: workspace → tasks/logistics → expenses → settlement → offline.
5. Use cases: campus, hiking, events, friends. Simple icons, not image-heavy carousel.
6. How it works: create workspace, invite members, plan/work, record/split, settle.
7. Closing CTA and footer: privacy, terms, contact. No fake reviews, usage counts or trust logos. No premium pricing page until monetization is approved.

### 5.2 Authentication / join

Compact centered form with clear labels, email/password, Google CTA and visible error/success messages. Join flow preserves valid token through login; do not display private workspace details before authorization. Show expiration/revocation state and clear next action. No prechecked marketing consent.

### 5.3 Personal dashboard

Header greeting, create/join workspace CTA, sync status, summary cards: active workspaces, own pending tasks, payable, receivable. Recent workspaces with title, role, progress and member count. Upcoming tasks and recent activity. Empty state when no workspaces. Financial totals label confirmed vs pending; no implicit cross-workspace netting.

### 5.4 Workspace shell

Desktop: workspace switcher, sidebar links, header breadcrumb/title, actions, compact sync indicator and profile menu. Sidebar sections: Overview, Boards, Logistics, Finance, Calendar, Notes, Files, Members, Activity, Settings; show only enabled/released modules. Mobile: workspace header, contextual module menu, primary bottom navigation at personal level. Persist sidebar state per account/device. Keyboard and screen reader navigation work in collapsed mode.

### 5.5 Board

Header title, board switcher, members, filter, new card; horizontally scrollable columns with status markers and counts. Cards: title, priority/label, due date, assignee avatars, checklist progress, optional linked expense amount. Avoid displaying everything on every card. Drag overlay is clear; drop targets highlighted, auto-scroll constrained; support touch and keyboard plus a `Pindahkan ke…` menu. Optimistic move shows pending state and rolls back or resolves conflict visibly. Card modal/sheet or detail route: title, description, status, assignees, dates, priority, labels, checklist, linked expenses, attachments, comments/history. Modal deep linking and browser back behavior must be consistent; restore focus when closed.

### 5.6 Logistics

Progress summary, category filters, item rows/cards with quantity, unit, PIC, due date, status and optional planned/actual cost. `Belum siap`, `Diproses`, `Siap` are distinct from payment status. Action `Catat pengeluaran` prepopulates a draft from item without saving until confirmed. Show linked task/expenses and avoid duplicated financial totals.

### 5.7 Finance

Summary of total spend, personal payable/receivable and pending offline expenses. Expense list/table with date, title, payer, category, amount, receipt indicator. Responsive mobile cards or compact rows. New expense form: title, amount, payer, participants, split method, allocation preview, linked task/logistics, optional receipt. Preserve entered values when validation fails. Show precise remainder and errors; disable save for invalid split. Settlement view: debtor → creditor transfer suggestions, amount, recipient details where authorized, copy amount/account action, proof submission, confirmation/reject actions only for correct actors. Label external payment explicitly. Confirmed payments have text, icon, time and actor; do not use a green check before server confirmation.

### 5.8 Offline / conflicts

Persistent but unobtrusive global status: `Offline`, `3 perubahan belum disinkronkan`, `Menyinkronkan…`, `Tersinkron`, `Perlu ditinjau`, `Gagal sinkron`, `Masuk kembali untuk sinkronisasi`. Click status to open queue with entity, timestamp, last failure and retry/review action. Last synced time shown on downloaded workspace. Conflict dialog compares local and server values, gives safe selection for editable tasks, and requires online review for finance. Distinguish draft saved on this device from server-confirmed. Warn before removing offline storage/logout when unsent work exists. Don't disable ordinary offline-capable actions simply because network is absent; explain online-only actions.

### 5.9 Other modules

Calendar: month/week and list alternative; timezone explicit. Notes: readable editor and version indicator. Files: search, safe preview, upload progress and quota. Inbox: unread marker, mark as read, contextual deep links. Members: role, invitations, owner transfer guard; payment details never visible in generic member directory. Admin: separate operational shell; no private data by default. All P1/P2 screens gated until implemented.

## 6. Component inventory and interaction contracts

| Component | Variants / required states |
|---|---|
| Button / icon button | primary, secondary, ghost, destructive; loading, disabled, focus; accessible name and tooltip for icon only |
| Input / select / textarea | normal, focus, error, disabled, read-only; label + helper/error association |
| Dialog / sheet / popover | focus trap where appropriate, Escape, outside behavior, focus return, mobile safe area |
| Toast / inline feedback | info, success, error, warning; persistent inline feedback for critical failures |
| Status chip | task, logistics, settlement, sync; label plus color/icon |
| Avatar stack | initials fallback, overflow count, accessible names; no mandatory image |
| Board column / task card | drag target, pending sync, conflict, completed, archived |
| Finance row / amount | tabular values, positive/negative labels, pending/confirmed |
| Progress bar | accessible value, zero/empty and overflow handling |
| Empty state | explanation + one relevant CTA where permitted |
| Skeleton | matches layout; minimal or static under reduced motion |
| Error boundary | safe retry and support reference, no raw secrets |
| Upload | file size/type, progress, retry, remove, permission errors |
| Sync indicator / conflict dialog | true state, actionable detail, no false success |

Use shared primitives and feature components rather than custom duplicate buttons per page. Destructive actions require clear confirmation; workspace deletion requires typed name and reauthentication. Never depend on hover only. Use accessible text alternative for every interactive icon and chart summary/table. Display tooltips on keyboard focus as well as hover; critical instructions remain visible without tooltip.

## 7. Animation and performance policy

Animation is a **later polish phase**, not a prerequisite for core feature development. Baseline interaction feedback can be implemented now using CSS. Do not introduce a heavy animation library for every component.

| Interaction | Duration | Technique |
|---|---|---|
| Button / hover / focus | 100–150 ms | CSS color/opacity |
| Tooltip | 100–150 ms | CSS opacity/transform |
| Modal/sheet | 150–220 ms | CSS or Motion |
| Sidebar | 180–250 ms | CSS; avoid expensive per-frame layout if possible |
| Kanban drag/reorder | 150–200 ms | dnd-kit transforms |
| Checklist / success | 150–250 ms | CSS opacity/scale |
| Landing reveal | 300–450 ms | one-time opacity/translate |
| Theme transition | 150–200 ms | limited CSS properties; no global all-transition |
| Subtle hero background | optional | static grid by default; minimal composited motion only if measured |

- Prefer `transform` and `opacity`; avoid animating box-shadow, blur/filter, background position or layout at scale. No permanent will-change everywhere.
- Respect `prefers-reduced-motion`; disable nonessential movement, preserve meaningful state feedback. Pause offscreen or hidden-tab animations. No continuous animation in operational views unless justified (e.g. active sync indicator).
- No heavy video background, parallax, WebGL, particle system, full-screen animated gradient or pointer tracking by default. Optional subtle effects only after profiling.
- Lazy-load charts/editors/rare modules. Use static demo preview on landing rather than shipping full board engine there. Optimize images with explicit dimensions, responsive sources, and appropriate formats. Avoid excessive client components and oversized icon imports.
- Target core web vitals in PRD; compare baseline before/after animations using Lighthouse/browser profiling on a representative mid-range device/network. Record actual evidence; remove effects that regress interaction or cause jank.

## 8. Accessibility and QA checklist

- [ ] Color contrast: 4.5:1 normal text, 3:1 large text, appropriate 3:1 nontext component contrast; verify both themes with actual tokens.
- [ ] Keyboard navigation, visible focus, skip link, logical heading order, accessible names and live regions for sync/validation.
- [ ] DnD keyboard/touch and menu alternative; never require dragging to complete a task.
- [ ] Screen reader reads financial sign, status and amount clearly; errors tied to fields.
- [ ] Test 320, 360, 390, 430, 768, 1024, 1366 and 1920 CSS px; landscape and zoom 200% where relevant.
- [ ] Reduced motion, theme persistence, no hydration mismatch, no visual flash, no horizontal overflow outside board region.
- [ ] Empty, loading, slow network, offline, denied, invalid invite, conflict and failed upload tested.
- [ ] No fake completed actions, placeholder navigation, fake statistics or inconsistent labels.

## 9. Brand and assets implementation notes

Use one source of truth for name/tagline, app metadata, manifest, icon alt text, OG metadata, email sender display and page titles. Suggested wordmark treatment: lowercase serif or editorial custom wordmark with restrained gold punctuation. Logo/icon concept: two or more interlocking paths forming a shared plan; final artwork not provided. Do not invent final logo assets or register domain. Prepare original SVG/PNG icons (192, 512, maskable and Apple touch as needed), favicon and OG image after visual design review. No third-party asset use without appropriate licensing.

This document is a design specification, not an implemented or visually tested application. Final contrast, performance, component tokens and brand artwork require implementation review.
