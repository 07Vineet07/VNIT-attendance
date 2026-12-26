const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const cookieParser = require('cookie-parser');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const { calculateCompliance } = require('./attendance');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const IS_PROD = process.env.NODE_ENV === 'production';

if (!JWT_SECRET) {
  console.error('Missing JWT_SECRET in .env');
  process.exit(1);
}

if (!GOOGLE_CLIENT_ID) {
  console.error('Missing GOOGLE_CLIENT_ID in .env');
  process.exit(1);
}

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

const VNIT_DOMAIN = '@students.vnit.ac.in';
const BRANCHES = new Set(['CSE', 'ECE', 'EEE', 'MECH', 'CIV', 'CHE', 'MME', 'MIN', 'ARCH']);
const SECTIONS = new Set(['A', 'B', 'C']);
const LAB_GROUPS = new Set(['G1', 'G2', 'G3', 'G4']);
const SESSION_TYPES = new Set(['L', 'T', 'P']);
const STATUSES = new Set(['present', 'absent', 'cancelled', 'excused']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (IS_PROD) app.set('trust proxy', 1);

app.use(express.json());
app.use(cookieParser());

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function getDayOfWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun ... 6=Sat
}

function readTokenUser(req) {
  const token = req.cookies.token;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const payload = readTokenUser(req);
  if (!payload) return res.status(401).json({ error: 'Not authenticated' });
  req.user = payload;
  next();
}

function issueSession(res, user) {
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  res.cookie('token', token, cookieOptions());
}

async function verifyGoogleCredential(credential) {
  if (!credential) {
    throw new Error('MISSING_CREDENTIAL');
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();
  const email = String(payload?.email || '').trim().toLowerCase();

  if (!payload?.email_verified || !email.endsWith(VNIT_DOMAIN)) {
    throw new Error('INVALID_DOMAIN');
  }

  return {
    email,
    fullName: String(payload.name || '').trim(),
  };
}

// --- Page routes ---
app.get('/', (req, res) => {
  if (readTokenUser(req)) return res.redirect('/dashboard');
  return res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/dashboard', (req, res) => {
  if (!readTokenUser(req)) return res.redirect('/');
  return res.sendFile(path.join(__dirname, '../public/dashboard.html'));
});

app.get('/dashboard.html', (_req, res) => res.redirect('/dashboard'));

app.use(express.static(path.join(__dirname, '../public'), { index: false }));

// --- Auth API ---
// Exposes the public Google Client ID so the frontend doesn't have to hardcode it
app.get('/api/auth/config', (_req, res) => {
  return res.json({ googleClientId: GOOGLE_CLIENT_ID });
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { email, fullName } = await verifyGoogleCredential(req.body.credential);

    const { rows } = await pool.query(
      `SELECT id, email, full_name, batch, branch, section, lab_group, role
       FROM users WHERE email = $1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        needsRegistration: true,
        email,
        full_name: fullName,
      });
    }

    const user = rows[0];
    issueSession(res, user);
    return res.json({ needsRegistration: false, user });
  } catch (err) {
    if (err.message === 'MISSING_CREDENTIAL') {
      return res.status(400).json({ error: 'Missing Google sign-in credential.' });
    }
    if (err.message === 'INVALID_DOMAIN') {
      return res.status(403).json({ error: `Use your verified ${VNIT_DOMAIN} Google account.` });
    }
    console.error('Google auth error:', err);
    return res.status(401).json({ error: 'Invalid Google sign-in token.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, fullName: googleName } = await verifyGoogleCredential(req.body.credential);
    const fullName = String(req.body.full_name || googleName || '').trim();
    const batch = Number(req.body.batch);
    const branch = String(req.body.branch || '').trim().toUpperCase();
    const section = String(req.body.section || '').trim().toUpperCase();
    const labGroup = String(req.body.lab_group || '').trim().toUpperCase();

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Enter your full name.' });
    }
    if (!Number.isInteger(batch) || batch < 2020 || batch > 2035) {
      return res.status(400).json({ error: 'Select a valid batch.' });
    }
    if (!BRANCHES.has(branch) || !SECTIONS.has(section) || !LAB_GROUPS.has(labGroup)) {
      return res.status(400).json({ error: 'Invalid branch, section, or lab group.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, batch, branch, section, lab_group, role)
       VALUES ($1, NULL, $2, $3, $4, $5, $6, 'student')
       RETURNING id, email, full_name, batch, branch, section, lab_group, role`,
      [email, fullName, batch, branch, section, labGroup]
    );

    const user = rows[0];
    issueSession(res, user);
    return res.status(201).json({ user });
  } catch (err) {
    if (err.message === 'MISSING_CREDENTIAL') {
      return res.status(400).json({ error: 'Missing Google sign-in credential.' });
    }
    if (err.message === 'INVALID_DOMAIN') {
      return res.status(403).json({ error: `Use your verified ${VNIT_DOMAIN} Google account.` });
    }
    if (err.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Server error during registration.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('token', cookieOptions());
  return res.json({ ok: true });
});

// --- Dashboard API ---
app.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const selectedDate = DATE_RE.test(req.query.date || '') ? req.query.date : getTodayIST();
    const dayOfWeek = getDayOfWeek(selectedDate);

    const userRes = await pool.query(
      `SELECT id, email, full_name, batch, branch, section, lab_group, role
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    const user = userRes.rows[0];
    if (!user) {
      res.clearCookie('token', cookieOptions());
      return res.status(401).json({ error: 'Session expired' });
    }

    const [calendarRes, timetableRes, logsRes] = await Promise.all([
      pool.query(`SELECT title, type FROM academic_calendar WHERE date = $1`, [selectedDate]),
      pool.query(
        `SELECT t.id, t.course_code, c.course_name, t.day_of_week,
                t.start_time, t.end_time, t.session_type, t.room, t.lab_group
         FROM timetables t
         JOIN courses c ON c.course_code = t.course_code
         WHERE t.batch = $1 AND t.branch = $2 AND t.section = $3
           AND (t.lab_group IS NULL OR t.lab_group = $4)
           AND t.effective_from <= $5
         ORDER BY t.start_time ASC`,
        [user.batch, user.branch, user.section, user.lab_group, selectedDate]
      ),
      pool.query(
        `SELECT a.id, a.timetable_id, a.course_code, c.course_name,
                a.date, a.session_type, a.status, a.is_extra
         FROM attendance_logs a
         JOIN courses c ON c.course_code = a.course_code
         WHERE a.user_id = $1`,
        [user.id]
      ),
    ]);

    const allSlots = timetableRes.rows;
    const allLogs = logsRes.rows;
    const dayLogs = allLogs.filter((l) => l.date === selectedDate);

    const statusBySlot = new Map();
    for (const log of dayLogs) {
      if (log.timetable_id) statusBySlot.set(log.timetable_id, log.status);
    }

    const scheduledClasses = allSlots
      .filter((slot) => slot.day_of_week === dayOfWeek)
      .map((slot) => ({
        ...slot,
        status: statusBySlot.get(slot.id) || null,
      }));

    const extraLogs = dayLogs.filter((l) => l.is_extra);

    const courseMap = new Map();
    for (const slot of allSlots) {
      if (!courseMap.has(slot.course_code)) courseMap.set(slot.course_code, slot.course_name);
    }
    for (const log of allLogs) {
      if (!courseMap.has(log.course_code)) courseMap.set(log.course_code, log.course_name);
    }

    const statusesByCourse = new Map();
    for (const log of allLogs) {
      const list = statusesByCourse.get(log.course_code) || [];
      list.push(log.status);
      statusesByCourse.set(log.course_code, list);
    }

    const courses = Array.from(courseMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([course_code, course_name]) => ({ course_code, course_name }));

    const compliance = courses.map((course) => ({
      ...course,
      ...calculateCompliance(statusesByCourse.get(course.course_code) || []),
    }));

    return res.json({
      user,
      date: selectedDate,
      dayOfWeek,
      holiday: calendarRes.rows[0] || null,
      scheduledClasses,
      extraLogs,
      courses,
      compliance,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load dashboard.' });
  }
});

// Log or clear a scheduled class slot
app.post('/api/attendance', requireAuth, async (req, res) => {
  try {
    const timetableId = String(req.body.timetable_id || '');
    const date = String(req.body.date || '');
    const status = req.body.status === null ? null : String(req.body.status || '');

    if (!UUID_RE.test(timetableId) || !DATE_RE.test(date)) {
      return res.status(400).json({ error: 'Invalid timetable slot or date.' });
    }
    if (status !== null && !STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid attendance status.' });
    }

    if (status === null) {
      await pool.query(
        `DELETE FROM attendance_logs WHERE user_id = $1 AND timetable_id = $2 AND date = $3`,
        [req.user.id, timetableId, date]
      );
      return res.json({ ok: true });
    }

    const slotRes = await pool.query(
      `SELECT course_code, session_type FROM timetables WHERE id = $1`,
      [timetableId]
    );
    const slot = slotRes.rows[0];
    if (!slot) return res.status(404).json({ error: 'Timetable slot not found.' });

    await pool.query(
      `INSERT INTO attendance_logs
         (user_id, timetable_id, course_code, date, session_type, status, is_extra, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW())
       ON CONFLICT (user_id, timetable_id, date)
       DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [req.user.id, timetableId, slot.course_code, date, slot.session_type, status]
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to save attendance.' });
  }
});

// Add an extra / makeup class
app.post('/api/attendance/extra', requireAuth, async (req, res) => {
  try {
    const courseCode = String(req.body.course_code || '').trim().toUpperCase();
    const date = String(req.body.date || '');
    const sessionType = String(req.body.session_type || '').toUpperCase();
    const status = String(req.body.status || '');

    if (!courseCode || !DATE_RE.test(date) || !SESSION_TYPES.has(sessionType) || !STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid extra class details.' });
    }

    await pool.query(
      `INSERT INTO attendance_logs
         (user_id, timetable_id, course_code, date, session_type, status, is_extra)
       VALUES ($1, NULL, $2, $3, $4, $5, TRUE)`,
      [req.user.id, courseCode, date, sessionType, status]
    );

    return res.status(201).json({ ok: true });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Selected course does not exist.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to add extra class.' });
  }
});

// Delete an extra class
app.delete('/api/attendance/:id', requireAuth, async (req, res) => {
  try {
    const logId = String(req.params.id || '');
    if (!UUID_RE.test(logId)) return res.status(400).json({ error: 'Invalid log ID.' });

    await pool.query(
      `DELETE FROM attendance_logs WHERE id = $1 AND user_id = $2 AND is_extra = TRUE`,
      [logId, req.user.id]
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete extra class.' });
  }
});

app.listen(PORT, () => {
  console.log(`VNIT Attendance running at http://localhost:${PORT}`);
});