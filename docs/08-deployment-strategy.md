# Student Information System — Deployment Strategy

**Status:** Living doc · **Last updated:** 2026-11-22 · **Current state:** local only. No hosted project is linked yet.

## Targets

| Part | Where | How |
|---|---|---|
| Frontend | Any static host (Vercel, Netlify, Cloudflare Pages…) | `pnpm build` → serve `dist/`, with every path falling back to `index.html` |
| Database, Auth and Storage | A hosted Supabase project | `pnpm db:link` and `pnpm db:push` |
| Email templates | Supabase dashboard | Paste in `supabase/templates/invite.html` and `recovery.html` |

The README's "Option B: hosted Supabase" section has the step-by-step first-time setup. Follow it
instead of repeating it here.

## Environments

| Env | Database | Seed | Who uses it |
|---|---|---|---|
| Local | Docker (`pnpm db:start`) | `supabase/seed.sql` (sample learners and a local login) | Developers |
| Production | Hosted Supabase | **Never seeded.** The seed's login has a published password. | Registrar |

Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured; `src/lib/env.ts` checks them.
Never put a `service_role` key into a `VITE_*` variable.

## Release steps

1. Open a pull request. CI must pass: lint, typecheck, unit tests, build and the database tests.
2. Merge to `main`.
3. **Back up the hosted database** if the release contains a migration (Dashboard → Database → Backups, or `pg_dump`).
4. Run `pnpm db:push` to apply the new migrations.
5. Deploy the frontend build.
6. Check the release: sign in, open the dashboard and one report, and check the browser console for 4xx errors.

Migrations must work with the old frontend still running. Use expand/contract:

1. Add the new column or table.
2. Backfill it.
3. Switch the UI over.
4. Drop the old column or table in a **later** release.

Phases 1 and 3 expanded the schema, and phase 8 removed the old parts. See [Changes by Phase](./10-phase-changes.md).

## First production rollout

1. Create the project and push all migrations (`20261120010041` … `20261122000000`). On an empty database the phase 8 guard passes with nothing to check.
2. Invite the registrar and grant them staff access. See the README "Access control" section.
3. Fill in the school profile in Settings, including the principal's name.
4. Create the school year and set it as current. Import the workbook on `/import`, review the preview, then commit.

## Rollback

| What failed | Rollback |
|---|---|
| Frontend | Redeploy the previous build |
| Additive migration (new table, column or function) | Write a new migration that reverses it. Never edit an applied migration. |
| Destructive migration (such as phase 8) | **Restore the backup from step 3.** Dropped data cannot be rebuilt from migrations. |
| Bad import | Fix the workbook and import again: rows are updated, not duplicated. Use `audit_log` to see what changed. |

## Gaps

| Gap | Risk | Suggested fix |
|---|---|---|
| No deploy pipeline | Manual steps can be skipped | Add a protected GitHub Actions job for `db push`, plus host auto-deploy from `main` |
| No client error tracking | Failures in the browser go unnoticed | Add an error tracker (for example Sentry) with personal data scrubbed |
| Backups depend on the Supabase plan | Daily backups only, or none on the free tier | Use a plan with point-in-time recovery, or a scheduled `pg_dump` to private storage |
