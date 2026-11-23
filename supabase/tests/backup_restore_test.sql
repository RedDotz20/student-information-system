-- Backup and restore (admin only). Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'admin@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'staff@test.local'),
  ('99999999-9999-4999-8999-999999999999', 'outsider@test.local');
insert into public.staff (user_id, is_admin) values
  ('11111111-1111-4111-8111-111111111111', true),
  ('22222222-2222-4222-8222-222222222222', false);

insert into public.school_years (id, name) values ('77777777-7777-4777-8777-777777777771', '2030-2031');
insert into public.staff_members (id, last_name, first_name)
values ('66666666-6666-4666-8666-666666666661', 'Adviser', 'Ana');
insert into public.students (id, first_name, last_name, date_of_birth, lrn) values
  ('33333333-3333-4333-8333-333333333331', 'Backup', 'Learner', '2018-01-01', '123456789012');
insert into public.sections (id, school_year_id, name, grade, adviser_id) values
  ('88888888-8888-4888-8888-888888888881', '77777777-7777-4777-8777-777777777771', 'Rizal', 7,
   '66666666-6666-4666-8666-666666666661');
insert into public.enrollments (id, student_id, school_year_id, grade, section_id) values
  ('44444444-4444-4444-8444-444444444441', '33333333-3333-4333-8333-333333333331',
   '77777777-7777-4777-8777-777777777771', 7, '88888888-8888-4888-8888-888888888881');
insert into public.student_documents (student_id, type) values ('33333333-3333-4333-8333-333333333331', 'sf9');
insert into public.subjects (id, school_year_id, grade, name) values
  ('55555555-5555-4555-8555-555555555552', '77777777-7777-4777-8777-777777777771', 7, 'MAPEH');
insert into public.subjects (id, school_year_id, grade, name, parent_id) values
  ('55555555-5555-4555-8555-555555555553', '77777777-7777-4777-8777-777777777771', 7, 'Music',
   '55555555-5555-4555-8555-555555555552');
insert into public.grades (enrollment_id, subject_id, quarter, grade) values
  ('44444444-4444-4444-8444-444444444441', '55555555-5555-4555-8555-555555555553', 1, 90);
insert into public.school_days (school_year_id, month, days) values
  ('77777777-7777-4777-8777-777777777771', '2030-08-01', 20);
insert into public.attendance (enrollment_id, month, days_present) values
  ('44444444-4444-4444-8444-444444444441', '2030-08-01', 19);
insert into public.core_value_ratings (enrollment_id, statement, quarter, rating) values
  ('44444444-4444-4444-8444-444444444441', 1, 1, 'AO');

-- Access
set local role anon;
select throws_ok($$ select public.export_backup() $$, '42501', null, 'anon cannot back up');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);
select throws_ok($$ select public.export_backup() $$, '42501', null, 'outsider cannot back up');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(public.is_admin(), false, 'plain staff is not admin');
select throws_ok($$ select public.export_backup() $$, '42501', null, 'plain staff cannot back up');
select throws_ok(
  $$ select public.restore_backup('{"format":"sis-backup","version":1,"tables":{}}', 'merge') $$,
  '42501', null, 'plain staff cannot restore'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is(public.is_admin(), true, 'admin is admin');

-- Export
select set_config('test.backup', public.export_backup()::text, true);
select is(
  (select jsonb_array_length(current_setting('test.backup')::jsonb -> 'tables' -> 'grades')),
  (select count(*)::int from public.grades),
  'backup holds every grade'
);

-- Replace round trip
update public.students set first_name = 'Changed' where id = '33333333-3333-4333-8333-333333333331';
insert into public.students (first_name, last_name, date_of_birth) values ('Extra', 'Learner', '2018-02-02');
update public.school_profile set name = 'Changed School' where id;
select lives_ok(
  $$ select public.restore_backup(current_setting('test.backup')::jsonb, 'replace') $$,
  'replace restore runs'
);
select is(
  public.export_backup() -> 'tables',
  current_setting('test.backup')::jsonb -> 'tables',
  'replace restore reproduces the backup exactly'
);
select ok(
  exists (
    select 1 from public.audit_log
    where table_name = 'grades' and action = 'insert'
      and actor = '11111111-1111-4111-8111-111111111111'
  ),
  'restored rows are audited under the admin who restored them'
);
select is(
  (select name from public.school_profile),
  current_setting('test.backup')::jsonb -> 'school_profile' ->> 'name',
  'replace restore brings back the school profile'
);
select is(
  (select count(*)::int from public.school_years where is_current), 1, 'one current school year after replace'
);

-- Merge: backup wins for same id, database-only rows stay, backup-only rows are added
update public.students set first_name = 'Changed' where id = '33333333-3333-4333-8333-333333333331';
insert into public.students (id, first_name, last_name, date_of_birth) values
  ('33333333-3333-4333-8333-333333333339', 'Only', 'InDatabase', '2018-03-03');
delete from public.core_value_ratings;
select lives_ok(
  $$ select public.restore_backup(current_setting('test.backup')::jsonb, 'merge') $$,
  'merge restore runs'
);
select is(
  (select first_name from public.students where id = '33333333-3333-4333-8333-333333333331'),
  'Backup', 'merge: backup values win for the same record'
);
select is(
  (select count(*)::int from public.students where id = '33333333-3333-4333-8333-333333333339'),
  1, 'merge: records only in the database stay'
);
select is((select count(*)::int from public.core_value_ratings), 1, 'merge: records only in the backup come back');
select is((select count(*)::int from public.grades), 1, 'merge: no cascade wipes dependent records');

-- Merge keeps the database's current year
select set_config('test.year_backup', jsonb_set(
  current_setting('test.backup')::jsonb, '{tables,school_years}',
  '[{"id":"77777777-7777-4777-8777-777777777779","name":"2040-2041","is_current":true}]'
)::text, true);
select lives_ok(
  $$ select public.restore_backup(current_setting('test.year_backup')::jsonb, 'merge') $$,
  'merge with a different current year runs'
);
select isnt(
  (select name from public.school_years where is_current), '2040-2041', 'merge keeps the current school year'
);

-- Clash on a unique field with a different id aborts and changes nothing
select throws_ok(
  $$ select public.restore_backup(jsonb_build_object(
       'format', 'sis-backup', 'version', 1,
       'tables', jsonb_build_object('students', jsonb_build_array(jsonb_build_object(
         'id', '33333333-3333-4333-8333-33333333333a', 'first_name', 'Clash', 'last_name', 'Learner',
         'date_of_birth', '2018-01-01', 'lrn', '123456789012'))),
       'school_profile', jsonb_build_object('name', 'Should not apply')), 'merge') $$,
  'P0001', null, 'a clash on LRN aborts with a named error'
);
select is(
  (select count(*)::int from public.students where first_name = 'Clash'), 0, 'aborted restore changes nothing'
);

-- Bad input
select throws_ok(
  $$ select public.restore_backup('{"format":"other","version":1,"tables":{}}', 'merge') $$,
  '22023', null, 'rejects files that are not backups'
);
select throws_ok(
  $$ select public.restore_backup('{"format":"sis-backup","version":1,"tables":{"staff":[]}}', 'merge') $$,
  '22023', null, 'rejects tables outside the backup'
);
select throws_ok(
  $$ select public.restore_backup('{"format":"sis-backup","version":1,"tables":{"students":[{"id":"33333333-3333-4333-8333-333333333331","gone":1}]}}', 'merge') $$,
  '22023', null, 'rejects columns the database no longer has'
);
select throws_ok(
  $$ select public.restore_backup('{"format":"sis-backup","version":1,"tables":{},"school_profile":{"gone":1}}', 'merge') $$,
  '22023', null, 'rejects school profile fields the database no longer has'
);

-- Columns missing from an older backup take their defaults
select public.restore_backup(
  '{"format":"sis-backup","version":1,"tables":{"staff_members":[{"id":"66666666-6666-4666-8666-666666666662","last_name":"Old","first_name":"Backup"}]}}',
  'merge'
);
select is(
  (select employment_status from public.staff_members where id = '66666666-6666-4666-8666-666666666662'),
  'active', 'missing columns take their defaults'
);

select * from finish();
rollback;
