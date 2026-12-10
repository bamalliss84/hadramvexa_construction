# Architecture

```
addons/hadram_construction_web/static/src   shared OWL library (host-agnostic)
  app.js            ConstructionApp root: env {api, prefs, router, ui, session}
  core/             i18n + messages, router (hash | memory), prefs, format, status tones, hooks
  components/       design-system components
  charts/           dependency-free SVG charts
  pages/            screens; call env.api only
  scss/             tokens.scss (light/dark) + main.scss
preview/            Vite host: MockApiAdapter + deterministic demo ledger
```

**Adapter contract.** Pages call `env.api.<method>()` (e.g. `portfolio`, `project`, `stage`, `createOperation(payload, idempotencyKey)`,
`transition(id, action, reason)`, `projectFinance`, `accountAnalysis`, `balanceItem`, `closing`, `accountingConfig`, `permissionsMatrix`).
The mock implements the server rules the Odoo adapter must enforce: permission checks, financial-field redaction, context derived from the stage
(never trusted from the client), segregation of duties, idempotency, state machine, audit.

**Odoo (Phase 04).** A client action will mount `ConstructionApp` with `routerMode: "memory"` and an Odoo adapter. Ledger data stays in
native `account.move`/`account.move.line`; construction models link to them — no parallel ledger.
