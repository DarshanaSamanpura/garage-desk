# Garage Desk

> I am Garage Desk, the Hipo Agent that helps service-station staff run jobs, parts,
> customers and accounts.

Garage Desk is the **sample application** for
[Cradle 2.0](https://github.com/DarshanaSamanpura/Cradle-2.0) and the running example of
the book *Architecting AI-Native Business Applications with Cradle 2*. It is a complete
business application for a vehicle service station, in which people and AI agents work
side by side on one organisation chart: agents draft job cards, chase parts, write to
customers, send reminders and follow up collections, while people keep every decision
that matters.

**User manual:** <https://darshanasamanpura.github.io/garage-desk/> ·
**Built with:** [Cradle 2.0](https://github.com/DarshanaSamanpura/Cradle-2.0) ·
**License:** [Apache-2.0](LICENSE)

> Every company, person, customer, vehicle and email in Garage Desk is made up.

## What it shows

Garage Desk was built as a real product so that every Cradle feature is exercised end to
end, by a project that only follows Cradle's own docs:

- **Tenancy** — each garage is its own company; nobody ever sees another company's data.
- **Groups and restrictions** — column and row restrictions, so each role sees only its
  part (a mechanic never sees cost price).
- **The organisation chart** — service advisors, foremen, mechanics, storekeepers,
  finance and management, with AI agents holding seats beside them.
- **Agents on events and schedules** — work moves between seats through business events.
- **The inbox and approvals** — every approval reaches the right person and escalates
  when ignored; approvals can be given by button or by message.
- **The Screen Assistant** — answers questions about the screen you are on, from the
  help it searches.

## Read first

- [`AGENT.md`](AGENT.md) — the locked BRD: what Garage Desk is, who uses it, every rule.
  Every line of code traces back to it.
- [`docs/manual/`](docs/manual/index.html) — the user manual, one page per role
  (advisor, foreman, mechanic, storekeeper, finance, garage manager, CEO).
- [`docs/decisions/DECISIONS.md`](docs/decisions/DECISIONS.md) — why it is built the way it is.
- [`docs/releases/garagedesk-0.2.0.md`](docs/releases/garagedesk-0.2.0.md) — what is in 0.2.0.
- [`docs/deploy/TRAINING-DEPLOYMENT.md`](docs/deploy/TRAINING-DEPLOYMENT.md) — deploying the
  training environment (the app, the developer course and a mailbox) on one Linux server.

## Run it locally

**You need:** Node 20, `git`, and **Docker running** (the backend tests and per-user mode
use PostgreSQL). Python is not a prerequisite: `make install` installs `uv`, which
downloads Python 3.12 itself. No `make`? See [Without make](#without-make).

```bash
git clone https://github.com/DarshanaSamanpura/garage-desk.git
cd garage-desk

make install          # Windows cmd: install.bat
cp backend/.env.example backend/.env   # then fill it in: LLM keys, HippoDb URL and API key
make check            # Windows cmd: check.bat — allow several minutes
make dev              # backend :8000, frontend :5173 (or start.bat / ./start.sh)
```

Then set up a practice garage. Register in the app, and as that person:

```bash
make authz-grant EMAIL=you@example.com                                  # first administrator
make org-import  EMAIL=you@example.com TEMPLATE=garagedesk_nissan       # the garage's chart
cd backend
.venv/bin/python -m scripts.garage_groups --email you@example.com   # its groups
.venv/bin/python -m scripts.garage_org    --email you@example.com   # its agents
```

On Windows the Python is `.venv\Scripts\python.exe`. A second template,
`garagedesk_mitsubishi`, sets up another garage to see tenancy at work.

Garage Desk's agents remember through **HippoDb**, a hosted memory engine at
`https://hypoapi.luthen.ai`. Set `HIPPODB_URL` and `HIPPODB_API_KEY` in `backend/.env`;
**request an API key by email at [dev@behaviol.com](mailto:dev@behaviol.com)**. The agents also need a model:
set `MODEL` and its provider key (for example `ANTHROPIC_API_KEY`).

## Working on it with Claude Code

Garage Desk is a Cradle project, so Claude Code follows [`CLAUDE.md`](CLAUDE.md): it
reads `AGENT.md` first, proposes the BRD change before any code, and ships both in one
commit. Start Claude Code in this folder and describe what you want to change.

### Without make

The docs name `make` targets. Where `make` is missing, run the command it wraps
from the repository root (`PY` = `backend/.venv/Scripts/python.exe` on Windows,
`backend/.venv/bin/python` elsewhere; the `-m scripts.…` ones run from `backend/`
with `../$PY` — shown here from the root as `cd backend && …`):

| Target | Command |
|---|---|
| `make install` | `install.bat` (Windows cmd) |
| `make init` | `$PY backend/scripts/init.py` |
| `make dev` | `start.bat` / `./start.sh` |
| `make test` | `cd backend && ../$PY -m pytest` |
| `make check` | `check.bat` (Windows cmd) |
| `make audit` | `$PY backend/scripts/audit_hardening.py` |
| `make audit-agent-md` | `$PY backend/scripts/audit_agent_md.py` |
| `make audit-decisions` / `fix-decisions` | `$PY backend/scripts/audit_decisions.py` / `fix_decisions.py` |
| `make register-functions` | `cd backend && ../$PY -m scripts.register_functions` |
| `make authz-grant EMAIL=… [TENANT=…] [GROUP=…] [CAPABILITIES=…]` | `cd backend && ../$PY -m scripts.authz_grant --email … [--tenant …] [--group …] [--capabilities …]` |
| `make org-import EMAIL=… TEMPLATE=…` | `cd backend && ../$PY -m scripts.org_import --email … --template …` |
| `make seed` | `$PY backend/scripts/seed_load.py` |
| `make hq-sync` / `hq-update` / `cr-pull` | `$PY backend/scripts/hq_report.py` / `… --update` / `… --pull-crs` |
| `make docker-up` / `docker-down` | `docker compose up -d --build` / `docker compose down` |


## License

Garage Desk is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
