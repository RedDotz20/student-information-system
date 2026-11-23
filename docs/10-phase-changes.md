# Changes by Phase

**Status:** Living doc · **Last updated:** 2026-11-22 (phase 8, commit `47d4e77`)

This page records what each delivery phase changed. Phases 0 to 8 turned the registrar's workbook
(*MASTER LIST OF STUDENTS SY 2026-2027.xlsx*) into the K-12 student information system. Every phase
is one commit on `feat/k12-foundation`. For what a table or column means, see
[Data Model](./03-data-model.md). This page records only what changed and when.

| Phase | Commit | Theme | Migration |
|---|---|---|---|
| 0 | `60094d3` | Foundation | `20261121150000_foundation.sql` |
| 1 | `7b5c6e6` | K-12 enrollment core | `20261121160000_k12_enrollment.sql` |
| 2 | `71e48c7` | Workbook import v1 | `20261121170000_import_school_year.sql` |
| 3 | `0f0d93b` | Documents | `20261121180000_student_documents.sql` |
| 4 | `481fba4` | Subsidies, LIS, confirmation | `20261121190000_subsidies_lis.sql` |
| 5 | `5c742f5` | Personnel | `20261121200000_staff_members.sql` |
| 6 | `db70b1e` | Reports, .xlsx export, rollover | `20261121210000_rollover_school_year.sql` |
| 7 | `79d2bfe` | Grades and SF9 | `20261121220000_grades_sf9.sql` |
| 8 | `47d4e77` | Contract migration | `20261122000000_contract_legacy.sql` |

Earlier commits on the branch (before phase 0) added staff-only access and invite-only accounts
(`0c90e2d`). They also reshaped the student record into a K-12 learner profile (`a455cef`, `a9e6a9e`).

---

## Phase 0 — Foundation

**Why:** every printed report needs the school's header, and every record belongs to a school year.
The registrar also needs a way to see what changed.

- **Database:**
  - `school_profile` is a one-row table that holds the school name, address, phones, emails and "Prepared by" name.
  - `school_years` stores each year. A partial unique index allows only one current year.
  - `set_current_school_year()` switches the current year in a single step.
  - `audit_log` is written by the generic `audit_row_change()` trigger. Staff can read it but not change it.
- **App:** Settings page (school profile and audit log viewer) and the School years page.
- **Tests:** `foundation_test.sql`.

## Phase 1 — K-12 enrollment core

**Why:** the app started college-shaped (courses and course enrollments). The school runs
Nursery to Grade 12, with sections, one enrollment per learner per year, and a SNED program.

- **Database:**
  - `sections` belong to a school year. Each is `regular` (one grade) or `sned` (multi-grade), with an adviser, a room and a schedule.
  - A new `enrollments` table holds one row per student per school year. It stores:
    - the grade (`-1` = Nursery, `0` = Kinder, `1`–`12`);
    - the homeroom, plus an optional SNED section;
    - the SHS strand;
    - the registration number (`NNN-YYYY`, unique per year);
    - the type and the status.
  - `students.sex` was added.
  - Triggers `check_enrollment_sections` and `check_section_change` keep a learner's sections consistent with their grade and year.
  - Existing students were backfilled with one enrollment in the current year. Old registration numbers in other formats went to `remarks`.
  - The old `enrollments` table was renamed to `legacy_course_enrollments`.
- **App:**
  - The courses UI was removed.
  - New pages: dashboard enrollment summary (by grade and sex), sections list, class list with a print layout, and the enrollment roster.
- **Tests:** `k12_enrollment_test.sql`. The staff-access and student-profile tests were updated.

## Phase 2 — Workbook import v1

**Why:** the registrar's data already lives in the workbook. Typing it in again would be slow and
error-prone.

- **Parsing:** the browser reads the file with `read-excel-file`. Parsers live in `src/features/import/parse/`.
  - They find header rows by their labels, not by fixed row numbers.
  - They split LEVEL-SECTION into blocks by grade and section.
  - They normalise LRNs, grade-level codes, dates and NEW/OLD typos.
- **Preview:**
  - Errors and warnings for each row.
  - A reconciliation report that compares per-section counts across the master list, LEVEL-SECTION and SUMMARY sheets.
  - It also lists learners found in one sheet but not another.
- **Commit:** `import_school_year(p_school_year_id, p_payload)` is a staff-only RPC that runs in one transaction. Running it twice creates no duplicates.
  - It matches students by LRN first, then by name and date of birth.
- **Tests:** unit tests use synthetic workbook fixtures only. The real workbook is never committed. Database test: `import_school_year_test.sql`.

## Phase 3 — Documents

**Why:** the workbook tracked submitted and missing documents as free text. Scans were kept nowhere.

- **Database:**
  - `student_documents` replaces the `students.submitted_documents` checklist. Each row holds:
    - the document type;
    - whether it was submitted or is still missing;
    - whether it is an original or a photocopy;
    - the grade it covers;
    - the date received and notes.
  - Existing checklist entries were copied into `student_documents`.
  - A private `student-documents` storage bucket holds the scans: PDF, JPEG, PNG or WebP, up to 10 MB each. Only staff can reach it.
- **App:**
  - A Documents card on the student page lets the registrar upload and view scans. Scans open through 60-second signed URLs.
  - New incomplete-documents report.
- **Import:** a tokenizer reads the workbook's "submitted" and "need to submit" columns. For example, "PSA/SF9-xerox" becomes a PSA birth certificate and an SF9 photocopy.
- **Tests:** `student_documents_test.sql`.

## Phase 4 — Subsidies, LIS and confirmation

**Why:** the registrar tracks ESC and SHS voucher grantees, learners not yet encoded in LIS, and
learners awaiting confirmation on separate sheets.

- **Database:** these columns were added to `enrollments`:
  - `subsidy` (`esc` for Grades 7–10, `shs_vp` for Grades 11–12);
  - `subsidy_status` and `subsidy_origin`;
  - `subsidy_application_submitted` and `subsidy_encoded`;
  - `lis_status` and `lis_remarks`.
- **App:** a Reports page with ESC grantees, SHS voucher, LIS issues and for-confirmation lists.
- **Import:** reads the subsidies in the Remarks column, the confirmation list and the ESC grantee flags. It never clears ticks that were entered by hand.
- **Tests:** `subsidies_lis_test.sql`.

## Phase 5 — Personnel

**Why:** three workbook sheets list the same staff in different layouts.

- **Database:**
  - `staff_members` is a staff directory, not a list of logins.
  - `sections.adviser_id` links a section to its adviser.
  - `import_staff_members()` imports the staff sheets.
- **Import:**
  - Merges the email list, memo signature and SHS recognition sheets into one record per person.
  - Links section advisers by name. It links only active staff, and only to sections with no adviser yet.
  - A re-import keeps an adviser the registrar picked by hand.
  - Possible duplicate people are flagged in the reconciliation report.
- **App:** personnel directory and detail pages, an adviser picker on sections, and the personnel profile and memo signature reports.
- **Tests:** `staff_members_test.sql`.

## Phase 6 — Reports, .xlsx export and rollover

**Why:** the registrar still has to hand reports over in Excel, and a new school year should
not start from scratch.

- **Export:**
  - Every report has an "Export .xlsx" button. It uses `write-excel-file` 4.1.1, which loads only when used.
  - Dates stay real Excel dates.
- **New reports:** master list (the export has every column), orientation attendance sheet, and a dashboard summary export.
- **Rollover:** `rollover_school_year(p_from, p_to)`.
  - Copies sections to the new year without their advisers.
  - Promotes enrolled learners to the next grade with the status `for_confirmation`.
  - Leaves Grade 12 learners out.
- **Tests:** `rollover_school_year_test.sql`.

## Phase 7 — Grades and SF9

**Why:** the registrar encodes teachers' grades and prints the SF9 report card.

- **Database:**
  - `subjects` are set per school year and grade. They support:
    - MAPEH-style components through `parent_id`;
    - for SHS, a semester and an optional strand.
  - `grades` holds one whole-number grade (60–100) per subject per quarter.
  - `school_days` and `attendance` hold days per month.
  - `core_value_ratings` holds 7 statements per quarter, rated AO, SO, RO or NO.
  - Triggers reject a grade that does not fit the learner: wrong year, grade or strand, a quarter outside the semester, or a parent subject.
  - `copy_subjects()` copies one grade's subject list to another grade or year. Rollover now copies subjects too.
  - `school_profile.principal_name` was added.
- **Grade math (DepEd DO 8 s.2015)** lives in `src/features/grades/compute.ts`:
  - Averages round half up.
  - The MAPEH quarterly grade is the rounded average of its components.
  - The general average stays empty until every final grade exists. SHS gets one general average per semester.
  - A final grade of 75 or more passes.
- **App:** `/subjects`, the `/grades` entry sheets (grades, attendance, core values) and `/report-cards` (SF9 print).
- **Tests:** `grades_sf9_test.sql` and `compute.test.ts`.

## Phase 8 — Contract migration

**Why:** the expand/backfill steps in phases 1 and 3 left old columns and tables in place until the
UI had switched over.

- **Dropped:**
  - the tables `courses` and `legacy_course_enrollments`;
  - the `students` columns `registration_number`, `grade`, `is_new`, `submitted_documents` and `section`, together with their constraints.
- **Safety guard:** the migration stops before dropping anything if any old registration number, grade or document is not already stored in `enrollments` or `student_documents`.
- **Seed:** sample documents are now inserted as `student_documents` rows.
- **Tests:** `contract_legacy_test.sql`.
- **This cannot be undone.** On a hosted database, take a backup before `pnpm db:push`. See [Deployment](./08-deployment-strategy.md#rollback).

## Phase 9 — Sidebar and server-side tables

**Why:** the top navbar ran out of room at ten sections, and the list pages loaded every row into
the browser before filtering. Large schools need the database to do the searching and paging.

- **Shell:** a fixed sidebar (`src/components/app-sidebar.tsx`) replaces the top navbar. It groups
  pages under Learners, Academics, School and Data, and shows the school name and current school
  year. Below the `lg` breakpoint it becomes a top bar with a slide-in drawer. It is hidden in print.
- **Theme:** new tokens in `src/index.css`: "pisara" green for the sidebar and primary actions, a cool
  paper canvas, and a highlighter yellow (`--highlight`) for selected rows. Light and dark values.
- **Tables:** `src/components/data-table/` holds a shared table with search, filters, sortable
  headers, multi-select with bulk actions, a columns menu (remembered per browser) and pagination.
  All list state lives in the URL, so a filtered view can be bookmarked or shared.
- **Server-side:** Students, Enrollment, Personnel and Sections fetch one page at a time with
  `count: "exact"` and `.range()`. Search, filters and sort run in PostgREST. Search matches every
  word ("dela cruz juan"). The full-list queries stay for reports and pickers.
- **Search suggestions:** each list's search box suggests up to 8 matching records from the
  database as you type (arrow keys and Enter to pick). A "Reset filters" button sits next to it.
- **Paging:** 10 rows per page by default; 10, 25, 50 or 100 to choose from.
- **Bulk actions:** delete students; set status or remove enrollments; set status or delete
  personnel; delete sections. Selection clears when the search or filters change.
- **Export:** each list has "Export .xlsx". It fetches every row matching the current search and
  filters from the server in 1000-row batches (not just the visible page) and refuses past 20,000 rows.
- **Search indexes:** migration `20261122100000_search_trigram_indexes.sql` adds `pg_trgm` GIN indexes
  on student names and LRN and on staff names, so `ilike '%…%'` search does not scan the table.
- **Tests:** `list-params.test.ts` (URL params, sort parsing, paging, search filters),
  `export-list.test.ts` (batching, size limit) and `search_trigram_indexes_test.sql` (pgTAP).

## Workbook import gaps

**Why:** a sheet-by-sheet check of the SY 2026-2027 workbook against the import found four places
where the import lost or mislabelled data.

- **Cancellation block:** a `CANCELLATION OF ENROLMENT-<date>` line in the master list's surname
  column now cancels every learner below it. Before, only learners who repeated the note on their
  own row were cancelled. The heading line is no longer reported as a learner with no first name.
- **ESC and voucher ticks:** `ESC App`, `SHS App` and `ENCODED` are also read from the learner's
  homeroom row on LEVEL-SECTION. Before, they were read from the ESC GRANTEES sheet only, which
  covers Grade 7.
- **LIS ISSUE sheet:** listed learners get `lis_status` (`not_enrolled` when the row says "not yet
  enrol", otherwise `issue`) and `lis_remarks`. Migration `20261123100000_import_lis_status.sql`
  makes `import_school_year()` write both. A blank value never clears what the registrar recorded.
- **NEW STUDENTS sheet:** it is not imported. The reconciliation lists learners whose documents
  there differ from the master list, and learners missing from the master list.
- **Tests:** `plan.test.ts` ("workbook edge cases") and `subsidies_lis_test.sql`.

## Open items after phase 8

| Item | Owner |
|---|---|
| Check MAPEH rounding and core-values wording against a real past SF9 | Registrar |
| Enter the principal's name in Settings | Registrar |
| Confirm what workbook "Sheet1" tracks | Registrar |
| Confirm whether "ESC cert" on the Grade 11 list means the voucher application is in (not imported yet) | Registrar |
| SNED-only learners (no regular homeroom) are not supported | Backlog |
| No per-subject teacher on the SF9 | Backlog |
| Handbook-received tick (SUMMARY sheet) is not tracked | Backlog |
| Orientation report has no TIME IN / TIME OUT variant (used for Grades 6-12) | Backlog |
| No guardian fields; the workbook puts guardians and "Deceased" in the parent columns | Backlog |
