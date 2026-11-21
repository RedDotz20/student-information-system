-- import_school_year(): staff only, creates then updates in place. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.school_years (id, name) values ('77777777-7777-4777-8777-777777777777', '2030-2031');

create temp table payload as select $json${
  "sections": [
    {"key": "regular|1|TESTA", "name": "Test A", "grade": 1, "program": "regular",
     "room": "101", "adviser_name": "Ms. A", "schedule": null},
    {"key": "sned||TESTSNED", "name": "Test Sned", "grade": null, "program": "sned",
     "room": null, "adviser_name": null, "schedule": null}
  ],
  "students": [
    {"row": 3, "last_name": "IMPORTA", "first_name": "Ana", "middle_name": null, "sex": "female",
     "lrn": "900000000001", "date_of_birth": "2019-01-02", "contact_number": "0912",
     "address": "Here", "father_name": null, "father_occupation": null, "mother_name": null,
     "mother_occupation": null, "previous_school": null,
     "enrollment": {"grade": 1, "section_key": "regular|1|TESTA", "sned_section_key": "sned||TESTSNED",
       "strand": null, "registration_number": "001-2030", "student_type": "new",
       "status": "enrolled", "cancelled_on": null, "remarks": "Reg.Sned"}},
    {"row": 4, "last_name": "IMPORTB", "first_name": "Ben", "middle_name": null, "sex": "male",
     "lrn": null, "date_of_birth": "2019-03-04", "contact_number": null, "address": null,
     "father_name": null, "father_occupation": null, "mother_name": null,
     "mother_occupation": null, "previous_school": null,
     "enrollment": {"grade": 1, "section_key": "regular|1|TESTA", "sned_section_key": null,
       "strand": null, "registration_number": null, "student_type": "old",
       "status": "cancelled", "cancelled_on": "2030-06-15", "remarks": null}}
  ]
}$json$::jsonb as body;
grant select, update on payload to authenticated;

set local role anon;
select throws_ok(
  $$ select public.import_school_year('77777777-7777-4777-8777-777777777777', '{}') $$,
  '42501', null, 'anon cannot import'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok(
  $$ select public.import_school_year('77777777-7777-4777-8777-777777777777', (select body from payload)) $$,
  '42501', null, 'a non-staff user cannot import'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is(
  (select public.import_school_year('77777777-7777-4777-8777-777777777777', (select body from payload)) ->> 'created'),
  '2', 'the first import creates both students'
);
select results_eq(
  $$ select st.last_name, e.registration_number, sec.name, sned.name, e.status
     from public.enrollments e
     join public.students st on st.id = e.student_id
     left join public.sections sec on sec.id = e.section_id
     left join public.sections sned on sned.id = e.sned_section_id
     where e.school_year_id = '77777777-7777-4777-8777-777777777777' order by 1 $$,
  $$ values ('IMPORTA', '001-2030', 'Test A', 'Test Sned', 'enrolled'),
            ('IMPORTB', null, 'Test A', null, 'cancelled') $$,
  'enrollments land in the right homeroom and SNED section'
);

-- Second run with a blank contact number: updates in place, keeps the stored value.
update payload set body = jsonb_set(body, '{students,0,contact_number}', 'null');
select is(
  (select public.import_school_year('77777777-7777-4777-8777-777777777777', (select body from payload)) ->> 'updated'),
  '2', 're-running updates instead of duplicating'
);
select is(
  (select count(*)::int from public.students where last_name in ('IMPORTA', 'IMPORTB')),
  2, 'no duplicate students'
);
select is(
  (select count(*)::int from public.sections where school_year_id = '77777777-7777-4777-8777-777777777777'),
  2, 'no duplicate sections'
);
select is(
  (select contact_number from public.students where lrn = '900000000001'),
  '0912', 'a blank cell does not erase stored data'
);
select isnt_empty(
  $$ select 1 from public.audit_log where table_name = 'enrollments'
     and new_data ->> 'school_year_id' = '77777777-7777-4777-8777-777777777777' $$,
  'imported rows are audited'
);

select * from finish();
rollback;
