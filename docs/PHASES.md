# Phases & Execution Plan

## Philosophy

Build the minimum that makes daily use possible. Don't add the next feature until the current one is tested with real data. V1 is done when 7 real days have been logged — not when the code looks complete.

---

## Phase 0 — Scaffold

**Goal:** Project runs locally end-to-end. Nothing useful yet, but the skeleton is wired.

**Done when:**
- [ ] Bun monorepo initialized (frontend + backend packages)
- [ ] Svelte 5 + TanStack Router renders a single placeholder page
- [ ] Tailwind v4 applied, dark/light mode toggle works
- [ ] Biome configured and passing
- [ ] Bun backend with tRPC running on a port
- [ ] Drizzle + Turso connected, migrations run
- [ ] All three tables created in the DB
- [ ] One dummy tRPC ping procedure works end-to-end

**What NOT to do yet:** No real UI components, no business logic.

---

## Phase 1 — Daily Check-In

**Goal:** I can log a day and it saves to the DB.

**Done when:**
- [ ] Single-screen check-in form renders on mobile without scrolling
- [ ] All fields present: smoked, mood, focus_hours, sleep_hours, social, exercise, alcohol, note
- [ ] Conditional field: if smoked = yes → "was it worth it?" appears
- [ ] Yesterday's values pre-filled on load
- [ ] Submit saves a row to `daily_logs`
- [ ] Duplicate prevention: if today already logged, show the existing entry in edit mode
- [ ] Dark and light mode both look correct on mobile
- [ ] Form is usable in under 30 seconds

**What NOT to do yet:** No feedback screen, no stats, no patterns.

---

## Phase 2 — Instant Feedback

**Goal:** After logging, I see an honest comparison to recent history.

**Done when:**
- [ ] Post-submit screen shows 2–4 comparisons, e.g.:
  - "You slept 1.5h less than yesterday"
  - "Focus was up 2h from your 7-day average"
  - "Last time your mood was this low, you smoked later that day"
- [ ] Comparisons are generated from real `daily_logs` data via tRPC query
- [ ] No motivational language — plain factual statements only
- [ ] Mobile layout is clean, no overflow
- [ ] "Done" or "Back" returns to check-in (which now shows today's log in view mode)

**What NOT to do yet:** No weekly report, no pattern insights table.

---

## Phase 3 — Weekly Table View

**Goal:** I can see the last 7 days at a glance and spot patterns visually.

**Done when:**
- [ ] Table shows last 7 days: Day / Mood / Smoke / Focus / Sleep
- [ ] Smoking days visually distinct (no color fluff — bold or indicator only)
- [ ] Missing days shown clearly: "No log"
- [ ] Mobile-readable (horizontal scroll on table is acceptable here)
- [ ] Accessible from a nav item or button on the check-in screen

**What NOT to do yet:** No charts, no monthly view.

---

## V1 Complete

**Done when I have logged 7 real consecutive days using only the above features.**

No new features until this milestone is hit. If something is annoying during those 7 days, fix it. If something is missing, note it for V2.

---

## Phase 4 — MCP Server (V2 Start)

**Goal:** Claude can read my data and write pattern insights via tools.

**Done when:**
- [ ] MCP server running as a separate Bun process
- [ ] Tool: `get_logs(days: number)` — returns last N days of `daily_logs`
- [ ] Tool: `get_summary_stats()` — returns aggregated stats (smoke rate, avg mood, etc.)
- [ ] Tool: `write_insight(type, content, supporting_data, days_analyzed)` — inserts to `pattern_insights`
- [ ] Tool: `get_insights()` — returns all current pattern insights
- [ ] Claude Code can connect to the MCP server and call all tools
- [ ] I manually test by asking Claude to analyze my real data and write 3 insights

---

## Phase 5 — Reality Mirror Display

**Goal:** The app shows Claude's written insights.

**Done when:**
- [ ] Reality Mirror screen reads from `pattern_insights` table
- [ ] Each insight shows: content + generated_at + days_analyzed
- [ ] Empty state: "No insights yet. Ask Claude to analyze your data."
- [ ] Insights can be cleared/refreshed (delete all, then ask Claude again)
- [ ] Mobile layout clean

---

## Phase 6 — Trigger Logging (V2)

**Goal:** I can log an urge when I feel it, in the moment.

**Done when:**
- [ ] Quick-access button on main screen ("Log urge")
- [ ] Single tap to select trigger type: bored / stressed / alone / habit
- [ ] Optional: did you smoke? (fill in after)
- [ ] Saves to `trigger_events`
- [ ] MCP `get_trigger_events(days)` tool added so Claude can include this in analysis

---

## Parking Lot (Not Scheduled)

These are ideas that came up but have no phase assigned yet:

- Monthly calendar view
- "You vs You" best/worst 5 days comparison screen
- Risk score display (Claude writes it to `pattern_insights` as a special type)
- Export to CSV
- PWA install prompt
