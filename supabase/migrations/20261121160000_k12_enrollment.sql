-- K-12 enrollment: sections and one enrollment per student per school year.
-- Expand step: the college courses/enrollments are kept as legacy tables and the
-- per-year columns on students stay (nullable, unused) until the contract migration.

-- 1. Free the "enrollments" name. Index and constraint names are schema-wide, so rename them too.
alter table public.enrollments rename to legacy_course_enrollments;
alter table public.legacy_course_enrollments
  rename constraint enrollments_pkey to legacy_course_enrollments_pkey;
alter table public.legacy_course_enrollments
  rename constraint enrollments_student_id_course_id_term_key to legacy_course_enrollments_key;
alter table public.legacy_course_enrollments
  rename constraint enrollments_student_id_fkey to legacy_course_enrollments_student_id_fkey;
alter table public.legacy_course_enrollments
  rename constraint enrollments_course_id_fkey to legacy_course_enrollments_course_id_fkey;
alter table public.legacy_course_enrollments
  rename constraint enrollments_status_check to legacy_course_enrollments_status_check;
alter table public.legacy_course_enrollments
  rename constraint enrollments_grade_check to legacy_course_enrollments_grade_check;
alter index public.enrollments_student_id_idx rename to legacy_course_enrollments_student_id_idx;
alter index public.enrollments_course_id_idx rename to legacy_course_enrollments_course_id_idx;

-- 2. Students: sex, and stop requiring the fields that move to enrollments.
alter table public.students
  add column sex text check (sex in ('male', 'female')),
  alter column grade drop not null,
  alter column registration_number drop not null,
  -- Derived from students.grade, which is no longer maintained. Level now comes from the enrollment.
  drop column level;

-- 3. Sections. Grade -1 = Nursery, 0 = Kinder. A SNED section spans grades, so its grade is null.
create table public.sections (
  id uuid primary key default gen_random_uuid(),
  school_year_id uuid not null references public.school_years (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  grade smallint check (grade between -1 and 12),
  program text not null default 'regular' check (program in ('regular', 'sned')),
  room text,
  adviser_name text,
  schedule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_year_id, name),
  check (program = 'sned' or grade is not null)
);

create index sections_school_year_id_idx on public.sections (school_year_id);

-- 4. Enrollments: a student's grade, section and status for one school year.
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  school_year_id uuid not null references public.school_years (id) on delete restrict,
  grade smallint not null check (grade between -1 and 12),
  section_id uuid references public.sections (id) on delete set null,
  sned_section_id uuid references public.sections (id) on delete set null,
  strand text check (strand in ('stem', 'abm', 'humss', 'gas', 'tvl')),
  registration_number text,
  student_type text not null default 'old' check (student_type in ('new', 'old', 'transferee')),
  status text not null default 'enrolled'
    check (status in ('for_confirmation', 'enrolled', 'cancelled', 'transferred_out', 'dropped', 'completed')),
  enrolled_on date not null default current_date,
  cancelled_on date,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, school_year_id),
  unique (school_year_id, registration_number),
  check (strand is null or grade in (11, 12)),
  check (status <> 'cancelled' or cancelled_on is not null)
);

create index enrollments_school_year_id_idx on public.enrollments (school_year_id);
create index enrollments_section_id_idx on public.enrollments (section_id);
create index enrollments_sned_section_id_idx on public.enrollments (sned_section_id);

-- A section must belong to the enrollment's school year; a homeroom must match the grade
-- and be a regular section; the SNED section must be a SNED section.
create or replace function public.check_enrollment_sections()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  s public.sections;
begin
  if new.section_id is not null then
    select * into s from public.sections where id = new.section_id;
    if s.school_year_id <> new.school_year_id or s.program <> 'regular' or s.grade <> new.grade then
      raise exception 'Section % is not a % section for this school year', s.name,
        case when new.grade = -1 then 'Nursery' when new.grade = 0 then 'Kinder' else 'Grade ' || new.grade end
        using errcode = '23514';
    end if;
  end if;
  if new.sned_section_id is not null then
    select * into s from public.sections where id = new.sned_section_id;
    if s.school_year_id <> new.school_year_id or s.program <> 'sned' then
      raise exception 'Section % is not a SNED section for this school year', s.name
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger enrollments_check_sections
  before insert or update of section_id, sned_section_id, grade, school_year_id
  on public.enrollments
  for each row execute function public.check_enrollment_sections();

-- Changing a section's grade, program or year must not strand its students.
create or replace function public.check_section_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.enrollments e
    where (e.section_id = new.id and (new.program <> 'regular' or e.grade <> new.grade
                                      or e.school_year_id <> new.school_year_id))
       or (e.sned_section_id = new.id and (new.program <> 'sned'
                                           or e.school_year_id <> new.school_year_id))
  ) then
    raise exception 'Section % has students that would no longer fit it', new.name
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger sections_check_change
  before update of grade, program, school_year_id on public.sections
  for each row execute function public.check_section_change();

-- 5. Timestamps, RLS, audit.
create trigger sections_set_updated_at
  before update on public.sections
  for each row execute function public.set_updated_at();
create trigger enrollments_set_updated_at
  before update on public.enrollments
  for each row execute function public.set_updated_at();

alter table public.sections enable row level security;
alter table public.enrollments enable row level security;
revoke all on public.sections, public.enrollments from anon;

create policy "Staff have full access to sections" on public.sections
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));
create policy "Staff have full access to enrollments" on public.enrollments
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create trigger sections_audit
  after insert or update or delete on public.sections
  for each row execute function public.audit_row_change();
create trigger enrollments_audit
  after insert or update or delete on public.enrollments
  for each row execute function public.audit_row_change();

-- 6. Backfill: one enrollment in the current school year per existing student,
-- with a section per distinct (grade, section name).
insert into public.sections (school_year_id, name, grade)
select distinct sy.id, trim(st.section), st.grade
from public.students st
cross join public.school_years sy
where sy.is_current and st.grade is not null and nullif(trim(st.section), '') is not null
on conflict (school_year_id, name) do nothing;

-- The registrar numbers enrollments NNN-YYYY (e.g. 036-2026). Numbers in the app's earlier
-- YYYY-NNNN format are kept in remarks instead, so the form can validate the new format.
insert into public.enrollments (
  student_id, school_year_id, grade, section_id, registration_number, student_type, remarks
)
select
  st.id,
  sy.id,
  st.grade,
  (select sec.id from public.sections sec
   where sec.school_year_id = sy.id and sec.name = trim(st.section) and sec.grade = st.grade),
  case when st.registration_number ~ '^\d{3,4}-20\d{2}$' then st.registration_number end,
  case when st.is_new then 'new' else 'old' end,
  case when st.registration_number !~ '^\d{3,4}-20\d{2}$'
       then 'Old registration no. ' || st.registration_number end
from public.students st
cross join public.school_years sy
where sy.is_current and st.grade is not null;
