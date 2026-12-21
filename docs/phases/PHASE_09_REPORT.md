# Phase 09 • Settlement
Apply `20261221000400_phase09_settlements.sql` after Phase 08 in SQL Editor. Test before release.

- Proposals check ledger revision. The sender records a transfer performed externally. Submission reserves sender and recipient capacity and freezes all earlier expenses using the ledger revision. Rejection and cancellation release reservations without unlocking old expenses. Only a recipient can confirm, online. Confirmed amounts alone change net balances.
- A greedy match uses descending exposure then membership UUID. It does not promise a globally minimal graph. Changed exposure can block confirmation. Reconcile external transfers manually before retrying. There is no transfer service or reversal workflow.
- Payment information is optional and outside offline snapshots. The sender may request details only for an eligible pending proposal. Only counterparties can access payment proof. Review hosted private Storage and two simultaneous submissions before beta.
