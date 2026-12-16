# Sprint 1 — Walking skeleton (Dec 17 – 23)

Goal: signed-in Sergio sees the current week and a countdown, in production.

## Repo settings to apply after S-01 merges (S-01 AC2, AC3)

- [ ] Branch protection on `main`: PR required, required checks `Static checks`, `Unit tests`, `Build`, `CodeQL`, linear history, no force-push, conversations resolved
- [ ] Secret scanning + push protection on
- [ ] Dependabot alerts and security updates on
- [ ] Private vulnerability reporting on

## Deferred from S-01

- Integration job (Postgres service) and `db:migrate` / `db:seed` scripts → S-03 (first tables)
- E2E job (Playwright) → S-05 (first real page)
