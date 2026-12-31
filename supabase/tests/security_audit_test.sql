-- Backup downloads and staff access changes are audited. Run with `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'admin@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'staff@test.local'),
  ('99999999-9999-4999-8999-999999999999', 'outsider@test.local');
insert into public.staff (user_id, is_admin) values
  ('11111111-1111-4111-8111-111111111111', true),
  ('22222222-2222-4222-8222-222222222222', false);

create temp view staff_log as
  select action, old_data, new_data from public.audit_log
  where table_name = 'staff' and row_id = '22222222-2222-4222-8222-222222222222';
create temp view export_log as
  select actor from public.audit_log where action = 'export' and at = now();

-- Staff access
select is((select count(*)::int from staff_log where action = 'insert'), 1, 'granting access is logged');
update public.staff set is_admin = true where user_id = '22222222-2222-4222-8222-222222222222';
select is(
  (select new_data ->> 'is_admin' from staff_log where action = 'update'), 'true',
  'granting admin is logged'
);
update public.staff set is_admin = false where user_id = '22222222-2222-4222-8222-222222222222';

-- Refusals
set local role anon;
select throws_ok($$ select public.export_backup() $$, '42501', null, 'anon cannot export');
select throws_ok($$ select public.export_backup_data() $$, '42501', null, 'anon cannot read unlogged');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);
select throws_ok($$ select public.export_backup() $$, '42501', null, 'outsider cannot export');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select public.export_backup() $$, '42501', null, 'plain staff cannot export');
reset role;
select is((select count(*)::int from export_log), 0, 'refused exports are not logged as exports');

-- Export
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.export_backup_data() $$, '42501', null, 'admin cannot skip the log');
select is(public.export_backup() ->> 'format', 'sis-backup', 'admin can export');
select throws_ok(
  $$ insert into public.audit_log (table_name, action) values ('backup', 'export') $$,
  '42501', null, 'admin cannot write the log directly'
);
reset role;
select results_eq(
  'select actor from export_log',
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid) $$,
  'one export is logged with its actor'
);

delete from auth.users where id = '22222222-2222-4222-8222-222222222222';
select is(
  (select count(*)::int from staff_log where action = 'delete'), 1,
  'removing access is logged, also when the login is deleted'
);

select * from finish();
rollback;
