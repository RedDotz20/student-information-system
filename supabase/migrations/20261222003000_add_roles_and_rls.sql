-- Role-based access control: admin, registrar, teacher, student.
--
-- After this migration every account, existing ones included, has no access until an admin
-- assigns it a role. Promote the first admin with SQL (see README, "Roles").

create type public.app_role as enum ('admin', 'registrar', 'teacher', 'student');

-- One row per auth user. `role` is null until an admin approves the account.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role public.app_role,
  student_id uuid unique references public.students (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_only_students_link_to_a_record
    check (student_id is null or role is not distinct from 'student')
);

-- Courses each teacher may view and grade.
create table public.course_teachers (
  course_id uuid not null references public.courses (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, teacher_id)
);

create index course_teachers_teacher_id_idx on public.course_teachers (teacher_id);

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Access helpers live in a schema the Data API doesn't expose. They are SECURITY DEFINER so
-- policies can look up roles and assignments without recursing into those tables' own policies.
create schema private;

create function private.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = 'admin', false);
$$;

create function private.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() in ('admin', 'registrar'), false);
$$;

create function private.current_student_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select student_id from public.profiles where id = (select auth.uid()) and role = 'student';
$$;

-- Checks the role as well, so leftover assignments grant nothing once a teacher's role changes.
create function private.taught_course_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select ct.course_id
  from public.course_teachers ct
  where ct.teacher_id = (select auth.uid())
    and private.current_app_role() = 'teacher';
$$;

create function private.taught_student_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select e.student_id
  from public.enrollments e
  where e.course_id in (select private.taught_course_ids());
$$;

-- Mirror auth.users into profiles. Never read a role from user metadata: users can edit it.
create function private.sync_profile_from_auth_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger sync_profile_on_user_created
  after insert on auth.users
  for each row execute function private.sync_profile_from_auth_user();
create trigger sync_profile_on_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.sync_profile_from_auth_user();

insert into public.profiles (id, email)
select id, email from auth.users;

-- RLS can't restrict columns per role, so this keeps teachers to `status` and `grade`.
create function private.restrict_teacher_enrollment_changes()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if private.current_app_role() = 'teacher'
    and (new.id, new.student_id, new.course_id, new.term, new.created_at)
      is distinct from (old.id, old.student_id, old.course_id, old.term, old.created_at)
  then
    raise exception 'Teachers can only change the status and grade of an enrollment'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger enrollments_restrict_teacher_changes before update on public.enrollments
  for each row execute function private.restrict_teacher_enrollment_changes();

revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function
  private.is_admin(),
  private.is_staff(),
  private.current_app_role(),
  private.current_student_id(),
  private.taught_course_ids(),
  private.taught_student_ids()
to authenticated;

-- Projects that auto-expose new tables grant everything by default, so start from nothing.
revoke all on public.profiles, public.course_teachers from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (role, student_id) on public.profiles to authenticated;
grant select, insert, delete on public.course_teachers to authenticated;
revoke all on public.students, public.courses, public.enrollments from anon;

alter table public.profiles enable row level security;
alter table public.course_teachers enable row level security;

-- profiles
create policy "Users read their own profile, staff read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
-- Admins can't edit themselves, so one can't lock everyone out by accident.
create policy "Admins update other profiles" on public.profiles
  for update to authenticated
  using ((select private.is_admin()) and id <> (select auth.uid()))
  with check ((select private.is_admin()) and id <> (select auth.uid()));

-- course_teachers
create policy "Teachers read their assignments, staff read all" on public.course_teachers
  for select to authenticated
  using (teacher_id = (select auth.uid()) or (select private.is_staff()));
create policy "Staff assign teachers" on public.course_teachers
  for insert to authenticated
  with check (
    (select private.is_staff())
    and exists (select 1 from public.profiles p where p.id = teacher_id and p.role = 'teacher')
  );
create policy "Staff unassign teachers" on public.course_teachers
  for delete to authenticated
  using ((select private.is_staff()));

-- students
drop policy "Authenticated users can read students" on public.students;
drop policy "Authenticated users can insert students" on public.students;
drop policy "Authenticated users can update students" on public.students;
drop policy "Authenticated users can delete students" on public.students;

create policy "Staff read all, teachers their classes, students themselves" on public.students
  for select to authenticated
  using (
    (select private.is_staff())
    or id = (select private.current_student_id())
    or id in (select private.taught_student_ids())
  );
create policy "Staff insert students" on public.students
  for insert to authenticated with check ((select private.is_staff()));
create policy "Staff update students" on public.students
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "Admins delete students" on public.students
  for delete to authenticated using ((select private.is_admin()));

-- courses
drop policy "Authenticated users can read courses" on public.courses;
drop policy "Authenticated users can insert courses" on public.courses;
drop policy "Authenticated users can update courses" on public.courses;
drop policy "Authenticated users can delete courses" on public.courses;

create policy "Users with a role read courses" on public.courses
  for select to authenticated using ((select private.current_app_role()) is not null);
create policy "Staff insert courses" on public.courses
  for insert to authenticated with check ((select private.is_staff()));
create policy "Staff update courses" on public.courses
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "Admins delete courses" on public.courses
  for delete to authenticated using ((select private.is_admin()));

-- enrollments
drop policy "Authenticated users can read enrollments" on public.enrollments;
drop policy "Authenticated users can insert enrollments" on public.enrollments;
drop policy "Authenticated users can update enrollments" on public.enrollments;
drop policy "Authenticated users can delete enrollments" on public.enrollments;

create policy "Staff read all, teachers their classes, students their own" on public.enrollments
  for select to authenticated
  using (
    (select private.is_staff())
    or student_id = (select private.current_student_id())
    or course_id in (select private.taught_course_ids())
  );
create policy "Staff insert enrollments" on public.enrollments
  for insert to authenticated with check ((select private.is_staff()));
-- Dropping a student, or reinstating a dropped one, is left to staff.
create policy "Staff update all, teachers grade their classes" on public.enrollments
  for update to authenticated
  using (
    (select private.is_staff())
    or (course_id in (select private.taught_course_ids()) and status <> 'dropped')
  )
  with check (
    (select private.is_staff())
    or (course_id in (select private.taught_course_ids()) and status <> 'dropped')
  );
create policy "Staff delete enrollments" on public.enrollments
  for delete to authenticated using ((select private.is_staff()));
