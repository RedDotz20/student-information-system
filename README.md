# Student Information System

A small student information system (students, courses, enrollments and grades) built with:

| Concern            | Tool                                                  |
| ------------------ | ----------------------------------------------------- |
| UI                 | React 19 + TypeScript, Vite                           |
| Routing            | TanStack Router (file-based, type-safe, route guards) |
| Server state       | TanStack Query                                        |
| Backend / database | Supabase (Postgres, Auth, Row Level Security)         |
| Components         | shadcn/ui (Radix + Tailwind CSS v4)                   |
| Validation         | Zod (forms, URL search params, env vars)              |
| Lint + format      | Biome                                                 |

Supabase runs **locally in Docker** (fully offline) or **hosted on supabase.com**. The app code is
the same either way; only `.env.local` changes.

## Prerequisites

- Node.js 20+ and npm
- Docker (Docker Desktop, OrbStack, Rancher, or Docker Engine), for local Supabase only

The Supabase CLI is a dev dependency, so you don't need a global install. The `npm run db:*` scripts
use it.

## Option A: local Supabase (offline)

```bash
npm install
npm run db:start      # first run pulls the Docker images; applies migrations + seed
npm run db:status     # prints the API URL and Publishable key
cp .env.example .env.local   # paste the URL + Publishable key from db:status
npm run dev           # http://localhost:5173
```

Sign up at `/signup`. Email confirmation is off locally (`supabase/config.toml` →
`[auth.email] enable_confirmations = false`), so you're logged in straight away.

Local services:

| Service                   | URL                                                       |
| ------------------------- | --------------------------------------------------------- |
| App                       | http://localhost:5173                                     |
| Supabase API              | http://127.0.0.1:54321                                    |
| Supabase Studio (DB UI)   | http://127.0.0.1:54323                                    |
| Mailpit (captured emails) | http://127.0.0.1:54324                                    |
| Postgres                  | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

Stop the stack with `npm run db:stop` (data is kept). `npm run db:reset` wipes the database and
re-applies migrations plus `supabase/seed.sql`.

## Option B: hosted Supabase (online)

1. Create a project at <https://supabase.com/dashboard>.
2. Link the repo and push the schema:

   ```bash
   npx supabase login
   npm run db:link -- --project-ref <your-project-ref>
   npm run db:push            # applies supabase/migrations/* to the hosted database
   ```

3. In the dashboard, go to **Project Settings → API Keys** and copy the Project URL and the
   **Publishable key** into `.env.local`. The commented "Hosted" block in `.env.example` shows the
   format.
4. In **Authentication → URL Configuration**, add your app URL (e.g. `http://localhost:5173` and your
   production domain) to the redirect URLs.
5. `npm run dev`.

Hosted projects require email confirmation by default. After sign-up, confirm through the email
link, then sign in.

Seed data is **not** pushed to hosted projects. To load it anyway, run `supabase/seed.sql` in the
dashboard's SQL editor, or use `npx supabase db push --include-seed`.

To deploy the frontend, run `npm run build` and serve `dist/` on any static host (Vercel, Netlify,
Cloudflare Pages…). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the host's
environment, and configure SPA fallback to `index.html`.

## Changing the database schema

```bash
npm run db:migration:new add_sections   # creates supabase/migrations/<timestamp>_add_sections.sql
# edit the SQL…
npm run db:reset                        # re-apply locally
npm run db:types                        # regenerate src/types/database.types.ts
npm run db:push                         # when ready, apply to the hosted project
```

If you changed tables in Studio instead, `npm run db:diff -- <name>` writes the diff to a new
migration. `npm run db:types:remote` generates types from the linked hosted project.

## Scripts

| Script                               | What it does                                      |
| ------------------------------------ | ------------------------------------------------- |
| `dev`                                | Vite dev server (also regenerates the route tree) |
| `build`                              | Type-check and production build                   |
| `typecheck`                          | `tsc -b`                                          |
| `lint`                               | Biome lint                                        |
| `format`                             | Biome format (write)                              |
| `check`                              | Biome lint + format + organize imports (write)    |
| `db:start` / `db:stop` / `db:status` | Manage the local Supabase stack                   |
| `db:reset`                           | Recreate the local DB from migrations and seed    |
| `db:migration:new`                   | New empty migration                               |
| `db:diff`                            | Generate a migration from local schema changes    |
| `db:types`                           | Generate TS types from the local DB               |
| `db:types:remote`                    | Generate TS types from the linked hosted DB       |
| `db:link` / `db:push`                | Link to and push migrations to a hosted project   |

## Project structure

```
src/
  routes/                 # TanStack Router file-based routes
    __root.tsx            # root layout (toaster, devtools); router context = { queryClient }
    login.tsx, signup.tsx # public auth pages
    _authed.tsx           # pathless layout: redirects to /login without a session
    _authed/              # dashboard, students, courses, enrollments
  features/<domain>/
    schema.ts             # Zod schemas (form validation)
    api.ts                # typed Supabase calls
    queries.ts            # TanStack Query options + mutation hooks
    *-form.tsx            # react-hook-form + zodResolver forms
  components/ui/          # shadcn/ui (generated; `npx shadcn@latest add <name>`)
  lib/env.ts              # Zod-validated env vars
  lib/supabase.ts         # typed Supabase client + error helpers
  types/database.types.ts # generated by `npm run db:types`
supabase/
  config.toml             # local stack config
  migrations/             # schema (tables, triggers, RLS policies)
  seed.sql                # local sample data
```

## Security notes

- Row Level Security is enabled on every table. The policies allow any **signed-in** user to
  read and write, which suits a single-school admin tool. Tighten them (for example with a
  `role` claim or an `admins` table) before giving accounts to students.
- Only the publishable (anon) key ships to the browser. Never put the secret or `service_role`
  key in a `VITE_*` variable.
