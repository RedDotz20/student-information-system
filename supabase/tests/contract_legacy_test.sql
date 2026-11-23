-- The legacy college tables and moved students columns are gone. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

select hasnt_table('public', 'courses', 'courses is dropped');
select hasnt_table('public', 'legacy_course_enrollments', 'legacy_course_enrollments is dropped');
select hasnt_column('public', 'students', 'registration_number', 'registration number lives on the enrollment');
select hasnt_column('public', 'students', 'grade', 'grade lives on the enrollment');
select hasnt_column('public', 'students', 'is_new', 'new/old lives on the enrollment');
select hasnt_column('public', 'students', 'section', 'section lives on the enrollment');
select hasnt_column('public', 'students', 'submitted_documents', 'documents live in student_documents');

select * from finish();
rollback;
