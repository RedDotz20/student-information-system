-- Sample data loaded by `supabase db reset` (local only; never pushed to production)

insert into public.students (
  id, last_name, first_name, middle_name, sex, lrn, date_of_birth,
  contact_number, address, father_name, father_occupation, mother_name, mother_occupation,
  previous_school
) values
  ('00000000-0000-4000-8000-000000000001', 'Santos', 'Maria', 'Lopez', 'female', '123456789012', '2012-03-14',
   '09171234567', '12 Mabini St., Quezon City', 'Pedro Santos', 'Driver', 'Rosa Santos', 'Teacher',
   null),
  ('00000000-0000-4000-8000-000000000002', 'Dela Cruz', 'Juan', null, 'male', '123456789013', '2009-11-02',
   '09181234567', '45 Rizal Ave., Manila', 'Jose Dela Cruz', 'Engineer', 'Maria Dela Cruz', 'Nurse',
   null),
  ('00000000-0000-4000-8000-000000000003', 'Reyes', 'Ana', 'Cruz', 'female', null, '2019-07-21',
   '09191234567', '7 Bonifacio St., Pasig', 'Carlos Reyes', 'Farmer', 'Liza Reyes', 'Vendor',
   'Little Stars Learning Center'),
  ('00000000-0000-4000-8000-000000000004', 'Garcia', 'Jose', null, 'male', null, '2020-01-30',
   null, '3 Luna St., Makati', null, null, 'Ana Garcia', 'Housewife',
   null);

insert into public.student_documents (student_id, type) values
  ('00000000-0000-4000-8000-000000000001', 'psa_birth_certificate'),
  ('00000000-0000-4000-8000-000000000001', 'sf9'),
  ('00000000-0000-4000-8000-000000000001', 'sf10'),
  ('00000000-0000-4000-8000-000000000001', 'good_moral'),
  ('00000000-0000-4000-8000-000000000001', 'id_photo'),
  ('00000000-0000-4000-8000-000000000002', 'psa_birth_certificate'),
  ('00000000-0000-4000-8000-000000000002', 'sf9'),
  ('00000000-0000-4000-8000-000000000003', 'psa_birth_certificate');

-- The foundation migration creates 2026-2027 as the current school year.
insert into public.sections (id, school_year_id, name, grade, program, room, adviser_name, schedule)
select v.id::uuid, sy.id, v.name, v.grade, v.program, v.room, v.adviser, v.schedule
from public.school_years sy
cross join (values
  ('00000000-0000-4000-b000-000000000001', 'Hope', 0, 'regular', '103', 'Ms. Lara Diaz', '8:30-11:00 AM'),
  ('00000000-0000-4000-b000-000000000002', 'St. Clare', 1, 'regular', '101', 'Mrs. Joy Ramos', '7:10-2:30 PM'),
  ('00000000-0000-4000-b000-000000000003', 'Jerusalem', 8, 'regular', '207', 'Ms. Ella Cruz', '7:10-3:30 PM'),
  ('00000000-0000-4000-b000-000000000004', 'Philemon', 12, 'regular', '301', 'Mr. Leo Tan', '7:10-3:30 PM'),
  ('00000000-0000-4000-b000-000000000005', 'St. Brigette', null, 'sned', '104', 'Ms. Ivy Lim', null)
) as v (id, name, grade, program, room, adviser, schedule)
where sy.is_current;

insert into public.enrollments (
  student_id, school_year_id, grade, section_id, sned_section_id, strand, registration_number, student_type
)
select v.student_id::uuid, sy.id, v.grade, v.section_id::uuid, v.sned_section_id::uuid, v.strand, v.reg, v.student_type
from public.school_years sy
cross join (values
  ('00000000-0000-4000-8000-000000000001', 8, '00000000-0000-4000-b000-000000000003', null, null, '001-2026', 'old'),
  ('00000000-0000-4000-8000-000000000002', 12, '00000000-0000-4000-b000-000000000004', null, 'stem', '002-2026', 'old'),
  ('00000000-0000-4000-8000-000000000003', 1, '00000000-0000-4000-b000-000000000002',
   '00000000-0000-4000-b000-000000000005', null, '003-2026', 'new'),
  ('00000000-0000-4000-8000-000000000004', 0, '00000000-0000-4000-b000-000000000001', null, null, '004-2026', 'new')
) as v (student_id, grade, section_id, sned_section_id, strand, reg, student_type)
where sy.is_current;

-- Local staff login (an administrator): staff@example.com / password123 (local dev only).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000001',
  'authenticated', 'authenticated', 'staff@example.com',
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001',
  '{"sub":"00000000-0000-4000-a000-000000000001","email":"staff@example.com","email_verified":true}',
  'email', now(), now(), now()
);
insert into public.staff (user_id, is_admin) values ('00000000-0000-4000-a000-000000000001', true);
