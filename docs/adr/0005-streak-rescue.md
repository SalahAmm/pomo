# 0005 — Streak rescue tokens

- Status: accepted
- Date: 2026-12-10

## Context

A strict missed-day reset is honest but brittle: one missed day can demotivate people out of returning at all (Duolingo's published streak research shows flexibility mechanisms raise daily activity rather than encouraging more missed days). At the same time, silently rewriting a missed day as completed would falsify the record that streaks, heatmaps, and today-status all derive from.

## Decision

Derive rescue tokens from the completed-day history in `src/features/streak/streak.ts`, exactly like streaks themselves (ADR 0004):

- Earn one token on every 7th completed day; hold at most one.
- A token auto-spends on the first past missed day. That day counts toward the run but is marked `rescued` in the trail, heatmap, and history — never `active`.
- Today is never rescued; it stays pending until the day ends.
- A second consecutive missed day resets the run. Rescued days do not earn rescues.

## Consequences

- Histories shorter than 7 completed days behave exactly as the strict model.
- The streak number can include rescued days; the trail/heatmap always shows which days were rescued, so the record stays truthful.
- No stored counters: reset, delete, and backup import recompute tokens, runs, and marks consistently.
- The copy must never call a rescued day "completed" or "focused".
