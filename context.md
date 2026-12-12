# Mindora: Project Context

Source: `Mindora Prototype Project Description.pdf` (9 pages). This file condenses it and adds the build decisions we made. If the two disagree, the PDF wins on scope and this file wins on implementation.

## 1. What we are building

**Mindora** is a campus wellbeing and early-support system that puts the student first. It notices when a student may need support, connects them to the right person **with their consent**, and checks afterwards whether the support helped.

- **Event:** ServiceNow Co-Innovation Day, Track 02: Early Warning System
- **Pitch:** Mon 14 or Tue 15 Dec 2026 (Zoom), 10 minutes, with a ~4-minute live demo
- **Tagline:** *Your voice matters. Your support shouldn't stop at asking.*
- **Headline:** *"The student's own words start the help, and we check that it worked."*
- **Journey:** Notice → Connect → Support → Follow up → Ensure
- **Two headline innovations:** (1) nudges based on the student's own baseline, (2) the "Did it help?" loop

**Guiding rule:** this is not a coding competition. A simple, polished demo path beats a broad, unfinished build. Anything off the demo path gets cut.

## 2. Problem

A mid-sized university has seen a 40% rise in mental-health referrals. Support is spread across 12 departments, and a first appointment takes about 3 weeks. Students don't know whom to ask, hesitate to ask, or are never followed up. The college sees problems late.

**Persona:** Ananya (fictional), a second-year CSE student under rising academic stress who is reluctant to approach her faculty mentor.

## 3. The demo path (the thing that must work)

1. Ananya's 4 earlier check-ins are seeded and show rising academic stress
2. She checks in today as **Stressed** with a short note (category: Academic)
3. The nudge appears and shows **her own message to self**
4. She picks **"Yes, I need support"**, reviews the consent screen and shares with her faculty mentor
5. The mentor logs in and sees the case with an **AI handover summary**
6. The mentor marks **meeting arranged**. Ananya answers **"It helped a little"**, so the case stays open for follow-up
7. On a **second, unanswered case**, the presenter clicks **"Simulate 48 hours"** and the case escalates
8. End on the **admin totals** view

"I Need Help Now" stays visible on every student screen throughout.

## 4. Scope

### Must build (9 items)
1. Student check-in (mood, optional note, optional message to self/plan)
2. Rule-based early-warning nudge measured against the student's own baseline
3. Consent screen and "Request support", which creates a case
4. Automatic routing by category
5. Mentor case list and detail with an AI handover summary
6. "Did it help?" feedback; "No" reopens the case
7. 48-hour escalation (node-cron plus a "Simulate 48 hours" button)
8. Always-visible "I Need Help Now"
9. Admin analytics: totals only, groups under 5 hidden

### Out of scope (mention as future work only)
Real authentication, appointment scheduling, multilingual support, voice check-ins, integration with college systems, real student data.

## 5. Roles

| Role | In the prototype |
|---|---|
| Student (Ananya) | Check-ins, message to self, accepts or declines support, gives feedback. **Hard-coded login** |
| Faculty mentor | Sees assigned cases and summaries, responds, updates status. **Hard-coded login** |
| Counsellor / welfare / support staff | Routing targets, shown as role labels only |
| Administrator | Aggregate, privacy-protected totals. Reached from a demo role switcher (no third login needed) |

## 6. Functional spec (with implementation decisions)

### 6.1 Check-in
- "How are you feeling today?": Great, Okay, Stressed, Overwhelmed, Not good
- Optional: note, category (Academic / Emotional / Financial / Personal or social), message to future self, small personal plan (private)
- Skippable; about 30 seconds

### 6.2 Rule engine (pure function, no AI)
- Scores: Great=1, Okay=2, Stressed=3, Overwhelmed=4, Not good=5
- Baseline = mean of the student's **first 3** check-ins (needs at least 3; with fewer, no nudge)
- **Trigger A:** mean of the last 3 check-ins ≥ baseline + 1
- **Trigger B:** Overwhelmed or Not good selected at least twice within 7 days
- Compares the student **only with themselves**
- Response options: *Yes, I need support* / *Maybe later* / *I'm okay for now*
- Returns `{ triggered, reasons[], baseline, recentAvg, messageToSelf }` so the UI can explain *why* (transparency)

> ⚠️ **Floating-point trap:** compare integer sums, not averages: `sum(last3) - sum(first3) >= 3`. With the seed below, `8/3 - 5/3` evaluates to `0.9999999999999998` in JS, and the demo nudge would silently fail to fire.

**Seed so the demo triggers reliably** (Ananya, oldest first):

| # | Day | Mood | Score |
|---|---|---|---|
| 1 | -12 | Okay | 2 |
| 2 | -9 | Great | 1 |
| 3 | -6 | Okay | 2 |
| 4 | -3 | Stressed | 3 |
| 5 | today (live) | Stressed | 3 |

Baseline sum = 5. Last-3 sum after today = 2+3+3 = 8. 8 − 5 = 3 → **triggers**. Before today's check-in, the last 3 sum to 6 (6 − 5 = 1), so there is **no nudge** yet. That is what we want: the live check-in is what tips it.

### 6.3 Case creation and routing
- Consent screen lists exactly what will be shared (mood trend, note, category; the message to self is **never** shared unless explicitly ticked)
- Routing table (config, not code):
  - Academic → Faculty mentor (the student's `mentorId`)
  - Emotional → Counsellor
  - Financial → Student welfare office
  - Personal or social → Support staff
- Priorities are operational, not clinical: P1 Critical, P2 High, P3 Moderate, P4 Low
  - Help Now → P1; Trigger B → P2; Trigger A → P3; self-requested without a trigger → P4

### 6.4 AI handover summary
- Gemini API (model name in env), **generated once at case creation and stored** on the case, so the mentor view never waits on the LLM during the demo
- Prompt rules: 3 lines, use only the fields the student consented to share, no diagnosis, no clinical labels, no speculation
- 5-second timeout; on any error, a **template fallback** built from the form fields
- UI label: "AI-generated summary. Review before acting." Show which source produced it (`ai` or `template`)

### 6.5 Mentor view
- List: priority, category, status, time since created; sorted by priority, then age
- Detail: summary, shared info, the student's chosen resources, and actions: Contact student, Schedule meeting, Share resources, Mark resolved
- The first mentor action sets `respondedAt`, which stops the 48-hour clock

### 6.6 "Did it help?"
- Shown to the student after the mentor takes an action (meeting arranged or resolved)
- Yes, it helped → `resolved` (closed)
- It helped a little → stays open with `followUp: true` (demo step 6)
- No, I still need support → `reopened`, back in the queue

### 6.7 48-hour escalation
- One function: `runEscalation(now)`. It finds cases with status open/assigned/reopened, no `respondedAt`, priority ≠ P1, and `now - createdAt ≥ 48h`, then sets status `escalated`, `escalatedTo: supervisor` and a flag
- node-cron runs it every 15 minutes with the real `now`
- "Simulate 48 hours" calls `POST /cases/simulate-escalation`, which runs it with `now + 48h`. It is the **same logic**, not a fake
- Emergencies (P1) are excluded; they have their own immediate human path

### 6.8 I Need Help Now
- A fixed button on every student screen. It does not depend on mood, rules or AI
- Opens a page of campus emergency contacts (fictional numbers) and creates a P1 case immediately (no consent friction beyond a single confirm)

### 6.9 Admin analytics
- Total requests, requests by category, average response time, pending vs resolved, follow-up completion rate
- **Any group with n < 5 shows "Hidden (fewer than 5)"**. This is enforced on the server, not just in the UI
- The admin API never returns check-in text or names
- The seed must include ~25 historical cases across fictional students so that most groups clear the threshold. One small group should stay hidden on purpose, so we can show the rule working

## 7. Architecture

```
mindora/
  client/          React (Vite) + Tailwind + Recharts
    src/pages/     Login, StudentHome, CheckIn, Nudge, Consent, HelpNow,
                   Feedback, MentorCases, CaseDetail, Admin
    src/components/HelpNowButton, RoleSwitcher, PriorityBadge, ...
  server/          Node + Express
    src/rules/     warning.js (pure, unit-tested)
    src/routing/   route.js (category → role/assignee)
    src/ai/        summary.js (Gemini + template fallback)
    src/jobs/      escalation.js (runEscalation(now)) + cron registration
    src/store/     repository interface → JSON-file impl (Mongo optional)
    src/routes/    checkins, warning, cases, analytics, auth
    seed/          seed.json + `npm run seed` (resets demo state)
```

| Layer | Choice | Decision |
|---|---|---|
| Frontend | React + Vite + Tailwind | as specified |
| Backend | Node + Express | as specified |
| Data | **JSON-file store behind a repository layer** | The PDF allows it; no network dependency on demo day. Mongo Atlas can be swapped in later behind the same interface |
| AI | Gemini, template fallback | key in `server/.env` (`GEMINI_API_KEY`), never committed |
| Charts | Recharts | |
| Scheduling | node-cron | |
| Auth | Two hard-coded logins plus a role switcher | no JWT unless everything else is done |
| Hosting | One Render service: Express serves the built client | one URL, no CORS. **Demo locally**; the hosted copy and the recorded video are backups (Render's free tier cold-starts in ~50s) |

### Data model
- `users`: id, name, role (student, mentor, counsellor, welfare, support, supervisor, admin), mentorId
- `checkins`: id, studentId, mood, score, note, category, messageToSelf, plan, createdAt
- `cases`: id, studentId, category, priority, status (open, assigned, resolved, reopened, escalated), assignedTo, assignedRole, sharedFields, summary, summarySource, consentGiven, createdAt, respondedAt, actions[], feedback, followUp, escalatedAt, source (`nudge` / `self` / `help-now`)

### API
| Method | Path | Notes |
|---|---|---|
| POST | /api/login | hard-coded users → returns user |
| POST | /api/checkins | creates a check-in, returns the warning result |
| GET | /api/checkins/:studentId | student's own history |
| GET | /api/warning/:studentId | runs the rule engine |
| POST | /api/cases | consent → route → summary → save |
| GET | /api/cases?assignedTo= / ?studentId= | |
| PATCH | /api/cases/:id | action, status, feedback |
| POST | /api/help-now | P1 case + contacts |
| POST | /api/cases/simulate-escalation | runEscalation(now + 48h) |
| GET | /api/analytics | totals only, n < 5 suppressed |
| POST | /api/demo/reset | re-seeds; **demo only**, so we can rehearse repeatedly |

## 8. Privacy and responsible AI (say it, and make it visible in the UI)
- Opt-in; students can skip, pause or delete their data
- Explicit consent before anything reaches staff; the consent screen shows exactly what is shared
- Only assigned staff see personal details (role-based)
- Rules trigger alerts. AI only summarises; it never diagnoses or decides
- No monitoring of chats, social media or devices
- Flags are never used for marks or discipline
- Dashboards show totals only, with groups under 5 hidden
- All data is fictional; the scenario is illustrative and makes no clinical claims

## 9. ServiceNow mapping (one pitch slide)
*"We prototyped the experience in MERN. In production it runs on ServiceNow."*

| Mindora | ServiceNow |
|---|---|
| Student and mentor UI | Service Portal / UI Builder |
| Check-ins, support requests | Record Producers / Service Catalog |
| Cases and history | Custom tables |
| Routing and 48-hour escalation | Flow Designer |
| Staff alerts | Notifications |
| Handover summary, chat helper | Now Assist / Virtual Agent |
| Admin analytics | Reports and Dashboards |
| Access control | Role-based access (ACLs) |

Bonus, only if a developer instance is available: build the routing and escalation flow in Flow Designer.

## 10. Pitch (10 minutes)
| Time | Part |
|---|---|
| 0:00–1:00 | Problem: 40% rise, 12 departments, 3-week wait; meet Ananya |
| 1:00–2:00 | Why current approaches leave a gap |
| 2:00–4:00 | Journey and two innovations (own-baseline nudge, "Did it help?") |
| 4:00–8:00 | Live demo |
| 8:00–9:00 | ServiceNow mapping and privacy |
| 9:00–10:00 | Impact (48 hours to first contact instead of 3 weeks) and future scope |

**Judge Q&A prep:** see PDF §14: why students keep checking in, surveillance, what the AI does, immediate danger.
