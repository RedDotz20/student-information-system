-- Subsidy and LIS columns on enrollments. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'staff@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.school_years (id, name) values ('77777777-7777-4777-8777-777777777777', '2030-2031');
insert into public.students (id, first_name, last_name, date_of_birth, lrn)
values ('33333333-3333-4333-8333-333333333333', 'Esc', 'Learner', '2018-01-01', '900000000009');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, subsidy, subsidy_status)
     values ('33333333-3333-4333-8333-333333333333', '77777777-7777-4777-8777-777777777777', 3, 'esc', 'grantee') $$,
  '23514', null, 'ESC is only for Grades 7-10'
);
select throws_ok(
  $$ insert into public.enrollments (student_id, school_year_id, grade, subsidy)
     values ('33333333-3333-4333-8333-333333333333', '77777777-7777-4777-8777-777777777777', 7, 'esc') $$,
  '23514', null, 'a subsidy needs a status'
);

create temp table payload as select $json${
  "sections": [],
  "students": [
    {"row": 3, "last_name": "Learner", "first_name": "Esc", "middle_name": null, "sex": "male",
     "lrn": "900000000009", "date_of_birth": "2018-01-01", "contact_number": null, "address": null,
     "father_name": null, "father_occupation": null, "mother_name": null,
     "mother_occupation": null, "previous_school": null, "documents": [],
     "enrollment": {"grade": 7, "section_key": null, "sned_section_key": null, "strand": null,
       "registration_number": null, "student_type": "old", "status": "for_confirmation",
       "cancelled_on": null, "remarks": "ESC-Private",
       "subsidy": "esc", "subsidy_status": "grantee", "subsidy_origin": "private",
       "subsidy_application_submitted": true, "subsidy_encoded": false}}
  ]
}$json$::jsonb as body;
grant select on payload to authenticated;

select public.import_school_year('77777777-7777-4777-8777-777777777777', (select body from payload));
select results_eq(
  $$ select status, subsidy, subsidy_status, subsidy_origin, subsidy_application_submitted
     from public.enrollments where student_id = '33333333-3333-4333-8333-333333333333' $$,
  $$ values ('for_confirmation', 'esc', 'grantee', 'private', true) $$,
  'the import records the subsidy and the confirmation status'
);

-- The registrar marks it encoded; a re-import from an older workbook does not undo that.
update public.enrollments set subsidy_encoded = true, lis_status = 'issue', lis_remarks = 'No SF10'
where student_id = '33333333-3333-4333-8333-333333333333';
select public.import_school_year('77777777-7777-4777-8777-777777777777', (select body from payload));
select results_eq(
  $$ select subsidy_encoded, lis_status, lis_remarks from public.enrollments
     where student_id = '33333333-3333-4333-8333-333333333333' $$,
  $$ values (true, 'issue', 'No SF10') $$,
  'a re-import keeps the encoded flag and LIS notes'
);

-- A workbook that lists the learner on its LIS ISSUE sheet updates the LIS notes.
select public.import_school_year('77777777-7777-4777-8777-777777777777', (
  select jsonb_set(
    body, '{students,0,enrollment}',
    body #> '{students,0,enrollment}'
      || '{"lis_status": "not_enrolled", "lis_remarks": "NOT YET ENROL IN LIS"}'
  ) from payload
));
select results_eq(
  $$ select lis_status, lis_remarks from public.enrollments
     where student_id = '33333333-3333-4333-8333-333333333333' $$,
  $$ values ('not_enrolled', 'NOT YET ENROL IN LIS') $$,
  'the import records LIS status and remarks from the workbook'
);
select isnt_empty(
  $$ select 1 from public.audit_log where table_name = 'enrollments'
     and new_data ->> 'lis_status' = 'issue' $$,
  'LIS changes are audited'
);

select * from finish();
rollback;
