# Glossary

Terms used in Pomo's code, UI, and docs.

- **Workspace** - the single local database. There are no accounts or workspaces to switch between.
- **Project** - a named, colored grouping of tasks. Every task belongs to one project; unsorted tasks live in **Inbox**.
- **Task** - a unit of work with a title, optional notes, project, due date, estimate, and subtasks. Tasks are soft-deleted.
- **Subtask** - a lightweight checklist item inside a task. Subtasks do not carry estimates or sessions.
- **Estimate** - the planned number of pomodoros for a task, from 0 to 20. Zero means "not estimated".
- **Pomodoro (pom)** - one completed focus interval. Also called a **pip** when shown in the estimate rail.
- **Pip** - one segment in a task's estimate rail. A pip fills when a focus session for that task completes.
- **Focus session** - a recorded timer run with mode, status, planned duration, actual duration, start time, and optional task.
- **Session status** - `completed` (ran to the end), `abandoned` (reset while running or paused), or `skipped` (skipped before finishing).
- **Planned duration** - the timer length at the moment the session started, in seconds.
- **Actual duration** - elapsed time recorded for the session. Completed sessions include overrun; abandoned and skipped sessions record elapsed time.
- **Overrun** - time spent past the planned duration after a focus interval finishes. Pomo shows it honestly as `+mm:ss`.
- **Mode** - `focus`, `shortBreak`, or `longBreak`.
- **Interval** - the number of focus sessions before a long break. Configurable in settings.
- **Cycle position** - completed focus sessions since the last long break. Reaching the interval selects a long break.
- **Timer state** - the persisted snapshot: mode, status (`idle`, `running`, `paused`, `finished`), task, cycle position, and timestamps.
- **Today key** - the local calendar date in the configured time zone, formatted `yyyy-MM-dd`. "Today" in the app is derived from this, not the browser's UTC date.
- **Streak** - consecutive local calendar days with at least one completed focus session, or covered by a rescue token. Only the first completed focus of a day extends it; a missed day resets the run unless a rescue covers it. Streaks are global and all-time, never filtered by Stats period controls.
- **Rescue token** - earned on every 7th completed day (at most one held) and auto-spent on a past missed day. Derived from session history, never stored.
- **Rescued day** - a missed local calendar day covered by a rescue token, shown distinctly in the trail and heatmap. Never counted as active.
- **Streak day** - one local calendar day classified as `active`, `rescued`, `missed`, or `pending` for streak display.
- **Streak history** - the 52-week heatmap of active, missed, and future days.
- **Milestone** - a streak length worth celebrating: 3, 7, 14, 30, 60, 100, or 365 days.
- **Completion moment** - the inline kept or milestone animation shown after the first completed focus of the current local day. It never replays on load.
- **Daily goal** - the optional target for focus time per day. It is separate from the streak and does not determine whether the streak survives.
- **Stats period** - the focus-time window: `day`, `week`, `month`, or `all`. Stats period controls do not filter the streak.
- **Stats view** - the Stats composition: `overview`, `trends`, or `planning`.
- **Range preset** - the legacy stats window (`today`, `week`, `month`, `all`). It is accepted only for URL migration to **Stats period**.
- **Accuracy** - the share of estimated tasks whose actual completed pomodoros are within the estimate. Shown in Stats Planning.
- **Onboarding** - the first-run dialog that offers an empty workspace or example projects and tasks.
- **Backup** - a versioned JSON document containing projects, tasks, subtasks, sessions, settings, and timer state.
