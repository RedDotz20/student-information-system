-- Contract step of the K-12 migration: drop the college-era tables and the students columns that
-- moved to enrollments and student_documents. Irreversible; take a backup first on any hosted DB.

-- Stop if any old value would be lost instead of already living in its new home.
do $$
declare
  lost_registrations int;
  lost_grades int;
  lost_documents int;
begin
  select count(*) into lost_registrations
  from public.students st
  where st.registration_number is not null
    and not exists (
      select 1 from public.enrollments e
      where e.student_id = st.id
        and (e.registration_number = st.registration_number
             or e.remarks like '%Old registration no. ' || st.registration_number || '%')
    );

  select count(*) into lost_grades
  from public.students st
  where st.grade is not null
    and not exists (select 1 from public.enrollments e where e.student_id = st.id);

  select count(*) into lost_documents
  from public.students st, unnest(st.submitted_documents) as doc
  where not exists (
    select 1 from public.student_documents d
    where d.student_id = st.id
      and d.type = case doc when 'form_138' then 'sf9' when 'form_137' then 'sf10' else doc end
  );

  if lost_registrations + lost_grades + lost_documents > 0 then
    raise exception
      'contract_legacy aborted: % registration numbers, % grades, % documents not yet moved',
      lost_registrations, lost_grades, lost_documents;
  end if;
end;
$$;

drop table public.legacy_course_enrollments;
drop table public.courses;

-- Their check and unique constraints go with the columns.
alter table public.students
  drop column registration_number,
  drop column grade,
  drop column is_new,
  drop column submitted_documents,
  drop column section;
