# Pomo

Pomo is a local-first Pomodoro and task-estimation app built around a daily focus streak. One completed focus session per local day keeps the streak alive; each finished focus session also fills task estimate pips. No accounts, cloud, or telemetry.

## Features

- Streak-first Today view: daily status, a seven-day trail, longest streak, next milestone, and a persistent local Lottie ember.
- Inline streak moments after the first completed focus of the day, with distinct kept and milestone animations.
- Timer with focus, short break, and long break modes; pause/resume, skip, reset, overrun, auto-start, chime, wake lock, and keyboard shortcuts.
- Projects, tasks, subtasks, due dates, quick add (`~3`, `3p`, `#project`), and task-linked focus sessions.
- Estimate pips that fill from completed focus sessions, with an honest overrun indicator.
- Stats with Day, Week, Month, and All-time focus periods plus Overview, Trends, and Planning views.
- Overview: focus-time hero, adaptive chart, project breakdown, weekday rhythm, and day session log.
- Trends: 52-week streak history, twelve-week focus trend, personal records, and all-time session quality.
- Planning: estimate accuracy, overruns, and tasks without estimates.
- Settings: durations, long-break interval, daily goal, sound, week start, and time zone; backup import, reset, and example data.
- Light, dark, and system themes; responsive shell; command palette (`Cmd/Ctrl+K`); accessible Radix UI.
- Local, token-themed Lottie assets with reduced-motion fallbacks and no network requests.

## Stack

Next.js 16 (App Router) - React 19 - TypeScript - Tailwind CSS v4 - Radix UI - Motion - Lottie - Zustand - PGlite - Drizzle ORM - Zod - date-fns - d3-scale/d3-shape - Vitest - Playwright.

## Getting started

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. The first run shows onboarding; choose "Start with examples" or "Start empty". Data is stored locally in `.data/pglite`.

### Data

- Override the data directory with `POMO_DATA_DIR=/path/to/data`.
- Migrations live in `drizzle/` and run automatically on first DB access.
- Export JSON or CSV from Settings, or fetch `/api/export?format=json|csv`.
- Import a Pomo JSON backup from Settings. Reset and re-seed from Settings > Data.

## Streak model

- A streak counts consecutive local calendar days with at least one completed focus session.
- Only the first completed focus session of a day extends the streak; further sessions still count as focus time and completed pomodoros.
- A missed day resets the streak. There are no freezes, repairs, or goal-based streak rules.
- The streak is global and all-time. Stats period controls never filter it.
- The daily focus goal is a separate optional target and does not determine whether the streak survives.
- Milestones are 3, 7, 14, 30, 60, 100, and 365 days.
- Completion moments appear only for a session started and completed on the current local day and never replay on page load.

## Scripts

| Command             | Description                                        |
| ------------------- | -------------------------------------------------- |
| `pnpm dev`          | Start the dev server on port 3000                  |
| `pnpm build`        | Production build                                   |
| `pnpm start`        | Serve the production build                         |
| `pnpm lint`         | ESLint                                             |
| `pnpm typecheck`    | TypeScript, no emit                                |
| `pnpm test`         | Vitest unit and integration tests                  |
| `pnpm test:e2e`     | Playwright E2E; starts its own server on port 3100 |
| `pnpm format`       | Prettier with Tailwind class sorting               |
| `pnpm format:check` | Verify formatting                                  |
| `pnpm db:generate`  | Generate a Drizzle migration                       |
| `pnpm db:migrate`   | Run migrations against the local database          |

E2E tests use a separate data directory, `.data/e2e-pglite`, which is deleted before each run. Stop any `pnpm dev` on the same checkout first: Next 16 allows one dev server per directory.

## Architecture

- `src/app` - routes, layouts, metadata, and the export route.
- `src/features/<area>` - feature UI, server actions, services, and pure logic.
- `src/db` - schema, PGlite client, repositories, and seed data.
- `src/components/ui` - Radix/Tailwind primitives.
- `src/components/motion` - shared Motion and Lottie primitives plus local animation assets.
- `src/lib` - domain types, dates, formatting, validation, and action results.

Reads use React Server Components and repository functions. Writes use Server Actions that return `ActionResult<T>`. The timer machine, quick-add parser, streak calculation, and stats aggregation are pure modules with unit tests. Feature modules may not import `src/app`, and UI primitives may not import features; dependency-cruiser enforces both.

## Design

Pomo uses a Signal / Swiss-precision visual system: warm paper surfaces, a single red signal accent, Instrument Sans for UI, Instrument Serif for display, hairline rules, and mini timer rings instead of tomato illustrations. Tokens live in `src/app/globals.css`. Small signal-colored text uses `--signal-strong` to meet AA contrast. Streak is the page-level hero on Today; focus time remains complete but secondary. Lottie assets use only signal tokens and fall back to static shapes when reduced motion is on.

## Docs

- [GLOSSARY.md](GLOSSARY.md) - domain vocabulary.
- [docs/adr](docs/adr) - architecture decisions.
- [AGENTS.md](AGENTS.md) - notes for coding agents.
