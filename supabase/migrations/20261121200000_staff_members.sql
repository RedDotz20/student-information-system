-- Personnel directory (teachers, office, maintenance, administrators). These are records the
-- registrar keeps, not app logins: logins stay in public.staff.

create table public.staff_members (
  id uuid primary key default gen_random_uuid(),
  last_name text not null check (length(trim(last_name)) > 0),
  first_name text not null check (length(trim(first_name)) > 0),
  middle_name text,
  category text not null default 'teaching'
    check (category in ('administrative', 'teaching', 'part_time', 'office', 'maintenance')),
  designation text,
  teaching_load text,
  degree text,
  prc_license_no text,
  is_licensed boolean not null default false,
  average_working_days text,
  email text,
  mobile text,
  address text,
  date_of_birth date,
  date_hired date,
  employment_status text not null default 'active' check (employment_status in ('active', 'resigned')),
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index staff_members_name_idx on public.staff_members (upper(last_name), upper(first_name));

create trigger staff_members_set_updated_at
  before update on public.staff_members
  for each row execute function public.set_updated_at();
create trigger staff_members_audit
  after insert or update or delete on public.staff_members
  for each row execute function public.audit_row_change();

alter table public.staff_members enable row level security;
revoke all on public.staff_members from anon;
create policy "Staff have full access to staff members" on public.staff_members
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- Section advisers point at the directory. adviser_name stays as the printed name and as the
-- fallback for advisers not yet in the directory.
alter table public.sections
  add column adviser_id uuid references public.staff_members (id) on delete set null;
create index sections_adviser_id_idx on public.sections (adviser_id);

-- Import or update personnel by name. Blank cells never erase stored values.
create or replace function public.import_staff_members(p_staff jsonb)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  m jsonb;
  v_id uuid;
  n int := 0;
begin
  if not (select public.is_staff()) then
    raise exception 'Only staff can import' using errcode = '42501';
  end if;
  for m in select * from jsonb_array_elements(coalesce(p_staff, '[]')) loop
    select id into v_id from public.staff_members
    where upper(last_name) = upper(m ->> 'last_name') and upper(first_name) = upper(m ->> 'first_name')
    limit 1;
    if v_id is null then
      insert into public.staff_members (
        last_name, first_name, middle_name, category, designation, teaching_load, degree,
        prc_license_no, is_licensed, average_working_days, email, mobile, address,
        date_of_birth, date_hired, employment_status
      ) values (
        m ->> 'last_name', m ->> 'first_name', m ->> 'middle_name', m ->> 'category',
        m ->> 'designation', m ->> 'teaching_load', m ->> 'degree', m ->> 'prc_license_no',
        coalesce((m ->> 'is_licensed')::boolean, false), m ->> 'average_working_days',
        m ->> 'email', m ->> 'mobile', m ->> 'address', (m ->> 'date_of_birth')::date,
        (m ->> 'date_hired')::date, m ->> 'employment_status'
      );
    else
      update public.staff_members s set
        middle_name = coalesce(m ->> 'middle_name', s.middle_name),
        category = coalesce(m ->> 'category', s.category),
        designation = coalesce(m ->> 'designation', s.designation),
        teaching_load = coalesce(m ->> 'teaching_load', s.teaching_load),
        degree = coalesce(m ->> 'degree', s.degree),
        prc_license_no = coalesce(m ->> 'prc_license_no', s.prc_license_no),
        is_licensed = s.is_licensed or coalesce((m ->> 'is_licensed')::boolean, false),
        average_working_days = coalesce(m ->> 'average_working_days', s.average_working_days),
        email = coalesce(m ->> 'email', s.email),
        mobile = coalesce(m ->> 'mobile', s.mobile),
        address = coalesce(m ->> 'address', s.address),
        date_of_birth = coalesce((m ->> 'date_of_birth')::date, s.date_of_birth),
        date_hired = coalesce((m ->> 'date_hired')::date, s.date_hired),
        employment_status = coalesce(m ->> 'employment_status', s.employment_status)
      where s.id = v_id;
    end if;
    n := n + 1;
  end loop;

  -- Link advisers typed as text ("Ms. Ana Reyes") to the one directory entry whose first and
  -- last names both appear in it. Ambiguous names stay unlinked.
  update public.sections sec set adviser_id = match.id
  from (
    select sec2.id as section_id, min(sm.id::text)::uuid as id
    from public.sections sec2
    join public.staff_members sm
      on upper(sec2.adviser_name) like '%' || upper(sm.last_name) || '%'
     and upper(sec2.adviser_name) like '%' || upper(sm.first_name) || '%'
    where sec2.adviser_id is null and sec2.adviser_name is not null
      and sm.employment_status = 'active'
    group by sec2.id
    having count(*) = 1
  ) match
  where sec.id = match.section_id;

  return n;
end;
$$;

revoke all on function public.import_staff_members(jsonb) from public, anon;
grant execute on function public.import_staff_members(jsonb) to authenticated;

-- The workbook import also brings in personnel, in the same transaction.
create or replace function public.import_school_year(p_school_year_id uuid, p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  sec jsonb;
  st jsonb;
  e jsonb;
  section_ids jsonb := '{}';
  v_section_id uuid;
  v_student_id uuid;
  v_created boolean;
  results jsonb := '[]';
  created_count int := 0;
  updated_count int := 0;
begin
  if not (select public.is_staff()) then
    raise exception 'Only staff can import' using errcode = '42501';
  end if;
  if not exists (select 1 from public.school_years where id = p_school_year_id) then
    raise exception 'School year not found' using errcode = 'P0002';
  end if;

  for sec in select * from jsonb_array_elements(coalesce(p_payload -> 'sections', '[]')) loop
    insert into public.sections (school_year_id, name, grade, program, room, adviser_name, schedule)
    values (
      p_school_year_id, sec ->> 'name', (sec ->> 'grade')::smallint, sec ->> 'program',
      sec ->> 'room', sec ->> 'adviser_name', sec ->> 'schedule'
    )
    on conflict (school_year_id, name) do update set
      room = coalesce(excluded.room, public.sections.room),
      -- A linked adviser was picked from the directory; the workbook text must not rename them.
      adviser_name = case
        when public.sections.adviser_id is not null then public.sections.adviser_name
        else coalesce(excluded.adviser_name, public.sections.adviser_name)
      end,
      schedule = coalesce(excluded.schedule, public.sections.schedule)
    returning id into v_section_id;
    section_ids := section_ids || jsonb_build_object(sec ->> 'key', v_section_id);
  end loop;

  for st in select * from jsonb_array_elements(coalesce(p_payload -> 'students', '[]')) loop
    e := st -> 'enrollment';
    v_student_id := null;
    if st ->> 'lrn' is not null then
      select id into v_student_id from public.students where lrn = st ->> 'lrn';
    end if;
    if v_student_id is null then
      select id into v_student_id from public.students
      where upper(last_name) = upper(st ->> 'last_name')
        and upper(first_name) = upper(st ->> 'first_name')
        and date_of_birth = (st ->> 'date_of_birth')::date
      limit 1;
    end if;
    v_created := v_student_id is null;

    if v_created then
      insert into public.students (
        last_name, first_name, middle_name, sex, lrn, date_of_birth, contact_number, address,
        father_name, father_occupation, mother_name, mother_occupation, previous_school
      ) values (
        st ->> 'last_name', st ->> 'first_name', st ->> 'middle_name', st ->> 'sex', st ->> 'lrn',
        (st ->> 'date_of_birth')::date, st ->> 'contact_number', st ->> 'address',
        st ->> 'father_name', st ->> 'father_occupation', st ->> 'mother_name',
        st ->> 'mother_occupation', st ->> 'previous_school'
      )
      returning id into v_student_id;
      created_count := created_count + 1;
    else
      -- Blank cells in the workbook never erase what is already stored.
      update public.students s set
        last_name = st ->> 'last_name',
        first_name = st ->> 'first_name',
        date_of_birth = (st ->> 'date_of_birth')::date,
        middle_name = coalesce(st ->> 'middle_name', s.middle_name),
        sex = coalesce(st ->> 'sex', s.sex),
        lrn = coalesce(st ->> 'lrn', s.lrn),
        contact_number = coalesce(st ->> 'contact_number', s.contact_number),
        address = coalesce(st ->> 'address', s.address),
        father_name = coalesce(st ->> 'father_name', s.father_name),
        father_occupation = coalesce(st ->> 'father_occupation', s.father_occupation),
        mother_name = coalesce(st ->> 'mother_name', s.mother_name),
        mother_occupation = coalesce(st ->> 'mother_occupation', s.mother_occupation),
        previous_school = coalesce(st ->> 'previous_school', s.previous_school)
      where s.id = v_student_id;
      updated_count := updated_count + 1;
    end if;

    insert into public.enrollments (
      student_id, school_year_id, grade, section_id, sned_section_id, strand,
      registration_number, student_type, status, cancelled_on, remarks,
      subsidy, subsidy_status, subsidy_origin, subsidy_application_submitted, subsidy_encoded
    ) values (
      v_student_id, p_school_year_id, (e ->> 'grade')::smallint,
      (section_ids ->> (e ->> 'section_key'))::uuid,
      (section_ids ->> (e ->> 'sned_section_key'))::uuid,
      e ->> 'strand', e ->> 'registration_number', e ->> 'student_type', e ->> 'status',
      (e ->> 'cancelled_on')::date, e ->> 'remarks',
      e ->> 'subsidy', e ->> 'subsidy_status', e ->> 'subsidy_origin',
      coalesce((e ->> 'subsidy_application_submitted')::boolean, false),
      coalesce((e ->> 'subsidy_encoded')::boolean, false)
    )
    on conflict (student_id, school_year_id) do update set
      grade = excluded.grade,
      section_id = excluded.section_id,
      sned_section_id = excluded.sned_section_id,
      strand = excluded.strand,
      registration_number = coalesce(excluded.registration_number, public.enrollments.registration_number),
      student_type = excluded.student_type,
      status = excluded.status,
      cancelled_on = excluded.cancelled_on,
      remarks = excluded.remarks,
      -- The workbook only lists some subsidy details; never clear what the registrar recorded.
      subsidy = coalesce(excluded.subsidy, public.enrollments.subsidy),
      subsidy_status = coalesce(excluded.subsidy_status, public.enrollments.subsidy_status),
      subsidy_origin = coalesce(excluded.subsidy_origin, public.enrollments.subsidy_origin),
      subsidy_application_submitted =
        excluded.subsidy_application_submitted or public.enrollments.subsidy_application_submitted,
      subsidy_encoded = excluded.subsidy_encoded or public.enrollments.subsidy_encoded;

    -- Documents from the workbook replace earlier imported rows. Rows the registrar entered
    -- or attached a file to are kept, and the workbook does not add a second copy of them.
    delete from public.student_documents
    where student_id = v_student_id and imported and storage_path is null;
    insert into public.student_documents (student_id, type, status, copy, for_grade, notes, imported)
    select v_student_id, d ->> 'type', d ->> 'status', d ->> 'copy',
      (d ->> 'for_grade')::smallint, d ->> 'notes', true
    from jsonb_array_elements(coalesce(st -> 'documents', '[]')) d
    where not exists (
      select 1 from public.student_documents x
      where x.student_id = v_student_id and x.type = d ->> 'type'
        and x.for_grade is not distinct from (d ->> 'for_grade')::smallint
    );

    results := results || jsonb_build_object(
      'row', st -> 'row', 'student_id', v_student_id, 'created', v_created
    );
  end loop;

  -- Personnel last, so section advisers can be linked to them.
  perform public.import_staff_members(p_payload -> 'staff');

  return jsonb_build_object(
    'sections', jsonb_array_length(coalesce(p_payload -> 'sections', '[]')),
    'created', created_count,
    'updated', updated_count,
    'staff', jsonb_array_length(coalesce(p_payload -> 'staff', '[]')),
    'rows', results
  );
end;
$$;
