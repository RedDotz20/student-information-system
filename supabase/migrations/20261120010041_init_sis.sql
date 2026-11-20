-- Student Information System: initial schema
-- Tables: students, courses, enrollments

create table public.students (
  id uuid primary key default gen_random_uuid(),
  student_number text not null unique,
  first_name text not null,
  last_name text not null,
  email text not null unique,
  date_of_birth date,
  program text not null,
  year_level smallint not null check (year_level between 1 and 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text,
  units smallint not null check (units > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  term text not null,
  status text not null default 'enrolled' check (status in ('enrolled', 'dropped', 'completed')),
  grade numeric(5, 2) check (grade is null or (grade >= 0 and grade <= 100)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, course_id, term)
);

create index enrollments_student_id_idx on public.enrollments (student_id);
create index enrollments_course_id_idx on public.enrollments (course_id);

-- Keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger students_set_updated_at before update on public.students
  for each row execute function public.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
  for each row execute function public.set_updated_at();
create trigger enrollments_set_updated_at before update on public.enrollments
  for each row execute function public.set_updated_at();

-- Data API access: only signed-in users
grant select, insert, update, delete on public.students, public.courses, public.enrollments
  to authenticated;

alter table public.students enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;

create policy "Authenticated users can read students" on public.students
  for select to authenticated using (true);
create policy "Authenticated users can insert students" on public.students
  for insert to authenticated with check (true);
create policy "Authenticated users can update students" on public.students
  for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete students" on public.students
  for delete to authenticated using (true);

create policy "Authenticated users can read courses" on public.courses
  for select to authenticated using (true);
create policy "Authenticated users can insert courses" on public.courses
  for insert to authenticated with check (true);
create policy "Authenticated users can update courses" on public.courses
  for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete courses" on public.courses
  for delete to authenticated using (true);

create policy "Authenticated users can read enrollments" on public.enrollments
  for select to authenticated using (true);
create policy "Authenticated users can insert enrollments" on public.enrollments
  for insert to authenticated with check (true);
create policy "Authenticated users can update enrollments" on public.enrollments
  for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete enrollments" on public.enrollments
  for delete to authenticated using (true);
