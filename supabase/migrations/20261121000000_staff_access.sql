-- Restrict all SIS data to staff.
-- Being signed in is no longer enough: a user must also have a row in public.staff.
-- Staff rows are managed only by an administrator (SQL editor / service role), never via the API.

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.staff enable row level security;
-- No policies and no grants: the Data API cannot read or change staff membership.
revoke all on public.staff from anon, authenticated;

-- security definer so policies can check membership without exposing the staff table.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

drop policy "Authenticated users can read students" on public.students;
drop policy "Authenticated users can insert students" on public.students;
drop policy "Authenticated users can update students" on public.students;
drop policy "Authenticated users can delete students" on public.students;

drop policy "Authenticated users can read courses" on public.courses;
drop policy "Authenticated users can insert courses" on public.courses;
drop policy "Authenticated users can update courses" on public.courses;
drop policy "Authenticated users can delete courses" on public.courses;

drop policy "Authenticated users can read enrollments" on public.enrollments;
drop policy "Authenticated users can insert enrollments" on public.enrollments;
drop policy "Authenticated users can update enrollments" on public.enrollments;
drop policy "Authenticated users can delete enrollments" on public.enrollments;

create policy "Staff have full access to students" on public.students
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Staff have full access to courses" on public.courses
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Staff have full access to enrollments" on public.enrollments
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));
