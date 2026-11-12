# 0001 — Local-first storage with PGlite and Drizzle

- Status: accepted
- Date: 2026-11-09

## Context

Pomo is a personal productivity app with no accounts, cloud sync, or telemetry. The app still needs relational data: projects, tasks, subtasks, sessions, settings, and timer state. A browser-only store (localStorage or IndexedDB) would make server rendering, migrations, and multi-table queries awkward.

## Decision

Store data in a single embedded PostgreSQL database using PGlite, accessed through Drizzle ORM. The database lives at `.data/pglite` by default and can be relocated with `POMO_DATA_DIR`. Migrations are SQL files in `drizzle/` and run automatically when the database is first opened.

## Consequences

- One process owns the data; PGlite is not a multi-client network database. The app is designed for a single local user.
- SQL, constraints, and migrations are available without a separate database server.
- Server components and server actions share the same database client through a singleton.
- Tests use `createDatabase({ dataDir: "memory://" })` for isolation.
- Backup and restore remain explicit JSON operations rather than filesystem sync.
