-- 1. Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL CHECK (LOWER(email) LIKE '%@students.vnit.ac.in'),
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  batch INT NOT NULL CHECK (batch BETWEEN 2020 AND 2035),
  branch TEXT NOT NULL,
  section TEXT NOT NULL,
  lab_group TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Courses
CREATE TABLE courses (
  course_code TEXT PRIMARY KEY,
  course_name TEXT NOT NULL,
  credits INT NOT NULL CHECK (credits BETWEEN 0 AND 20),
  department TEXT NOT NULL
);

-- 3. Timetables (admin-curated)
CREATE TABLE timetables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch INT NOT NULL,
  branch TEXT NOT NULL,
  section TEXT NOT NULL,
  lab_group TEXT, -- NULL = applies to whole section
  course_code TEXT NOT NULL REFERENCES courses(course_code) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 6), -- 1=Mon ... 6=Sat
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('L', 'T', 'P')),
  room TEXT,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE UNIQUE INDEX idx_timetables_unique
  ON timetables (batch, branch, section, COALESCE(lab_group, ''), course_code, day_of_week, start_time, effective_from);

CREATE INDEX idx_timetables_lookup
  ON timetables (batch, branch, section, day_of_week, effective_from);

-- 4. Attendance Logs
CREATE TABLE attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  timetable_id UUID REFERENCES timetables(id) ON DELETE SET NULL,
  course_code TEXT NOT NULL REFERENCES courses(course_code) ON DELETE CASCADE,
  date DATE NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('L', 'T', 'P')),
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'cancelled', 'excused')),
  is_extra BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- NULL timetable_id allows multiple extra classes per day while preventing duplicate scheduled logs
  UNIQUE (user_id, timetable_id, date)
);

CREATE INDEX idx_attendance_logs_user_date
  ON attendance_logs (user_id, date);

-- 5. Academic Calendar (used for holiday/exam exclusions)
CREATE TABLE academic_calendar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE UNIQUE NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('holiday', 'mid_sem', 'end_sem', 'working_saturday'))
);