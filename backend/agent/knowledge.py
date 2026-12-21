"""The documents each kind of seat knows, loaded section by section into its memory.

DERIVED FROM AGENT.md §3 (Screen Assistant), CRADLE-DECISIONS.md #103 and Decision 109.
The Screen Assistant answers from Garage Desk's help text, ``docs/help/``: Markdown written
for it, one file per area, each section standing alone. The manual (``docs/manual/``) is
HTML for people and is not loaded. Paths are relative to ``KNOWLEDGE_ROOT``, the repository
by default; a container that copies only ``backend/`` mounts ``docs/help`` and sets it.
"""

KNOWLEDGE: dict[str, list[str]] = {"screen_assistant": ["docs/help"]}
