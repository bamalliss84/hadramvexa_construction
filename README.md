# HadramVexa Construction OS

Construction ERP for **Odoo 17 Community** (Saudi / Gulf market), by HadramVexa Technologies.
Status: **Phase 01–02 done (foundation + UI/UX preview). Odoo modules not started.** Not production ready.

## What exists today
| Part | Path | State |
|---|---|---|
| Shared OWL UI library (components, pages, charts, i18n, SCSS tokens) | `addons/hadram_construction_web/static/src` | Built, tested in preview |
| Standalone preview (Vite + OWL 2.5 + mock API) | `preview/` | Builds, 28 automated tests pass |
| Odoo addons (models, security, accounting engine, API) | `addons/` | **Not started** (Phase 04+) |
| Docker / Odoo test environment | — | **Not started** |

The preview runs the *same* OWL components Odoo will mount later; only the API adapter differs
(`MockApiAdapter` now, an Odoo JSON-RPC/REST adapter in Phase 04). All demo data is fictional and the UI is labelled "Demo".

## Run the preview
```bash
cd preview
npm ci
npm run dev        # http://localhost:5173
npm test           # unit, accounting acceptance, security and route-render tests
npm run build      # static output in preview/dist
```

## Docs
`ROADMAP.md`, `PROGRESS.md`, `CHANGELOG.md`, `AGENTS.md`, and `docs/` (architecture, design system,
accounting events, financial control, security & permissions, testing, deployment, decisions, known issues, handover).

## Rules
No credentials in the repo; no paid services without approval; no force push; `main` only after tests pass.
Accounting/tax policies (IFRS 15, ZATCA) need professional review — the system does not claim compliance.
