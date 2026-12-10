# Accounting events (demo model; Odoo engine in Phase 06)

Each event: `key = type:source_model:source_ref` (idempotency), company, project, stage, source, move, state
(`posted | pending_approval | failed`). Accounts come from the per-company **mapping** (no hard-coded codes); checks before posting:
company, active, account type, journal, currency, balance, open period, permission, duplicate, mapped.

| Event | Debit | Credit |
|---|---|---|
| Customer advance | Bank | Customer advances, VAT |
| Client certificate invoice | Receivable, Customer advances (recovery), Customer retention | Contract revenue, VAT |
| Collection | Bank | Receivable |
| Retention release | Receivable | Customer retention |
| Subcontract advance / certificate | Subcontract advances / Subcontract cost | Bank / Payable, advances, retention |
| Goods receipt / vendor bill | Material cost / GRNI | GRNI / Payable |
| Accrual / custody | Cost / Custody | Accrued expenses / Bank |
| Revenue recognition (cost-to-cost) | Contract assets | Contract revenue (or Contract liabilities) |

VAT basis and revenue policy are configurable and **require professional review**; no compliance is claimed.
