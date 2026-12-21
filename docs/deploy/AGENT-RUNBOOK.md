# Runbook: deploying the Garage Desk training environment (for an AI agent)

You are an AI agent asked to deploy, check, update or reset the Garage Desk training environment
on a Linux server. This runbook is your whole procedure. The background, written for people, is
[`TRAINING-DEPLOYMENT.md`](TRAINING-DEPLOYMENT.md); read it if a step here is unclear, but follow
this file.

## Rules: never break these

1. **Never print, log, echo, paste or commit a secret.** Secrets are every value in
   `deploy/training.env` for the keys `POSTGRES_PASSWORD`, `JWT_SECRET`, `HIPPODB_API_KEY`,
   `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and `COURSE_ADMIN_PIN`.
   - Never `cat` that file.
   - To check a value is set, test it without showing it, e.g.
     `grep -c '^ANTHROPIC_API_KEY=.\+' deploy/training.env`.
   - Never pass a secret on a command line you show to anyone.
2. **Never invent a secret the person must give you.** You may generate `POSTGRES_PASSWORD` and
   `JWT_SECRET` yourself. The HippoDb, Anthropic and OpenAI keys, and the course admin email and
   PIN, come from the person. If any is missing, stop and ask.
3. **Never run `docker compose ... down -v`, `docker volume rm`, `docker system prune`, or
   delete `/backups/*.dump`** unless the person has asked, in this conversation, for a reset that
   destroys data, and you have told them exactly what will be lost.
4. **Never touch containers, volumes or networks that are not this project's**
   (`garagedesk-training-*`). Other things may run on this server.
5. **Never point `SMTP_HOST` anywhere but `mailpit`,** and never load real people's data. This
   environment is made up by design.
6. **Never edit files from the release** (code, compose file, Caddyfile, Dockerfiles). Your only
   writable file is `deploy/training.env`. If the release seems wrong, stop and report.
7. **Never disable a check to get past it.** That means lowering `COMPUTE_AT_CAP` protection,
   raising `SCREEN_ASSISTANT_CALLS_PER_DAY`, skipping the checksum, or using `curl -k` against
   the public names. Report the failure instead.
8. **Stop at every stop condition below.** Report what you saw, the command, and its output with
   secrets removed. Don't improvise a workaround.

Throughout, `dc` means:

```sh
docker compose -f docker-compose.training.yml --env-file deploy/training.env
```

Define it in each shell (`alias dc='docker compose -f docker-compose.training.yml --env-file deploy/training.env'`)
and run every command from the install directory.

## Inputs to collect before starting

Ask the person for anything missing. Don't guess.

| Input | Example | Notes |
|---|---|---|
| Release archive and its `.sha256` | `garagedesk-1.2.0.tar.gz` | Path on the server |
| Install directory | `/opt/garagedesk-training` | Default if not given |
| `APP_DOMAIN`, `COURSE_DOMAIN`, `MAIL_DOMAIN` | `garagedesk.training.example.com` | DNS already pointing at this server |
| HippoDb API key | — | Secret |
| Anthropic API key, OpenAI API key | — | Secret; new keys with spend limits. Ask them to confirm the limits are set |
| Course admin email and PIN | — | PIN is secret |

## Procedure A: first install

**A1. Preflight.** Run each command and check its result:

```sh
uname -m                                  # x86_64
docker version --format '{{.Server.Version}}'   # 24 or later
docker compose version                    # v2.x
free -g | awk '/Mem:/{print $2}'          # 7 or more (GB)
df -BG --output=avail / | tail -1         # 40G or more free
sudo ss -ltnp '( sport = :80 or sport = :443 )'   # nothing listening
```

A1b. For each of the three names, `getent hosts <name>` must return this server's public
address. Compare with `curl -s https://api.ipify.org`.

**Stop if:** Docker is missing or older than 24; less than 7 GB of RAM; ports 80 or 443 are in
use; any name doesn't resolve to this server. Report which.

**A2. Verify and unpack.**

```sh
cd <dir holding the archive>
sha256sum -c garagedesk-<version>.tar.gz.sha256        # must print: OK
sudo mkdir -p <install dir>
sudo tar -xzf garagedesk-<version>.tar.gz -C <install dir> --strip-components=1
cd <install dir>
test -f docker-compose.training.yml && test -f deploy/training.env.example && test -d docs/help && echo ok
```

**Stop if:** the checksum fails, or the last line doesn't print `ok`.

**A3. Write the settings.**

```sh
cp deploy/training.env.example deploy/training.env
chmod 600 deploy/training.env
```

Then edit `deploy/training.env` with a file-editing tool, never `echo` into it with secrets on
the command line:
- Set the three names (no `https://`).
- Set `POSTGRES_PASSWORD` and `JWT_SECRET` to fresh output of
  `python3 -c "import secrets; print(secrets.token_hex(32))"`. Write each into the file directly
  without displaying it, e.g. with a short script that reads the generated value and replaces
  the line.
- Set the keys and the course admin email and PIN from the person's input.
- Change nothing else.

Check, without showing values:

```sh
grep -nE '=<|=$' deploy/training.env       # must print nothing
```

**Stop if:** anything prints: a placeholder or an empty value remains.

**A4. Build and start.**

```sh
dc up -d --build
```

Allow up to 15 minutes. Then wait for health, checking every 15 s for up to 5 minutes:

```sh
dc ps --format '{{.Service}} {{.Status}}'
```

Done when all 8 services (`caddy frontend backend course mailpit postgres backup redis`) show
`Up`, and `backend`, `postgres` and `redis` show `(healthy)`.

**Stop if:** the build fails, or a service is `Restarting`/`Exited` after 5 minutes. Report
`dc logs --tail=100 <service>`, with secrets removed.

**A5. Check.** Run Procedure C. If every check passes, report success to the person with the
three addresses. Learners need only `https://COURSE_DOMAIN`.

## Procedure B: update to a new release

1. Take a backup and confirm it exists:
   ```sh
   dc exec backup sh -c 'pg_dump --format=custom --file=/backups/before-update-$(date -u +%Y%m%d%H%M).dump && ls -l /backups | tail -3'
   ```
   **Stop if** it fails.
2. Verify the new archive's checksum (A2), then unpack it over the install directory with the
   same `tar` command. `deploy/training.env` is not in the archive, so it is kept.
3. Compare settings: `diff <(grep -oE '^[A-Z_]+=' deploy/training.env.example | sort) <(grep -oE '^[A-Z_]+=' deploy/training.env | sort)`.
   - A key only in the example is new: add it with the example's value, unless it is a `<…>`
     placeholder. **Stop and ask** the person for any new placeholder.
   - Read the release note for anything else the update asks for.
4. Run `dc up -d --build`, then wait for health as in A4.
5. Run Procedure C.

**Stop if:** the backend doesn't become healthy. Report its logs. Don't roll back by yourself:
the database may already be migrated. Tell the person that the backup from step 1 exists, and
its name.

## Procedure C: checks

Run all of them and report each as pass or fail.

```sh
# C1. All services up, three healthy
dc ps --format '{{.Service}} {{.Status}}'

# C2. Public sites, with real certificates (no -k)
for u in "https://$APP" "https://$APP/api/health/ready" "https://$COURSE/course/" "https://$COURSE/api/course/ping" "https://$MAIL/"; do
  curl -s -o /dev/null -w "%{http_code} $u\n" "$u"; done
#   expect 200 for every line. Set APP, COURSE, MAIL to the three names first.

# C3. The course reports the public addresses
curl -s "https://$COURSE/api/course/ping"
#   expect {"ok": true, "practice_url": "https://<APP>", "mailbox_url": "https://<MAIL>"}

# C4. HippoDb accepts the key (prints only a status code)
dc exec backend sh -c 'curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $HIPPODB_API_KEY" "$HIPPODB_URL/health"'
#   expect 200

# C5. The Team progress list is not open
curl -s -o /dev/null -w "%{http_code}\n" "https://$COURSE/api/course/team"
#   expect 404 (there is no open read of everyone's progress)
```

**C6. A practice company end to end.** Only on a first install, or if the person asks; it costs
a few dollars of model calls.

```sh
B="https://$COURSE/api/course"
curl -s -X PUT "$B/progress" -H 'content-type: application/json' \
  -d '{"email":"smoke@example.com","name":"Smoke test","done":[],"started":true}'
curl -s -X POST "$B/practice" -H 'content-type: application/json' -d '{"email":"smoke@example.com","fresh":false}'
# Then every 15 s, up to 10 minutes, until "state" is "ready" or "failed":
curl -s "$B/practice?email=smoke@example.com"
# Expect "ready". Then the mailbox holds the company's emails:
curl -s "https://$MAIL/api/v1/messages?limit=1" | python3 -c "import json,sys; print(json.load(sys.stdin)['total'])"
#   expect 20 or more
```

**C7. Clean up after C6:** `curl -s -X POST "$B/reset" -H 'content-type: application/json' -d '{"email":"smoke@example.com"}'`.
The made-up company stays; that's expected.

**Stop if** any check fails, and report it. Common causes:

| Fails | Look at | Likely cause |
|---|---|---|
| C2 certificate errors | `dc logs caddy` | DNS or port 80. Report; don't retry in a loop (certificate authorities rate-limit) |
| C4 `401` | — | Wrong HippoDb key. Ask the person |
| C6 `failed` | the `error` field; `dc logs --tail=200 course` | Report the error line |

## Procedure D: routine operations

- **Status:** `dc ps`; recent errors: `dc logs --since 1h backend | grep -E 'ERROR|Traceback' | tail -50`.
- **Restart one service:** `dc restart <service>`. After a settings change:
  `dc up -d backend course`.
- **List backups:** `dc exec backup ls -l /backups`.
- **Restore a backup.** Only when the person asks, naming the file:
  ```sh
  dc stop backend course
  dc exec backup pg_restore --clean --if-exists --no-owner -d garage_desk_manual /backups/<file>.dump
  dc start backend course
  ```
  Then run C1–C3.

## Procedure E: reset for a new cohort (destroys data)

Only when the person asks for it in this conversation. First tell them, and get a yes, that it
deletes every practice company, all course progress, the backups and the mailbox.

1. Save the agents' fabric names for the HippoDb clean-up:
   ```sh
   dc exec postgres psql -U garagedesk -d garage_desk_manual -tAc \
     "SELECT fabric_name FROM positions WHERE fabric_name IS NOT NULL" > fabrics-to-delete.txt
   wc -l fabrics-to-delete.txt
   ```
2. `dc down -v`, then `dc up -d`, then wait for health (A4) and run C1–C5.
3. Give the person `fabrics-to-delete.txt`, and tell them to ask the HippoDb provider to delete
   those fabrics and every fabric starting `<FABRIC_NAME>_user_`. You can't delete fabrics
   yourself.

## What to report at the end

- Which procedure you ran, and the release version (from the archive name).
- Each check's result, pass or fail.
- Anything you stopped on, with the command and its output, secrets removed.
- The three addresses.
- Never any secret, and never the contents of `deploy/training.env`.
