# Garage Desk developer course

A guided course for developers new to Garage Desk. It has 13 lessons and 80 steps, with
multiple-choice checks: a wrong answer explains itself and the learner tries again. The sidebar
tracks progress. Finished steps can be revisited; steps not reached yet stay locked.

## Run it

From the repo root (standard-library Python, nothing to install):

```sh
python docs/manual/course/server/course_server.py
```

Open http://localhost:8091/course/. Each learner gives a name and an email, then creates their
practice company from the sidebar (below). Progress is then kept on
the course server, so they can stop and continue in any browser. The server also serves the manual
(http://localhost:8091/), so the course's manual links work. **Team progress** in the sidebar shows
the admin (below) where everyone is.

- **On a server for a whole team,** use the training deployment (`docs/deploy/TRAINING-DEPLOYMENT.md`).
- **For a team on one shared machine,** run it with `--host 0.0.0.0` and share
  `http://<machine>:8091/course/`.
- **No password for learners.** The name and email only keep each person's place: anyone who can
  reach the server can open the course as anyone. Keep it on localhost or a trusted network, or
  treat it as public, as the training deployment does (`docs/deploy/TRAINING-DEPLOYMENT.md`).
- **Where progress is stored:** `server/data/progress.db` (SQLite, git-ignored). Back it up to keep
  a team's progress, and delete it to start everyone from zero. The database belongs to the course
  only; it is not Garage Desk's database or an agent's memory.
- **Everyone's progress — the admin only:** when the person signed in has the admin email,
  **Team progress** and **Download progress (CSV)** appear in the sidebar. Both ask for a PIN; the
  CSV saves `email, name, progress` for every learner. The email and PIN live in
  `server/data/admin.json` (`{"email": "...", "pin": "..."}`), which is git-ignored, so the PIN never
  reaches the repo; a deployment sets `COURSE_ADMIN_EMAIL` and `COURSE_ADMIN_PIN` instead. Without
  either, nobody sees everyone's progress.
- **Without the server,** for example when the manual is opened from any other static web server,
  the course still works. Progress is then kept in that browser only, and the sidebar says so.

The exercises need the practice copy (`docs/manual/practice/README.md`): screens on :5182, the
backend on :8102 and Mailpit on :8025.

## Each learner's practice company

With the course server, the sidebar's **Your practice company** lets a learner create a company of
their own in the practice copy, and later **Start a new company** in its place (it asks first). The
server runs `docs/manual/practice/provision.py` for them with the backend's Python
(`backend/.venv`; `--practice-python` and `--practice-api` change it), one company at a time; the
panel shows the queue and the progress, and takes two to three minutes. Any learner may do this for
themselves, with no PIN (Phase 2's open question 3).

- **The learner's slug** comes from their email (`ravi.perera@…` → `ravi-perera`), unique among the
  course's learners, so two learners never share a company. A learner's first company is always a
  new one, even if someone used that slug with `provision.py` by hand.
- **Their sign-ins** are `<name>.<slug>@nissan.example` (`<name>.<slug>.N@` from the second
  company). Once the company is ready, every practice address in a step (`kumari@nissan.example`)
  is shown as theirs. Without the server, or before they have a company, the course shows the
  shared company's addresses.
- **Team progress** shows each learner's company and its state.
- **A failed attempt** shows its last line in the panel, with **Try again**, which finishes the
  company already started. A course server restarted mid-way marks it failed, for the same reason.
- **Resetting the course progress** and **starting a new company** are separate: neither changes
  the other.

## Content

- `lessons.js` holds Lesson 1 and the list of lessons. Its header documents the shape of a step.
- `lessons/l2.js` … `lessons/l14.js` hold one lesson each. A lesson's file and id never change, so saved progress never shifts; its place and number are set in `lessons.js`. Lesson 12, "A week with the agents", is `l14.js` (Decision 103); Lesson 13 (How it works, `l12.js`) pairs with the manual's Part 7, and Lesson 14 (Architecture, `l13.js`) with Part 8.

Every fact comes from the manual or from code that was read and checked; Under the hood boxes name
only real paths. After editing content, run the structure check:

```sh
node docs/manual/course/check_course.js .
```

It checks that each question has exactly one right answer, that every option has an explanation,
that every manual link points to an anchor that exists, and that every code path exists.
