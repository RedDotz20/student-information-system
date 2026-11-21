-- School profile, school years, audit log. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');

-- Anonymous
set local role anon;
select throws_ok($$ select 1 from public.school_years $$, '42501', null, 'anon cannot read school years');
select throws_ok($$ select 1 from public.audit_log $$, '42501', null, 'anon cannot read the audit log');
reset role;

-- Signed in, not staff
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.school_profile $$, 'outsider cannot read the school profile');
select is_empty($$ select 1 from public.school_years $$, 'outsider cannot read school years');
select is_empty($$ select 1 from public.audit_log $$, 'outsider cannot read the audit log');
select is_empty(
  $$ update public.school_profile set name = 'Hacked' returning 1 $$,
  'outsider cannot update the school profile'
);

-- Staff
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select isnt_empty(
  $$ update public.school_profile set name = 'Test School' returning 1 $$,
  'staff can update the school profile'
);
select throws_ok(
  $$ insert into public.school_profile (id) values (true) $$,
  '42501', null, 'the school profile stays a single row'
);
select throws_ok(
  $$ insert into public.school_years (name) values ('2027-2029') $$,
  '23514', null, 'school year must span consecutive years'
);
select lives_ok(
  $$ insert into public.school_years (name) values ('2027-2028') $$,
  'staff can add a school year'
);
select lives_ok(
  $$ select public.set_current_school_year((select id from public.school_years where name = '2027-2028')) $$,
  'staff can switch the current school year'
);
select results_eq(
  $$ select name from public.school_years where is_current $$,
  $$ values ('2027-2028') $$,
  'exactly one school year is current after the switch'
);

insert into public.students (id, registration_number, first_name, last_name, date_of_birth, grade)
values ('33333333-3333-4333-8333-333333333333', '2026-0001', 'Audit', 'Student', '2015-01-01', 4);
update public.students set first_name = 'Edited' where id = '33333333-3333-4333-8333-333333333333';

select results_eq(
  $$ select action, actor from public.audit_log
     where table_name = 'students' and row_id = '33333333-3333-4333-8333-333333333333'
     order by id $$,
  $$ values ('insert', '11111111-1111-4111-8111-111111111111'::uuid),
            ('update', '11111111-1111-4111-8111-111111111111'::uuid) $$,
  'student changes are audited with the acting user'
);
select is(
  (select old_data ->> 'first_name' from public.audit_log
   where table_name = 'students' and action = 'update'
     and row_id = '33333333-3333-4333-8333-333333333333'),
  'Audit',
  'the audit row keeps the old values'
);
select throws_ok(
  $$ delete from public.audit_log $$,
  '42501', null, 'staff cannot delete audit rows'
);
select throws_ok(
  $$ insert into public.audit_log (table_name, action) values ('x', 'insert') $$,
  '42501', null, 'staff cannot forge audit rows'
);

select * from finish();
rollback;
