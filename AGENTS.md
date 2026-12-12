<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Pomo — agent notes

Pomo is a local-first Pomodoro and task-estimation app. Next.js App Router, React 19, TypeScript, PGlite + Drizzle, Tailwind v4, Radix, Zustand. No accounts, cloud, or telemetry.

## Commands

- `pnpm dev` — dev server on http://localhost:3000.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (Vitest), `pnpm test:e2e` (Playwright).
- `pnpm format` / `pnpm format:check` — Prettier with Tailwind class sorting.
- `pnpm build` — production build.
- `pnpm db:generate` / `pnpm db:migrate` — Drizzle schema and migrations.
- `pnpm exec depcruise src --config .dependency-cruiser.cjs` — architecture boundaries.

## Before changing code

- Read the Next 16 docs in `node_modules/next/dist/docs/` — this version has breaking changes.
- Pages are dynamic; call `await connection()` before DB access. `searchParams` is a Promise.
- Run `pnpm exec next typegen` after adding routes if `PageProps` types are missing.

## Architecture

- `src/app` — routes, layouts, metadata, export route.
- `src/features/<area>` — feature UI, actions, services, pure logic.
- `src/db` — schema, PGlite client, repositories, seed.
- `src/components/ui` — Radix/Tailwind primitives.
- `src/lib` — domain types, dates, formatting, validation, action results.
- Boundaries: features must not import `src/app`; UI primitives must not import features. Enforced by dependency-cruiser.
- Reads use RSC + repository functions; writes use Server Actions returning `ActionResult<T>`.
- Keep pure logic (timer machine, quick-add parser, stats aggregation) out of components and test it with Vitest.

## Data and timer invariants

- Local data lives in PGlite at `.data/pglite`; override with `POMO_DATA_DIR`. Never commit `.data`.
- Completed pips are derived from `focus_sessions` (`mode = "focus"`, `status = "completed"`), not stored counters.
- Streaks are derived from completed focus sessions, one per local calendar day. A missed day resets the run unless a rescue token covers it (earned per 7 completed days, cap 1, auto-spent, marked rescued — never active). Streaks are all-time and never filtered by Stats period controls. See ADR 0005.
- Stats period/view switching is client-side state over a server-loaded dataset (`features/stats/stats-shell.tsx`); do not reintroduce per-click server refetches for tab changes. Aggregates are pure (`compute.ts`/`aggregate.ts`) and view-lazy.
- Only focus sessions are logged. Finished sessions log `actualSeconds` including overrun; skipped/abandoned log elapsed time.
- Reset of a finished focus logs completed; reset of a running or paused focus logs abandoned.
- Settings changes apply to the next session; an idle timer syncs to the new duration.
- Completing or deleting a task with an active timer finalizes the timer first.
- `useTimerActions.finalize("complete")` dispatches `pomo:focus-completed`; Today and Focus mount `StreakMoment` inline, and the event never replays on load.

## UI conventions

- Use design tokens in `src/app/globals.css`; no hardcoded hex in components except project colors.
- Small signal-colored text uses `text-signal-strong` for AA contrast; `--signal` is for fills, borders, and icons.
- Use the shared primitives (`Button`, `Dialog`, `Select`, `Slider`, `PipRail`, etc.) and the existing type and spacing scale.
- Lottie assets stay local in `src/components/motion/lottie-assets/`, use signal tokens only, and must have a reduced-motion fallback. Do not autoplay long looping motion; the ember plays once.
- Tailwind classes are sorted by Prettier; run `pnpm format` before finishing.
- Accessibility is a gate: label every control, `aria-label` icon buttons, use `role="img"` for labeled non-image indicators, and avoid prohibited ARIA on Radix roots. The E2E suite runs axe checks on Today and every Stats view.
- Radix `SelectValue` needs explicit children when the selected item may not be mounted; otherwise the trigger renders empty on first paint.

## Testing

- Unit/integration: `pnpm test`; DB tests use `createDatabase({ dataDir: "memory://" })`.
- E2E: `pnpm test:e2e`. It starts its own dev server on port 3100 with `.data/e2e-pglite` and deletes that directory first. Stop any `pnpm dev` on the same checkout first — Next 16 allows only one dev server per directory.
- Use `http://localhost`, never `http://127.0.0.1`, for browser automation: HMR and hydration fail on 127.0.0.1 in this setup.
- Install the matching browser with `pnpm exec playwright install chromium`.

## Working agreements

- Do not commit unless explicitly asked.
- Keep changes scoped; check existing patterns before adding dependencies.
- Prefer server components; add `"use client"` only where interaction requires it.
