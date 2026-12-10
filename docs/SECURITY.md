# Security & permissions

- Permissions are granular (56 in 11 groups) and grouped into 15 roles; see the Permissions screen. Hiding UI is not security:
  the server enforces ACLs + record rules, and financial fields are **not sent** to roles without visibility.
- Segregation of duties: the creator cannot approve their own operation (configurable approval policy).
- Reject / return / cancel require a reason; all transitions are audited (user, time, from → to, channel).
- Idempotency keys on create; event keys on accounting events.
- No credentials in code; secrets via environment/CI secrets only. `sudo()` requires a `# sudo:` justification (lint).
