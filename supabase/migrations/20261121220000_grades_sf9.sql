-- Grades and the SF9 report card.
-- The registrar keeps the subject list per school year and grade, types each learner's
-- quarterly grade (60-100, already transmuted by the teacher), monthly attendance and the
-- core-values ratings. Final grades and general averages are computed in the app.

-- 1. Principal's name, printed on the SF9.
alter table public.school_profile add column principal_name text;

-- 2. Subjects (learning areas). A subject with components (MAPEH) is a parent: grades go on
-- its components only. Senior high subjects belong to one semester (quarters 1-2 or 3-4)
-- and may be limited to one strand; strand null means every strand.
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_year_id uuid not null references public.school_years (id) on delete cascade,
  grade smallint not null check (grade between 1 and 12),
  strand text check (strand in ('stem', 'abm', 'humss', 'gas', 'tvl')),
  semester smallint check (semester in (1, 2)),
  name text not null check (length(trim(name)) > 0),
  parent_id uuid references public.subjects (id) on delete cascade,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (strand is null or grade in (11, 12)),
  check ((semester is not null) = (grade in (11, 12)))
);

create unique index subjects_unique_name_idx on public.subjects
  (school_year_id, grade, coalesce(strand, ''), coalesce(semester, 0), name);
create index subjects_parent_id_idx on public.subjects (parent_id);

-- A component sits under a top-level subject of the same year, grade, strand and semester.
create or replace function public.check_subject_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  p public.subjects;
begin
  if new.parent_id is null then
    return new;
  end if;
  select * into p from public.subjects where id = new.parent_id;
  if p.parent_id is not null
    or p.school_year_id <> new.school_year_id
    or p.grade <> new.grade
    or p.strand is distinct from new.strand
    or p.semester is distinct from new.semester then
    raise exception '% cannot be a component of %', new.name, p.name using errcode = '23514';
  end if;
  if exists (select 1 from public.grades g where g.subject_id = new.parent_id) then
    raise exception '% already has grades, so it cannot have components', p.name
      using errcode = '23514';
  end if;
  return new;
end;
$$;

-- 3. Quarterly grades.
create table public.grades (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  quarter smallint not null check (quarter between 1 and 4),
  grade smallint not null check (grade between 60 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, subject_id, quarter)
);

create index grades_subject_id_idx on public.grades (subject_id);

create trigger subjects_check_parent
  before insert or update of parent_id, school_year_id, grade, strand, semester
  on public.subjects
  for each row execute function public.check_subject_parent();

-- The subject must be one the learner takes: same year and grade, their strand (or every
-- strand), a quarter inside the subject's semester, and not a parent such as MAPEH.
create or replace function public.check_grade_subject()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  s public.subjects;
  e public.enrollments;
begin
  select * into s from public.subjects where id = new.subject_id;
  select * into e from public.enrollments where id = new.enrollment_id;
  if s.school_year_id <> e.school_year_id or s.grade <> e.grade
    or (s.strand is not null and s.strand is distinct from e.strand) then
    raise exception '% is not a subject of this learner''s grade', s.name using errcode = '23514';
  end if;
  if s.semester is not null and new.quarter not in (s.semester * 2 - 1, s.semester * 2) then
    raise exception '% is a semester % subject; quarter % is outside it', s.name, s.semester,
      new.quarter using errcode = '23514';
  end if;
  if exists (select 1 from public.subjects c where c.parent_id = s.id) then
    raise exception 'Enter grades for the components of %, not for % itself', s.name, s.name
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger grades_check_subject
  before insert or update of enrollment_id, subject_id, quarter
  on public.grades
  for each row execute function public.check_grade_subject();

-- 4. Attendance. School days per month are the same for the whole school; days present are
-- per learner. `month` is the first day of the month.
create table public.school_days (
  id uuid primary key default gen_random_uuid(),
  school_year_id uuid not null references public.school_years (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  days smallint not null check (days between 0 and 31),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_year_id, month)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  days_present smallint not null check (days_present >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, month)
);

create or replace function public.check_attendance_days()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_days smallint;
begin
  select d.days into v_days
  from public.school_days d
  join public.enrollments e on e.school_year_id = d.school_year_id
  where e.id = new.enrollment_id and d.month = new.month;
  if v_days is null then
    raise exception 'Set the school days for % first', to_char(new.month, 'FMMonth YYYY')
      using errcode = '23514';
  end if;
  if new.days_present > v_days then
    raise exception 'Days present (%) is more than the % school days of %', new.days_present,
      v_days, to_char(new.month, 'FMMonth YYYY') using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger attendance_check_days
  before insert or update on public.attendance
  for each row execute function public.check_attendance_days();

-- 5. Core values: one rating per behavior statement (1-7, as printed on the SF9) and quarter.
create table public.core_value_ratings (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  statement smallint not null check (statement between 1 and 7),
  quarter smallint not null check (quarter between 1 and 4),
  rating text not null check (rating in ('AO', 'SO', 'RO', 'NO')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, statement, quarter)
);

-- 6. Shared plumbing: updated_at, audit and staff-only access on every new table.
do $$
declare
  t text;
begin
  foreach t in array array['subjects', 'grades', 'school_days', 'attendance', 'core_value_ratings'] loop
    execute format(
      'create trigger %1$s_set_updated_at before update on public.%1$s
         for each row execute function public.set_updated_at()', t);
    execute format(
      'create trigger %1$s_audit after insert or update or delete on public.%1$s
         for each row execute function public.audit_row_change()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('revoke all on public.%1$s from anon', t);
    execute format(
      'create policy "Staff have full access to %1$s" on public.%1$s
         for all to authenticated
         using ((select public.is_staff()))
         with check ((select public.is_staff()))', t);
  end loop;
end;
$$;

-- 7. Copy a subject list, components included. p_from_grade / p_to_grade null copies every
-- grade into the same grade (used by the rollover). Existing subjects are kept. Returns the
-- number of subjects added.
create or replace function public.copy_subjects(
  p_from_year uuid, p_from_grade smallint, p_to_year uuid, p_to_grade smallint
)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  added int := 0;
  n int;
begin
  if not (select public.is_staff()) then
    raise exception 'Only staff can copy subjects' using errcode = '42501';
  end if;
  if (p_from_grade is null) <> (p_to_grade is null) then
    raise exception 'Give both grades or neither' using errcode = '22023';
  end if;
  if p_from_year = p_to_year and p_from_grade is not distinct from p_to_grade then
    raise exception 'Pick a different grade or school year to copy into' using errcode = '22023';
  end if;
  if (p_to_grade in (11, 12)) <> (p_from_grade in (11, 12)) then
    raise exception 'Senior high subjects can only be copied between Grades 11 and 12'
      using errcode = '22023';
  end if;

  -- Top-level subjects first, then components under the copied parent with the same name.
  with copied as (
    insert into public.subjects (school_year_id, grade, strand, semester, name, sort_order)
    select p_to_year, coalesce(p_to_grade, s.grade), s.strand, s.semester, s.name, s.sort_order
    from public.subjects s
    where s.school_year_id = p_from_year
      and s.parent_id is null
      and (p_from_grade is null or s.grade = p_from_grade)
    on conflict (school_year_id, grade, coalesce(strand, ''), coalesce(semester, 0), name)
      do nothing
    returning 1
  )
  select count(*) into n from copied;
  added := added + n;

  with copied as (
    insert into public.subjects (
      school_year_id, grade, strand, semester, name, sort_order, parent_id
    )
    select p_to_year, np.grade, c.strand, c.semester, c.name, c.sort_order, np.id
    from public.subjects c
    join public.subjects op on op.id = c.parent_id
    join public.subjects np
      on np.school_year_id = p_to_year
     and np.grade = coalesce(p_to_grade, op.grade)
     and np.strand is not distinct from op.strand
     and np.semester is not distinct from op.semester
     and np.name = op.name
     and np.parent_id is null
    where c.school_year_id = p_from_year
      and (p_from_grade is null or c.grade = p_from_grade)
    on conflict (school_year_id, grade, coalesce(strand, ''), coalesce(semester, 0), name)
      do nothing
    returning 1
  )
  select count(*) into n from copied;
  return added + n;
end;
$$;

revoke all on function public.copy_subjects(uuid, smallint, uuid, smallint) from public, anon;
grant execute on function public.copy_subjects(uuid, smallint, uuid, smallint) to authenticated;

-- 8. The rollover now also copies the subject list.
create or replace function public.rollover_school_year(p_from uuid, p_to uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  section_count int;
  subject_count int;
  created_count int;
  graduated_count int;
begin
  if not (select public.is_staff()) then
    raise exception 'Only staff can roll over a school year' using errcode = '42501';
  end if;
  if p_from = p_to then
    raise exception 'Pick a different school year to roll over into' using errcode = '22023';
  end if;
  if (select count(*) from public.school_years where id in (p_from, p_to)) <> 2 then
    raise exception 'School year not found' using errcode = 'P0002';
  end if;

  with copied as (
    insert into public.sections (school_year_id, name, grade, program, room, schedule)
    select p_to, name, grade, program, room, schedule
    from public.sections
    where school_year_id = p_from
    on conflict (school_year_id, name) do nothing
    returning 1
  )
  select count(*) into section_count from copied;

  subject_count := public.copy_subjects(p_from, null, p_to, null);

  with promoted as (
    insert into public.enrollments (
      student_id, school_year_id, grade, sned_section_id, strand, student_type, status
    )
    select
      e.student_id, p_to, e.grade + 1,
      (select ns.id from public.sections ns where ns.school_year_id = p_to and ns.name = sned.name),
      case when e.grade = 11 then e.strand end,
      'old', 'for_confirmation'
    from public.enrollments e
    left join public.sections sned on sned.id = e.sned_section_id
    where e.school_year_id = p_from
      and e.status in ('enrolled', 'completed')
      and e.grade < 12
    on conflict (student_id, school_year_id) do nothing
    returning 1
  )
  select count(*) into created_count from promoted;

  select count(*) into graduated_count
  from public.enrollments
  where school_year_id = p_from and status in ('enrolled', 'completed') and grade = 12;

  return jsonb_build_object(
    'sections', section_count,
    'subjects', subject_count,
    'created', created_count,
    'graduated', graduated_count
  );
end;
$$;
