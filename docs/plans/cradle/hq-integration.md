# Cradle Core Development Plan — HQ Integration

**Source:** the 2026-09-14 → 2026-09-15 `/grill-me` planning session (see that conversation for the full reasoning behind each decision below) — **not** `AGENT.md`, which stays `brd_status: pristine` and describes a future downstream agent, not this template's own platform roadmap. This plan tracks *Cradle Core's own* work, the same way a locked agent's `DEVELOPMENT_PLAN.md` would track that agent's — it just isn't sourced from `AGENT.md §5/§11/§12` because those sections aren't about this repo.
**Plan written:** 2026-09-15.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This is a working document, kept in sync with reality as tasks complete.
Commit hashes don't live here — see `git log` and the per-commit status
report per `CLAUDE.md → Development phase → Status reporting`.

Note for `hq_report.py`'s parser: every structured field below (`Goal`,
`Status`, and every sub-task line) is kept to a single physical line —
wrapping one across multiple lines breaks the line-based parser, which
only reads the `**Goal:**`/`**Status:**` markers and `- N.N` sub-task
lines literally, with no multi-line sub-task support. Long lines are
intentional here, not an oversight.

---

## Overview

Four major tasks, in the order each unblocks the next: (1) ship the DT-reporting scaffold so any Cradle project can talk to Luthen HQ, (2) add the CI pipeline that actually runs it and announces Cradle Core's own releases, (3) issue real production credentials and confirm the whole loop works end to end, and (4) a small, standalone correction to a stale line in `luthen-hq`'s `CRADLE-CORE-CONTRACT.md`. Explicitly out of scope: `luthen-analyst`'s side of `ANALYST-CONTRACT.md`, and backfilling `luthen-hq`/`luthen-analyst` with their own `.cradle-core-version`.

---

## Major Task 1: Ship the DT-reporting scaffold

**Goal:** any Cradle project — manually cloned or provisioned through `luthen-hq`'s Branch D auto-provisioning — can report delivery status to Luthen HQ the moment `LUTHEN_HQ_KEY` is set, no per-project setup beyond that.
**Docs affected:** `CLAUDE.md` (new "Reporting delivery status" paragraph, mirroring `luthen-hq`'s own), `STARTER.md` (Daily commands table).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 1.1 🟢 Copy the current canonical `backend/scripts/hq_report.py` (`CLIENT_VERSION = "1.6.0"`, Decision #139's `plan_error` support) from `luthen-hq` into `cradle-core` at the same path.
- 1.2 🟢 Add an `hq-sync` target to `Makefile`, matching `DT-ONBOARDING.md`'s documented shape (`$(PY) backend/scripts/hq_report.py`).
- 1.3 🟢 Add `LUTHEN_HQ_URL` / `LUTHEN_HQ_KEY` to `backend/.env.example` (commented, no real values — the gitignored real `.env` is untouched).
- 1.4 🟢 Add the "Reporting delivery status to Luthen HQ" paragraph to `CLAUDE.md`'s Development-phase workflow section, adapted from `luthen-hq/CLAUDE.md`'s own copy.
- 1.5 🟢 Note the new `make hq-sync` target and `--dry-run` check in `STARTER.md`'s Daily commands table.

### Done when
`python backend/scripts/hq_report.py --dry-run`, run from a checkout with this very `DEVELOPMENT_PLAN.md` present, parses it cleanly and prints a valid payload preview — with no `LUTHEN_HQ_KEY` set, it still exits 0 with a clean-skip notice per `DT-CONTRACT.md §6`.

---

## Major Task 2: Version-announce + DT-sync CI pipeline

**Goal:** Cradle Core's own releases announce themselves to Luthen HQ on merge to `main`, and every push reports delivery status — with the announce step safe to inherit verbatim on every downstream fork.
**Docs affected:** none beyond inline script comments (the wire contract itself is `luthen-hq/docs/CRADLE-CORE-CONTRACT.md`, corrected in Major Task 4).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 Write `backend/scripts/announce_to_hq.py` — HMAC-SHA256 signed `POST /api/cradle-core/version` per `CRADLE-CORE-CONTRACT.md §3`'s reference implementation, reading the version via the same `cradle_version:` front-matter regex `seed_repo.py` already uses on `AGENT.md`, not a new file.
- 2.2 🟢 Give the script the same failure posture as `hq_report.py`: missing `CRADLE_CORE_HQ_KEY_ID`/`CRADLE_CORE_HQ_KEY_SECRET` → clean skip, exit 0, one-line notice, never a hard failure — what makes it safe for the same pipeline file to be copied into every fork Branch D provisions.
- 2.3 🟢 Add `bitbucket-pipelines.yml` at the repo root: a step on every push running `hq_report.py --strict`, and a step gated on merge to `main` running `announce_to_hq.py`.
- 2.4 🟢 Document the four CI variable names the pipeline expects (`LUTHEN_HQ_URL`, `LUTHEN_HQ_KEY`, `CRADLE_CORE_HQ_KEY_ID`, `CRADLE_CORE_HQ_KEY_SECRET`) in a comment at the top of the pipeline file, so a fork maintainer immediately sees what's optional.

### Done when
`bitbucket-pipelines.yml` is valid Bitbucket Pipelines syntax, and `python backend/scripts/announce_to_hq.py` run locally with no `CRADLE_CORE_HQ_KEY_*` env vars set exits 0 with a clean-skip message — verifiable without needing real secrets yet.

---

## Major Task 3: Issue production credentials and confirm the live loop

**Goal:** Cradle Core is a real, tracked Luthen HQ project, and its CI can actually reach both endpoints in production.
**Docs affected:** none (operational task — see Notes/risks for where to record the outcome).
**Status:** 🔴 todo
**Estimated commits:** 0–1 (a short "## Ops" note in `CLAUDE.md` recording where the keys are stored, mirroring `luthen-hq/CLAUDE.md`'s own `## SDK` post-install note — no functional code changes)

### Sub-tasks
- 3.1 🔴 A Luthen HQ admin creates a "Cradle Core" project entry (Admin → Teams) and issues its per-project bearer key (Admin → Project tracking → Delivery sync → Issue key).
- 3.2 🔴 A Luthen HQ super_admin issues the `system_name: "cradle_core"` HMAC key via `POST /api/admin/system-keys`.
- 3.3 🔴 Enable Bitbucket Pipelines on `aldi-workspace/cradle` if not already on, and set all four variables from Major Task 2.4 as secured repo variables.
- 3.4 🔴 Push/merge once and confirm both pipeline steps actually ran and succeeded.

### Done when
Luthen HQ's Admin → System → "Cradle Core releases" panel shows a real announced version, and Cradle Core appears as a project with a fresh delivery-sync log entry — both from production, both from the automated pipeline, not the manual admin fallback.

---

## Major Task 4: Correct the stale version-source line in `CRADLE-CORE-CONTRACT.md`

**Goal:** the wire contract's own description of where Cradle Core's version comes from matches what `announce_to_hq.py` actually reads.
**Repo:** `luthen-hq` — the only task in this plan outside `cradle-core`.
**Docs affected:** `luthen-hq/docs/CRADLE-CORE-CONTRACT.md §4`.
**Status:** 🟢 done
**Estimated commits:** 1 (in `luthen-hq`, separate from the other three)

### Sub-tasks
- 4.1 🟢 Replace §4's "read from a version file committed in the Cradle Core repo itself" with the real mechanism: `cradle_version:` in `AGENT.md`'s front-matter, bumped per the release-cutting checklist in `cradle-core/docs/released_versions/README.md`.
- 4.2 🟢 Cross-reference `seed_repo.py`'s existing inline docstring correction (it already independently identified this same drift) so both places agree explicitly instead of two separate ad-hoc fixes.

### Done when
No doc in either repo still describes a "VERSION file" for Cradle Core's own version; `CRADLE-CORE-CONTRACT.md §4` and `seed_repo.py`'s docstring say the same thing.

---

## Notes / risks

- **Sequencing is flexible** (explicitly no strong preference from grilling) — Tasks 1 and 2 don't depend on each other's completion, only on both landing before Task 3's live credentials are wired. Task 4 can happen anytime, independently.
- **Task 3 targets production directly**, not QA — a deliberate choice made during grilling, despite this workspace's usual QA-only testing habit, because the credentials and CI wiring are inherently tied to one real deployment.
- **Branch D (`luthen-hq`'s auto-provisioning) is given infrastructure, not something this plan builds or modifies** — `seed_repo.py` already stamps `.cradle-core-version` and `job.py` already wires `LUTHEN_HQ_KEY` as a repo variable for any project provisioned through HQ's intake flow. Major Task 1 is what makes that already-wired key do something.
- **`hq_report.py` is a copied-not-installed script** (Decision #78/D3, `DT-CONTRACT.md`) — expect it to drift from `luthen-hq`'s canonical copy over time; `--update` fetches the current one when Luthen HQ's response carries a version warning.
- **Parser formatting constraint** (discovered running Major Task 1's own dry-run check): keep every field and sub-task in this file to one physical line. A wrapped line silently corrupts adjacent fields under `hq_report.py`'s line-based parser rather than raising `plan_error` — verify with `--dry-run` after any edit to this file, not just a clean exit code.

## Out of scope for this phase

- `luthen-analyst`'s side of `ANALYST-CONTRACT.md` (intake report, CR mirror, client-status pull) — a separate, larger piece of work, explicitly excluded during grilling.
- Backfilling `luthen-hq` and `luthen-analyst` with their own `.cradle-core-version` files — determining which template version each is actually on is its own small investigation, deferred to a future session.
- General CI (test/lint/audit on every push) for `cradle-core` — Major Task 2's pipeline is deliberately scoped to the two HQ-integration steps only.
