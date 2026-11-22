# Student Information System — Technical Setup

**Status:** Living doc · **Last updated:** 2026-11-22

The [README](../README.md) is the source for installing, running and the script list. This page adds
only what the README does not cover: the project layout rules and known problems.

## Requirements

- Node.js 24. `.nvmrc` sets the version; `package.json` needs at least Node 20.
- pnpm, through `corepack enable`. The exact version is pinned in `packageManager`.
- Docker, for local Supabase.
- Optional: `psql` 15 or newer, to inspect the local database at `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.

## Daily loop

```powershell
pnpm db:start
```

```powershell
pnpm dev
```

Sign in at http://localhost:5173 with the local seed account given in the README. It is for local use only.

## Adding things

| To add… | Do this |
|---|---|
| A table or column | Write a new migration. Never edit an applied migration. Then run `pnpm exec supabase migration up`, `pnpm db:types` and `pnpm db:test`. |
| A route | Add a file under `src/routes/_authed/`. Run `pnpm dev` or `pnpm exec vite build` once to regenerate `routeTree.gen.ts` **before** `pnpm typecheck`. |
| A feature | Add `src/features/<domain>/` with `schema.ts`, `api.ts`, `queries.ts` and tests beside the code. See [Architecture §3](./02-architecture.md#3-module-boundaries). |
| A shadcn component | `npx shadcn@latest add <name>`. The files go in `src/components/ui/`. |
| A report | An entry in `rosterReports` (`src/features/reports/roster-reports.ts`), or a route under `reports/` for a custom layout |

`pnpm db:reset` wipes the local database and loads it again from the migrations and `seed.sql`. Any data
you imported locally is lost.

## Before you push

Run the same checks as CI:

```powershell
pnpm lint; pnpm typecheck; pnpm test; pnpm build; pnpm db:test
```

## Known problems

| Problem | Fix |
|---|---|
| `supabase start` fails because port `54322` is not available (Windows) | Windows reserved ports 54260–54359 after a reboot. In an **Administrator** PowerShell, run `net stop winnat`, then `pnpm db:start`, then `net start winnat`. Without admin rights you get `System error 5 … Access is denied`. |
| `Cannot connect to the Docker daemon` | Start Docker Desktop |
| `tsc` cannot find a new route | The route tree is stale. Run `pnpm exec vite build`, or start `pnpm dev`. |
| `git status` lists about 45 files that look unchanged | Line endings only (CRLF vs LF). Check with `git diff --ignore-cr-at-eol --stat`, and stage files by explicit path. |
| `pnpm db:types` prints "Generated TypeScript is unformatted" | Safe to ignore. Biome ignores the generated file. |

## Data you must not commit

Never put the real workbook, or any export of real learners or staff, in the repository: not in fixtures,
not in screenshots. Tests use synthetic data only. See [Security](./09-security-strategy.md#personal-data).
