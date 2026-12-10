# Deployment

## Preview (Cloudflare Pages, Free plan)
Project `hadramvexa-construction`, production branch `develop` (preview), root directory `preview`,
build command `npm run build`, output `dist`, env `NODE_VERSION=20`. `preview/public/_headers` sets security headers and asset caching.
Connecting the GitHub repository in the Cloudflare dashboard must be done by the account owner (no tokens are stored in this repo).

## Odoo
Docker Compose (Odoo 17 + PostgreSQL 15) with `.env.example` arrives in Phase 04.
