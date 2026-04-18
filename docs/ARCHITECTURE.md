# Architecture

## Repository Structure

```
reality-check/
├── apps/
│   ├── web/          # Svelte 5 frontend
│   └── server/       # Bun + tRPC backend
├── packages/
│   └── db/           # Drizzle schema + migrations (shared)
├── mcp/              # MCP server (separate process, V2)
├── docs/
├── CLAUDE.md
└── biome.json
```

---

## Frontend — `apps/web`

**Runtime:** Bun  
**Framework:** Svelte 5 (Runes)  
**Routing:** TanStack Router (file-based)  
**Styling:** Tailwind v4 + shadcn-svelte  
**Linting:** Biome  

### Route Structure

```
src/routes/
├── index.svelte          # Daily check-in (V1 main screen)
├── feedback.svelte       # Post-submit instant feedback
├── week.svelte           # Weekly table view
└── mirror.svelte         # Reality Mirror — pattern insights (V2)
```

### Theme

- Dark and light mode via Tailwind v4 `@theme` and CSS variables
- Theme persisted to `localStorage`
- Toggle accessible from all screens
- Mobile-first breakpoints: base = phone, `md:` = desktop

### State Management

Svelte 5 Runes only — no external state library. `$state`, `$derived`, `$effect` cover all cases.

---

## Backend — `apps/server`

**Runtime:** Bun  
**API:** tRPC (no REST routes)  
**ORM:** Drizzle ORM  
**Database:** Turso (libSQL)  

### tRPC Router Structure

```
src/router/
├── log.ts         # createLog, getToday, updateLog
├── stats.ts       # getWeek, getInstantFeedback, getSummary
└── insights.ts    # getInsights, clearInsights (V2)
```

### Key Procedures

#### `log.createLog`
- Input: all `daily_logs` fields
- Validates one log per date (upsert on conflict)
- Returns the saved row

#### `log.getToday`
- Returns today's log if it exists (for pre-fill and edit mode)
- Returns yesterday's values if no log today yet (for pre-fill)

#### `stats.getInstantFeedback`
- Called after submit
- Returns 2–4 comparison statements as plain strings
- Computes against last 7 days of `daily_logs`
- Example output: `["You slept 1.5h less than yesterday", "Focus was up 2h from your 7-day average"]`

#### `stats.getWeek`
- Returns last 7 `daily_logs` rows ordered by date desc
- Used by the weekly table view

#### `insights.getInsights` (V2)
- Returns all rows from `pattern_insights` ordered by `generated_at` desc

---

## Database — `packages/db`

**Driver:** `@libsql/client` (Turso)  
**ORM:** Drizzle ORM  
**Migrations:** Drizzle Kit  

### Schema

```typescript
// daily_logs
export const dailyLogs = sqliteTable('daily_logs', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  date: text('date').notNull().unique(), // ISO date string YYYY-MM-DD
  smoked: integer('smoked', { mode: 'boolean' }).notNull(),
  wasWorthIt: integer('was_worth_it', { mode: 'boolean' }),
  mood: integer('mood').notNull(),        // 1–10
  focusHours: real('focus_hours').notNull(),
  sleepHours: real('sleep_hours').notNull(),
  social: text('social').notNull(),       // none | low | good
  exercise: text('exercise').notNull(),   // none | light | solid
  alcohol: text('alcohol').notNull(),     // none | light | heavy
  note: text('note'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .$defaultFn(() => new Date()),
});

// pattern_insights
export const patternInsights = sqliteTable('pattern_insights', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text('type').notNull(),           // smoking_trigger | mood_correlation | focus_pattern | risk_score | ...
  content: text('content').notNull(),     // human-readable insight
  supportingData: text('supporting_data', { mode: 'json' }), // raw stats
  generatedAt: integer('generated_at', { mode: 'timestamp' })
    .$defaultFn(() => new Date()),
  daysAnalyzed: integer('days_analyzed').notNull(),
});

// trigger_events (V2)
export const triggerEvents = sqliteTable('trigger_events', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  loggedAt: integer('logged_at', { mode: 'timestamp' })
    .$defaultFn(() => new Date()),
  triggerType: text('trigger_type').notNull(), // bored | stressed | alone | habit
  didSmoke: integer('did_smoke', { mode: 'boolean' }),
  note: text('note'),
});
```

---

## MCP Server — `mcp/`

**Runtime:** Bun  
**Protocol:** Model Context Protocol (MCP)  
**Trigger:** Always manual — I ask Claude to run analysis  

### Purpose

Expose `daily_logs` and `pattern_insights` to Claude Code so Claude can:
1. Read my behavior data
2. Analyze patterns
3. Write insights back to the DB

The app has zero AI logic. All intelligence lives in Claude's analysis, written via these tools.

### Tools

#### `get_logs`
```typescript
// Input
{ days: number } // how many days back to fetch, max 365

// Output
DailyLog[] // array of daily_logs rows
```

#### `get_summary_stats`
```typescript
// Input
{ days: number }

// Output
{
  smokeRate: number,        // 0–1
  avgMood: number,
  avgFocusHours: number,
  avgSleepHours: number,
  smokingDays: number,
  totalDays: number,
  moodOnSmokeDays: number,
  moodOnCleanDays: number,
}
```

#### `write_insight`
```typescript
// Input
{
  type: string,
  content: string,          // the human-readable insight Claude writes
  supportingData: object,   // the stats backing the claim
  daysAnalyzed: number,
}

// Output
{ id: string } // the inserted row id
```

#### `get_insights`
```typescript
// Input: none

// Output
PatternInsight[] // all rows from pattern_insights
```

#### `get_trigger_events` (V2)
```typescript
// Input
{ days: number }

// Output
TriggerEvent[]
```

### Example Claude Interaction

```
Me: Analyze my last 30 days and write insights about my smoking triggers.

Claude:
1. Calls get_logs({ days: 30 })
2. Calls get_summary_stats({ days: 30 })
3. Identifies: smoking rate 60%, 80% on low-focus days
4. Calls write_insight({
     type: "smoking_trigger",
     content: "You smoked on 80% of days where focus was under 2 hours.",
     supportingData: { smokeOnLowFocus: 0.8, threshold: 2, totalLowFocusDays: 15 },
     daysAnalyzed: 30
   })
5. Repeats for other patterns found
```

---

## Local Development

```bash
# Install dependencies
bun install

# Run DB migrations
bun run db:migrate

# Start backend
bun run dev:server   # port 3001

# Start frontend
bun run dev:web      # port 5173

# Start MCP server (V2, only when using Claude for analysis)
bun run mcp
```

---

## Deployment

Hosted on personal server. Frontend served as static build. Backend as a persistent Bun process. No Docker required initially — direct Bun process management.

Port-forwarding handled externally. Not a concern during development.
