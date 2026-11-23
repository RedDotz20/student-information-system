# Student Information System — Security Strategy

**Status:** Living doc · **Last updated:** 2026-11-22

## What we protect

Personal data of **minors** and **employees**, covered by the Philippine Data Privacy Act (RA 10173):

| Data | Examples |
|---|---|
| Learners | Names, dates of birth, LRNs, addresses, parents' names and occupations, contact numbers |
| Learners | Grades, attendance, subsidy status, document scans (PSA birth certificates, report cards) |
| Staff | Contact details, dates of birth, PRC licence numbers, employment status |

## Access model

- **Authentication.** Supabase Auth handles sign-in by email and password. **Public sign-up is turned off**, both in `config.toml` and on the hosted dashboard. New accounts come only from an administrator's invite.
- **Authorization.**
  - Signing in is not enough. A user must also be listed in `public.staff`.
  - `is_staff()` checks this. It is a `security definer` function with a fixed `search_path`. Only signed-in users can call it.
- **RLS on every table.**
  - The policy is `for all to authenticated using ((select public.is_staff())) with check (…)`.
  - `audit_log` can only be read. `school_profile` can only be read and updated.
  - All privileges are revoked from `anon`.
- **One extra role: administrator.** Every staff member has full access to records. `public.staff.is_admin` additionally allows backup and restore, checked by `is_admin()` (`security definer`, fixed `search_path`) at the start of `export_backup` and `restore_backup`. If teachers ever get logins, add proper roles first.
- **Managing staff.** The `staff` table cannot be reached through the Data API. Only an administrator, in the SQL editor or with the service role, can add or remove staff. See the README "Access control" section.
- **The UI follows the database.** The `_authed` route guard sends non-staff users to `/no-access`. This is only for the user's convenience: RLS is what actually enforces access.

## Data protection

| Control | Where |
|---|---|
| Private storage | `student-documents` bucket: not public, staff-only policy, 10 MB limit, PDF and image types only |
| Short-lived links | Scans open through 60-second signed URLs |
| Audit trail | `audit_log` keeps the actor, time, and old and new values for every change to the main tables |
| Input validation | Zod schemas in each feature's `schema.ts`, plus database constraints and triggers as the final check |
| Filter injection | Search terms pass through `sanitizeSearch()` before they reach PostgREST `.or()` filters |
| Keys | Only the publishable key ships to the browser. `service_role` never appears in `VITE_*`. |
| Workbook parsing | Runs in the browser with `read-excel-file`. The npm `xlsx` package was avoided because of a known prototype-pollution CVE. |
| Transport | HTTPS to hosted Supabase and the static host |

## Personal data

- **Never commit real data.** The real workbook, exports of it, and screenshots that show real learners or staff must not go into the repository. Tests use synthetic rows only.
- **Never send it to outside services.** Do not paste real data into external tools, issue trackers or AI assistants.
- **Local copies.** Keep real workbooks outside the repository folder. Delete local exports once they are no longer needed.
- **Seed account.** The account in `seed.sql` (staff@example.com) has a published password. **Never** run `seed.sql` on a hosted project.
- **Retention.** The school has not set a retention period yet. It is needed for RA 10173 compliance. See [PRD §8](./01-prd-srs.md#8-assumptions-and-open-questions).

## Threat model

| Threat | Mitigation | What is left |
|---|---|---|
| A stranger signs up | Sign-up turned off; RLS requires `staff` membership | — |
| A signed-in non-staff user reads data | RLS on every table; pgTAP tests prove denial | — |
| Someone guesses a scan's URL | Private bucket; signed URLs only | A link stays usable for 60 seconds if forwarded |
| A staff account is compromised | Invite-only accounts; audit log | One account can reach everything. Add MFA when the hosted plan allows it. |
| A staff member makes a destructive mistake | Audit log keeps old values; foreign keys block deleting school years or subjects that are still in use | Restoring a row from the audit log is a manual SQL job |
| A malicious workbook file | Parsed in the browser; the server receives only typed JSON through one RPC that checks every row against the constraints | — |
| The `service_role` key leaks | Never used by the app; kept out of `VITE_*` | Rotate it in the dashboard if exposed |
| Data loss from a migration | Expand/contract; guard checks in destructive migrations; backup before `db push` | See [Deployment: rollback](./08-deployment-strategy.md#rollback) |

## Security checklist for a change

1. Does every new table enable RLS with the `is_staff()` policy, revoke `anon`, and add the audit trigger?
2. Is every new RPC `security invoker`, with an `is_staff()` check? (Exception: `restore_backup` is `security definer` for speed and checks `is_admin()` first.)
3. Is there a pgTAP test that proves anon and non-staff users are refused?
4. Is all new input validated in Zod and also constrained in the database?
5. Is no real personal data present in the change's fixtures, screenshots or logs?
