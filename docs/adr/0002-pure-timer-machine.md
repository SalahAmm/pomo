# 0002 — A pure timer machine behind server actions

- Status: accepted
- Date: 2026-11-09

## Context

The timer is the core of Pomo. It must handle start, pause, resume, finish, reset, skip, mode changes, task changes, overrun, long-break intervals, persistence, and keyboard shortcuts. Embedding those rules in React components would make them hard to test and easy to drift between the dock, the Focus stage, and shortcuts.

## Decision

Model the timer as a pure state machine (`src/features/timer/state-machine.ts`) with explicit events and a snapshot containing mode, status, task, cycle position, and timestamps. Components dispatch events. A client provider hydrates the snapshot, ticks every 500 ms, auto-finishes, and calls server actions for persistence. Server actions return `ActionResult<T>`; the database stores the authoritative snapshot and the session log.

## Consequences

- Timer transitions are unit-tested without React or a database.
- The dock, Focus page, and keyboard shortcuts share the same transitions.
- Time is derived from timestamps rather than incremented counters, so reloads and sleep do not drift.
- Session logging is explicit: only focus sessions are recorded, with completed, abandoned, or skipped status.
- Settings changes apply to the next session; an idle timer syncs to the new duration.
