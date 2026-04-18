# Architecture

## Repository Structure

```
reality-check/
├── client/           # Svelte 5 + SvelteKit frontend
├── server/           # Bun + Hono backend
├── mcp/              # MCP server — Claude analysis tooling (V2)
├── docs/
├── CLAUDE.md
├── biome.json
└── package.json      # Bun workspace root
```

---

## Frontend — `client/`

**Runtime:** Bun  
**Framework:** Svelte 5 (Runes)  
**Routing:** SvelteKit (file-based)  
**Styling:** Tailwind v4  
**Linting:** Biome  

### Route Structure

```
src/routes/
├── +page.svelte          # Daily check-in (main screen)
├── feedback/
│   └── +page.svelte      # Post-submit instant feedback
├── week/
│   └── +page.svelte      # Weekly table view
└── mirror/
    └── +page.svelte      # Reality Mirror — pattern insights (V2)
```

### Theme

- Class-based dark mode via `@custom-variant dark (&:where(.dark, .dark *))`
- `initTheme()` reads `localStorage` then falls back to `prefers-color-scheme`
- `toggleTheme()` writes `localStorage` and toggles `.dark` class on `<html>`
- Toggle accessible from all screens

### State Management

Svelte 5 Runes only — no external state library. `$state`, `$derived`, `$effect` cover all cases.

---

## Backend — `server/`

**Runtime:** Bun  
**Framework:** Hono  
**ORM:** Drizzle ORM  
**Database:** SQLite (local file, dev and prod separated by env)  

### Dev / Prod Split

- `bun --env-file .env.development --hot src/index.ts` for dev
- `bun --env-file .env.production src/index.ts` for prod
- Dev DB: `reality-check-dev.db`, Prod DB: `reality-check-prod.db`

### Route Structure

```
src/routes/
├── log.ts      # GET /api/log/today, POST /api/log
└── stats.ts    # GET /api/stats/week, GET /api/stats/feedback
```

### Key Endpoints

#### `GET /api/log/today`
- Returns today's log if it exists (`mode: "edit"`)
- Returns yesterday's log if no entry today (`mode: "prefill"`)
- Returns `null` log if no data at all (`mode: "prefill"`)

#### `POST /api/log`
- Upserts by date — creates or updates today's row
- Zod-validated input

#### `GET /api/stats/feedback`
- Returns 2–6 plain-text comparison statements
- Computed against last 7 days of `daily_logs`

#### `GET /api/stats/week`
- Returns last 7 logged `daily_logs` rows ordered by date desc

---

## Database

**Driver:** Drizzle ORM + `bun:sqlite`  
**Migrations:** `drizzle-kit push` (push-based, no migration files committed)  

### Schema

```typescript
export const dailyLogs = sqliteTable('daily_logs', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  date: text('date').notNull().unique(),      // YYYY-MM-DD
  smoked: integer('smoked', { mode: 'boolean' }).notNull(),
  wasWorthIt: integer('was_worth_it', { mode: 'boolean' }),
  mood: integer('mood').notNull(),            // 1–10
  focusHours: real('focus_hours').notNull(),
  sleepHours: real('sleep_hours').notNull(),
  social: text('social').notNull(),           // none | low | good
  exercise: text('exercise').notNull(),       // none | light | solid
  alcohol: text('alcohol').notNull(),         // none | light | heavy
  ate: text('ate').notNull().default('okay'), // poor | okay | good
  smokeCount: integer('smoke_count'),         // nullable, only when smoked = true
  note: text('note'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
});

export const patternInsights = sqliteTable('pattern_insights', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text('type').notNull(),               // smoking_trigger | mood_correlation | focus_pattern | risk_score | ...
  content: text('content').notNull(),         // human-readable insight Claude writes
  supportingData: text('supporting_data', { mode: 'json' }),
  generatedAt: integer('generated_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  daysAnalyzed: integer('days_analyzed').notNull(),
});

export const triggerEvents = sqliteTable('trigger_events', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  loggedAt: integer('logged_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  triggerType: text('trigger_type').notNull(), // bored | stressed | alone | habit
  didSmoke: integer('did_smoke', { mode: 'boolean' }),
  note: text('note'),
});
```

---

## MCP Server — `mcp/`

**Runtime:** Bun  
**Package:** Own Bun workspace package with its own `package.json`  
**SDK:** `@modelcontextprotocol/sdk`  
**Transport:** stdio (Claude Code connects via subprocess)  
**Trigger:** Always manual — I ask Claude to run analysis  

### Registration

Registered in `.claude/settings.json` (gitignored) so Claude Code picks it up:

```json
{
  "mcpServers": {
    "reality-check": {
      "command": "bun",
      "args": ["run", "mcp/src/index.ts"],
      "env": {
        "DATABASE_URL": "file:./server/reality-check-dev.db"
      }
    }
  }
}
```

### Purpose

Expose `daily_logs`, `pattern_insights`, and `trigger_events` to Claude Code so Claude can:
1. Read behavior data
2. Analyze patterns
3. Write insights back to the DB

The app has zero AI logic. All intelligence lives in Claude's analysis, written via these tools.

### Tools

#### `get_logs`
```typescript
// Input
{ days: number } // max 365

// Output
DailyLog[]
```

#### `get_summary_stats`
```typescript
// Input
{ days: number }

// Output
{
  smokeRate: number,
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
  content: string,
  supportingData: object,
  daysAnalyzed: number,
}

// Output
{ id: string }
```

#### `get_insights`
```typescript
// Input: none

// Output
PatternInsight[] // all rows, ordered by generatedAt desc
```

#### `delete_insight`
```typescript
// Input
{ id: string }

// Output
{ deleted: boolean }
```

#### `get_trigger_events` (Phase 6)
```typescript
// Input
{ days: number }

// Output
TriggerEvent[]
```

### Insight Rules

- Insights are **permanent** — no auto-expiry, no bulk clear
- Deletion is per-insight via `delete_insight` — only when a specific insight is stale or wrong
- The app UI never exposes a delete button

### Example Interaction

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
# Install all workspace deps
bun install

# Push schema to dev DB
cd server && bun run db:push

# Start backend (dev)
cd server && bun run dev   # port 3001

# Start frontend (dev)
cd client && bun run dev   # port 5173

# Run MCP server (V2 — only when doing analysis with Claude)
cd mcp && bun run start
```

---

## Deployment

Hosted locally. Frontend served as static build. Backend as a persistent Bun process. No Docker.
