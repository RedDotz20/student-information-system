-- Start a new school year from the previous one.
-- Copies the sections (without advisers, so next year's workbook import can set them) and
-- puts every learner who was enrolled or completed the year into the next grade as
-- "for confirmation". Grade 12 learners graduate and are not rolled over. Subsidies,
-- registration numbers and homerooms are left for the registrar to fill in.
-- Idempotent: sections match on (school year, name), enrollments on (student, school year).
create or replace function public.rollover_school_year(p_from uuid, p_to uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  section_count int;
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
    'created', created_count,
    'graduated', graduated_count
  );
end;
$$;

revoke all on function public.rollover_school_year(uuid, uuid) from public, anon;
grant execute on function public.rollover_school_year(uuid, uuid) to authenticated;
