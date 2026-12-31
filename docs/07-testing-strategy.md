# Student Information System — Testing Strategy

**Status:** Living doc · **Last updated:** 2026-12-31 (190 unit tests, 121 database tests)

## Principle

Most rules in this system live in two places, and each place has its own kind of test:

1. **The database.** Constraints, triggers, RLS policies and RPCs are tested with pgTAP against a real local Postgres. There are no mocks.
2. **Pure TypeScript functions.** Parsing, grade math, report rows and summaries are tested with Vitest on plain data. They need no network, clock or database.

React components and the `api.ts` glue have no unit tests. Typecheck, the browser tests and manual checks cover them.

## Levels

| Level | Tool | Where | Run |
|---|---|---|---|
| Unit | Vitest | `src/**/*.test.ts`, next to the code | `pnpm test` |
| Database | pgTAP | `supabase/tests/*_test.sql` | `pnpm db:test` (needs `pnpm db:start`) |
| Browser | Playwright, axe | `e2e/*.spec.ts` | `pnpm test:e2e` (needs `pnpm db:start`; first run: `pnpm exec playwright install chromium`) |
| Static | TypeScript strict, Biome | whole repo | `pnpm typecheck`, `pnpm lint` |
| Manual end-to-end | Browser on `pnpm dev` | — | Per phase, before commit |

## What each suite covers

| Area | Unit tests | Database tests |
|---|---|---|
| Access control | — | `staff_access_test.sql`: anon is refused; a signed-in non-staff user sees and changes nothing; staff can |
| Foundation and audit | `audit/api.test.ts` | `foundation_test.sql`: one current year, audit rows with the acting user |
| Learners and enrollment | `students`, `enrollments`, `sections/class-list`, `lib/grade-levels` | `student_profile_test.sql`, `k12_enrollment_test.sql`: section and grade consistency, strand rules |
| Import | `import/parse/*`: LRN, registration number, level, date, NEW/OLD typos, document tokenizer, subsidies, staff merge, reconciliation | `import_school_year_test.sql`: can be run twice safely, matching order, staff only |
| Documents | `documents/missing.test.ts` | `student_documents_test.sql`: types, missing rows have no scan, storage policy |
| Subsidies and LIS | `reports/roster-reports.test.ts` | `subsidies_lis_test.sql`: ESC only for Grades 7–10, SHS voucher only for Grades 11–12 |
| Personnel | `personnel/schema.test.ts`, `reports/personnel-reports.test.ts` | `staff_members_test.sql`: adviser linking for active staff only, keeps a hand-picked adviser |
| Reports and rollover | `reports/export.test.ts`, `dashboard/summary.test.ts` | `rollover_school_year_test.sql` |
| Grades and SF9 | `grades/compute.test.ts` (rounding, MAPEH, per-semester general average), `grades/schema.test.ts` | `grades_sf9_test.sql`: grade triggers, attendance limit, `copy_subjects` |
| Contract | — | `contract_legacy_test.sql`: legacy tables and columns are gone |

## Rules

- **Prove denial.** Every new table or RPC gets a pgTAP test that proves anon and non-staff users are refused.
- **Bug fixes start with a test.** Write a regression test that fails first, then fix the code.
- **Synthetic data only.** Fixtures are made-up rows built in the test. **Never** use the real workbook or real names or LRNs, not even with the names masked.
- **Deterministic.** Pure functions take `today` as an argument instead of reading the clock. pgTAP tests run inside `begin … rollback`, so they leave nothing behind.
- **Audit actions are lowercase.** Assertions on `audit_log.action` use `'insert'`, `'update'` and `'delete'`.
- **No flaky retries.** If a test is flaky, fix it or quarantine it with a ticket.

## CI

`.github/workflows/ci.yml` runs on every pull request and on every push to `main`. It has three jobs:

- **`check`:** lint, typecheck, unit tests, build.
- **`db`:** starts Supabase from scratch (all migrations and the seed), then runs pgTAP. This is the only run that proves a fresh `db reset` works.
- **`e2e`:** starts local Supabase, builds the app, then runs the browser tests.

## Browser tests

- They sign in with the seed account, refuse a non-local Supabase URL, and block every write to the tables.
- `axe.spec.ts` checks every page against WCAG 2.2 A and AA in light and dark, and that nothing but tables scrolls sideways at 320 px. Add new pages to its list.
- `theme/contrast.test.ts` (Vitest) checks the colour tokens for all six accents, because axe sees only the active one.
- axe finds only some problems. Before a release, also check by hand: keyboard only from sign-in to printing a report card, a screen reader (NVDA), 400% zoom and Windows high contrast.

## Gaps

| Gap | Risk | Suggested fix |
|---|---|---|
| Browser tests do not save anything | A broken import → enroll → grade → SF9 path is caught only by hand | Add a flow that writes, on a throwaway database |
| No coverage threshold | Logic in `compute.ts` and `parse/*` could lose tests unnoticed | Set a Vitest coverage threshold on those folders only |
