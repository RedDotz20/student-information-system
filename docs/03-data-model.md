# Student Information System — Data Model

**Status:** Living doc · **Last updated:** 2026-11-22 (schema as of migration `20261122000000`)

The migrations in `supabase/migrations/` are the source of truth. This page explains them.
`src/types/database.types.ts` is generated from the schema with `pnpm db:types`. Never edit it by hand.
For the diagram, see the [ERD](./04-erd.md).

## Conventions on every table

| Rule | Detail |
|---|---|
| Primary key | `id uuid default gen_random_uuid()`. Exceptions: `audit_log` (bigint identity), `school_profile` (boolean `true`), `staff` (`user_id`). |
| Timestamps | `created_at` and `updated_at`. The `set_updated_at()` trigger keeps `updated_at` current. |
| Audit | `audit_row_change()` trigger on every table below except `audit_log` |
| Access | RLS: staff only, through `is_staff()`. `anon` has no grants. See [Security](./09-security-strategy.md). |
| Grade encoding | `-1` = Nursery, `0` = Kinder, `1`–`12` = Grade 1–12 |
| Enumerations | `text` with a `check (… in (…))` constraint, not Postgres enums, so values can be added in a migration |

## School

### `school_profile` (one row)
The school's header on every report: `name`, `address`, `phones`, `emails`, `prepared_by`
(registrar) and `principal_name` (signs the SF9). `id` is a boolean that can only be `true`.
Staff can read and update the row, but cannot insert or delete it.

### `school_years`
- `name` must look like `2026-2027`, with the second year one more than the first. Each name is unique.
- `start_date` and `end_date` are optional; when both are set, the end must come after the start.
- `is_current` is `true` for at most one row (partial unique index `school_years_one_current`).
- Switch the current year with [`set_current_school_year()`](./05-api-documentation.md#set_current_school_year).

### `school_days`
School days per month: (`school_year_id`, `month` = first day of the month, `days` 0–31). Each year has one row per month at most.

## Learners

### `students`
Facts about the person that do not change from year to year:
- names (`first_name`, `last_name` required);
- `date_of_birth` (required);
- `sex` (`male` or `female`);
- `lrn` (12 digits, unique, optional);
- contact details and address;
- parents' names and occupations;
- `previous_school` and `remarks`.

Everything that changes each year lives on `enrollments`.

### `enrollments`
One row per learner per school year (unique `student_id, school_year_id`).

| Column | Rule |
|---|---|
| `grade` | `-1`–`12` |
| `section_id` | Homeroom; a `regular` section in the same year and grade (trigger `check_enrollment_sections`) |
| `sned_section_id` | Optional `sned` section in the same year; added on top of the homeroom |
| `strand` | `stem`, `abm`, `humss`, `gas` or `tvl`; Grades 11–12 only |
| `registration_number` | Unique per year (format `NNN-YYYY` when imported) |
| `student_type` | `new`, `old` or `transferee` |
| `status` | `for_confirmation`, `enrolled`, `cancelled` (needs `cancelled_on`), `transferred_out`, `dropped` or `completed` |
| `subsidy` | `esc` (Grades 7–10) or `shs_vp` (Grades 11–12). When set, `subsidy_status` is required. |
| `subsidy_status` | `grantee`, `applicant`, `for_verification`, `qvr` or `not_qualified` |
| `subsidy_origin` | `private` or `public` |
| `subsidy_application_submitted`, `subsidy_encoded` | Checklist ticks; `encoded` means it was entered in the PEAC portal |
| `lis_status`, `lis_remarks` | LIS status: `enrolled`, `not_enrolled` or `issue` |

Deleting a student also deletes their enrollments. A school year cannot be deleted while it still has enrollments.

### `student_documents`
One row per document a learner has submitted or still owes.
- `type`: `psa_birth_certificate`, `sf9`, `sf10`, `good_moral`, `developmental_assessment`, `behavioral_report`, `diploma` or `id_photo`.
- `status`: `submitted` or `missing`. A missing document cannot have a `received_on` date or a scan.
- `copy`: `original` or `photocopy`.
- `for_grade`: the grade the document covers, for example the SF9 *for* Grade 6.
- `storage_path`: unique; points to the scan in the private bucket. See [API: storage](./05-api-documentation.md#storage).
- `imported`: marks rows that came from the workbook.

## Sections and staff

### `sections`
- Unique by `school_year_id` and `name`.
- `program`: `regular` (needs a `grade`) or `sned` (multi-grade, so `grade` is empty).
- `room` and `schedule` are free text.
- `adviser_id` links to `staff_members`. If the staff member is deleted, the link is cleared.
- `adviser_name` keeps the name as typed or imported, so reports still show an adviser who is not linked to a staff record.
- The `check_section_change` trigger blocks a change that would make current members no longer fit the section.

### `staff_members`
A staff directory, **not logins**. It holds:
- names;
- `category`: `administrative`, `teaching`, `part_time`, `office` or `maintenance`;
- `designation` and `teaching_load`;
- `degree`, `prc_license_no` and `is_licensed`;
- `average_working_days`;
- contact details, `date_of_birth` and `date_hired`;
- `employment_status`: `active` or `resigned`.

Only active staff appear in the adviser picker. A resigned adviser who is already linked to a section stays visible.

### `staff`
The list of logins allowed to use the app (`user_id` → `auth.users`), with `is_admin` for those who may back up and restore. It cannot be reached through the Data API. See [Security](./09-security-strategy.md#access-model).

## Grades (SF9)

### `subjects`
- Set per `school_year_id` and `grade` (1–12). There are no subjects for Kinder or Nursery.
- `strand`, when set, limits the subject to one strand. Grades 11–12 only.
- `semester` (1 or 2) is required for Grades 11–12 and not allowed for other grades.
- `parent_id` makes a component. For example, Music sits under MAPEH. The `check_subject_parent` trigger allows one level only. It also blocks adding a component to a subject that already has grades.
- `sort_order` sets the order on the SF9.
- Unique by year, grade, strand, semester and name.

### `grades`
- One whole-number grade (60–100) per (`enrollment_id`, `subject_id`, `quarter` 1–4).
- A subject that has grades cannot be deleted.
- The `check_grade_subject` trigger rejects a grade when:
  - the subject belongs to another year or grade;
  - the subject is for another strand;
  - the quarter is outside the subject's semester (Q1–2 for semester 1, Q3–4 for semester 2);
  - the subject is a parent (a parent's grade is computed from its components).

### `attendance`
Days present per (`enrollment_id`, `month`). The `check_attendance_days` trigger rejects the row
if that month's `school_days` is not set yet, or if days present is more than the school days.

### `core_value_ratings`
One rating (`AO`, `SO`, `RO` or `NO`) per (`enrollment_id`, `statement` 1–7, `quarter` 1–4). The statement
wording is in `src/features/grades/schema.ts` (`coreValues`).

Computed values (final grade, general average, passed or failed) are **never stored**.
`src/features/grades/compute.ts` derives them. See [Architecture §5](./02-architecture.md#5-main-flows).

## Audit

### `audit_log`
- One row per insert, update or delete on an audited table, and one per backup download (`table_name` `backup`, action `export`).
- Columns: `at`, `actor` (the `auth.uid()` that made the change), `table_name`, `row_id`, `action` (lowercase `insert`, `update`, `delete` or `export`), `old_data` and `new_data` (JSON).
- Staff can only read it; the security-definer trigger and `export_backup()` are the only writers.

## Removed in phase 8

`courses`, `legacy_course_enrollments` and the `students` columns `registration_number`, `grade`,
`is_new`, `submitted_documents` and `section` no longer exist. See [Changes by Phase](./10-phase-changes.md#phase-8--contract-migration).
