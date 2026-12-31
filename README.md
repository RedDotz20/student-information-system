# Student Information System

A K-12 student information system (learners, school years, sections and enrollments) built with:

| Concern            | Tool                                                  |
| ------------------ | ----------------------------------------------------- |
| UI                 | React 19 + TypeScript, Vite                           |
| Routing            | TanStack Router (file-based, type-safe, route guards) |
| Server state       | TanStack Query                                        |
| Backend / database | Supabase (Postgres, Auth, Row Level Security)         |
| Components         | shadcn/ui (Radix + Tailwind CSS v4)                   |
| Validation         | Zod (forms, URL search params, env vars)              |
| Lint + format      | Biome                                                 |

Full system documentation (requirements, architecture, data model, API, security, and changes by
phase) is in [`docs/`](docs/00-index.md).

Supabase runs **locally in Docker** (fully offline) or **hosted on supabase.com**. The app code is
the same either way; only `.env.local` changes.

## Prerequisites

- Node.js 20+ and pnpm (`corepack enable`)
- Docker (Docker Desktop, OrbStack, Rancher, or Docker Engine), for local Supabase only

The Supabase CLI is a dev dependency, so you don't need a global install. The `pnpm db:*` scripts
use it.

## Option A: local Supabase (offline)

```bash
pnpm install
pnpm db:start      # first run pulls the Docker images; applies migrations + seed
pnpm db:status     # prints the API URL and Publishable key
cp .env.example .env.local   # paste the URL + Publishable key from db:status
pnpm dev           # http://localhost:5173
```

Sign in at `/login` as **staff@example.com / password123**. `supabase/seed.sql` creates this
local-only staff account. Public sign-up is off; see [Access control](#access-control) for how to
add more staff.

Local services:

| Service                   | URL                                                       |
| ------------------------- | --------------------------------------------------------- |
| App                       | http://localhost:5173                                     |
| Supabase API              | http://127.0.0.1:54321                                    |
| Supabase Studio (DB UI)   | http://127.0.0.1:54323                                    |
| Mailpit (captured emails) | http://127.0.0.1:54324                                    |
| Postgres                  | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

Stop the stack with `pnpm db:stop` (data is kept). `pnpm db:reset` wipes the database and
re-applies migrations plus `supabase/seed.sql`.

## Option B: hosted Supabase (online)

1. Create a project at <https://supabase.com/dashboard>.
2. Link the repo and push the schema:

   ```bash
   npx supabase login
   pnpm db:link -- --project-ref <your-project-ref>
   pnpm db:push            # applies supabase/migrations/* to the hosted database
   ```

3. In the dashboard, go to **Project Settings → API Keys** and copy the Project URL and the
   **Publishable key** into `.env.local`. The commented "Hosted" block in `.env.example` shows the
   format.
4. In **Authentication → URL Configuration**, set the Site URL to your app URL, and add your app
   URLs (e.g. `http://localhost:5173` and your production domain) to the redirect URLs. Use exact
   URLs, not wildcards.
5. In **Authentication → Sign In / Providers**, turn off **Allow new users to sign up**.
   `config.toml` only configures the local stack; hosted settings are set in the dashboard. For the
   Email provider, also set the minimum password length to **12** and turn on **Secure password
   change**. If your plan includes them, turn on **leaked password protection**, and set a session
   time limit and inactivity timeout under **Authentication → Sessions**.
6. In **Authentication → Emails**, replace the **Invite user** and **Reset password** templates with
   `supabase/templates/invite.html` and `supabase/templates/recovery.html`. They link to
   `/reset-password`, where the user sets a password.
7. Invite yourself and grant staff access. See [Access control](#access-control).
8. `pnpm dev`.

Seed data is **not** pushed to hosted projects. **Never** run `supabase/seed.sql` or
`db push --include-seed` against a hosted project. It creates a staff login with a publicly known
password. To load sample data, run only the `students`, `student_documents`, `sections` and
`enrollments` inserts from it in the SQL editor.

To deploy the frontend, run `pnpm build` and serve `dist/` on any static host (Vercel, Netlify,
Cloudflare Pages…). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the host's
environment, and configure SPA fallback to `index.html`.

### Docker

The `Dockerfile` builds the app and serves it with Caddy (SPA fallback included). Supabase is not
in the image; point it at a hosted project or a reachable Supabase stack. `VITE_*` values are
inlined at build time, so a change needs a rebuild. The URL must be reachable from the **browser**,
not just the container, so `127.0.0.1` only works on the machine running it.

```bash
docker compose --env-file .env.local up -d --build   # http://localhost:8080
```

Caddy serves plain HTTP and sends the security headers, including a Content-Security-Policy that only
lets the app connect to `VITE_SUPABASE_URL`. In production, put HTTPS in front or replace `:80` in the
`Caddyfile` with your domain. On another static host, set the same headers there.

## Changing the database schema

```bash
pnpm db:migration:new add_sections   # creates supabase/migrations/<timestamp>_add_sections.sql
# edit the SQL…
pnpm db:reset                        # re-apply locally
pnpm db:test                         # run the pgTAP tests in supabase/tests (RLS checks)
pnpm db:types                        # regenerate src/types/database.types.ts
pnpm db:push                         # when ready, apply to the hosted project
```

If you changed tables in Studio instead, `pnpm db:diff -- <name>` writes the diff to a new
migration. `pnpm db:types:remote` generates types from the linked hosted project.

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
| `db:test`                            | Run database (pgTAP) tests                        |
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
    login.tsx             # sign in
    forgot-password.tsx   # request a reset email
    reset-password.tsx    # invite / reset links land here to set a password
    no-access.tsx         # signed in but not staff
    _authed.tsx           # pathless layout: requires a session and staff membership
    _authed/              # dashboard, students, enrollments, sections, grades, subjects, report cards (SF9), personnel, documents, reports (+ .xlsx export), import, school years (+ rollover), settings
  features/<domain>/
    schema.ts             # Zod schemas (form validation)
    api.ts                # typed Supabase calls
    queries.ts            # TanStack Query options + mutation hooks
    *-form.tsx            # react-hook-form + zodResolver forms
  components/ui/          # shadcn/ui (generated; `npx shadcn@latest add <name>`)
  lib/env.ts              # Zod-validated env vars
  lib/supabase.ts         # typed Supabase client + error helpers
  types/database.types.ts # generated by `pnpm db:types`
supabase/
  config.toml             # local stack config
  migrations/             # schema (tables, triggers, RLS policies)
  tests/                  # pgTAP database tests (`pnpm db:test`)
  templates/              # invite and password-reset email templates
  seed.sql                # local sample data + local staff login
```

## Access control

The app is for staff only, and accounts are invite-only.

- A user can read or change data only if their user id is in `public.staff`. The RLS policies
  enforce this through `public.is_staff()`. Signing in is not enough.
- The `staff` table is not reachable through the Data API. Only an administrator, using the SQL
  editor or the service role, can add or remove staff.
- Public sign-up is off: `enable_signup = false` locally, and the dashboard toggle on hosted
  projects.

Add a staff member:

1. In Studio or the dashboard, go to **Authentication → Users → Invite user** and enter their
   email. Locally, the email arrives in Mailpit.
2. Grant access in the SQL editor:

   ```sql
   insert into public.staff (user_id)
   select id from auth.users where email = 'new.staff@school.edu';
   ```

3. The invitee follows the email link, sets a password, and is signed in.

A signed-in user who is not staff sees a "No access yet" page instead of data. Remove access with
`delete from public.staff where user_id = '<id>';`. Delete the user under **Authentication → Users**
to remove their login.

### Administrators: backup and restore

Only staff with `is_admin` set can open **Backup & restore**, download a backup, or restore one.
No one is an administrator after the migration; grant it in the SQL editor:

```sql
update public.staff set is_admin = true
where user_id = (select id from auth.users where email = 'registrar@school.edu');
```

- A backup is one JSON file with every record (school profile, school years, personnel, learners,
  sections, enrollments, documents, subjects, grades, attendance, core values). It does not include
  logins, the audit log, or scanned document files.
- The file is **not encrypted** and holds personal data. Keep it on an encrypted drive, never in email
  or chat, and delete copies you no longer need. Each download is recorded in the audit log.
- **Replace** deletes all records and loads the backup. The page first asks you to download a copy
  of the current data.
- **Merge** keeps current records and upserts the backup by record ID: the backup's values win, and
  records only in the database stay. A clash on a unique value (for example the same LRN under a
  different ID) aborts the whole restore.
- Both run in one transaction; any error leaves the data unchanged. Every restored change is in the
  audit log.

## Security notes
- Only the publishable (anon) key ships to the browser. Never put the secret or `service_role`
  key in a `VITE_*` variable.
- The app signs a user out after 30 minutes without activity.
- Two-step sign-in is not used, so one stolen password opens every record. Use a long password that
  is used nowhere else, and remove access as soon as someone leaves.
