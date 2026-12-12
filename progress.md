# Mindora: Progress and Plan

**Today:** Fri 11 Dec 2026 · **Pitch:** Mon 14 / Tue 15 Dec · **Build window:** about 2.5 days
Spec and decisions: see [context.md](context.md).

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[-]` cut

## Approach

1. **Build along the demo path, not feature by feature.** Each phase ends with a slice that can be clicked through, so we always have something demo-able if time runs out.
2. **Logic first, UI second.** The rule engine, routing and escalation are small pure functions with unit tests. They are the core of the story, and bugs there are what would break the demo.
3. **Remove live dependencies from the demo.** Use a JSON store, store the AI summary at case creation, keep the template fallback, add a `/demo/reset` endpoint, and run the demo locally with the hosted copy and the video as backups.
4. **Freeze features Sunday midday.** After that: polish, record the video, write slides, rehearse.

## Phase 0: Setup (Fri 11 Dec)
- [x] Read the brief; write context.md and progress.md
- [ ] Confirm team roles (Frontend / Backend+rules / AI+data / Design / Pitch)
- [-] Wireframe 4 key screens *(skipped: built the screens directly)*
- [x] `git init`; scaffold `client/` (Vite + React + Tailwind) and `server/` (Express)
- [x] Repository layer + JSON store
- [x] Seed data: Ananya (4 check-ins per context.md §6.2), mentor, role users, ~25 historical cases, a second student with an unanswered case aged under 48h
- [x] `npm run seed` and `POST /api/demo/reset`
- [x] Rule engine `warning.js` (integer-sum comparison) + unit tests:
  - [x] fewer than 3 check-ins → no trigger
  - [x] Ananya seed before today → no trigger; after a Stressed check-in → Trigger A
  - [x] 2× Overwhelmed/Not good within 7 days → Trigger B; 8 days apart → no trigger
- [x] Routing table + test

**Exit:** `npm test` passes; the seed loads; `GET /api/warning/ananya` returns the expected result.

## Phase 1: Core student → mentor slice (Sat 12 Dec)
- [x] Login screen with 2 hard-coded users + demo role switcher (student / mentor / admin)
- [x] Check-in screen (mood buttons, note, category, message to self, plan, skip)
- [x] Nudge screen: own message to self, "why am I seeing this" line, 3 choices
- [x] Consent screen: checklist of what is shared → `POST /api/cases`
- [x] Case creation: priority + routing + summary
- [~] `ai/summary.js`: Gemini call, no-diagnosis prompt, 5s timeout, template fallback, `summarySource` *(template + provider hook done; Gemini deferred by request)*
- [x] Mentor case list (priority, category, status, age)
- [x] Mentor case detail + actions (Contact, Schedule meeting, Share resources, Mark resolved), with `respondedAt` set on the first action
- [x] "I Need Help Now" button component on every student page

**Exit:** demo steps 1–5 work end to end in the browser, with and without `GEMINI_API_KEY`.

## Phase 2: Close the loop (Sun 13 Dec, morning)
- [x] "Did it help?" prompt on student home after a mentor action; Yes / A little / No → status transitions
- [x] `jobs/escalation.js` `runEscalation(now)` + tests (P1 excluded; responded cases excluded)
- [x] node-cron registration (every 15 min)
- [x] "Simulate 48 hours" button (mentor/supervisor view) → escalated badge appears
- [x] Help Now page: contacts + P1 case creation
- [x] `GET /api/analytics` with server-side n < 5 suppression + test
- [x] Admin view: stat tiles + category bar chart (Recharts), "Hidden (fewer than 5)" state

**Exit:** the full 8-step demo runs from reset to admin view with no manual data fixes.

**🔒 Feature freeze: Sun 13 Dec, 13:00**

## Phase 3: Polish and pitch (Sun 13 Dec, afternoon/evening)
- [x] Visual pass: calm palette, consistent badges, empty and loading states, "AI-generated" label, privacy microcopy
- [ ] Deploy to Render (single service) and smoke-test the hosted URL
- [ ] Rehearse the demo 3× from `/demo/reset`; time it (target ≤ 4:00)
- [ ] Record the backup demo video
- [ ] Slides: problem, gap, journey + 2 innovations, [demo], ServiceNow mapping, privacy, impact + future scope
- [ ] Judge Q&A cheat sheet (PDF §14)
- [ ] Full 10-minute pitch rehearsal

## Phase 4: Pitch day (Mon 14 / Tue 15 Dec)
- [ ] Wake the hosted backend ~5 min early; have the local server running; video ready
- [ ] Reset demo data
- [ ] Join Zoom early

## Stretch (only if all of the above is done)
- [ ] JWT auth
- [ ] MongoDB Atlas implementation of the repository
- [ ] ServiceNow developer instance: routing + escalation in Flow Designer
- [ ] Student "pause / delete my data" control

## Risks and mitigations
| Risk | Mitigation |
|---|---|
| Nudge fails to fire live (float rounding, seed drift) | Integer-sum comparison; unit test on the exact demo seed; `/demo/reset` before every run |
| Gemini slow, failing or quota exhausted | Summary stored at case creation; 5s timeout; template fallback |
| Render cold start / network on Zoom | Demo from localhost; hosted copy and video as backups |
| Analytics shows everything hidden | Seed ~25 historical cases so most groups have n ≥ 5 |
| Scope creep | Anything not on the 8-step demo path waits until after the freeze |

## Open decisions (owner to confirm)
- [ ] Gemini API key: who provides it, and which model
- [ ] Is a ServiceNow developer instance available (decides whether the stretch bonus is attempted)
- [ ] Team size and role assignment

## Status (Fri 11 Dec, evening)
**Phases 0–2 are built and verified.** 14 server tests pass (`npm test`), and a headless Chrome run of all 8 demo steps finished with no console errors.
**Deferred by request:** Gemini summary (template only; plug in via `setSummaryProvider` in `server/src/ai/summary.js`) and the ServiceNow build.
**Next:** Phase 3 (deploy, rehearse, video, slides).

## Log
- **2026-12-11:** Brief read. context.md and progress.md created. Decisions: JSON store behind a repository layer; summary generated at case creation; single Render service; integer-sum rule comparison; "It helped a little" keeps the case open with `followUp: true`.
- **2026-12-11 (later):** Scaffolded the monorepo (npm workspaces: `server/`, `client/`). Built all 9 in-scope features. Decisions: consent snapshot stored on the case (staff never read raw check-ins); "Request support" disabled while a case is open; Help Now dedupes within 10 min; analytics suppression done on the server; "No" restarts the 48h clock. Fixed: seed missing mood scores (chart), "a academic" grammar.
