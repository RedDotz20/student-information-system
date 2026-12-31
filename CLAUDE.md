# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Staff-only K-12 student information system (Philippine DepEd). React SPA talking directly to Supabase, no custom server. Setup and deployment: `README.md`. Detailed docs: `docs/00-index.md`.

## Commands

```bash
pnpm check                                # Biome lint + format + imports (writes)
pnpm lint && pnpm typecheck && pnpm test && pnpm build   # CI `check` job
pnpm exec vitest run path/to/file.test.ts # one file; add -t "name" for one test
pnpm test:e2e                             # Playwright + axe; needs db:start, local Supabase only
pnpm db:start                             # local Supabase (needs Docker)
pnpm db:reset                             # WIPES local data, re-applies migrations + seed
pnpm db:test                              # all pgTAP; one file: pnpm exec supabase test db <path>
pnpm db:types                             # regenerate database.types.ts after schema changes
```

## Architecture

- The database enforces the rules (RLS, checks, triggers, RPCs in `supabase/migrations/`); client Zod validation and route guards are UX only. Atomic multi-row work goes in Postgres functions called with `supabase.rpc`.
- `is_staff()` gates all data; `is_admin()` gates backup/restore. `staff` = logins, `staff_members` = personnel records.
- `src/features/<domain>/`: `schema.ts` (Zod), `api.ts` (Supabase calls), `queries.ts` (TanStack Query). Mutations also invalidate related domains.
- Use the `src/lib/supabase.ts` helpers (`unwrap*`, `searchFilters`) for Supabase calls. List pages keep filters in the URL and query server-side; copy `src/routes/_authed/students/index.tsx`.
- Accessibility target is WCAG 2.2 AA. Wrap form controls in `FormField` (it links label, hint and error), give every route a `head` with `pageTitle()` (no learner names), name every `Table`, and render `UnsavedChanges` where typing can be lost.
- Keep logic pure and testable (`grades/compute.ts`, `import/parse/*`); pass `today` as an argument.
- Excel: `read-excel-file` / `write-excel-file` only; npm `xlsx` has a known CVE.

## Data and schema rules

- Grades: `-1` Nursery, `0` Kinder, `1`–`12`. Grade, section and status belong to `enrollments`, not `students`. Final grades and averages are computed, never stored.
- Enums are `text` + check constraints: change the TypeScript list and the constraint together. Save blank optional fields as `null`.
- Functions are redefined across migrations; start from the latest definition (`import_school_year` has five). The backup table list is in `export_backup_data()`; `export_backup()` only checks, logs and calls it.
- New tables need `is_staff()` RLS, no `anon` grants, and `set_updated_at()` + `audit_row_change()` triggers. Record tables must also be added to `export_backup_data()`, `restore_backup()` and `backupTables` (`src/features/backup/api.ts`), or backups omit them.
- New tables and RPCs need a pgTAP test that anon and non-staff are refused. Bug fixes start with a failing test. Synthetic data only, never real learner data.
- Never run `supabase/seed.sql` on a hosted project (public password). Don't hand-edit `src/routeTree.gen.ts` or `src/types/database.types.ts`.
