# ADR-005: Financial Calculation and Locking

**Status:** Accepted (with P1 Adjustment Workflow Planned)

## Context
Shared expenses and settlements must never lose a single Rupiah, double-count linked tasks/logistics, or allow silent overwrites during concurrent settlements.

## Decision
1. Integer IDR (`bigint`) with deterministic remainder distribution and `BigInt` intermediate math for weighted splits.
2. Transactional RPCs for expense creation and settlement transitions.
3. Conservative edit lock: once any settlement is `submitted` or `confirmed` in a workspace, prior expenses are locked against edits/voids in MVP (new expenses allowed).
4. Deterministic greedy debt simplification.

## Alternatives Considered
1. Allowing expense edits after settlements via automatic compensating deltas in MVP.
2. Min-cost max-flow exact transfer minimization.

## Rationale
Conservative locking prevents retroactive balance corruption in MVP; P1 `SET-07` will add an audited adjustment workflow. Greedy simplification is deterministic and fast while acknowledging it is not globally minimal for all graphs.

## Consequences
- Users cannot edit old expenses once settlement begins in MVP; UI must explain this clearly.

## Risks
- User friction if a typo is discovered after a settlement is submitted (mitigated by allowing settlement cancellation before confirmation if needed, or P1 adjustment workflow).

## Validation Requirements
- Property-based tests (`SUM(splits) == total`, `SUM(balances) == 0`) and concurrent settlement RPC tests.
