# Major Task 6 — frontend conformance checklist (C1–C15)

The checklist from `docs/guides/FRONTEND-CONFORMANCE.md` §4, ticked for every Garage Desk screen
(DEVELOPMENT_PLAN.md 6.6). There is no pull request in this project, so it lives here, beside the
code it covers. `make audit` Task 10 (rules F1–F11) passes with one reviewed opt-out (below).

Tests named are in `frontend/tests/garage/`; every one runs against a fake server, not the live
backend. The live check of Major Task 6's "Done when" is still to come.

## Every screen

- [x] **C1 — A refused write keeps its dialog open with the person's input, and shows `<Refusal>`.**
  Every form is a `FormDialog`, `GroupDialog`, `PositionDialog`, `RestrictionDialog`,
  `GrantDialog`, `AddMemberDialog`, `AppointDialog`, `CorrectDialog` or `ConfirmDialog`: the caller
  closes it only on success, and each renders `<Refusal>` inside. Writes without a dialog
  (reserve, check in from a booking, approve) show `<Refusal>` next to their button. Shown by:
  duplicate group name (`access-groups`), reject with a reason (`inbox`), write-off reason kept
  (`money`), large discount (`workshop`), move refused (`org-chart`), give-more refused
  (`agents`), promise refused (`gaps`).
- [x] **C2 — Each control is shown by `useCan` on the capability its endpoint requires; no role
  names.** Navigation (`components/shell/nav.ts`), every action button and every Home block
  (`pages/Home/Widgets.tsx`) is gated by its own capability; a grep for role conditions finds only
  chat-message roles. The homes differ by role only because the seats' capabilities do (`homes
  by capability` in `homes-messages`).
- [x] **C3 — Loading, empty and error states are designed, not blank.** Each list has a
  spinner, an `Empty` line in the garage's words ("Nothing needs you.", "No bookings that day.")
  and a `<Refusal>`; detail pages show "Not found." for a 404.
- [x] **C4 — `jest-axe` passes; every icon-only button has a label.** Every screen is checked:
  most alongside their behaviour, the rest in `axe-sweep.test.tsx` (14 screens). No button has an
  icon as its only content; the account button, the chip "×" and row actions carry `aria-label`s.
  Sections are named regions (`components/Page.tsx`).
- [x] **C5 — Routes exist only in per-user mode.** `App.tsx` registers Garage Desk's routes only
  when `/api/health` reports `per-user`; single-fabric mode keeps the bare chat (`App.test.tsx`).

## Authorization screens

- [x] **C6 — People are added by email search, never by pasting an id.** Group members and
  appointments use `lib/directory.ts`'s debounced search (`access-groups`, `org-chart`).
- [x] **C7 — A restriction holds one row condition; the resource is chosen, not typed.**
  `RestrictionDialog`: the resource from the capability keys, one `{field, op, value}`, shown in
  words with the exact body behind a disclosure (`access-groups`: `in` as a list, null operators
  with `value: null`).
- [x] **C8 — Granting an irreversible or external capability reads as a deliberate choice.**
  The grant button says "Grant — it cannot be undone" / "… reaches outside the company"
  (`access-groups`). The same holds for money: credit note, refund, write-off, paying a supplier and
  issuing an invoice say they cannot be undone; reminders, statements and sending a PO say they
  email now (`money`, `parts`).

## Virtual employee screens

- [x] **C9 — Agents are marked with an icon distinct from people's initials, wherever they
  appear.** `AgentIcon` (teal; violet for system agents) on the inbox list, item and conversation,
  the chart and its panel, template previews, group members, my agents, the agent page, setup,
  talking to an agent, the assistant panel, the process map, the case view, spend, bottlenecks and
  Home's "Waiting on you". People show initials.
- [x] **C10 — A vacant position is visibly marked, with where its items go.** Dashed amber card
  and the panel's "Its requests go to …" (`org-chart`); inbox rows "for <seat> (vacant)" (`inbox`);
  a vacant lane owner on the process map.
- [x] **C11 — An item shows the version being approved; a revision is announced; the decision
  names the version.** `usePinnedProposal` keeps the opened version; "revised to version N since
  you opened this" with "Show version N"; buttons read "Approve version N"; approving several sends
  each row's own version (`inbox`).
- [x] **C12 — Moving an agent seat shows what it would lose before the person confirms.**
  `MoveDialog` fetches the move preview and the button reads "Move and lose N" (`agents`).
- [x] **C13 — Setup by conversation: every proposal is a card the person confirms, the final
  list is shown before anything applies, and with no assistant the seat page is offered.**
  `ProposalCard` with "Looks right" / "Change it", an "Agreed so far" panel, "Review and apply…"
  then "Apply" through `useApplyProposals`; no PUT before Apply; a refusal says what applied; no
  assistant (status or 409 `assistant_not_installed`) offers the seat page (`agents`). The
  person's next message tells the assistant which cards they accepted (it sees only the text of
  the conversation), and a proposal already agreed is not shown again (`agents`).
- [x] **C14 — The process map has a text alternative listing every connection.** "Every
  connection" table under the map (`process`).
- [x] **C15 — Refusals inside the conversation and the chart's side panel use `<Refusal>`.**
  Setup conversation and the chart panel's writes render `<Refusal>`. Talking to an agent (page
  and assistant panel) receives a refusal before the stream as a string from `lib/sse.ts`'s
  `onError`, not an `ApiError`, so it is shown verbatim as an alert rather than through
  `<Refusal>` — the guide's wording for that screen ("show it as the server said it").

## Opt-outs and known limits

- **`conformance-ignore F11` in `App.tsx`** on the route that registers the case view: the
  rule's pattern treats `/process/cases/` in that route as a link. Logged in
  `docs/pilot/CHECKPOINTS.md` as an observation, not yet raised with Cradle.
- **The process map draws no arrows** between cards (no graph library); badges, a highlighted
  path and the connection table carry the same information.
- **Not shown because the backend does not return them:** which outside actions an agent may do
  without asking, and the current request wait time, on the agent page.
