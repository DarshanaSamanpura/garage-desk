# The practice copy

The manual's screenshots and exercises run against a separate copy of Garage Desk. It has its own
database and its own HippoDb fabric. Its AI is on (since 2026-10-16): chat, agents and their
schedules use the model key in `backend/.env`, so they cost model calls, within each agent's
budget. Emails still go only to Mailpit, and anything external or irreversible waits in a
person's inbox. The manual's screenshots were taken with the AI off.

| Part | Where | Started by |
|---|---|---|
| Backend | http://localhost:8102 (database `garage_desk_manual`, fabric `garagedesk_manual`) | `sh docs/manual/practice/start_backend.sh` |
| Screens | http://localhost:5182 (proxies `/api` to :8102) | `sh docs/manual/practice/start_frontend.sh` |
| Mailbox | http://localhost:8025 (Mailpit container `mailpit`) | already running in Docker |
| Database | container `garagedesk-pg` (`pgvector/pgvector:pg17`, locale C.UTF-8), host port 55433 | already running in Docker |
| HippoDb | :7700; needs the `elasticsearch` container. **Never stop elasticsearch.** | started by the developer |

Run both start scripts in the background (Git Bash). The backend reads `APP_DB_URL` from
`backend/.env` and swaps the database name. It prints no secrets.

**The Screen Assistant** (Decisions 105–111). Each practice company gets one when its chart is
imported, beneath Ruwan, the System Administrator; `garage_agents` gives it its approved memory
instructions. It answers from `docs/help/` (no `KNOWLEDGE_ROOT`: this backend runs from the
repository), which the `document_index` job indexes in `document_sections` in this copy's
database: about 100 sections, each embedded once by `EMBEDDING_MODEL`
(`openai/text-embedding-3-small`, using the OpenAI key) and again only when it changes. The
assistant looks things up with `search_documents` and `read_document` (Decision 112).
Its asks cost model calls, up to `SCREEN_ASSISTANT_CALLS_PER_DAY` a day per company.

**A practice company per learner** (Phase 2, Decision 93). Each learner works in their own
company inside this one copy: "Nissan · ravi", with its own people, chart, agents and data, and
nothing visible to any other company. Learners normally create theirs from the course's sidebar,
**Your practice company**: the course server runs `provision.py` for them
(`docs/manual/course/README.md`). By hand, with the backend on :8102 and Mailpit running:

```sh
cd docs/manual/practice
../../../backend/.venv/Scripts/python.exe provision.py --learner ravi
```

It takes two to three minutes and prints the sign-ins: `<name>.<learner>@nissan.example` with
the password `GarageDesk#2026`, for ceo, kumari, kamal, sunil, nuwan, priya, anoma, dilani,
ruwan and nadeesha. It is safe to run again: each step looks first and does only what is missing.

- **What it does**, all through the product: registers the CEO and makes them the company's
  administrator (`scripts.authz_grant --tenant`), creates the groups, imports the Nissan chart
  (`scripts.org_import`), sets up the agents and the garages (`garage_agents`), invites, verifies
  (through Mailpit), joins and appoints the nine others, adds the receptionist post and Ruwan's
  assistant, then loads `fixture.json` as the person who would do each step. The two inbox items
  an agent would have raised go through the real agent gate (`agent_call.py`). Nothing is written
  to the database directly.
- **The starting data** (`fixture.json`) is the state Lesson 1 starts from: seven customers and
  their cars, three Colombo invoices (COL-00003 overdue, through *Change due date…*), JAF-00001
  credited and refunded, stock, two paid supplier bills, Dinesh's overdue question in Ruwan's
  inbox and an approved follow-up in Dilani's. Dates are relative to the day it is loaded.
  Money is taken by card or bank, so no drawer expects cash, and no day is closed.
- **The labour list** (`fixture.json` → `labour`, loaded by `labour.py`, Decision 97): the seed's
  12 operations with codes and hours, and illustrative rates (Colombo LKR 4,500, Jaffna LKR 4,000
  an hour), set by Dilani. Safe to run again: only what is missing is added.
- **Starting again:** `provision.py --learner ravi --fresh` creates the next company, "Nissan ·
  ravi · 2", with addresses `kumari.ravi.2@nissan.example`. Cradle cannot delete a company or a
  person, so the old one stays, unused. Any learner may do this for themselves.
- **A simulated week** (Decision 103): `week.py --learner ravi` makes "Nissan · ravi · week"
  (addresses `kumari.ravi.week@nissan.example`; `--fresh` makes the next, "· 2") as
  `provision.py` makes a practice company, takes its agents off duty (their subscriptions and
  schedules removed, so the real AI never acts there), and plays one scripted week: people's
  steps through the API, the agents' through the agent gate (`week_agents.py`). It runs only on
  `garage_desk_manual`, plays once per company, and prints `WEEK-RESULT {json}` for the course's
  summary. The course server runs it from lesson 12's **Run a simulated week**; by hand, run it
  with the backend's Python while the practice backend is up. About ten minutes.
- **Proof of isolation:** `python check_isolation.py --learners ravi tara` checks, through the
  API, that neither company can find or open the other's customers or invoices, and that people,
  groups, inbox and agent seats (and their memory fabrics) are each company's own.
- **The manual's stories and screenshots** come from the original shared company, "Nissan"
  (`ceo@nissan.example` and the others, below). They are examples. The exercises and the
  course's Try-its work on a learner's own company.

**The original company:** `<name>@nissan.example`, password `GarageDesk#2026`:

- ceo
- kumari
- kamal
- sunil
- nuwan
- priya
- anoma
- dilani
- ruwan
- nadeesha

The manual's home page lists who holds which position.

**A fresh copy** (only when the developer asks; it wipes the practice data):

1. Drop and recreate `garage_desk_manual` in `garagedesk-pg`.
2. Start the backend; it migrates on start.
3. Run `sh docs/manual/practice/bootstrap.sh`, which registers the CEO, creates the groups,
   imports the Nissan chart, sets up its agents and defines its two garages through
   `garage:define` (Decision 86), invites the first people and loads the labour list
   (`labour.py --email ceo@nissan.example`).

The original company's later data came from one-off scripts that were not kept; a learner's
company comes from `provision.py` instead.

**Screenshots:** `shots_common.py` has `open_as(p, email)`, `shot(pg, name)` and `dialog(pg)`.
Run a script with:

```sh
PYTHONIOENCODING=utf-8 uv run --no-project --with playwright python <script>
```

It saves into `docs/manual/img`.

**The original company's data on 2026-10-13:** the stories from every chapter have run, so the
jobs, invoices and orders shown in the screenshots exist. Colombo's cash-ups for 12 and 13
October are closed.
