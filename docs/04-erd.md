# Student Information System — ERD

**Status:** Living doc · **Last updated:** 2026-11-22 (schema as of migration `20261122000000`)

The diagram shows only keys and relationships. Column meanings and rules are in the [Data Model](./03-data-model.md).
Every table except `staff` and `audit_log` also has `created_at` and `updated_at`.

```mermaid
erDiagram
  school_years ||--o{ sections : has
  school_years ||--o{ enrollments : has
  school_years ||--o{ subjects : has
  school_years ||--o{ school_days : has
  students ||--o{ enrollments : "enrolls (one per year)"
  students ||--o{ student_documents : owns
  sections |o--o{ enrollments : "homeroom (section_id)"
  sections |o--o{ enrollments : "SNED (sned_section_id)"
  staff_members |o--o{ sections : advises
  subjects |o--o{ subjects : "component of (parent_id)"
  enrollments ||--o{ grades : has
  subjects ||--o{ grades : "graded in"
  enrollments ||--o{ attendance : has
  enrollments ||--o{ core_value_ratings : has
  auth_users ||--o| staff : "may sign in as"

  school_years {
    uuid id PK
    text name UK "2026-2027"
    bool is_current "one true at most"
  }
  students {
    uuid id PK
    text lrn UK "12 digits, optional"
  }
  enrollments {
    uuid id PK
    uuid student_id FK
    uuid school_year_id FK
    uuid section_id FK
    uuid sned_section_id FK
    smallint grade "-1..12"
    text registration_number "UK per year"
  }
  sections {
    uuid id PK
    uuid school_year_id FK
    uuid adviser_id FK
    text name "UK per year"
    text program "regular | sned"
  }
  staff_members {
    uuid id PK
    text employment_status "active | resigned"
  }
  student_documents {
    uuid id PK
    uuid student_id FK
    text storage_path UK
  }
  subjects {
    uuid id PK
    uuid school_year_id FK
    uuid parent_id FK
    smallint grade "1..12"
    smallint semester "SHS only"
  }
  grades {
    uuid id PK
    uuid enrollment_id FK
    uuid subject_id FK
    smallint quarter "UK with enrollment, subject"
  }
  attendance {
    uuid id PK
    uuid enrollment_id FK
    date month "UK with enrollment"
  }
  core_value_ratings {
    uuid id PK
    uuid enrollment_id FK
    smallint statement "1..7"
    smallint quarter
  }
  school_days {
    uuid id PK
    uuid school_year_id FK
    date month "UK with year"
  }
  staff {
    uuid user_id PK
  }
  auth_users {
    uuid id PK
  }
```

## What happens on delete

| Deleting a… | Effect |
|---|---|
| student | Deletes their enrollments and documents. Deleting the enrollments also deletes their grades, attendance and core values. |
| school year | **Blocked** while enrollments exist. Otherwise deletes its sections, subjects and school days. |
| section | Clears `section_id` or `sned_section_id` on its enrollments |
| staff member | Clears `adviser_id` on their sections. `adviser_name` is kept. |
| subject | **Blocked** if grades exist. Deletes its components. |
| auth user | Deletes the `staff` row |

Not shown in the diagram: `school_profile` (one row) and `audit_log`. Neither has foreign keys. `audit_log.actor` holds the `auth.uid()` that made the change.
