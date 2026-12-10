# Changelog

## [Unreleased] — feature/phase-01-02-foundation-preview
### Added
- Shared OWL 2 library: app shell (sidebar, topbar, bottom nav, global search Ctrl+K, notifications), KPI/metric cards,
  progress ring/bar, timelines, approval bar, closing checklist, data table (sort, paging, mobile cards, totals, CSV export),
  smart form with server-verified context chips, modal/drawer/confirm/toast, SVG charts with table view.
- Screens: portfolio, projects, project (14 tabs), stage, stage operations (7 types), Financial Control Center,
  project finance, account analysis (ledger vs open items), balance item lifecycle, alerts, closing readiness,
  accounting setup (mapping/policies/journals/entry preview), lifecycle matrix, permissions matrix, preferences, reports, modules.
- Arabic (default) / English with RTL/LTR, light/dark, optional Hijri display, self-hosted IBM Plex Sans Arabic + Inter (OFL).
- Mock API mirroring the planned server contract: permission checks, financial-field redaction, segregation of duties,
  idempotency keys, workflow transitions with mandatory reasons, audit trail.
- Deterministic demo ledger (balanced entries, balance items, settlements) for 8 projects.
- Tests: accounting acceptance, security, i18n completeness, full route render sweep (AR/EN), repository lint; GitHub Actions CI.
