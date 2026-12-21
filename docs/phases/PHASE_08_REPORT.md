# Phase 08 • Expenses

Development scope only. Apply `20261221000300_phase08_finance.sql` after Phase 07 on the development project. No remote execution by the agent. Enable Finance in workspace settings and refresh any existing download.

- The workspace row serializes financial operations. Expense version checks protect creator edits and voids. The revision and audit snapshot commit with the canonical expense and its member allocations. Operation keys bind the actor and request. A different request reusing the same key fails.
- Use IDR 1–1,000,000,000,000. The member set is captured explicitly. Integer products use BigInt in the client and exact numeric division and modulo on the server. Weighted ties use ascending membership UUID. The dashboard sums each expense once. Category labels are reusable workspace values.
- Offline creation uses the existing outbox. Only server-accepted entries affect the recorded total. Edits, voids and private file transfer require connectivity. Receipt uploads are append-only and separate from ledger mutations.
- Before release verify bucket policies and limits on hosted Storage, audit access, RLS, device switching, offline replay, concurrent RPCs and mobile UAT. No money processing.
