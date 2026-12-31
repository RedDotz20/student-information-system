-- Security audit: record backup downloads and changes to staff access.

alter table public.audit_log drop constraint audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check
  check (action in ('insert', 'update', 'delete', 'export'));

-- public.staff has no id column: fall back to user_id.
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
    coalesce(new_row ->> 'id', old_row ->> 'id', new_row ->> 'user_id', old_row ->> 'user_id'),
    lower(tg_op),
    old_row,
    new_row
  );
  return null;
end;
$$;

-- Changes made in the SQL editor have no actor, but what changed and when is kept.
create trigger staff_audit
  after insert or update or delete on public.staff
  for each row execute function public.audit_row_change();

-- The reads, kept apart from the logging: stable, so every table comes from one snapshot, and a
-- stable function cannot write. Not callable through the API, or an export could skip the log.
create or replace function public.export_backup_data()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  -- Same list as restore_backup, parents before children.
  tables text[] := array[
    'school_years', 'staff_members', 'students', 'sections', 'enrollments', 'student_documents',
    'subjects', 'school_days', 'grades', 'attendance', 'core_value_ratings'
  ];
  t text;
  rows jsonb;
  result jsonb := '{}';
begin
  foreach t in array tables loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r) order by r.id), ''[]'') from public.%I r', t)
      into rows;
    result := result || jsonb_build_object(t, rows);
  end loop;

  return jsonb_build_object(
    'format', 'sis-backup',
    'version', 1,
    'exported_at', now(),
    'school_profile', (select to_jsonb(p) - 'id' from public.school_profile p),
    'tables', result
  );
end;
$$;

revoke execute on function public.export_backup_data() from public, anon, authenticated;

-- security definer: writes the audit row and calls export_backup_data, neither of which the caller
-- may do. is_admin() must stay the first statement.
create or replace function public.export_backup()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
-- PostgREST applies this per call, lifting the role's 8s limit for a whole-school export.
set statement_timeout = '5min'
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Only administrators can back up data' using errcode = '42501';
  end if;

  insert into public.audit_log (table_name, action) values ('backup', 'export');
  return public.export_backup_data();
end;
$$;
