# Study-Track

A personal, plan-aware study tracker for the Cisco CCNA 200-301 v2.0 exam (Jan – Jun 2027),
built as an installable web app for desktop and mobile.

**Status:** Sprint 1, walking skeleton.

## Planning docs

1. [Product vision and MVP scope](docs/01-product-vision-and-scope.md)
2. [Backlog and sprint plan](docs/02-backlog-and-sprints.md)
3. [Architecture, data and security](docs/03-architecture-data-security.md)
4. [Process, quality and delivery](docs/04-process-and-quality.md)
5. ADRs: [0001 Stack & hosting](docs/adr/0001-stack-and-hosting.md) · [0002 Preview environments & auth](docs/adr/0002-preview-environments-and-auth.md)
6. [Sprint 0 review log](docs/sprints/sprint-0.md)

## Local development

Requirements: Node 24 (`nvm use`), pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
cp .env.example .env.local
docker compose up -d        # Postgres 17 (used from S-03 on)
pnpm dev                    # http://localhost:3000
```

Checks (same as CI):

```bash
pnpm lint && pnpm typecheck && pnpm format:check && pnpm test:coverage && pnpm build
```
