# Design System: Garage Desk — data-dense, with agents marked

> Load alongside `_base.md` and `data-dense.md`. This file only overrides; everything
> not named here is `data-dense.md` as written. AGENT.md §8 → Frontend design; Decision 81.

## Why

The reviewed application design (the Design artifact "Garage Desk — application design")
keeps the data-dense dark preset but needs muted text that holds 4.5:1 on every surface,
readable labels on the amber accent, and one look that marks agents everywhere.

## Overrides

```css
--ds-text-muted:  #9BA4AE;   /* preset #7D8590 falls under 4.5:1 on --ds-surface-2 */
--ds-accent-fg:   #1A0F05;   /* white fails contrast on #F97316 (_base.md allows this) */
--ds-error-fg:    #1A0505;   /* likewise on #F85149 */
```

## Additions

```css
--ds-agent:       #2DD4BF;   /* teal — an agent, wherever one appears, with <AgentIcon> */
--ds-agent-dim:   rgba(45, 212, 191, 0.14);
--ds-system:      #B392F0;   /* violet — a system agent */
--ds-system-dim:  rgba(179, 146, 240, 0.16);
```

## Rules

- Amber only for "needs attention" and the primary action; never for agents.
- Body text 14px, never thin; IBM Plex Mono for figures in tables and totals.
- Tokens live in `frontend/src/index.css`; `tailwind.config.js` names them
  (`bg-surface`, `text-muted`, `border-agent`, `rounded-ds`, …) so screens use no arbitrary values.
