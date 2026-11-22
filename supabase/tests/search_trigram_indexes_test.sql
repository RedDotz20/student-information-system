-- Name and LRN search has trigram indexes. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

select has_extension('pg_trgm', 'pg_trgm is installed');
select has_index('public', 'students', 'students_last_name_trgm_idx', 'students.last_name is indexed');
select has_index('public', 'students', 'students_first_name_trgm_idx', 'students.first_name is indexed');
select has_index('public', 'students', 'students_middle_name_trgm_idx', 'students.middle_name is indexed');
select has_index('public', 'students', 'students_lrn_trgm_idx', 'students.lrn is indexed');
select has_index('public', 'staff_members', 'staff_members_last_name_trgm_idx', 'staff last_name is indexed');
select has_index('public', 'staff_members', 'staff_members_first_name_trgm_idx', 'staff first_name is indexed');

select * from finish();
rollback;
