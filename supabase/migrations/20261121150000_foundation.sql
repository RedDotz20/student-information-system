-- Foundation for the K-12 SIS: school profile, school years, audit log.

-- School profile: one row, printed as the header of every report.
create table public.school_profile (
  id boolean primary key default true check (id),
  name text not null default '',
  address text,
  phones text,
  emails text,
  prepared_by text,
  updated_at timestamptz not null default now()
);

insert into public.school_profile (id) values (true);

create trigger school_profile_set_updated_at
  before update on public.school_profile
  for each row execute function public.set_updated_at();

alter table public.school_profile enable row level security;
revoke all on public.school_profile from anon;
-- Singleton: no insert or delete through the API.
revoke insert, delete on public.school_profile from authenticated;

create policy "Staff can read the school profile" on public.school_profile
  for select to authenticated
  using ((select public.is_staff()));

create policy "Staff can update the school profile" on public.school_profile
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- School years, e.g. 2026-2027. At most one is current.
create table public.school_years (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
    check (
      name ~ '^\d{4}-\d{4}$'
      and split_part(name, '-', 2)::int = split_part(name, '-', 1)::int + 1
    ),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date > start_date)
);

create unique index school_years_one_current on public.school_years (is_current) where is_current;

create trigger school_years_set_updated_at
  before update on public.school_years
  for each row execute function public.set_updated_at();

alter table public.school_years enable row level security;
revoke all on public.school_years from anon;

create policy "Staff have full access to school years" on public.school_years
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

insert into public.school_years (name, is_current) values ('2026-2027', true);

-- Switch the current school year in one call. Two statements, because the
-- partial unique index is checked per row and a single swap would collide.
create or replace function public.set_current_school_year(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (select 1 from public.school_years where id = p_id) then
    raise exception 'School year not found' using errcode = 'P0002';
  end if;
  update public.school_years set is_current = false where is_current and id <> p_id;
  update public.school_years set is_current = true where id = p_id;
end;
$$;

revoke execute on function public.set_current_school_year(uuid) from public, anon;
grant execute on function public.set_current_school_year(uuid) to authenticated;

-- Audit log: written only by trigger, read-only through the API.
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  table_name text not null,
  row_id text,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb
);

create index audit_log_row_idx on public.audit_log (table_name, row_id, at desc);
create index audit_log_at_idx on public.audit_log (at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create policy "Staff can read the audit log" on public.audit_log
  for select to authenticated
  using ((select public.is_staff()));

-- security definer: the trigger writes rows the caller has no grant to insert.
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  -- Skip updates that changed nothing but updated_at.
  if tg_op = 'UPDATE' and (old_row - 'updated_at') = (new_row - 'updated_at') then
    return null;
  end if;
  insert into public.audit_log (table_name, row_id, action, old_data, new_data)
  values (
    tg_table_name,
    coalesce(new_row ->> 'id', old_row ->> 'id'),
    lower(tg_op),
    old_row,
    new_row
  );
  return null;
end;
$$;

revoke execute on function public.audit_row_change() from public, anon, authenticated;

create trigger students_audit
  after insert or update or delete on public.students
  for each row execute function public.audit_row_change();

create trigger school_profile_audit
  after update on public.school_profile
  for each row execute function public.audit_row_change();

create trigger school_years_audit
  after insert or update or delete on public.school_years
  for each row execute function public.audit_row_change();
