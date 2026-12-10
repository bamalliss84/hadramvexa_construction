# Roadmap

| Phase | Scope | Status |
|---|---|---|
| 01 Foundation | Repo layout, design tokens, i18n, routing, adapter contract, CI | Done |
| 02 UI/UX Preview | All screens on mock data, AR/EN, light/dark, responsive | Done (see KNOWN_ISSUES) |
| 03 Preview deployment | Cloudflare Pages (`hadramvexa-construction`, root `preview`, build `npm run build`, output `dist`) | Needs owner to connect the repo in Cloudflare |
| 04 Odoo foundation | Docker Compose (Odoo 17 + PostgreSQL 15), `hadram_construction_base/core/web`, client action mounting `ConstructionApp`, Odoo adapter, ACLs/record rules | Next |
| 05 Operations | Projects, stages with weights, BOQ, budgets, operations workflow, approvals, audit | Planned |
| 06 Accounting | Mapping engine, event engine with idempotency, links on `account.move(.line)`, reversals | Planned |
| 07 Financial control | Balance items/settlements on native reconciliation, aging, alerts, closing readiness | Planned |
| 08 API & reports | `/api/construction/v1/`, token auth, idempotency keys, reports & exports | Planned |
| 09 QA & release | Odoo tests, security tests, performance, docs, release to `main` | Planned |
