# 0004 — Derive progress and stats from focus sessions

- Status: accepted
- Date: 2026-11-09

## Context

Pips, streaks, daily totals, project breakdowns, and estimate accuracy all depend on completed focus work. Storing denormalized counters on tasks or days would create two sources of truth and make reset, delete, import, and task reassignment error-prone.

## Decision

Treat `focus_sessions` as the source of truth. A pip is a completed focus session with `mode = "focus"` and `status = "completed"` for a task. Streaks, heatmaps, daily totals, and accuracy are computed from sessions and tasks at read time in `src/features/stats/aggregate.ts` and repository queries.

## Consequences

- Completing, deleting, or reassigning a task cannot leave stale counters.
- Backup import and workspace reset only need to move sessions, tasks, and settings.
- Aggregation is pure and unit-tested; the cost is acceptable for a local, single-user dataset.
- Skipped and abandoned sessions still record elapsed time and appear in session history, but they never fill pips or count toward completed pomodoros.
