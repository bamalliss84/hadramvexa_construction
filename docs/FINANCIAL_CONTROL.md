# Financial control

- **Balance item** = an open amount on a controlled account with source, project, side, due date, owner, settlements.
- **Status** priority: missing_project → missing_source → unmatched → disputed → approved_exception → settled → overdue / due_soon (≤21 days) / partially_settled / open / not_due.
- **Aging**: 0–30, 31–60, 61–90, 91–180, 180+ by origin date or days past due.
- **Reconciliation**: for each controlled account `ledger net − (open debit − open credit)` must be 0; differences are shown, never auto-adjusted.
  A zero net with open items is flagged "zero net, unmatched".
- **Example** (Al Noor, 2310): advance 100,000 → recovered 17,000 + 17,000 → 66,000 remaining.
- **Closing readiness**: automatic checks from data + manual approvals; final close blocked while material blockers remain. No zeroing entries.
