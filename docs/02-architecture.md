# Student Information System — Architecture

**Status:** Living doc · **Last updated:** 2026-11-22

## 1. Style and why

The system is a **single-page app on top of a managed Postgres backend (Supabase), organised as a
modular monolith by feature.**

- **No custom server.** The app talks to Postgres through Supabase's Data API (PostgREST).
- **Rules live in the database.** Row Level Security (RLS) policies, constraints, triggers and a few RPC functions enforce them.
- **Why this fits:** there is one main user, about 350 learners, and a small team. A custom API server would be one more deployable thing to secure and run, with no real gain.
- **Why rules are in the database:** they hold no matter which client writes the data. That includes the Studio UI and the SQL editor.

## 2. System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (React SPA)"]
    Routes["Routes<br/>src/routes/_authed/*"] --> Features["Feature modules<br/>src/features/*"]
    Features --> Pure["Pure logic<br/>compute · parse · summary"]
    Features --> Client["Typed Supabase client<br/>src/lib/supabase.ts"]
  end
  Client -- "REST + RPC (JWT)" --> API["Supabase Data API"]
  Client -- "signed URLs" --> Storage[("Storage bucket<br/>student-documents")]
  Client -- "sign-in / reset" --> Auth["Supabase Auth"]
  API --> DB[("Postgres<br/>RLS · constraints · triggers · RPCs")]
  DB --> Audit[("audit_log")]
```

The workbook import is parsed **in the browser**. The server receives only clean, structured JSON through
`import_school_year()`.

## 3. Module boundaries

Every feature in `src/features/<domain>/` uses the same layout. `schema.ts` holds the Zod schemas
and option lists. `api.ts` holds the typed Supabase calls. `queries.ts` holds the TanStack Query
options and mutation hooks. The forms and views sit alongside them.

| Module | Responsibility | Exposes |
|---|---|---|
| `auth` | Session and staff check for route guards | `getSession`, `isStaffQueryOptions` |
| `school-profile` | School header data for every printed report | `ReportHeader`, `ReportFooter` |
| `school-years` | Years, the current year, rollover | Queries and the rollover call |
| `students` | Learner profile | Student CRUD, search, schema (sex, age) |
| `enrollments` | One learner in one year: grade, sections, status, subsidy, LIS | Enrollment CRUD, status lists |
| `sections` | Sections and class lists | `splitBySex`, `listName`, `activeStatuses` |
| `documents` | Submitted and missing documents, scans | Documents card, missing-documents grouping |
| `personnel` | Staff directory, adviser options | `adviserOptions`, CRUD |
| `grades` | Subjects, grade, attendance and core-value entry, SF9 | `compute.ts` (pure grade math), sheets, `ReportCard` |
| `import` | Workbook → plan → payload | `parse/*` (pure), `importSchoolYear` |
| `reports` | Report definitions and .xlsx export | `rosterReports`, `exportXlsx`, `ExportButton` |
| `dashboard` | Enrollment summary | `summary.ts` (pure) |
| `audit` | Read the audit log | `AuditTable` |

Shared code lives in `src/components/` (house components and shadcn `ui/*`) and in `src/lib/`
(env, Supabase client, grade-level labels).

## 4. SOLID in this design

- **Single responsibility.**
  - Each feature folder owns one domain.
  - Inside a feature, the pure logic does no I/O. Examples are `grades/compute.ts`, `import/parse/*` and `dashboard/summary.ts`.
  - I/O sits in `api.ts`, and React state in `queries.ts` and the components.
  - Parsing a workbook and committing it are separate steps: a pure `buildImportPlan` and the `import_school_year` RPC.
- **Open/closed.**
  - A new roster report is a new entry in `rosterReports` (`satisfies Record<string, RosterReport>`). The route and export code do not change.
  - A new export is an `ExportColumn<T>[]` list.
  - A new audited table needs only `create trigger … audit_row_change()`.
- **Liskov substitution.**
  - Every `RosterReport` honours the same contract: an `includes` predicate and string-valued columns. The `$report` route treats them all the same way.
  - The pure modules take plain arrays, so they accept fixtures or live query results without change.
- **Interface segregation.**
  - Components take narrow props. `ReportCard` takes `section: { name, grade, adviser_name }`, not the whole section row.
  - Query selects ask only for the embedded columns a view needs, for example `student:students(id, last_name, …)`.
- **Dependency inversion — a known tension.** `api.ts` modules import the concrete `supabase` client singleton directly.
  - **Why it is accepted:** with one backend and no plan to replace it, a repository interface would add code with no gain (YAGNI).
  - **What limits the cost:** business rules live in pure functions that take data as arguments, and the database enforces its own rules. Tests therefore need neither a network nor mocks.
  - **When to revisit:** if a second backend or offline mode appears, put an interface at the `api.ts` boundary.

## 5. Main flows

**Workbook import** (see [API: import_school_year](./05-api-documentation.md#import_school_year)):

```mermaid
sequenceDiagram
  actor R as Registrar
  participant UI as /import
  participant P as parse/* (pure)
  participant DB as Postgres
  R->>UI: choose .xlsx
  UI->>P: readWorkbook → buildImportPlan(sheets, today)
  P-->>UI: plan (rows, issues, reconciliation)
  R->>UI: review preview, commit
  UI->>DB: rpc import_school_year(year, payload)
  DB->>DB: is_staff() check, upsert in one transaction, audit triggers
  DB-->>UI: per-row result counts
```

**Grade entry → SF9:**
1. `/grades` loads one section's records in a single embedded query: enrollments with their grades, attendance and core values.
2. Edits are saved with upserts.
3. The `check_grade_subject` trigger rejects a grade that does not fit the learner.
4. `/report-cards` runs the same data through `compute.ts` and prints one SF9 per learner.

## 6. Key decisions

| Decision | Options considered | Choice | Why |
|---|---|---|---|
| Backend | Custom API server; Supabase | Supabase | No server to run; RLS enforces access for every client |
| Roles | Role-based access; one staff group | One staff group (`is_staff()`), plus administrators (`is_admin()`) for backup and restore | One main user; only a whole-database restore needed a tighter gate |
| Where rules live | App only; database | Database constraints and triggers | Rules hold for Studio, SQL and the app alike |
| Workbook reading | `xlsx` (SheetJS on npm); `exceljs`; `read-excel-file` | `read-excel-file` | The npm `xlsx` release is outdated and has a prototype-pollution CVE; `read-excel-file` is small and enough here |
| Workbook writing | `exceljs`; `write-excel-file` | `write-excel-file` 4.1.1, loaded only when needed | Small and keeps real dates; not in the main bundle |
| Schema change | Big-bang; expand/contract | Expand → backfill → switch → contract | The old columns stayed until the UI had switched (phases 1–8) |
| Grade encoding | Text codes; integers | `-1` = Nursery, `0` = Kinder, `1`–`12` | Sorts and compares naturally |

## 7. Cross-cutting concerns

- **Auth and access:** see [Security](./09-security-strategy.md).
- **Errors:**
  - `unwrap` and `unwrapMaybe` in `src/lib/supabase.ts` turn Supabase errors into thrown `Error`s.
  - Routes show `DefaultError` or `DefaultNotFound` (`src/components/route-states.tsx`).
  - Mutations report failures through a toast.
- **Configuration:** `src/lib/env.ts` checks the `VITE_*` variables with Zod when the app starts. See `.env.example`.
- **Observability:** the database `audit_log` records every data change. There is no client error tracking yet. See [Deployment](./08-deployment-strategy.md#gaps).
