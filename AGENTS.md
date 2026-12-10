# Notes for contributors and AI agents

- Shared UI lives in `addons/hadram_construction_web/static/src`; every JS file starts with `/** @odoo-module */` and uses relative imports (lint enforces it).
- OWL templates: `t-att-*` must use `undefined` (not `null`) to drop an attribute; literal props need quotes (`name="'info'"`).
- Every UI string goes through `t()`; add keys to `core/messages.js` in both languages (test enforces it).
- Business rules belong on the server/adapter, never in components. Components never compute balances or permissions.
- Run `cd preview && npm run lint && npm test && npm run build` before committing. Conventional Commits. No force push.
- Never commit credentials, real customer names or `.env` files.
