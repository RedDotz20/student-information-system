-- Government subsidy (ESC for JHS, SHS Voucher for SHS) and LIS tracking, per enrollment.
-- A learner has at most one subsidy per school year, so these are columns, not a table.

alter table public.enrollments
  add column subsidy text check (subsidy in ('esc', 'shs_vp')),
  add column subsidy_status text
    check (subsidy_status in ('grantee', 'applicant', 'for_verification', 'qvr', 'not_qualified')),
  -- Where the learner came from: private or public school (affects the voucher amount).
  add column subsidy_origin text check (subsidy_origin in ('private', 'public')),
  add column subsidy_application_submitted boolean not null default false,
  -- Encoded in the PEAC/voucher portal.
  add column subsidy_encoded boolean not null default false,
  add column lis_status text check (lis_status in ('enrolled', 'not_enrolled', 'issue')),
  add column lis_remarks text,
  add constraint enrollments_subsidy_pair_check
    check ((subsidy is null) = (subsidy_status is null)),
  add constraint enrollments_subsidy_grade_check
    check (subsidy is null or (subsidy = 'esc' and grade between 7 and 10)
                            or (subsidy = 'shs_vp' and grade in (11, 12)));

-- The workbook import now also records subsidies.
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
      adviser_name = coalesce(excluded.adviser_name, public.sections.adviser_name),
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

  return jsonb_build_object(
    'sections', jsonb_array_length(coalesce(p_payload -> 'sections', '[]')),
    'created', created_count,
    'updated', updated_count,
    'rows', results
  );
end;
$$;
