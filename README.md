# Resolvd

**A multi-organization IT helpdesk where no organization can ever see another's data, enforced in the application and again by PostgreSQL row-level security.**

[![CI](https://github.com/carterlafosse/resolvd/actions/workflows/ci.yml/badge.svg)](https://github.com/carterlafosse/resolvd/actions/workflows/ci.yml)

<!-- Replace LIVE_DEMO_URL with the Vercel address once deployed (docs/deployment.md). -->

**[Live demo](LIVE_DEMO_URL)** · **[API docs](LIVE_DEMO_URL/api/docs)** · [Architecture](docs/architecture.md) · [Decisions](docs/DECISIONS.md)

<!-- Hero: swap in docs/screenshots/10-demo.gif (20 to 30 seconds) when it's recorded. -->

![Ticket queue with SLA badges](docs/screenshots/08-ticket-queue.png)

## Try the demo

The live demo is **Northbridge Logistics**, a made-up freight company with 45 realistic tickets. Sign in as any role; the shared password is shown on the sign-in page. The demo resets every night, so feel free to change things.

| Role | Email | What you can do |
| --- | --- | --- |
| Admin | `priya.shah@northbridge.test` | Everything, plus users, categories and SLA policies |
| Technician | `marcus.bell@northbridge.test` | Work the queue: assign, reply, add internal notes, change status and priority |
| End user | `hannah.cole@northbridge.test` | Raise tickets, reply, confirm a fix or reopen |

The API runs on a free plan that sleeps when idle, so the first request can take up to a minute.

## Features

- **Organizations:** anyone can sign up an organization and becomes its admin; each gets default categories and SLA policies.
- **Three roles:** end users see only their own tickets; technicians and admins work the shared queue; admins manage users, categories and SLA rules.
- **Ticket queue:** tabs (My tickets, Unassigned, All open, Breached, All), filters, search by title or number (RES-1042), sorting, pagination, and cards on phones.
- **Workflow:** open → in progress → on hold → resolved → closed, with rules for who may make each move. Requesters can confirm a fix or reopen within 7 days.
- **Conversation:** public replies and staff-only internal notes, plus a complete audit log of every change in one activity feed.
- **SLAs:** response and resolution deadlines per priority, on-track / at-risk / breached badges, and a background job that records breaches.
- **Admin screens** for users, categories and SLA policies; light and dark mode.
- **Documented API:** OpenAPI 3 with Swagger UI at `/api/docs`, and a [Bruno](https://www.usebruno.com/) collection in `bruno/`.

## Architecture

The browser only ever talks to Vercel, which serves the React app and forwards `/api/*` to the Express API on Render, so the session cookie is first-party. The API connects to Neon PostgreSQL as `resolvd_app`, a role that owns no tables, so row-level security applies to every query. Each request runs its tenant queries in a transaction that sets the current organization; the database then hides every other organization's rows even if a query forgets its `WHERE` clause. Migrations and the nightly demo reset use a separate owner role whose credentials never touch the API server.

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| V[Vercel<br/>React + Vite]
  V -->|rewrite /api/*| R[Render<br/>Express 5 API]
  R -->|pooled, resolvd_app<br/>RLS applies| N[(Neon<br/>PostgreSQL)]
  G[GitHub Actions<br/>nightly demo reset] -->|direct, resolvd_owner| N
```

Inside the API every request goes middleware → route (Zod validation) → controller → service (business rules, opens the org transaction) → queries (plain SQL). More in [docs/architecture.md](docs/architecture.md).

## Engineering highlights

- **Two layers of tenant isolation.** Services scope every query by organization, and [row-level security](server/db/migrations/007_row_level_security.sql) enforces it again in the database. [`withOrg`](server/src/db/withOrg.js) sets `app.current_org_id` for one transaction; without it, no rows are visible at all.
- **Composite foreign keys.** A ticket can only point at a requester, assignee or category [in its own organization](server/db/migrations/005_tickets.sql), so even a buggy insert can't link across tenants.
- **Transactions and row locks.** Every ticket change and its audit event commit together. Read-then-write changes lock the row first ([`loadTicketForUpdate`](server/src/modules/tickets/tickets.service.js)), and the "always keep one admin" rule locks every admin row in a fixed order so two admins can't demote each other at once ([users service](server/src/modules/users/users.service.js)).
- **Race-free ticket numbers.** Each org's next number is claimed with one `UPDATE ... RETURNING` ([queries](server/src/modules/tickets/tickets.queries.js)); a [test](server/tests/integration/concurrency.test.js) creates 20 tickets in parallel and gets 20 consecutive numbers.
- **Idempotent SLA job.** Every 5 minutes, [`mark_sla_breaches()`](server/db/migrations/008_sla_breaches.sql) records each missed deadline exactly once, even if runs overlap or the server was asleep ([job](server/src/jobs/slaChecker.js)).
- **Login lockout without leaks.** Unknown emails, inactive accounts and wrong passwords get the same answer in the same time; 5 failures lock an account for 15 minutes, and a per-IP limit stops spraying across accounts ([auth service](server/src/modules/auth/auth.service.js)).
- **Isolation test suite.** A [suite](server/tests/integration/isolation.test.js) signs in as another organization and attacks every endpoint that takes an id, then connects as the app role and proves RLS returns nothing without the org setting. An [authorization sweep](server/tests/integration/authorization.test.js) reads the route list from the app itself, so a new endpoint can't ship without deciding who may call it.
- **Safe public demo.** The [demo seed](server/scripts/lib/seedDemo.js) rebuilds only the demo org in one transaction, with histories that follow the real workflow; demo accounts [can't change their password or be locked out](server/src/modules/organizations/demo.js), so one visitor can't spoil it for others.

## Stack

- **API:** Node.js 26, Express 5, PostgreSQL 18 with raw SQL (`pg`, no ORM), Zod, bcryptjs, JSON Web Tokens in an httpOnly cookie, Helmet, express-rate-limit, pino, node-cron, OpenAPI + Swagger UI.
- **Front end:** React 19 with Vite, React Router, Mantine, TanStack Query, Tabler icons.
- **Tests and CI:** Vitest and Supertest against a real PostgreSQL database (no database mocks), React Testing Library, GitHub Actions.
- **Hosting:** Vercel (front end), Render (API), Neon (PostgreSQL).

## Running locally

You need Node.js 26 and PostgreSQL 18 (with `psql` on your PATH). Commands are for PowerShell on Windows.

```powershell
git clone https://github.com/carterlafosse/resolvd.git
Set-Location resolvd

# One-time: create the two database roles and the dev and test databases. Pick your own passwords.
psql -U postgres -v owner_pw="CHOOSE_AN_OWNER_PASSWORD" -v app_pw="CHOOSE_AN_APP_PASSWORD" -f server/db/setup.sql

# API: copy the example settings and fill in every placeholder, then build the database.
Set-Location server
Copy-Item .env.example .env
npm ci
npm run migrate
npm run seed        # Acme Corp and Globex, with logins printed in a table
npm run seed:demo   # optional: the Northbridge Logistics demo org
npm run dev         # http://localhost:4000, API docs at /api/docs
```

In a second PowerShell window, from the `resolvd` folder:

```powershell
Set-Location client
npm ci
npm run dev         # http://localhost:5173
```

Every seeded user signs in with the `SEED_PASSWORD` from `server/.env`.

## Testing

```powershell
# API: create server/.env.test from server/.env.test.example first (it must point at resolvd_test)
Set-Location server
npm test                # unit and integration tests against a real database
npm run test:coverage   # same, with a coverage report in server/coverage/

# Front end
Set-Location ..\client
npm test
```

The server suite migrates and reseeds `resolvd_test` before each run, and refuses to run against a database whose name doesn't end in `_test`. CI runs lint, both test suites and the production build on every push.

## Roadmap

- **v2:** knowledge base with PostgreSQL full-text search and article suggestions while writing a ticket; reporting dashboard (volumes, median resolution time, SLA compliance, technician workload); email notifications through a transactional outbox.
- **v3:** integration with ScreenGuide AI, an assistant that tries to fix problems live and escalates unresolved sessions into Resolvd as tickets, through per-organization API keys.

## What I learned

<!-- Carter writes this section himself. -->

## Built with AI assistance

Claude Code wrote the code from my specification. I designed Resolvd and reviewed every phase before it was pushed. Design decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md) and explained in [docs/architecture.md](docs/architecture.md).
