-- Backup and restore of all SIS records, limited to administrators.
-- Not covered: logins (public.staff / auth.users), the audit log, and scanned files in storage.

alter table public.staff add column is_admin boolean not null default false;

-- security definer so callers can check their own flag without reading public.staff.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and is_admin);
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- One jsonb document with every record. stable: all reads share one snapshot.
create or replace function public.export_backup()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
-- PostgREST applies this per call, lifting the role's 8s limit for a whole-school export.
set statement_timeout = '5min'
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
  if not (select public.is_admin()) then
    raise exception 'Only administrators can back up data' using errcode = '42501';
  end if;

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

revoke execute on function public.export_backup() from public, anon;
grant execute on function public.export_backup() to authenticated;

-- Restore a backup in one transaction: any bad row rolls back everything.
-- replace: delete every record, then load the backup.
-- merge: upsert on id; the backup's values win, records only in the database stay.
-- Columns missing from an older backup take their defaults; a column the database no longer has aborts.
-- security definer: with RLS on, the per-row validation triggers call is_staff() several times per
-- row (about 70% of a 120k-grade restore). The is_admin() check below is the gate instead; it reads
-- auth.uid() from the caller's JWT, which a definer function still sees.
create or replace function public.restore_backup(p_backup jsonb, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '5min'
as $$
declare
  tables text[] := array[
    'school_years', 'staff_members', 'students', 'sections', 'enrollments', 'student_documents',
    'subjects', 'school_days', 'grades', 'attendance', 'core_value_ratings'
  ];
  t text;
  rows jsonb;
  batch jsonb;
  batches jsonb[];
  cols text[];
  unknown text[];
  col_list text;
  update_list text;
  n int;
  counts jsonb := '{}';
  v_current uuid;
  v_profile jsonb;
  err_message text;
  err_detail text;
begin
  if not (select public.is_admin()) then
    raise exception 'Only administrators can restore data' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('replace', 'merge') then
    raise exception 'Restore mode must be replace or merge' using errcode = '22023';
  end if;
  if p_backup ->> 'format' is distinct from 'sis-backup' or p_backup ->> 'version' is distinct from '1' then
    raise exception 'This file is not a backup from this system' using errcode = '22023';
  end if;
  if jsonb_typeof(p_backup -> 'tables') is distinct from 'object' then
    raise exception 'The backup has no tables' using errcode = '22023';
  end if;
  select array_agg(k) into unknown
  from jsonb_object_keys(p_backup -> 'tables') k
  where k <> all (tables) or jsonb_typeof(p_backup -> 'tables' -> k) <> 'array';
  if unknown is not null then
    raise exception 'The backup has unknown or malformed tables: %', array_to_string(unknown, ', ')
      using errcode = '22023';
  end if;

  if p_mode = 'replace' then
    -- Children first; where true keeps pg-safeupdate happy.
    for i in reverse array_length(tables, 1)..1 loop
      execute format('delete from public.%I where true', tables[i]);
    end loop;
  end if;

  foreach t in array tables loop
    rows := coalesce(p_backup -> 'tables' -> t, '[]');
    n := 0;

    if t = 'school_years' and p_mode = 'merge' then
      -- At most one current year: merge loads all as not current, then sets one below if none is.
      select (r ->> 'id')::uuid into v_current
      from jsonb_array_elements(rows) r where (r ->> 'is_current')::boolean limit 1;
      select coalesce(jsonb_agg(r || '{"is_current": false}'), '[]') into rows
      from jsonb_array_elements(rows) r;
    end if;

    -- Columns named in the backup must all exist now.
    select array_agg(distinct k) into cols
    from jsonb_array_elements(rows) r, jsonb_object_keys(r) k;
    select array_agg(c) into unknown
    from unnest(cols) c
    where not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass
        and a.attname = c and a.attnum > 0 and not a.attisdropped
    );
    if unknown is not null then
      raise exception 'The backup''s % have columns this system no longer has: %',
        t, array_to_string(unknown, ', ') using errcode = '22023';
    end if;

    if cols is not null then
      select string_agg(format('%I', c), ', ') into col_list from unnest(cols) c;
      -- school_years.is_current is never overwritten on merge, so the database keeps its current year.
      -- Rows whose values already match are skipped: far less work, and no audit noise.
      select case when count(*) > 0 then format(
        'on conflict (id) do update set %s where (%s) is distinct from (%s)',
        string_agg(format('%1$I = excluded.%1$I', c), ', '),
        string_agg(format('cur.%I', c), ', '),
        string_agg(format('excluded.%I', c), ', ')
      ) end into update_list
      from unnest(cols) c
      where c not in ('id', 'updated_at') and not (t = 'school_years' and c = 'is_current');

      -- Components after their parent subject, which check_subject_parent requires.
      batches := case when t = 'subjects' then array[
        (select coalesce(jsonb_agg(r), '[]') from jsonb_array_elements(rows) r where r ->> 'parent_id' is null),
        (select coalesce(jsonb_agg(r), '[]') from jsonb_array_elements(rows) r where r ->> 'parent_id' is not null)
      ] else array[rows] end;

      foreach batch in array batches loop
        begin
          execute format(
            'insert into public.%1$I as cur (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) %3$s',
            t, col_list,
            case
              when p_mode = 'replace' then ''
              else coalesce(update_list, 'on conflict (id) do nothing')
            end
          ) using batch;
        exception when integrity_constraint_violation then
          -- Name the table and the offending value; the generic API message would hide both.
          get stacked diagnostics err_message = message_text, err_detail = pg_exception_detail;
          raise exception 'Backup row in % was rejected: %', t,
            concat_ws(' ', err_message, nullif(err_detail, '')) using errcode = 'P0001';
        end;
        get diagnostics n = row_count;
        counts := counts || jsonb_build_object(t, coalesce((counts ->> t)::int, 0) + n);
      end loop;
    end if;

    if not counts ? t then
      counts := counts || jsonb_build_object(t, 0);
    end if;
  end loop;

  if v_current is not null and not exists (select 1 from public.school_years where is_current) then
    update public.school_years set is_current = true where id = v_current;
  end if;

  v_profile := p_backup -> 'school_profile';
  if jsonb_typeof(v_profile) = 'object' then
    -- Same column rules as the tables: unknown fields abort, missing fields keep their stored value.
    select array_agg(k) into unknown
    from jsonb_object_keys(v_profile) k
    where not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = 'public.school_profile'::regclass
        and a.attname = k and a.attnum > 0 and not a.attisdropped
    );
    if unknown is not null then
      raise exception 'The backup''s school profile has fields this system no longer has: %',
        array_to_string(unknown, ', ') using errcode = '22023';
    end if;
    select string_agg(format('%1$I = r.%1$I', k), ', ') into update_list
    from jsonb_object_keys(v_profile) k
    where k not in ('id', 'updated_at');
    if update_list is not null then
      execute format(
        'update public.school_profile p set %s from jsonb_populate_record(null::public.school_profile, $1) r where p.id',
        update_list
      ) using v_profile;
    end if;
  end if;

  return counts;
end;
$$;

revoke execute on function public.restore_backup(jsonb, text) from public, anon;
grant execute on function public.restore_backup(jsonb, text) to authenticated;
