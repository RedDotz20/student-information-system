-- Reshape students from a college record into a K-12 learner profile.
-- Breaking change (rename + drops in one step): acceptable only while no remote project is linked.

alter table public.students rename column student_number to registration_number;

-- Grade 0 = Kinder. Existing college rows map onto grades 7–12 so NOT NULL can be applied.
alter table public.students add column grade smallint;
update public.students set grade = 6 + year_level;
alter table public.students
  alter column grade set not null,
  add constraint students_grade_check check (grade between 0 and 12);

-- Derived from grade so level and grade can never disagree.
alter table public.students add column level text generated always as (
  case
    when grade = 0 then 'Kindergarten'
    when grade <= 6 then 'Elementary'
    when grade <= 10 then 'Junior High School'
    else 'Senior High School'
  end
) stored;

alter table public.students
  drop column email,
  drop column program,
  drop column year_level,
  alter column date_of_birth set not null,
  add column middle_name text,
  add column lrn text unique check (lrn ~ '^\d{12}$'),
  add column remarks text,
  add column contact_number text,
  add column address text,
  add column father_name text,
  add column father_occupation text,
  add column mother_name text,
  add column mother_occupation text,
  -- Existing rows are returning students; new rows default to new.
  add column is_new boolean not null default false,
  add column previous_school text,
  -- Keep in sync with studentDocuments in src/features/students/schema.ts.
  add column submitted_documents text[] not null default '{}' check (
    submitted_documents <@ array['psa_birth_certificate', 'form_138', 'form_137', 'good_moral', 'id_photo']
  );

alter table public.students alter column is_new set default true;
