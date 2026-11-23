-- School-year rollover. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.school_years (id, name) values
  ('77777777-7777-4777-8777-777777777771', '2030-2031'),
  ('77777777-7777-4777-8777-777777777772', '2031-2032');
insert into public.sections (id, school_year_id, name, grade, program, adviser_name) values
  ('88888888-8888-4888-8888-888888888881', '77777777-7777-4777-8777-777777777771', 'Test Hope', 11, 'regular', 'Ms. Old Adviser'),
  ('88888888-8888-4888-8888-888888888882', '77777777-7777-4777-8777-777777777771', 'Test Sned', null, 'sned', null);
insert into public.students (id, first_name, last_name, date_of_birth) values
  ('33333333-3333-4333-8333-333333333331', 'Eleven', 'Learner', '2014-01-01'),
  ('33333333-3333-4333-8333-333333333332', 'Twelve', 'Learner', '2013-01-01'),
  ('33333333-3333-4333-8333-333333333333', 'Cancel', 'Learner', '2014-01-01');
insert into public.enrollments (student_id, school_year_id, grade, section_id, sned_section_id, strand, status, cancelled_on) values
  ('33333333-3333-4333-8333-333333333331', '77777777-7777-4777-8777-777777777771', 11, '88888888-8888-4888-8888-888888888881', '88888888-8888-4888-8888-888888888882', 'stem', 'enrolled', null),
  ('33333333-3333-4333-8333-333333333332', '77777777-7777-4777-8777-777777777771', 12, null, null, 'abm', 'enrolled', null),
  ('33333333-3333-4333-8333-333333333333', '77777777-7777-4777-8777-777777777771', 11, null, null, null, 'cancelled', '2030-07-01');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok(
  $$ select public.rollover_school_year('77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777772') $$,
  '42501', null, 'outsider cannot roll over'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_ok(
  $$ select public.rollover_school_year('77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777771') $$,
  '22023', null, 'cannot roll a year into itself'
);
select is(
  public.rollover_school_year('77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777772'),
  '{"sections": 2, "subjects": 0, "created": 1, "graduated": 1}'::jsonb,
  'copies sections and promotes the enrolled Grade 11 learner only'
);
select results_eq(
  $$ select e.grade::int, e.strand, e.status, e.student_type, e.section_id, s.name
     from public.enrollments e left join public.sections s on s.id = e.sned_section_id
     where e.school_year_id = '77777777-7777-4777-8777-777777777772' $$,
  $$ values (12, 'stem', 'for_confirmation', 'old', null::uuid, 'Test Sned') $$,
  'next grade, kept strand and SNED section, no homeroom, for confirmation'
);
select is(
  (select adviser_name from public.sections
   where school_year_id = '77777777-7777-4777-8777-777777777772' and name = 'Test Hope'),
  null, 'advisers are not copied'
);
select is(
  (select count(*)::int from public.enrollments where school_year_id = '77777777-7777-4777-8777-777777777771'),
  3, 'the previous year is untouched'
);
select is(
  public.rollover_school_year('77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777772'),
  '{"sections": 0, "subjects": 0, "created": 0, "graduated": 1}'::jsonb,
  'a second run creates nothing'
);

-- Next year's workbook can still set the adviser of a rolled-over section.
select public.import_school_year('77777777-7777-4777-8777-777777777772', $json${
  "sections": [{"key": "hope", "name": "Test Hope", "grade": 11, "program": "regular",
                "room": null, "adviser_name": "Mr. New Adviser", "schedule": null}],
  "students": [], "staff": []
}$json$::jsonb);
select is(
  (select adviser_name from public.sections
   where school_year_id = '77777777-7777-4777-8777-777777777772' and name = 'Test Hope'),
  'Mr. New Adviser', 'the import sets the adviser after a rollover'
);

reset role;
set local role anon;
select throws_ok(
  $$ select public.rollover_school_year('77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777772') $$,
  '42501', null, 'anon cannot roll over'
);
reset role;
select isnt_empty(
  $$ select 1 from public.audit_log where table_name = 'enrollments' and action = 'insert' $$,
  'rolled-over enrollments are audited'
);

select * from finish();
rollback;
