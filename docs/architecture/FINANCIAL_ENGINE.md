# Serencana — Financial Engine Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Integer IDR Money Model
- **Storage:** PostgreSQL `bigint` integer Rupiah (`amount_idr`).
- **TypeScript:** Validated integer (`Number.isSafeInteger(amount) && amount > 0 && amount <= 1_000_000_000_000`). **Zero floating-point arithmetic** (`float`, `Math.round(x * 0.33)`, etc.) is permitted in allocation or balance logic.
- **Scope:** Records shared expenses and external settlement tracking only. No wallet, payment gateway, escrow, or bank integration.

## 2. Deterministic Split Allocation Algorithms
All algorithms live in pure TypeScript (`src/features/finance/domain/split.ts`) and are mirrored/verified in the PostgreSQL RPC `record_expense_with_splits`.

1. **Equal Split & Selected-Member Split:**
   - Given `total` (integer > 0) and `n` participants (sorted deterministically by `member_id` ascending or explicit persisted order):
   - `base = Math.floor(total / n)` (integer division)
   - `remainder = total % n`
   - First `remainder` participants receive `base + 1`; remaining `n - remainder` receive `base`.
   - *Example:* `100_000 / 3` → `[33334, 33333, 33333]`. Sum = `100_000`.
2. **Exact Amount Split:**
   - Each participant has an explicit integer `amount >= 0`.
   - Reject if `SUM(amounts) !== total` or if all amounts are `0`.
3. **Weighted Shares Split:**
   - Each participant has integer `weight > 0`; `W = SUM(weights)`.
   - `base_i = Math.floor((total * weight_i) / W)` (using `BigInt` intermediate multiplication `(BigInt(total) * BigInt(weight_i)) / BigInt(W)` to prevent any overflow).
   - `rem_numerator_i = (BigInt(total) * BigInt(weight_i)) % BigInt(W)`.
   - `remainder = total - SUM(base_i)`.
   - Distribute `+1` IDR to the top `remainder` participants sorted by `rem_numerator_i DESC`, tie-broken deterministically by `member_id ASC`.

## 3. Canonical Net Balance & Invariants
For every member $i$ in workspace $w$:
$$\text{Net Balance}_i = \text{Paid}_i - \text{Owed}_i + \text{Confirmed Settlements Sent}_i - \text{Confirmed Settlements Received}_i$$
- **Positive:** Receivable (member should receive money).
- **Negative:** Payable (member owes money).
- **Zero-Sum Invariant:** $\sum_{i \in w} \text{Net Balance}_i = 0$ (verified by property tests and DB audit queries).
- **No Double Counting:** An expense linked to both a `task_id` and a `logistics_item_id` has one canonical `expenses` row and contributes once to workspace spend.

## 4. Greedy Debt Simplification & Limitations
- **Algorithm:** Partition members with `balance != 0` into `creditors` (`balance > 0`, sorted `balance DESC, member_id ASC`) and `debtors` (`balance < 0`, sorted `abs(balance) DESC, member_id ASC`). Match top debtor with top creditor for `min(abs(debt), credit)`, decrement both, and advance pointer when zeroed.
- **Explicit Limitation:** Greedy matching is deterministic, fast ($O(N \log N)$), and reduces transfer count significantly, **but is not guaranteed to find the global minimum number of transfers** (which is NP-hard / subset-sum equivalent for arbitrary graphs).

## 5. Atomic Server Mutation, Locking & Settlement Lifecycle
- **Expense RPC (`record_expense_with_splits`):**
  1. Verify caller is active `owner`/`admin`/`member` in `workspace_id`.
  2. Check `(actor_id, operation_id)` in `sync_operations`; if found with matching `payload_hash`, return cached result; if hash differs, raise `ERR_IDEMPOTENCY_MISMATCH`.
  3. Validate `payer_id` and all `participant_ids` are members of `workspace_id`, and optional `task_id`/`logistics_item_id` belong to `workspace_id`.
  4. Recompute/verify integer split sum `== total`.
  5. Insert `expenses`, `expense_splits`, `activity_logs`, `sync_operations` atomically.
- **Edit/Void Lock:** Once any settlement in `workspace_id` enters `submitted` or `confirmed` (`workspaces.financial_locked_at IS NOT NULL`), prior expenses are locked against edits/voids in MVP (new expenses remain allowed).
- **Settlement States:** `pending → submitted → confirmed | rejected` (or `cancelled` by sender before confirmation).
  - `submitted` creates a reservation against sender/recipient exposure to prevent competing overpayment, without changing confirmed balances.
  - Only `recipient_id` can execute `confirm_settlement` or `reject_settlement` (online-only, transactional `SELECT ... FOR UPDATE` on workspace financial lock/settlement row).
  - If external transfer occurred but server validation fails (e.g., stale proposal), UI marks it as a **disputed/unresolved payment** requiring manual reconciliation rather than prompting a duplicate transfer.
