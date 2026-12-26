INSERT INTO courses (course_code, course_name, credits, department) VALUES
  ('CSL301', 'Data Structures & Algorithms', 4, 'CSE'),
  ('CSL302', 'Operating Systems', 4, 'CSE'),
  ('CSL303', 'Database Management Systems', 3, 'CSE'),
  ('CSP301', 'DSA Laboratory', 2, 'CSE'),
  ('CSP302', 'DBMS Laboratory', 2, 'CSE')
ON CONFLICT (course_code) DO NOTHING;

INSERT INTO timetables
  (batch, branch, section, lab_group, course_code, day_of_week, start_time, end_time, session_type, room, effective_from)
VALUES
  (2027, 'CSE', 'A', NULL, 'CSL301', 1, '09:00', '10:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL302', 1, '10:00', '11:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', 'G1', 'CSP301', 1, '14:00', '16:00', 'P', 'Lab-201', '2026-07-01'),
  (2027, 'CSE', 'A', 'G2', 'CSP302', 1, '14:00', '16:00', 'P', 'Lab-202', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL303', 2, '09:00', '10:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL301', 2, '11:00', '12:00', 'T', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL302', 3, '09:00', '10:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL303', 3, '10:00', '11:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL301', 4, '10:00', '11:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', 'G1', 'CSP302', 4, '14:00', '16:00', 'P', 'Lab-202', '2026-07-01'),
  (2027, 'CSE', 'A', 'G2', 'CSP301', 4, '14:00', '16:00', 'P', 'Lab-201', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL302', 5, '09:00', '10:00', 'L', 'CRC-101', '2026-07-01'),
  (2027, 'CSE', 'A', NULL, 'CSL303', 5, '11:00', '12:00', 'T', 'CRC-101', '2026-07-01')
ON CONFLICT DO NOTHING;

INSERT INTO academic_calendar (date, title, type) VALUES
  ('2026-08-15', 'Independence Day', 'holiday'),
  ('2026-10-02', 'Gandhi Jayanti', 'holiday')
ON CONFLICT (date) DO NOTHING;