-- Personnel directory and its import. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.school_years (id, name) values ('77777777-7777-4777-8777-777777777777', '2030-2031');
insert into public.sections (id, school_year_id, name, grade, adviser_name) values
  ('88888888-8888-4888-8888-888888888881', '77777777-7777-4777-8777-777777777777', 'Test Hope', 0, 'Ms. Testa M. Adviserson'),
  ('88888888-8888-4888-8888-888888888882', '77777777-7777-4777-8777-777777777777', 'Test Joy', 1, 'Mr. Nobody Here'),
  ('88888888-8888-4888-8888-888888888883', '77777777-7777-4777-8777-777777777777', 'Test Past', 2, 'Mr. Gil Gone');

set local role anon;
select throws_ok($$ select 1 from public.staff_members $$, '42501', null, 'anon cannot read personnel');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.staff_members $$, 'outsider cannot read personnel');
select throws_ok(
  $$ select public.import_staff_members('[]') $$, '42501', null, 'outsider cannot import personnel'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
create temp table payload as select $json$[
  {"last_name": "ADVISERSON", "first_name": "Testa", "middle_name": "M", "category": "teaching",
   "designation": "Kinder Teacher", "teaching_load": null, "degree": "BEEd", "prc_license_no": null,
   "is_licensed": true, "average_working_days": null, "email": "testa@example.test",
   "mobile": null, "address": null, "date_of_birth": null, "date_hired": "2020-06-01",
   "employment_status": "active"},
  {"last_name": "GONE", "first_name": "Gil", "middle_name": null, "category": "teaching",
   "designation": null, "teaching_load": null, "degree": null, "prc_license_no": null,
   "is_licensed": false, "average_working_days": null, "email": null, "mobile": null,
   "address": null, "date_of_birth": null, "date_hired": null, "employment_status": "resigned"}
]$json$::jsonb as body;
grant select, update on payload to authenticated;

select is((select public.import_staff_members((select body from payload))), 2, 'staff can import personnel');
select is(
  (select adviser_id from public.sections where id = '88888888-8888-4888-8888-888888888881'),
  (select id from public.staff_members where last_name = 'ADVISERSON'),
  'a section adviser written as text is linked by name'
);
select is(
  (select adviser_id from public.sections where id = '88888888-8888-4888-8888-888888888882'),
  null, 'an unknown adviser stays unlinked'
);
select is(
  (select adviser_id from public.sections where id = '88888888-8888-4888-8888-888888888883'),
  null, 'a resigned adviser is not linked'
);

-- Second run with a blank email and a missing LPT flag: nothing already stored is lost.
update payload set body = jsonb_set(jsonb_set(body, '{0,email}', 'null'), '{0,is_licensed}', 'false');
select public.import_staff_members((select body from payload));
select is((select count(*)::int from public.staff_members where last_name in ('ADVISERSON', 'GONE')), 2, 'no duplicates');
select results_eq(
  $$ select email, is_licensed from public.staff_members where last_name = 'ADVISERSON' $$,
  $$ values ('testa@example.test', true) $$,
  'blank cells keep stored values'
);
-- Re-importing the workbook keeps the adviser the registrar linked.
select public.import_school_year('77777777-7777-4777-8777-777777777777', $json${
  "sections": [{"key": "hope", "name": "Test Hope", "grade": 0, "program": "regular",
                "room": null, "adviser_name": "Ms. Someone Else", "schedule": null}],
  "students": [], "staff": []
}$json$::jsonb);
select is(
  (select adviser_name from public.sections where id = '88888888-8888-4888-8888-888888888881'),
  'Ms. Testa M. Adviserson', 'a re-import does not rename a linked adviser'
);
select isnt_empty(
  $$ select 1 from public.audit_log where table_name = 'staff_members' $$,
  'personnel changes are audited'
);

select * from finish();
rollback;
