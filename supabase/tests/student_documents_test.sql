-- Student documents and their storage bucket. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'staff@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'outsider@test.local');
insert into public.staff (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.students (id, first_name, last_name, date_of_birth)
values ('33333333-3333-4333-8333-333333333333', 'Doc', 'Student', '2015-01-01');
insert into public.student_documents (student_id, type, status)
values ('33333333-3333-4333-8333-333333333333', 'psa_birth_certificate', 'missing');
insert into storage.objects (bucket_id, name)
values ('student-documents', '33333333-3333-4333-8333-333333333333/x/psa.pdf');

select is(
  (select public from storage.buckets where id = 'student-documents'),
  false, 'the bucket is private'
);

set local role anon;
select throws_ok($$ select 1 from public.student_documents $$, '42501', null, 'anon cannot read documents');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'student-documents' $$,
  'anon cannot list files'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.student_documents $$, 'outsider cannot read documents');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'student-documents' $$,
  'outsider cannot list files'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select isnt_empty(
  $$ select 1 from storage.objects where bucket_id = 'student-documents' $$,
  'staff can list files'
);
select lives_ok(
  $$ update public.student_documents set status = 'submitted', received_on = '2026-06-01', copy = 'original'
     where student_id = '33333333-3333-4333-8333-333333333333' $$,
  'staff can mark a document received'
);
select throws_ok(
  $$ insert into public.student_documents (student_id, type, status, received_on)
     values ('33333333-3333-4333-8333-333333333333', 'sf9', 'missing', '2026-06-01') $$,
  '23514', null, 'a missing document has no received date'
);
select isnt_empty(
  $$ select 1 from public.audit_log where table_name = 'student_documents' and action = 'update' $$,
  'document changes are audited'
);

select * from finish();
rollback;
