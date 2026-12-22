-- Who can read and write what. Run with `npm run db:test` (needs `npm run db:start`).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(53);

-- Fixtures: ids are unique to this file, so the seed data doesn't matter.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'rls-admin@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'rls-registrar@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'rls-teacher@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'rls-student@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'rls-pending@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'rls-unlinked@example.test');

insert into public.students (id, student_number, first_name, last_name, email, program, year_level) values
  ('bbbbbbbb-0000-4000-8000-000000000001', '9999-0001', 'Rls', 'One', 'rls-one@example.test', 'Test', 1),
  ('bbbbbbbb-0000-4000-8000-000000000002', '9999-0002', 'Rls', 'Two', 'rls-two@example.test', 'Test', 1);

insert into public.courses (id, code, title, units) values
  ('cccccccc-0000-4000-8000-000000000001', 'RLS901', 'Taught by the teacher', 3),
  ('cccccccc-0000-4000-8000-000000000002', 'RLS902', 'Not taught by the teacher', 3);

insert into public.enrollments (id, student_id, course_id, term, status) values
  ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'T1', 'enrolled'),
  ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000002', 'T1', 'enrolled'),
  ('dddddddd-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'T0', 'dropped');

select is(
  (select count(*) from public.profiles where email like 'rls-%@example.test' and role is null),
  6::bigint, 'signing up creates a profile without a role'
);

update public.profiles set role = 'admin' where email = 'rls-admin@example.test';
update public.profiles set role = 'registrar' where email = 'rls-registrar@example.test';
update public.profiles set role = 'teacher' where email = 'rls-teacher@example.test';
update public.profiles set role = 'student', student_id = 'bbbbbbbb-0000-4000-8000-000000000001'
  where email = 'rls-student@example.test';
update public.profiles set role = 'student' where email = 'rls-unlinked@example.test';
insert into public.course_teachers (course_id, teacher_id) values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000003');

update auth.users set email = 'rls-renamed@example.test' where email = 'rls-pending@example.test';
select is(
  (select email from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000005'),
  'rls-renamed@example.test', 'changing the auth email updates the profile'
);
select throws_ok(
  $$ update public.profiles set student_id = 'bbbbbbbb-0000-4000-8000-000000000002' where email = 'rls-teacher@example.test' $$,
  '23514', null, 'only student accounts can be linked to a student record'
);
select throws_ok(
  $$ update public.profiles set student_id = 'bbbbbbbb-0000-4000-8000-000000000002' where email = 'rls-renamed@example.test' $$,
  '23514', null, 'an account without a role cannot be linked to a student record'
);

create function pg_temp.sign_in(user_number int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', 'aaaaaaaa-0000-4000-8000-00000000000' || user_number, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Anonymous --------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.students', '42501', null, 'anon cannot read students');
select throws_ok('select * from public.courses', '42501', null, 'anon cannot read courses');
select throws_ok('select * from public.enrollments', '42501', null, 'anon cannot read enrollments');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.course_teachers', '42501', null, 'anon cannot read assignments');
reset role;

-- Signed up, no role yet ---------------------------------------------------------------------------
select pg_temp.sign_in(5);
select is_empty('select 1 from public.students', 'pending: no students');
select is_empty('select 1 from public.courses', 'pending: no courses');
select is_empty('select 1 from public.enrollments', 'pending: no enrollments');
select results_eq(
  'select email from public.profiles', $$ values ('rls-renamed@example.test') $$,
  'pending: reads only their own profile'
);
select is_empty(
  $$ update public.profiles set role = 'admin' where id = auth.uid() returning id $$,
  'pending: cannot give themselves a role'
);
select throws_ok(
  $$ insert into public.students (student_number, first_name, last_name, email, program, year_level)
     values ('9999-0009', 'X', 'Y', 'rls-x@example.test', 'Test', 1) $$,
  '42501', null, 'pending: cannot insert students'
);
reset role;

-- Student ------------------------------------------------------------------------------------------
select pg_temp.sign_in(4);
select results_eq(
  'select student_number from public.students', $$ values ('9999-0001') $$,
  'student: reads only their own record'
);
select results_eq(
  'select distinct student_id from public.enrollments',
  $$ values ('bbbbbbbb-0000-4000-8000-000000000001'::uuid) $$,
  'student: reads only their own enrollments'
);
select isnt_empty('select 1 from public.courses', 'student: reads the course catalog');
select is_empty('select 1 from public.course_teachers', 'student: cannot read assignments');
select is_empty(
  $$ update public.enrollments set status = 'completed', grade = 100 returning id $$,
  'student: cannot change grades'
);
select is_empty(
  $$ update public.students set year_level = 6 returning id $$, 'student: cannot edit their record'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, course_id, term)
     values ('bbbbbbbb-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002', 'T1') $$,
  '42501', null, 'student: cannot enroll themselves'
);
select is_empty(
  $$ update public.profiles set student_id = 'bbbbbbbb-0000-4000-8000-000000000002' returning id $$,
  'student: cannot link themselves to another record'
);
reset role;

select pg_temp.sign_in(6);
select is_empty('select 1 from public.students', 'unlinked student: no students');
select is_empty('select 1 from public.enrollments', 'unlinked student: no enrollments');
reset role;

-- Teacher ------------------------------------------------------------------------------------------
select pg_temp.sign_in(3);
select results_eq(
  'select student_number from public.students', $$ values ('9999-0001') $$,
  'teacher: reads only students in their courses'
);
select results_eq(
  'select distinct course_id from public.enrollments',
  $$ values ('cccccccc-0000-4000-8000-000000000001'::uuid) $$,
  'teacher: reads only enrollments in their courses'
);
select isnt_empty(
  $$ update public.enrollments set status = 'completed', grade = 88
     where id = 'dddddddd-0000-4000-8000-000000000001' returning id $$,
  'teacher: grades an enrollment in their course'
);
select is_empty(
  $$ update public.enrollments set grade = 88
     where id = 'dddddddd-0000-4000-8000-000000000002' returning id $$,
  'teacher: cannot grade another course'
);
select throws_ok(
  $$ update public.enrollments set term = 'T2' where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  '42501', null, 'teacher: cannot change the term'
);
select throws_ok(
  $$ update public.enrollments set student_id = 'bbbbbbbb-0000-4000-8000-000000000002'
     where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  '42501', null, 'teacher: cannot move an enrollment to another student'
);
select throws_ok(
  $$ update public.enrollments set status = 'dropped', grade = null
     where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  '42501', null, 'teacher: cannot drop a student'
);
select is_empty(
  $$ update public.enrollments set status = 'enrolled'
     where id = 'dddddddd-0000-4000-8000-000000000003' returning id $$,
  'teacher: cannot reinstate a dropped student'
);
select is_empty(
  $$ delete from public.enrollments returning id $$, 'teacher: cannot delete enrollments'
);
select is_empty(
  $$ update public.courses set units = 1 returning id $$, 'teacher: cannot edit courses'
);
select throws_ok(
  $$ insert into public.course_teachers (course_id, teacher_id)
     values ('cccccccc-0000-4000-8000-000000000002', auth.uid()) $$,
  '42501', null, 'teacher: cannot assign themselves a course'
);
reset role;

-- Registrar ----------------------------------------------------------------------------------------
select pg_temp.sign_in(2);
select is(
  (select count(*) from public.students where student_number like '9999-%'), 2::bigint,
  'registrar: reads all students'
);
select lives_ok(
  $$ insert into public.enrollments (student_id, course_id, term)
     values ('bbbbbbbb-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002', 'T1') $$,
  'registrar: enrolls a student'
);
select isnt_empty(
  $$ update public.enrollments set status = 'dropped'
     where id = 'dddddddd-0000-4000-8000-000000000002' returning id $$,
  'registrar: drops a student'
);
select lives_ok(
  $$ insert into public.course_teachers (course_id, teacher_id)
     values ('cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000003') $$,
  'registrar: assigns a teacher'
);
select throws_ok(
  $$ insert into public.course_teachers (course_id, teacher_id)
     values ('cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000004') $$,
  '42501', null, 'registrar: cannot assign someone who is not a teacher'
);
select is_empty(
  $$ delete from public.students where student_number = '9999-0002' returning id $$,
  'registrar: cannot delete students'
);
select is_empty(
  $$ delete from public.courses where code = 'RLS902' returning id $$,
  'registrar: cannot delete courses'
);
select is_empty(
  $$ update public.profiles set role = 'admin' returning id $$, 'registrar: cannot change roles'
);
reset role;

-- Admin --------------------------------------------------------------------------------------------
select pg_temp.sign_in(1);
select isnt_empty(
  $$ update public.profiles set role = 'registrar'
     where id = 'aaaaaaaa-0000-4000-8000-000000000005' returning id $$,
  'admin: gives another user a role'
);
select is_empty(
  $$ update public.profiles set role = 'student' where id = auth.uid() returning id $$,
  'admin: cannot demote themselves'
);
select throws_ok(
  $$ update public.profiles set email = 'x@example.test'
     where id = 'aaaaaaaa-0000-4000-8000-000000000005' $$,
  '42501', null, 'admin: cannot change a profile email'
);
select throws_ok(
  $$ insert into public.profiles (id, role) values (gen_random_uuid(), 'admin') $$,
  '42501', null, 'admin: cannot create profiles directly'
);
select isnt_empty(
  $$ update public.profiles set role = 'registrar'
     where id = 'aaaaaaaa-0000-4000-8000-000000000003' returning id $$,
  'admin: changes a teacher to another role'
);
select isnt_empty(
  $$ update public.profiles set role = 'student'
     where id = 'aaaaaaaa-0000-4000-8000-000000000003' returning id $$,
  'admin: changes them again'
);
select isnt_empty(
  $$ delete from public.students where student_number = '9999-0001' returning id $$,
  'admin: deletes a student whose account is linked'
);
reset role;

select results_eq(
  $$ select role::text, student_id from public.profiles where email = 'rls-student@example.test' $$,
  $$ values ('student', null::uuid) $$, 'deleting a student record only unlinks the account'
);

select pg_temp.sign_in(3);
select is_empty(
  'select 1 from public.enrollments', 'former teacher: old assignments grant nothing'
);
reset role;

select * from finish();
rollback;
