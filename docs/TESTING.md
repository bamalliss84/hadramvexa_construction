# Testing

`cd preview && npm test` (Vitest):
- `accounting.test.js` — balanced moves, idempotent events, demo targets, advance settlement, reconciliation, aging, status priority, closing.
- `security.test.js` — redaction, 403s, context from stage, idempotency, validation, SoD, state machine, closing projects.
- `i18n.test.js` — every static key exists in AR and EN with matching placeholders.
- `routes.test.js` (jsdom) — mounts the app on every route in AR and EN; fails on render errors, untranslated keys or `"null"` attributes; restricted role check.
`npm run lint` — secrets patterns, module headers, console.log, relative imports, unjustified `sudo()`.
Odoo tests (TransactionCase / HttpCase / tours) start in Phase 04.
