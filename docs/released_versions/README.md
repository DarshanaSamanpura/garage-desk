# docs/released_versions/

Archive of full release notes for every **superseded** Cradle version
(`vX.Y.Z.md`). The **current** version's notes live at the project root as
`release_note.md`, not here — a version's file only moves into this
directory once a newer version replaces it. See `CHANGELOG.md` for the
short-summary index across all versions, current and archived.

## Why this exists

Projects built from Cradle are normally instantiated into a fresh git
history of their own (a new Bitbucket repo, `git init` from a snapshot),
so there's no `git remote`/`git merge` path back to this repo. A project
started from `v1.3.2` has no way to `git pull` the `v1.6.0` component
library or the `v1.8.0` SSE transport — it's stuck on whatever Cradle
looked like the day it was cloned, with no upgrade path.

## How to use this to upgrade an existing project

For a minor or major jump, see
[`docs/guides/UPGRADING-CRADLE.md`](../guides/UPGRADING-CRADLE.md) — which
files to copy in, how to figure out which version a project started from,
and a prompt recipe for asking Claude Code to reconcile the gap.

For a **patch-only** jump (`vX.Y.Z` -> `vX.Y.W`, same major.minor), see
[`docs/guides/UPGRADING-CRADLE-PATCH.md`](../guides/UPGRADING-CRADLE-PATCH.md)
instead — a single self-contained script a maintainer generates
(`make cut-patch`) does it mechanically, no reconciliation session needed,
because a patch tag is guaranteed to never touch project-owned content.

## How to cut a new Cradle release (maintainers)

When a new version (e.g. `v1.9.0`) is tagged:

1. Write the new version's descriptive notes into a fresh root
   `release_note.md`, overwriting the previous version's content —
   same style as the files in this directory (what changed, why, and
   anything relevant to a project upgrading through this version).
2. Move the *previous* `release_note.md` content into
   `docs/released_versions/vOLD.md` (e.g. `v1.8.0.md`) before overwriting
   it in step 1 — it's now superseded and belongs in the archive.
3. Add a new entry to `CHANGELOG.md` for the new version, linking to
   `release_note.md`. Update the entry for the version just superseded so
   its link points at its new archived location instead.
4. Bump `cradle_version:` in the template `AGENT.md` front-matter to the
   new tag, so any project cloned from this point forward has its
   starting version stamped automatically.
5. Fold any `[Unreleased]` entries in `CHANGELOG.md` into the new
   version's entry — they're no longer unreleased.
6. **If this release is patch-only** (only the trailing version number
   changed, same major.minor): also run
   `make cut-patch FROM=<previous-tag> TO=<new-tag>` and publish the
   resulting `cradle-patch-<from>-to-<to>.py` alongside the release notes
   — it's what lets an already-started project pick this release up
   mechanically instead of through the full reconciliation guide. The
   command refuses on its own if the diff between the two tags touches
   anything project-owned, which is the check that a "patch" tag actually
   stayed patch-scoped; if it refuses, this wasn't really a patch — use
   the normal minor/major process instead.
