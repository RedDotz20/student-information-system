-- Sections and K-12 enrollments. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');

insert into public.school_years (id, name) values
  ('99999999-9999-4999-8999-999999999999', '2030-2031');

insert into public.students (id, first_name, last_name, date_of_birth, sex) values
  ('66666666-6666-4666-8666-666666666661', 'Gina', 'Four', '2016-01-01', 'female'),
  ('66666666-6666-4666-8666-666666666662', 'Sam', 'Twelve', '2008-01-01', 'male');

insert into public.sections (id, school_year_id, name, grade, program)
select v.id::uuid, sy.id, v.name, v.grade, v.program
from public.school_years sy,
  (values
    ('77777777-7777-4777-8777-777777777771', 'St. John', 4, 'regular'),
    ('77777777-7777-4777-8777-777777777772', 'Philemon', 12, 'regular'),
    ('77777777-7777-4777-8777-777777777773', 'St. Brigette', null, 'sned')
  ) as v (id, name, grade, program)
where sy.is_current;

-- Constraints
select throws_ok(
  $$ insert into public.sections (school_year_id, name, program)
     select id, 'No Grade', 'regular' from public.school_years where is_current $$,
  '23514', null, 'a regular section needs a grade'
);
select lives_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, section_id, sned_section_id)
     select '66666666-6666-4666-8666-666666666661', id, 4,
            '77777777-7777-4777-8777-777777777771', '77777777-7777-4777-8777-777777777773'
     from public.school_years where is_current $$,
  'a SNED learner keeps a grade homeroom and a SNED section'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade)
     select '66666666-6666-4666-8666-666666666661', id, 4 from public.school_years where is_current $$,
  '23505', null, 'one enrollment per student per school year'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, section_id)
     select '66666666-6666-4666-8666-666666666662', id, 11, '77777777-7777-4777-8777-777777777772'
     from public.school_years where is_current $$,
  '23514', null, 'the homeroom must match the grade'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, section_id)
     values ('66666666-6666-4666-8666-666666666662', '99999999-9999-4999-8999-999999999999', 12,
             '77777777-7777-4777-8777-777777777772') $$,
  '23514', null, 'the homeroom must belong to the same school year'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, sned_section_id)
     select '66666666-6666-4666-8666-666666666662', id, 12, '77777777-7777-4777-8777-777777777772'
     from public.school_years where is_current $$,
  '23514', null, 'the SNED section must be a SNED section'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, strand)
     select '66666666-6666-4666-8666-666666666662', id, 10, 'stem'
     from public.school_years where is_current $$,
  '23514', null, 'a strand is only for grades 11-12'
);
select lives_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, section_id, strand,
                                     registration_number)
     select '66666666-6666-4666-8666-666666666662', id, 12, '77777777-7777-4777-8777-777777777772',
            'stem', '036-2026'
     from public.school_years where is_current $$,
  'a grade 12 learner can have a strand'
);
select throws_ok(
  $$ update public.enrollments set registration_number = '036-2026'
     where student_id = '66666666-6666-4666-8666-666666666661' $$,
  '23505', null, 'registration numbers are unique within a school year'
);
select throws_ok(
  $$ update public.enrollments set status = 'cancelled'
     where student_id = '66666666-6666-4666-8666-666666666661' $$,
  '23514', null, 'a cancelled enrollment needs a cancellation date'
);
select throws_ok(
  $$ update public.sections set grade = 5 where id = '77777777-7777-4777-8777-777777777771' $$,
  '23514', null, 'a section cannot change grade while students are in it'
);
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'enrollments' and new_data ->> 'student_id' like '66666666-%'),
  2, 'enrollment changes are audited'
);

-- Access
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.enrollments $$, 'outsider cannot read enrollments');
select is_empty(
  $$ update public.sections set room = 'x' returning 1 $$,
  'outsider cannot update sections'
);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select isnt_empty(
  $$ select 1 from public.enrollments e join public.sections s on s.id = e.section_id $$,
  'staff can read enrollments with their sections'
);

select * from finish();
rollback;
