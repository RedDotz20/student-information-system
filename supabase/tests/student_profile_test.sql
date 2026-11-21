-- K-12 student profile constraints. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into public.students (id, registration_number, first_name, last_name, date_of_birth, grade, lrn)
values
  ('55555555-5555-4555-8555-555555555551', 'P-0001', 'Kin', 'Der', '2020-01-01', 0, null),
  ('55555555-5555-4555-8555-555555555552', 'P-0002', 'Sen', 'Ior', '2009-01-01', 12, null);

select is(
  (select level from public.students where registration_number = 'P-0001'),
  'Kindergarten', 'grade 0 is Kindergarten'
);
select is(
  (select level from public.students where registration_number = 'P-0002'),
  'Senior High School', 'grade 12 is Senior High School'
);
select is(
  (select is_new from public.students where registration_number = 'P-0001'),
  true, 'new rows default to new students'
);
select lives_ok(
  $$ update public.students set lrn = null where registration_number = 'P-0002' $$,
  'several students may have no LRN'
);
select throws_ok(
  $$ update public.students set grade = 13 where registration_number = 'P-0001' $$,
  '23514', null, 'grade above 12 is rejected'
);
select throws_ok(
  $$ update public.students set lrn = '12345' where registration_number = 'P-0001' $$,
  '23514', null, 'LRN must be 12 digits'
);
select throws_ok(
  $$ update public.students set submitted_documents = '{passport}' where registration_number = 'P-0001' $$,
  '23514', null, 'unknown documents are rejected'
);
select throws_ok(
  $$ update public.students set level = 'Elementary' where registration_number = 'P-0001' $$,
  '428C9', null, 'level cannot be set directly'
);

select * from finish();
rollback;
