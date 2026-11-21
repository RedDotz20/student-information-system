-- RLS: only staff can read or write SIS data. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');

insert into public.students (id, first_name, last_name, date_of_birth, sex)
values ('33333333-3333-4333-8333-333333333333', 'Test', 'Student', '2015-01-01', 'male');
insert into public.sections (id, school_year_id, name, grade)
select '44444444-4444-4444-8444-444444444444', id, 'Test Section', 4
from public.school_years where is_current;
insert into public.enrollments (student_id, school_year_id, grade, section_id)
select '33333333-3333-4333-8333-333333333333', id, 4, '44444444-4444-4444-8444-444444444444'
from public.school_years where is_current;

-- Anonymous: no access at all
set local role anon;
select is_empty($$ select 1 from public.students $$, 'anon cannot read students');
select throws_ok($$ select public.is_staff() $$, '42501', null, 'anon cannot call is_staff');
reset role;

-- Signed in, not staff: sees nothing, changes nothing
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select is(public.is_staff(), false, 'outsider is not staff');
select is_empty($$ select 1 from public.students $$, 'outsider cannot read students');
select is_empty($$ select 1 from public.sections $$, 'outsider cannot read sections');
select is_empty($$ select 1 from public.enrollments $$, 'outsider cannot read enrollments');
select throws_ok(
  $$ insert into public.sections (school_year_id, name, grade)
     values ('44444444-4444-4444-8444-444444444444', 'X', 1) $$,
  '42501', null, 'outsider cannot insert sections'
);
select is_empty(
  $$ update public.students set first_name = 'Hacked' returning 1 $$,
  'outsider cannot update students'
);
select is_empty($$ delete from public.enrollments returning 1 $$, 'outsider cannot delete enrollments');
select throws_ok($$ select 1 from public.staff $$, '42501', null, 'outsider cannot read staff');
select throws_ok(
  $$ insert into public.staff (user_id) values ('22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'outsider cannot add themselves to staff'
);

-- Staff: full access
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select is(public.is_staff(), true, 'staff is staff');
select isnt_empty($$ select 1 from public.students $$, 'staff can read students');
select lives_ok(
  $$ insert into public.sections (school_year_id, name, grade)
     select id, 'Staff Section', 1 from public.school_years where is_current $$,
  'staff can insert sections'
);
select isnt_empty(
  $$ update public.students set first_name = 'Edited' returning 1 $$,
  'staff can update students'
);
select isnt_empty($$ delete from public.enrollments returning 1 $$, 'staff can delete enrollments');
select throws_ok($$ select 1 from public.staff $$, '42501', null, 'staff cannot read staff table directly');

select * from finish();
rollback;
