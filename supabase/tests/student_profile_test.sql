-- K-12 student profile constraints. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into public.students (id, first_name, last_name, date_of_birth, sex, lrn)
values
  ('55555555-5555-4555-8555-555555555551', 'Kin', 'Der', '2020-01-01', 'male', null),
  ('55555555-5555-4555-8555-555555555552', 'Sen', 'Ior', '2009-01-01', 'female', null);

select lives_ok(
  $$ insert into public.students (first_name, last_name, date_of_birth)
     values ('No', 'Grade', '2015-01-01') $$,
  'grade and registration number now live on the enrollment'
);
select lives_ok(
  $$ update public.students set lrn = null where id = '55555555-5555-4555-8555-555555555552' $$,
  'several students may have no LRN'
);
select throws_ok(
  $$ update public.students set lrn = '12345' where id = '55555555-5555-4555-8555-555555555551' $$,
  '23514', null, 'LRN must be 12 digits'
);
select throws_ok(
  $$ update public.students set sex = 'x' where id = '55555555-5555-4555-8555-555555555551' $$,
  '23514', null, 'sex is male or female'
);
select throws_ok(
  $$ update public.students set submitted_documents = '{passport}'
     where id = '55555555-5555-4555-8555-555555555551' $$,
  '23514', null, 'unknown documents are rejected'
);

select * from finish();
rollback;
