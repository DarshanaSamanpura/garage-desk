# Deploying the Garage Desk training environment

For the DevOps team. An AI agent doing the same job follows [`AGENT-RUNBOOK.md`](AGENT-RUNBOOK.md),
which has the same steps as exact commands and checks.

## What you are deploying

A training environment: developers learn Garage Desk from a guided course, each in a practice
company of their own. **Every person, customer, car and email in it is made up.** It is not
Garage Desk's production stack (`docker-compose.yml`), and it never holds real data.

One Linux server runs everything with Docker Compose (`docker-compose.training.yml`):

| Service | What it is | Reached at |
|---|---|---|
| `caddy` | HTTPS for the three names below; certificates obtained and renewed automatically | ports 80, 443 |
| `frontend` | Garage Desk's screens (nginx); passes `/api` to the backend | `https://APP_DOMAIN` |
| `backend` | Garage Desk's API and its agents | through the frontend |
| `course` | The developer course and the user manual; creates each learner's practice company | `https://COURSE_DOMAIN` |
| `mailpit` | Catches every email the practice copy sends; none reaches a real address | `https://MAIL_DOMAIN` |
| `postgres` | PostgreSQL 17 with pgvector: the practice copy's database | inside only |
| `backup` | A copy of the database every 24 hours, the last 14 kept | inside only |
| `redis` | The event bus between the backend's workers | inside only |

Outside the server:

- **HippoDb**, hosted (`https://hypoapi.luthen.ai`): the agents' memory.
- **Anthropic**: the models the agents run on.
- **OpenAI**: embeddings only, for the Screen Assistant's search of the help.

Only Caddy publishes ports. The database, Redis and Mailpit's SMTP port stay inside.

## Before you start

**A server.**
- Linux, x86-64, with Docker Engine 24 or later and the Compose plugin (`docker compose version`).
- Size: 4 vCPU, 8 GB RAM and 60 GB disk is a sound start for about 20 learners. Building the
  images needs most of that memory once, and every running practice company adds agents' work to
  the backend.
- Inbound 80 and 443 open to the internet. Port 80 is needed for certificates and redirects.
- Outbound HTTPS open to the internet: Docker Hub and GitHub's registry for the builds, plus
  `hypoapi.luthen.ai`, `api.anthropic.com` and `api.openai.com`.

**Three DNS names**, each an A (and AAAA, if the server has IPv6) record pointing at the server.
For example: `garagedesk.training.example.com`, `course.training.example.com` and
`mail.training.example.com`. Create them before the first start: Caddy asks for certificates as
soon as it starts.

**Keys and secrets**, each kept out of tickets and chat:

| What | From whom | Notes |
|---|---|---|
| HippoDb API key | the HippoDb provider (Luthen) | One for this deployment only |
| Anthropic API key | your Anthropic console | **A new key for this deployment**, in a workspace with a monthly spend limit |
| OpenAI API key | your OpenAI console | **A new key**, in a project with a monthly budget; embeddings cost very little |
| Course admin email and PIN | the training lead | Who may see everyone's progress |

**The release archive**: `garagedesk-<version>.tar.gz` (or `.zip`) with its `.sha256`. Check
it before unpacking:

```sh
sha256sum -c garagedesk-<version>.tar.gz.sha256
```

## Install

1. **Unpack** the archive into the directory it will run from, for example
   `/opt/garagedesk-training`:

   ```sh
   sudo mkdir -p /opt/garagedesk-training
   sudo tar -xzf garagedesk-<version>.tar.gz -C /opt/garagedesk-training --strip-components=1
   cd /opt/garagedesk-training
   ```

2. **Write the settings.**

   ```sh
   cp deploy/training.env.example deploy/training.env
   chmod 600 deploy/training.env
   ```

   Fill in every `<…>` in `deploy/training.env`:
   - **The three names** (`APP_DOMAIN`, `COURSE_DOMAIN`, `MAIL_DOMAIN`): the DNS names from above,
     without `https://`.
   - **`POSTGRES_PASSWORD` and `JWT_SECRET`**: make each one with
     `python3 -c "import secrets; print(secrets.token_hex(32))"`. Use letters and digits only;
     the password goes into a URL.
   - **The keys**: HippoDb, Anthropic and OpenAI.
   - **`COURSE_ADMIN_EMAIL` and `COURSE_ADMIN_PIN`**: from the training lead.

   Leave the rest as it is. The Garage Desk settings come from its specification (`AGENT.md`),
   and the spending settings are explained under "Costs" below. Never commit this file. It is
   git-ignored, and it is the only place the secrets live.

3. **Build and start.**

   ```sh
   docker compose -f docker-compose.training.yml --env-file deploy/training.env up -d --build
   ```

   The first build takes 5–10 minutes. The backend creates its database tables on its first
   start; nothing needs running by hand.

## Check it works

All of these should pass before you hand the addresses to the training lead.

1. **Every service is up.** Run
   `docker compose -f docker-compose.training.yml --env-file deploy/training.env ps`. Every
   service should show `Up`, and `backend`, `postgres` and `redis` should show `(healthy)`.
2. **The three sites answer over HTTPS** with a valid certificate:
   - `https://APP_DOMAIN`: Garage Desk's sign-in page.
   - `https://COURSE_DOMAIN`: the course, which asks for a name and an email.
   - `https://MAIL_DOMAIN`: Mailpit's mailbox.
3. **HippoDb accepts the key.** This should print `200`:

   ```sh
   docker compose -f docker-compose.training.yml --env-file deploy/training.env exec backend \
     sh -c 'curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $HIPPODB_API_KEY" "$HIPPODB_URL/health"'
   ```

   A `401` means the key is wrong or missing.
4. **A practice company can be made.**
   1. In the course, sign in with any name and an email such as `smoke@example.com`.
   2. Choose **Create my company** under **Your practice company** in the sidebar. It takes two to three minutes.
   3. The mailbox should then hold about 30 emails, among them "Confirm your email for Garage Desk".
5. **The Screen Assistant answers from the help.**
   1. Sign in to Garage Desk as that company's CEO. The course shows the address; the password
      is in the course's "Try it" boxes.
   2. Open the Assistant panel and ask "How do I add a new customer?". The answer should come
      from the help ("Finding or adding a customer").
6. **The admin can see everyone.** In the course, sign in with `COURSE_ADMIN_EMAIL`. **Team
   progress** and **Download progress (CSV)** appear in the sidebar, and both ask for the PIN.
7. **Tidy up.** In the course, as `smoke@example.com`, choose **Reset progress**. The test
   company stays in the practice copy; that's harmless, since it is all made up.

Then send the training lead the course address. Learners need only that: the course links them
to Garage Desk and the mailbox.

## Running it

Every command below runs from the install directory. For short, `dc` means
`docker compose -f docker-compose.training.yml --env-file deploy/training.env`.

**Logs.**
- One service: `dc logs -f --tail=200 backend` (or `course`, `caddy`).
- Docker keeps at most 5 × 20 MB per container and rotates it itself.
- `"building its agent timed out"` in the backend log means an agent's memory took more than
  `SDK_INIT_TIMEOUT_S` to set up. That agent skipped one piece of work; it is fine if rare. If
  it is frequent, raise the setting and restart the backend.

**Restart one service.** `dc restart backend`. After changing `deploy/training.env`, recreate
it instead: `dc up -d backend course`.

**Stop and start.**
- `dc stop` and `dc start`.
- Everything restarts by itself after a reboot (`restart: unless-stopped`), once Docker starts
  at boot (`sudo systemctl enable docker`).

**Backups.**
- The `backup` service writes `garage_desk_manual-<UTC time>.dump` into the `backups` volume
  once a day and keeps 14 days. List them with `dc exec backup ls -l /backups`.
- To keep one off the server, copy it out:
  `dc cp backup:/backups/<file>.dump ./`.
- The course's progress (`course-data` volume) is a small SQLite file. Copy it out the same way:
  `dc cp course:/app/docs/manual/course/server/data/progress.db ./`.
- What is not backed up here: the agents' memory, which lives in hosted HippoDb (its provider's
  backups), and the mailbox, which holds only made-up mail.

**Restore the database** from a backup:

```sh
dc stop backend course
dc exec backup pg_restore --clean --if-exists --no-owner -d garage_desk_manual /backups/<file>.dump
dc start backend course
```

**Update to a new release.**
1. Take a backup first: `dc exec backup sh -c 'pg_dump --format=custom --file=/backups/before-update.dump'`.
2. Check the new archive's checksum and unpack it **over** the install directory. Your
   `deploy/training.env` is not in the archive, so it is kept.
3. Read the release note for any new settings and add them to `deploy/training.env`.
4. Run `dc up -d --build`. The backend applies any database changes when it starts.
5. Run the checks above.

Keep the directory name the same. Compose names the volumes after the project
(`garagedesk-training`), so the data carries over.

**Start everything from zero**, for a new cohort:
1. Note the memory fabrics to delete in HippoDb (see "Memory" under Costs) **before** wiping the
   database.
2. Run `dc down -v`. This deletes the database, backups, course progress and mailbox.
3. Run `dc up -d`.

A single learner can start again by themselves: the course's **Start a new company**.

## Costs and limits

The site is open to anyone who has the addresses, so anyone can create practice companies, and
each one runs AI agents. What keeps spending bounded:

- **Each agent stops at its daily budget** (`COMPUTE_AT_CAP=stop`) and starts again the next
  day, in `BUSINESS_TIMEZONE`.
- **The Screen Assistant answers at most 200 asks per company a day**
  (`SCREEN_ASSISTANT_CALLS_PER_DAY`).
- **Agents sleep when their learner is away.** When a learner's course page hasn't been seen
  for 30 minutes, the course stops that company's agents, and starts them again when the
  learner comes back.
- **The providers' spend limits** on the new keys are the backstop. Set them; nothing else
  caps the total across companies.

Expect a practice company to cost a few dollars to create, then a learner's activity, mostly
the agents' turns on the events they cause. Watch the providers' usage pages for the first
week and set the limits from what you see.

**Memory.** Every practice company creates memory fabrics in hosted HippoDb: one per agent
(`seat_<id>`) and one per person (`<FABRIC_NAME>_user_<id>`). They stay when the database is
wiped. Before a reset, list them:

```sh
dc exec postgres psql -U garagedesk -d garage_desk_manual -tAc \
  "SELECT fabric_name FROM positions WHERE fabric_name IS NOT NULL"
```

Then ask the HippoDb provider to delete those fabrics, plus every fabric starting
`<FABRIC_NAME>_user_`.

## Security: what an open site means here

There is no login in front of the sites (the training lead's choice). Know what that allows:

- **The course has no passwords.** A name and an email keep a learner's place. Anyone who knows
  someone's email can open the course as them and reset their progress. Only everyone's progress
  is protected, by the admin email and PIN.
- **Every practice account shares one password, shown in the course.** Anyone can sign in to any
  learner's practice company, as any of its made-up staff. That includes the company
  administrator, who holds every capability in their company (Garage Desk Decision 72).
- **The mailbox is public.** Anyone can read every practice email. They are all made up.
- **Anyone can register an account** on Garage Desk. A new account belongs to no company and can
  do nothing until a company's administrator invites it.
- **There is no rate limit** at Caddy, so the provider spend limits matter.

Keep it that way only while every record stays made up. **Never** load real customers, real
staff or real email addresses into this environment, and never point `SMTP_HOST` at a real mail
service. If the site must be closed later, put a login in front of all three names at Caddy
(`basic_auth`, or your SSO proxy); nothing inside needs to change.

## Troubleshooting

| What you see | Likely cause | What to do |
|---|---|---|
| Browser certificate warning; Caddy logs `obtaining certificate` errors | DNS not pointing at the server yet, or port 80 blocked | Fix DNS or firewall; Caddy retries by itself |
| `backend` never becomes healthy | Database password changed after the first start, or a key missing | `dc logs backend`; the password lives in the database from the first start, so put the original back, or `dc down -v` on a fresh install |
| Practice company fails: `docs/help does not exist` | The install is missing `docs/help` | Unpack the full archive again |
| Practice company fails another way | Read the last line the course panel shows; full output is in `dc logs course` | **Try again** in the panel finishes the company already started |
| HippoDb check prints `401` | Wrong or missing `HIPPODB_API_KEY` | Fix it, then `dc up -d backend course` |
| Agents do nothing; their log says the organization is stopped | The away monitor: the learner left the course | Expected; they restart when the learner returns |
| An agent says it is over budget | Its daily cap (`COMPUTE_AT_CAP=stop`) | Expected; it resumes the next day |
| No emails in the mailbox | `mailpit` down | `dc ps`, `dc restart mailpit` |

## Files

| File | What it is |
|---|---|
| `docker-compose.training.yml` | The stack |
| `deploy/training.env.example` | Every setting, with notes; copied to `deploy/training.env` |
| `deploy/Caddyfile.training` | The three sites |
| `deploy/course.Dockerfile` | The course's image |
| `docs/manual/course/README.md` | How the course and its practice companies work |
