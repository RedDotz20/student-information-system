-- Sample data loaded by `supabase db reset` (local only; never pushed to production)

insert into public.students (id, student_number, first_name, last_name, email, date_of_birth, program, year_level) values
  ('00000000-0000-4000-8000-000000000001', '2024-0001', 'Maria', 'Santos', 'maria.santos@example.edu', '2005-03-14', 'BS Computer Science', 2),
  ('00000000-0000-4000-8000-000000000002', '2024-0002', 'Juan', 'Dela Cruz', 'juan.delacruz@example.edu', '2004-11-02', 'BS Information Technology', 3),
  ('00000000-0000-4000-8000-000000000003', '2025-0003', 'Ana', 'Reyes', 'ana.reyes@example.edu', '2006-07-21', 'BS Computer Science', 1),
  ('00000000-0000-4000-8000-000000000004', '2023-0004', 'Jose', 'Garcia', 'jose.garcia@example.edu', '2003-01-30', 'BS Mathematics', 4);

insert into public.courses (id, code, title, description, units) values
  ('00000000-0000-4000-9000-000000000001', 'CS101', 'Introduction to Programming', 'Fundamentals of programming using TypeScript.', 3),
  ('00000000-0000-4000-9000-000000000002', 'CS201', 'Data Structures', 'Lists, trees, graphs, and hashing.', 3),
  ('00000000-0000-4000-9000-000000000003', 'MATH101', 'Calculus I', 'Limits, derivatives, and integrals.', 4),
  ('00000000-0000-4000-9000-000000000004', 'IT210', 'Database Systems', 'Relational modeling and SQL with PostgreSQL.', 3);

insert into public.enrollments (student_id, course_id, term, status, grade) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-9000-000000000001', '2025-2026 1st Sem', 'completed', 92.50),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-9000-000000000002', '2025-2026 2nd Sem', 'enrolled', null),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-9000-000000000004', '2025-2026 2nd Sem', 'enrolled', null),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-9000-000000000001', '2025-2026 2nd Sem', 'enrolled', null),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-9000-000000000003', '2025-2026 1st Sem', 'dropped', null);
