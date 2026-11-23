-- Subjects, grades, attendance and core values. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.school_years (id, name) values
  ('77777777-7777-4777-8777-777777777771', '2030-2031'),
  ('77777777-7777-4777-8777-777777777772', '2031-2032');
insert into public.students (id, first_name, last_name, date_of_birth) values
  ('33333333-3333-4333-8333-333333333331', 'Seven', 'Learner', '2018-01-01'),
  ('33333333-3333-4333-8333-333333333332', 'Eleven', 'Learner', '2014-01-01');
insert into public.enrollments (id, student_id, school_year_id, grade, strand) values
  ('44444444-4444-4444-8444-444444444441', '33333333-3333-4333-8333-333333333331', '77777777-7777-4777-8777-777777777771', 7, null),
  ('44444444-4444-4444-8444-444444444442', '33333333-3333-4333-8333-333333333332', '77777777-7777-4777-8777-777777777771', 11, 'stem');
insert into public.subjects (id, school_year_id, grade, strand, semester, name) values
  ('55555555-5555-4555-8555-555555555551', '77777777-7777-4777-8777-777777777771', 7, null, null, 'Mathematics'),
  ('55555555-5555-4555-8555-555555555552', '77777777-7777-4777-8777-777777777771', 7, null, null, 'MAPEH'),
  ('55555555-5555-4555-8555-555555555554', '77777777-7777-4777-8777-777777777771', 11, 'abm', 1, 'Business Math'),
  ('55555555-5555-4555-8555-555555555555', '77777777-7777-4777-8777-777777777771', 11, null, 2, 'Physical Science');
insert into public.subjects (id, school_year_id, grade, name, parent_id) values
  ('55555555-5555-4555-8555-555555555553', '77777777-7777-4777-8777-777777777771', 7, 'Music', '55555555-5555-4555-8555-555555555552');

set local role anon;
select throws_ok($$ select 1 from public.grades $$, '42501', null, 'anon cannot read grades');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.subjects $$, 'outsider cannot read subjects');
select throws_ok(
  $$ select public.copy_subjects('77777777-7777-4777-8777-777777777771', 7::smallint, '77777777-7777-4777-8777-777777777771', 8::smallint) $$,
  '42501', null, 'outsider cannot copy subjects'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

-- Grades
select lives_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444441', '55555555-5555-4555-8555-555555555551', 1, 85),
     ('44444444-4444-4444-8444-444444444441', '55555555-5555-4555-8555-555555555553', 1, 90) $$,
  'staff can enter grades for a subject and a MAPEH component'
);
select throws_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444441', '55555555-5555-4555-8555-555555555552', 1, 85) $$,
  '23514', null, 'MAPEH itself takes no grade'
);
select throws_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444442', '55555555-5555-4555-8555-555555555551', 1, 85) $$,
  '23514', null, 'a Grade 11 learner cannot get a Grade 7 subject'
);
select throws_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444442', '55555555-5555-4555-8555-555555555554', 1, 85) $$,
  '23514', null, 'a STEM learner cannot get an ABM-only subject'
);
select throws_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444442', '55555555-5555-4555-8555-555555555555', 1, 85) $$,
  '23514', null, 'a second-semester subject takes quarters 3-4 only'
);
select lives_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444442', '55555555-5555-4555-8555-555555555555', 3, 88) $$,
  'a core subject accepts any strand in its semester'
);
select throws_ok(
  $$ insert into public.grades (enrollment_id, subject_id, quarter, grade) values
     ('44444444-4444-4444-8444-444444444441', '55555555-5555-4555-8555-555555555551', 2, 59) $$,
  '23514', null, 'grades below 60 are rejected'
);
select throws_ok(
  $$ delete from public.subjects where id = '55555555-5555-4555-8555-555555555551' $$,
  '23503', null, 'a subject with grades cannot be deleted'
);

-- Attendance
select throws_ok(
  $$ insert into public.attendance (enrollment_id, month, days_present)
     values ('44444444-4444-4444-8444-444444444441', '2030-06-01', 10) $$,
  '23514', null, 'attendance needs the month''s school days first'
);
insert into public.school_days (school_year_id, month, days)
values ('77777777-7777-4777-8777-777777777771', '2030-06-01', 20);
select throws_ok(
  $$ insert into public.attendance (enrollment_id, month, days_present)
     values ('44444444-4444-4444-8444-444444444441', '2030-06-01', 21) $$,
  '23514', null, 'days present cannot exceed school days'
);

-- Core values
select lives_ok(
  $$ insert into public.core_value_ratings (enrollment_id, statement, quarter, rating)
     values ('44444444-4444-4444-8444-444444444441', 1, 1, 'AO') $$,
  'staff can rate core values'
);

-- Copying subjects keeps MAPEH and its components, and a second copy adds nothing.
select is(
  public.copy_subjects('77777777-7777-4777-8777-777777777771', 7::smallint, '77777777-7777-4777-8777-777777777771', 8::smallint),
  3, 'copies Grade 7 subjects with components into Grade 8'
);
select results_eq(
  $$ select c.name, p.name from public.subjects c join public.subjects p on p.id = c.parent_id
     where c.grade = 8 $$,
  $$ values ('Music', 'MAPEH') $$,
  'the copied component sits under the copied MAPEH'
);

select * from finish();
rollback;
