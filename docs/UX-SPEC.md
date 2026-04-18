# UX Specification

## Design Principles

- **Simplicity over features** — one clear action per screen
- **Beauty through restraint** — no decorations, no icons that don't serve a purpose
- **Brutal honesty in copy** — plain language, no "great job!", no emojis in data
- **Speed** — every interaction must feel instant
- **Daily use** — this is used every single day; friction is the enemy

---

## Theme System

Two modes: **Dark** and **Light**. Toggled via a single button, persisted to localStorage.

**Dark mode palette**
- Background: `zinc-950`
- Surface: `zinc-900`
- Border: `zinc-800`
- Text primary: `zinc-100`
- Text secondary: `zinc-400`
- Accent: `white`

**Light mode palette**
- Background: `zinc-50`
- Surface: `white`
- Border: `zinc-200`
- Text primary: `zinc-900`
- Text secondary: `zinc-500`
- Accent: `zinc-950`

No brand colors. No blue accent. Monochrome by design.

---

## Screen 1 — Daily Check-In (`/`)

The only screen that matters. Everything else is secondary.

### Layout (Mobile)

```
┌─────────────────────────────┐
│  Reality Check    [☀/🌙]   │  ← header, theme toggle right
├─────────────────────────────┤
│                             │
│  Today, Apr 18              │  ← date, no greeting
│                             │
│  Smoked?   [No]  [Yes]      │  ← toggle buttons, not checkbox
│                             │
│  Was it worth it? [No][Yes] │  ← only visible if smoked = yes
│                             │
│  Mood      [  5  ] ←→       │  ← slider or segmented 1–10
│                             │
│  Sleep     [7.0 hrs]        │  ← number input, step 0.5
│  Focus     [3.0 hrs]        │
│                             │
│  Social    [None][Low][Good]│  ← 3-button group
│  Exercise  [None][Light][Solid]
│  Alcohol   [None][Light][Heavy]
│                             │
│  Note      [____________]   │  ← single line, optional
│                             │
│  [     Log Today     ]      │  ← full width CTA
│                             │
└─────────────────────────────┘
```

### Behavior

- On load: fetch today's log. If exists → populate fields (edit mode). If not → pre-fill from yesterday's values.
- Edit mode: button text changes to "Update Log"
- Smoked toggle: tapping "Yes" reveals "Was it worth it?" inline (no animation, just appears)
- Mood: segmented control 1–10 preferred over slider (easier to tap precisely on mobile)
- Sleep/Focus: number inputs with +/- steppers, step = 0.5
- Social/Exercise/Alcohol: 3-button segmented groups
- On submit: navigate to `/feedback`

### Desktop Adjustments

- Max width: `480px`, centered
- Everything else identical — this is not a dashboard on desktop, same single column

---

## Screen 2 — Instant Feedback (`/feedback`)

Shown immediately after logging. No navigation required — appears after submit.

### Layout

```
┌─────────────────────────────┐
│  ← Back                     │
├─────────────────────────────┤
│                             │
│  Logged.                    │  ← plain, no celebration
│                             │
│  ─────────────────────────  │
│                             │
│  You slept 1.5h less        │
│  than yesterday.            │
│                             │
│  Focus was 2h above         │
│  your 7-day average.        │
│                             │
│  Last time your mood was    │
│  this low, you smoked       │
│  later that day.            │
│                             │
│  ─────────────────────────  │
│                             │
│  [     View This Week     ] │
│                             │
└─────────────────────────────┘
```

### Behavior

- 2–4 comparison statements, plain text, no bullets
- Each statement is one factual observation, no judgment
- If there's not enough data for a comparison (< 2 days logged), show: "Not enough data yet. Keep logging."
- "View This Week" → `/week`
- Back arrow → `/` (check-in)

---

## Screen 3 — Weekly Table (`/week`)

A raw view of the last 7 days. Spot patterns visually.

### Layout

```
┌─────────────────────────────┐
│  ← Back         This Week   │
├─────────────────────────────┤
│                             │
│  Day    Mood  Smoke  Focus  Sleep │
│  ──────────────────────────────  │
│  Today   7     –     4.0    7.5  │
│  Fri     5     ●     2.0    6.0  │
│  Thu     8     –     5.5    8.0  │
│  Wed     4     ●     1.5    5.0  │
│  Tue     6     –     3.0    7.0  │
│  Mon     7     –     4.5    7.5  │
│  Sun     –     –      –      –   │  ← missed day
│                             │
│  ─────────────────────────  │
│  7-day: smoke 2/6 days      │
│  Avg mood: 6.2              │
│  Avg focus: 3.4h            │
│  Avg sleep: 6.8h            │
│                             │
└─────────────────────────────┘
```

### Behavior

- Smoking: `●` for yes, `–` for no
- Missed days: all cells show `–`, row slightly dimmed
- Summary row at bottom: plain stats, no labels like "Great week!"
- Horizontal scroll on table if needed on very small screens (< 360px)
- Tapping a row: no action in V1

---

## Screen 4 — Reality Mirror (`/mirror`) — V2

Displays Claude-written insights from `pattern_insights`. App is purely a reader here.

### Layout

```
┌─────────────────────────────┐
│  ← Back       Reality Mirror│
├─────────────────────────────┤
│                             │
│  Last analyzed: 3 days ago  │
│  Based on 30 days of data   │
│                             │
│  ─────────────────────────  │
│                             │
│  You smoked on 80% of days  │
│  where focus was under      │
│  2 hours.                   │
│                             │
│  ─────────────────────────  │
│                             │
│  Your mood averages 5.1 on  │
│  smoking days vs 7.4 on     │
│  clean days.                │
│                             │
│  ─────────────────────────  │
│                             │
│  No high-focus day followed │
│  a smoking night in the     │
│  last 30 days.              │
│                             │
│  ─────────────────────────  │
│                             │
│  [   Clear & Re-analyze ]   │  ← deletes insights, I then ask Claude
│                             │
└─────────────────────────────┘
```

### Empty State

```
│  No insights yet.           │
│                             │
│  Ask Claude to analyze      │
│  your data via MCP.         │
```

### Behavior

- Read-only — app never writes to `pattern_insights`
- "Clear & Re-analyze" deletes all rows from `pattern_insights`
- After clearing: empty state shown — I then manually ask Claude to re-analyze
- Insights ordered by `generated_at` desc

---

## Navigation

No bottom tab bar in V1. Navigation is contextual:

- `/` → submit → `/feedback` → "View This Week" → `/week`
- `/` has a nav link to `/week` (subtle, not prominent)
- `/mirror` accessible from `/week` or a settings-style menu (V2)

Keep it linear. The check-in screen is home base.

---

## Typography

- Font: system font stack (no Google Fonts, no external load)
- Headings: `text-sm font-medium tracking-widest uppercase` — sparse, not loud
- Body: `text-base` with `leading-relaxed`
- Numbers in the table: `font-mono`
- No font sizes above `text-xl` anywhere

---

## Interaction Details

- Button press: subtle scale `active:scale-95`, no bounce
- Segmented controls: instant selection, no confirm step
- Form submit: optimistic — show feedback immediately, handle error in background
- Theme transition: instant, no fade (fades are slow and feel unnecessary)
- No loading spinners for local DB calls — they're fast enough

---

## What the UI Must Never Do

- Show a streak counter
- Say "You're doing great!" or any variant
- Use green for good / red for bad color coding on logged values
- Add confetti or celebration on submit
- Show a progress bar toward a goal
- Suggest the user "try harder tomorrow"
