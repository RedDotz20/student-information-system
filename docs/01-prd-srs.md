# Student Information System — Product Requirements

**Status:** Living doc · **Last updated:** 2026-11-22

## 1. Problem

The registrar runs the school year from one Excel workbook with 13 sheets. The sheets repeat the
same learners and staff in different layouts, so they drift apart. The sheets also disagree on
counts, and typos pile up. Reports such as the enrollment summary, class lists and the ESC grantee
list are counted and re-typed by hand. One sheet's TOTAL formula even counts Grade 12 twice.

## 2. Users

| User | Role | Notes |
|---|---|---|
| Registrar | Main user, daily | Owns all the data; encodes grades from teachers' class records |
| Other office staff | Occasional | Same access as the registrar |
| Administrator | Rare | Invites staff and grants access in the Supabase dashboard; not an in-app role |

There are **no roles** in the app: every staff member has full access. Teachers, learners and
parents do not log in. This is a deliberate scope decision. See [Security](./09-security-strategy.md#access-model).

## 3. Goals

1. One record per learner and per staff member. Each fact is stored once.
2. Every workbook sheet is either stored as data or generated as a report from that data.
3. Bring in each school year's workbook through an import that shows a preview first and can be run again safely.
4. Print layouts and .xlsx export that match what the registrar already hands out.

## 4. In scope

| Area | Capability |
|---|---|
| School years | Create years, set the current one, roll over to the next year |
| Learners | K-12 profile: LRN, sex, date of birth, parents, contact details, previous school |
| Enrollment | One per learner per year: grade (Nursery–12), homeroom, SNED section, strand, registration number, type, status |
| Sections | Regular or SNED sections with adviser, room and schedule; class lists split by sex |
| Documents | What was submitted or is still owed, original or photocopy, private scans |
| Subsidies and LIS | ESC (Grades 7–10), SHS voucher (Grades 11–12), LIS status |
| Personnel | Staff directory by category, including resigned staff; section advisers |
| Grades | Subjects per grade, quarterly grades, attendance, core values, SF9 report card |
| Import | Workbook → preview with errors and cross-sheet checks → one-transaction commit |
| Reports | Enrollment summary, class list, orientation, master list, incomplete documents, for confirmation, ESC/SHS voucher, LIS issues, personnel profile, memo signature, SF9 |
| Audit | Every change records who made it and the old and new values |

## 5. Out of scope

- Teacher, learner or parent logins, and roles or per-role permissions.
- Kinder and Nursery descriptive ratings on the SF9.
- A separate subject teacher for each subject on the SF9.
- Learners who are only in SNED and have no regular homeroom.
- Fees, payments and accounting.
- Online enrollment forms.

## 6. Key flows (acceptance criteria)

**Import a school year**
- *Given* the registrar uploads the year's workbook on `/import`,
- *when* the preview loads,
- *then* each row shows its errors and warnings, and the reconciliation report shows the count differences between sheets.
- *When* the registrar commits, every learner on the master list exists once. Running the import a second time creates no duplicates.

**Enroll and place a learner**
- *Given* a student exists,
- *when* the registrar enrolls them for the current year with a grade and a homeroom,
- *then* the database rejects a homeroom for a different grade or year, and a strand outside Grades 11–12.

**Encode grades and print an SF9**
- *Given* subjects exist for Grade N,
- *when* the registrar enters whole-number grades from 60 to 100 for a quarter,
- *then* the final grades and the general average follow DepEd rounding.
- The SF9 prints one page per learner.

**Roll over**
- *Given* the year ends,
- *when* the registrar rolls over to the new year,
- *then* sections and subjects are copied without advisers, enrolled learners move to the next grade as "for confirmation", and Grade 12 learners are left out.

## 7. Non-functional requirements

| Need | Target |
|---|---|
| Data volume | About 350 learners and 50 staff per year. A single Postgres database is far more than enough. |
| Privacy | Minors' and employees' personal data under RA 10173 (Data Privacy Act). See [Security](./09-security-strategy.md). |
| Audit | Every insert, update and delete on the main tables is logged |
| Accessibility | Labelled controls and keyboard-operable grade sheets (WCAG 2.2 AA) |
| Print | A4 or Letter print layouts that use the school profile header |
| Offline dev | The whole stack runs locally in Docker |

## 8. Assumptions and open questions

- The master-list sheet is the source of truth when sheets disagree.
- Grading follows DepEd DO 8 s.2015. The registrar still has to confirm the MAPEH rounding and core-values wording against a real past SF9.
- What "Sheet1" in the workbook tracks is still unknown.
- The school has not supplied a data-retention policy yet.
