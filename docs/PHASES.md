# Phases & Execution Plan

## Philosophy

Build the minimum that makes daily use possible. Don't add the next feature until the current one is tested with real data. V1 is done when 7 real days have been logged — not when the code looks complete.

---

## Phase 0 — Scaffold

**Goal:** Project runs locally end-to-end. Nothing useful yet, but the skeleton is wired.

**Done when:**
- [x] Bun monorepo initialized (client + server packages)
- [x] Svelte 5 + SvelteKit renders a single placeholder page
- [x] Tailwind v4 applied, dark/light mode toggle works
- [x] Biome configured and passing
- [x] Bun backend with Hono running on port 3001
- [x] Drizzle + local SQLite connected, `db:push` works
- [x] All three tables created in the DB
- [x] One dummy endpoint works end-to-end

---

## Phase 1 — Daily Check-In

**Goal:** I can log a day and it saves to the DB.

**Done when:**
- [x] Single-screen check-in form renders on mobile without scrolling
- [x] All fields present: smoked, was_worth_it, smoke_count, mood, focus_hours, sleep_hours, social, exercise, alcohol, ate, note
- [x] Conditional fields: if smoked = yes → "was it worth it?" and "how many" appear
- [x] Yesterday's values pre-filled on load
- [x] Submit saves a row to `daily_logs`
- [x] Duplicate prevention: if today already logged, show edit mode
- [x] Dark and light mode both look correct on mobile
- [x] Form is usable in under 30 seconds

---

## Phase 2 — Instant Feedback

**Goal:** After logging, I see an honest comparison to recent history.

**Done when:**
- [x] Post-submit screen shows 2–6 comparisons
- [x] Comparisons generated from real `daily_logs` data via GET /api/stats/feedback
- [x] No motivational language — plain factual statements only
- [x] Mobile layout is clean, no overflow
- [x] "Back" returns to check-in

---

## Phase 3 — Weekly Table View

**Goal:** I can see the last 7 days at a glance and spot patterns visually.

**Done when:**
- [x] Table shows last 7 days with all fields
- [x] Missing days shown clearly with dimmed row
- [x] Mobile-readable
- [x] Accessible from check-in screen

---

## V1 Complete

**Done when I have logged 7 real consecutive days using only the above features.**

No new features until this milestone is hit.

---

## Phase 4 — MCP Server (V2 Start)

**Goal:** Claude can read my data and write pattern insights via tools.

**Package:** `mcp/` — own Bun workspace package, separate from `client/` and `server/`.

**Done when:**
- [ ] `mcp/` package scaffolded with `@modelcontextprotocol/sdk` and its own `package.json`
- [ ] MCP server connects to same SQLite DB as the backend (reads `DATABASE_URL` from env)
- [ ] MCP server registered in `.claude/settings.json` so Claude Code connects over stdio
- [ ] Tool: `get_logs({ days })` — returns last N days of `daily_logs`
- [ ] Tool: `get_summary_stats({ days })` — smoke rate, avg mood, avg focus/sleep, mood split by smoke/clean
- [ ] Tool: `write_insight({ type, content, supportingData, daysAnalyzed })` — inserts to `pattern_insights`
- [ ] Tool: `get_insights()` — returns all rows from `pattern_insights`
- [ ] Tool: `delete_insight({ id })` — removes a single insight by id (for targeted cleanup only)
- [ ] I manually test by asking Claude to analyze my real data and write 3 insights

**Constraints:**
- Insights are permanent — no bulk clear, no auto-expiry
- All analysis is manual (I trigger it by talking to Claude)
- MCP server is only started when I'm doing analysis, not as a persistent daemon

---

## Phase 5 — Reality Mirror Display

**Goal:** The app shows Claude's written insights.

**Done when:**
- [ ] `/mirror` route reads from `pattern_insights` via GET /api/insights
- [ ] Each insight shows: content, type, generated_at, days_analyzed
- [ ] Insights ordered by generated_at desc (newest first)
- [ ] Empty state: "No insights yet. Ask Claude to analyze your data."
- [ ] Mobile layout clean
- [ ] Link to Mirror from check-in screen

**What NOT to do:** No delete button in the UI — deletions happen via Claude calling `delete_insight`.

---

## Phase 6 — Trigger Logging

**Goal:** I can log an urge when I feel it, in the moment.

**Done when:**
- [ ] Quick-access button on main screen ("Log urge")
- [ ] Single tap to select trigger type: bored / stressed / alone / habit
- [ ] Optional note field
- [ ] Optional "did you smoke?" toggle (can be filled in after the fact)
- [ ] Saves to `trigger_events`
- [ ] MCP tool `get_trigger_events({ days })` added so Claude can include this in analysis

---

## Phase 7 — Risk Score

**Goal:** Claude writes a daily risk score that I can see alongside my log.

**Done when:**
- [ ] MCP tool `write_risk_score({ date, score, reasoning })` inserts a special `pattern_insights` row with `type = "risk_score"`
- [ ] Score is 1–10 (10 = high risk of smoking)
- [ ] Score visible on the weekly table view and/or check-in screen
- [ ] Claude produces it by calling `get_logs` + `get_trigger_events` then writing the score

---

## Parking Lot (Not Scheduled)

- Monthly calendar view
- "You vs You" best/worst 5 days comparison screen
- Export to CSV
- PWA install prompt
