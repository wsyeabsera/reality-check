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
| Frontend | Svelte 5 (Runes reactivity) |
| Routing | TanStack Router (file-based, fully typed) |
| Styling | Tailwind v4 + shadcn-svelte |
| Linting | Biome (replaces ESLint + Prettier) |
| Backend | Bun runtime + tRPC |
| ORM | Drizzle ORM |
| Database | Turso (libSQL / SQLite) |
| AI Layer | MCP server exposing DB tools → Claude writes pattern insights manually |

## Database Tables

### `daily_logs`
The core log. One row per day.

| Field | Type | Notes |
|---|---|---|
| id | text (uuid) | primary key |
| date | date | unique, one per day |
| smoked | boolean | |
| was_worth_it | boolean | nullable, only set if smoked = true |
| mood | integer | 1–10 |
| focus_hours | real | |
| sleep_hours | real | |
| social | text | enum: none / low / good |
| exercise | text | enum: none / light / solid |
| alcohol | text | enum: none / light / heavy |
| ate | text | enum: poor / okay / good |
| smokeCount | integer | nullable, only set if smoked = true |
| note | text | nullable, one-line |
| created_at | timestamp | |

### `pattern_insights`
Written by Claude via MCP tools. Read-only from the app's perspective.

| Field | Type | Notes |
|---|---|---|
| id | text (uuid) | primary key |
| type | text | e.g. "smoking_trigger", "mood_correlation", "focus_pattern" |
| content | text | the human-readable insight |
| supporting_data | jsonb | raw stats that back the insight |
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

These fields are fixed. No user configuration. No adding/removing fields.

Tracked per day: smoked, was_worth_it, mood, focus_hours, sleep_hours, social, exercise, alcohol, note.

V1 features: daily check-in, instant post-log feedback, weekly table view.
V1 is done when I have used it for 7 consecutive real days.

## V2 Scope (After Real Data Exists)

- Reality Mirror: pattern insight display (powered by Claude via MCP)
- MCP server: exposes `daily_logs` read tools + `pattern_insights` write tools
- Trigger logging: on-demand urge capture
- Risk prediction: Claude-computed, written to `pattern_insights`

## MCP Pattern Detection Flow

1. I ask Claude to analyze my data
2. Claude calls MCP tools to read `daily_logs`
3. Claude identifies patterns, correlations, triggers
4. Claude writes structured rows to `pattern_insights` via MCP write tool
5. The app reads and displays `pattern_insights` — no AI logic in the UI

Trigger: always manual. Never automated.

## Coding Standards

- TypeScript everywhere, strict mode
- Biome for formatting and linting — no ESLint, no Prettier
- Drizzle schema is the source of truth for types
- tRPC procedures are the only API surface — no raw REST routes
- No comments unless the WHY is non-obvious
- No feature flags, no backwards-compat shims
- No error handling for impossible cases

## What Not to Build

- Auth (single user, no login)
- Push notifications or reminders (pure habit)
- Data export in V1
- Charts or graphs in V1 (weekly table is enough)
- Any ML or AI logic in the app code itself
