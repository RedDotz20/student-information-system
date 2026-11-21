-- Student documents: one row per document submitted or still owed, with an optional scanned file.
-- Replaces students.submitted_documents (kept, unused, until the contract migration).

create table public.student_documents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  type text not null check (type in (
    'psa_birth_certificate', 'sf9', 'sf10', 'good_moral', 'developmental_assessment',
    'behavioral_report', 'diploma', 'id_photo'
  )),
  status text not null default 'submitted' check (status in ('submitted', 'missing')),
  copy text check (copy in ('original', 'photocopy')),
  -- The grade the document covers, e.g. the SF10 from Grade 6. -1 = Nursery, 0 = Kinder.
  for_grade smallint check (for_grade between -1 and 12),
  received_on date,
  notes text,
  -- Object path in the student-documents bucket: <student_id>/<document id>/<file name>.
  storage_path text unique,
  -- Rows written by the workbook import; a re-import replaces them.
  imported boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'submitted' or (received_on is null and storage_path is null))
);

create index student_documents_student_id_idx on public.student_documents (student_id);

create trigger student_documents_set_updated_at
  before update on public.student_documents
  for each row execute function public.set_updated_at();
create trigger student_documents_audit
  after insert or update or delete on public.student_documents
  for each row execute function public.audit_row_change();

alter table public.student_documents enable row level security;
revoke all on public.student_documents from anon;
create policy "Staff have full access to student documents" on public.student_documents
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- Backfill from the old checklist.
insert into public.student_documents (student_id, type)
select st.id,
  case doc when 'form_138' then 'sf9' when 'form_137' then 'sf10' else doc end
from public.students st, unnest(st.submitted_documents) as doc;

-- Private bucket for scans. Files are read through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-documents', 'student-documents', false, 10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Staff manage student document files" on storage.objects
  for all to authenticated
  using (bucket_id = 'student-documents' and (select public.is_staff()))
  with check (bucket_id = 'student-documents' and (select public.is_staff()));

-- The workbook import now also records documents.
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
      registration_number, student_type, status, cancelled_on, remarks
    ) values (
      v_student_id, p_school_year_id, (e ->> 'grade')::smallint,
      (section_ids ->> (e ->> 'section_key'))::uuid,
      (section_ids ->> (e ->> 'sned_section_key'))::uuid,
      e ->> 'strand', e ->> 'registration_number', e ->> 'student_type', e ->> 'status',
      (e ->> 'cancelled_on')::date, e ->> 'remarks'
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
      remarks = excluded.remarks;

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
