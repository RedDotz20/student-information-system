-- List search runs `ilike '%word%'` on these columns (see searchFilters in src/lib/supabase.ts).
-- A leading wildcard can't use a b-tree index, so without these every search scans the table.
-- Additive only: dropping the indexes (and the extension) rolls this back.
create extension if not exists pg_trgm with schema extensions;

create index if not exists students_last_name_trgm_idx
  on public.students using gin (last_name extensions.gin_trgm_ops);
create index if not exists students_first_name_trgm_idx
  on public.students using gin (first_name extensions.gin_trgm_ops);
create index if not exists students_middle_name_trgm_idx
  on public.students using gin (middle_name extensions.gin_trgm_ops);
create index if not exists students_lrn_trgm_idx
  on public.students using gin (lrn extensions.gin_trgm_ops);

create index if not exists staff_members_last_name_trgm_idx
  on public.staff_members using gin (last_name extensions.gin_trgm_ops);
create index if not exists staff_members_first_name_trgm_idx
  on public.staff_members using gin (first_name extensions.gin_trgm_ops);
