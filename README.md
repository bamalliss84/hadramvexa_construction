# HadramVexa Construction OS

Construction ERP for Odoo 17 Community. Development status: foundation, not production ready.

## Architecture
OWL-first Arabic/English RTL/LTR responsive UI; Python domain services; Odoo ORM and PostgreSQL; versioned REST API for future mobile clients. Standalone OWL/Vite preview under preview/ for Cloudflare Pages, with mock data clearly labeled.

## Scope
Portfolio, project and configurable stage dashboards; tender, BOQ, estimation, contracts, budgets, site operations, materials, procurement, equipment, labor, subcontractors, certificates, variations, retention, financial control and closing.

## Financial control
Every generated accounting event must trace to source operation, company, project, stage where applicable, and journal lines. Open items and settlements must reconcile to posted ledger balances. No arbitrary zeroing entries. Configure accounts and journals per company, validate mappings, prevent duplicate posting, support reversals and distinguish operational, financial and warranty closing. IFRS 15 and Saudi tax policies require professional validation.

## Security
Granular action and financial visibility permissions, server-side ACL and record rules, company/branch/project isolation, audit trails, API authentication and idempotency.

## Delivery
Use develop for implementation and main for reviewed releases. Track decisions, progress and test evidence. No paid services without approval. Never commit credentials or customer data.

## Status
Initial documentation only. No Odoo installation, preview deployment or runtime tests completed.
