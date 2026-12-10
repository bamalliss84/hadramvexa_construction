# Decisions

1. **One OWL codebase for preview and Odoo** — components are host-agnostic; only the API adapter changes.
2. **Inline `xml` templates** — portable to Odoo 17 assets without a build step.
3. **No chart library** — small SVG charts keep bundle size low and match the design system.
4. **Self-hosted fonts** (OFL) — no third-party font CDN.
5. **Native Odoo ledger** — construction models link to `account.move(.line)`; open items use native reconciliation, no parallel ledger.
6. **Work kept local until the owner approves** — the GitHub repository is public; commercial details are not pushed without confirmation.
