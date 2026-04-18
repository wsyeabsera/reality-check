# Reality Check — Project Bible

## What This Is

A personal daily behavior tracking dashboard. Single user (me). The goal is not motivation — it is clarity. Show patterns honestly, make it hard to lie to yourself.

> Simple enough to use daily. Honest enough to make you uncomfortable.

## What This Is NOT

- Not a product for other users
- Not a wellness app
- Not gamified
- Not a journaling tool
- Not a diet tracker

## Core Rules (Never Break These)

- Logging must take < 30 seconds
- One screen, no scrolling on mobile
- No emojis in data output, no motivational language
- Pre-fill yesterday's values by default
- If it becomes annoying to log → the system has failed

## Stack

| Layer | Choice |
|---|---|
| Frontend | Svelte 5 (Runes reactivity) + SvelteKit |
| Styling | Tailwind v4 (class-based dark mode) |
| Linting | Biome (replaces ESLint + Prettier) |
| Backend | Bun runtime + Hono |
| ORM | Drizzle ORM |
| Database | SQLite (local file, dev/prod split by env) |
| AI Layer | MCP server (`mcp/` workspace package) → Claude writes pattern insights manually |

## Monorepo Structure

```
reality-check/
├── client/    # Svelte 5 + SvelteKit frontend
├── server/    # Bun + Hono backend
├── mcp/       # MCP server — own Bun workspace package (V2)
└── docs/
```

## Database Tables

### `daily_logs`
The core log. One row per day.

| Field | Type | Notes |
|---|---|---|
| id | text (uuid) | primary key |
| date | text | unique, YYYY-MM-DD |
| smoked | boolean | |
| was_worth_it | boolean | nullable, only set if smoked = true |
| mood | integer | 1–10 |
| focus_hours | real | |
| sleep_hours | real | nullable — filled via PATCH the following morning |
| social | text | enum: none / low / good |
| exercise | text | enum: none / light / solid |
| alcohol | text | enum: none / light / heavy |
| ate | text | enum: poor / okay / good |
| smoke_count | integer | nullable, only set if smoked = true |
| note | text | nullable, one-line |
| created_at | timestamp | |

### `pattern_insights`
Written by Claude via MCP tools. Read-only from the app's perspective. **Permanent — never auto-deleted.**

| Field | Type | Notes |
|---|---|---|
| id | text (uuid) | primary key |
| type | text | e.g. "smoking_trigger", "mood_correlation", "risk_score" |
| content | text | the human-readable insight |
| supporting_data | json | raw stats that back the insight |
| generated_at | timestamp | |
| days_analyzed | integer | how many days of data were used |

### `trigger_events`
V2 only. On-demand urge logging.

| Field | Type | Notes |
|---|---|---|
| id | text (uuid) | primary key |
| logged_at | timestamp | |
| trigger_type | text | enum: bored / stressed / alone / habit |
| did_smoke | boolean | nullable, filled in later |
| note | text | nullable |

## V1 Scope (Hardcoded)

Fields are fixed. No user configuration.

Tracked per day: smoked, was_worth_it, smoke_count, mood, focus_hours, social, exercise, alcohol, ate, note. Sleep is logged retroactively the next morning via `PATCH /api/log/:date`.

V1 features: daily check-in, instant post-log feedback, weekly table view.
V1 is done when I have used it for 7 consecutive real days.

## V2 Scope (After Real Data Exists)

- MCP server (`mcp/` package) exposing DB read/write tools to Claude Code
- Reality Mirror: pattern insight display (app reads `pattern_insights`)
- Trigger logging: on-demand urge capture to `trigger_events`
- Risk score: Claude writes a `type = "risk_score"` insight per analysis session

## MCP Pattern Detection Flow

1. I ask Claude to analyze my data
2. Claude calls MCP tools to read `daily_logs` (and `trigger_events` in V2)
3. Claude identifies patterns, correlations, triggers
4. Claude writes structured rows to `pattern_insights` via `write_insight` tool
5. The app reads and displays `pattern_insights` — no AI logic in the UI

Trigger: always manual. Never automated.

## Insight Rules

- Insights are permanent — no bulk delete, no auto-expiry
- Claude can delete individual stale insights via `delete_insight({ id })`
- The app UI never exposes a delete button

## Coding Standards

- TypeScript everywhere, strict mode
- Biome for formatting and linting — no ESLint, no Prettier
- Drizzle schema is the source of truth for types
- Hono routes are the only API surface — no tRPC
- No comments unless the WHY is non-obvious
- No feature flags, no backwards-compat shims
- No error handling for impossible cases

## What Not to Build

- Auth (single user, no login)
- Push notifications or reminders (pure habit)
- Data export in V1
- Charts or graphs in V1 (weekly table is enough)
- Any ML or AI logic in the app code itself
