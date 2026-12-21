# Garage Desk 0.2.0: the training environment

*Released 2026-10-22 · built on Cradle v2.3.1 · archive `garagedesk-0.2.0` (tag `gd-v0.2.0`)*

Garage Desk's first release to deploy. It is for **training only**: the developer course, a
practice company for each learner, and a mailbox that catches every email. Every person,
customer, car and email in it is made up. Deploy it from
[`docs/deploy/TRAINING-DEPLOYMENT.md`](../deploy/TRAINING-DEPLOYMENT.md); an AI agent deploying
it follows [`docs/deploy/AGENT-RUNBOOK.md`](../deploy/AGENT-RUNBOOK.md).

## What is in it

**Garage Desk itself**, as `AGENT.md` describes it (BRD locked, Phase 3):
- the workshop's screens for every role;
- the organization chart with its agents;
- the approvals inbox;
- the Screen Assistant, which now answers from the help it searches (Decision 112);
- an agent's in-app links open the page in place (Decision 113).

**The training stack** (`docker-compose.training.yml`), on one Linux server:
- Caddy with automatic HTTPS on three names: the app, the course and the mailbox;
- the frontend and backend;
- the course server, in an image of its own;
- Mailpit;
- PostgreSQL 17 with pgvector, and a nightly backup kept 14 days;
- Redis.

Only Caddy publishes ports. The agents' memory is hosted HippoDb.

**The course, ready for a server.**
- It sends learners to the public addresses of the app and the mailbox. The course server
  reaches them inside the stack.
- The course admin's email and PIN come from settings.
- Team progress now asks for the admin's PIN, as the CSV download already did. On an open
  site it would otherwise list every learner's name and email to anyone.

**Cradle v2.3.1**, picked into Garage Desk:
- **Every HippoDb client sends `HIPPODB_API_KEY`** (CRADLE-DECISIONS #109). The hosted
  engine now refuses calls without it, so without this fix the deployment could not reach
  its memory.
- **Document search** (#107, #108): the help is indexed in PostgreSQL with pgvector and
  searched, not loaded into memory.

## Deploying it

What you need:
- a Linux server: 4 vCPU, 8 GB RAM, 60 GB disk;
- three DNS names;
- a HippoDb API key;
- **new** Anthropic and OpenAI keys, each with a spend limit;
- the course admin's email and PIN.

The settings are in `deploy/training.env.example`. The full procedure and the checks are in
the deployment manual.

Spending is bounded by:
- each agent stopping at its daily budget (`COMPUTE_AT_CAP=stop`);
- 200 Screen Assistant asks per company a day;
- agents sleeping while their learner is away;
- the providers' spend limits.

## Known limits

- **The site is open by design.** Anyone with the addresses can:
  - use the course as any learner;
  - sign in to any practice company with the shared practice password;
  - read the mailbox.

  This is acceptable only because every record is made up. Never load real data, and never
  point email at a real mail service.
- **Memory fabrics outlive the database.** Resetting the environment leaves the agents' and
  people's fabrics in hosted HippoDb. The manual says how to list them for the provider to
  delete.
- **An agent's memory can take time to build on first use.** If it takes longer than
  `SDK_INIT_TIMEOUT_S` (180 s in this release), that agent skips one piece of work and logs
  "building its agent timed out".

## Checked before release

- The hardening audit passed in full.
- The backend and frontend test suites passed, and the course server's tests passed.
- The stack was built and run end to end on a developer machine against a local HippoDb.
  A practice company was created through the course, its emails arrived in Mailpit, and
  the Screen Assistant answered from the help.
- The HippoDb key was checked against a local engine with a made-up key. It goes out as
  `Authorization: Bearer <key>`, a local engine still answers with a key set, and with no
  key nothing is sent. The hosted engine with this deployment's real key was not tested before
  release: the deployment manual's check 3 does that, and must print `200`.
