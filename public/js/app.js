const TYPE_LABELS = { L: 'Lecture', T: 'Tutorial', P: 'Practical' };
const STATUS_OPTIONS = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'excused', label: 'Excused' },
];
const ZONE_LABELS = {
  compliant: 'Compliant',
  warning: 'At Risk',
  critical: 'Below 75%',
};

let currentDate = getTodayIST();

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function formatDate(dateStr) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateStr}T00:00:00Z`));
}

async function loadDashboard(dateStr) {
  currentDate = dateStr;
  const res = await fetch(`/api/dashboard?date=${encodeURIComponent(dateStr)}`);
  if (res.status === 401) {
    window.location.href = '/';
    return;
  }

  const data = await res.json();
  if (!res.ok) return;

  document.getElementById('user-name').textContent = data.user.full_name;
  document.getElementById('cohort-label').textContent =
    `${data.user.branch} · ${data.user.batch} · Sec ${data.user.section} (${data.user.lab_group})`;
  document.getElementById('date-label').textContent = formatDate(data.date);
  document.getElementById('extra-date-label').textContent = `Recording for ${data.date}`;

  const banner = document.getElementById('holiday-banner');
  if (data.holiday) {
    banner.textContent = `${data.holiday.title} (${data.holiday.type.replace('_', ' ')})`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  renderClasses(data.scheduledClasses, data.dayOfWeek);
  renderExtras(data.extraLogs);
  renderCompliance(data.compliance);
  renderCourseOptions(data.courses);
}

function renderClasses(slots, dayOfWeek) {
  const container = document.getElementById('class-list');
  if (slots.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <strong>${dayOfWeek === 0 ? 'No regular classes on Sundays.' : 'No published classes for this day.'}</strong>
        <p class="muted" style="margin: 0.35rem 0 0;">Use "+ Add Extra Class" above for makeup or weekend sessions.</p>
      </div>`;
    return;
  }

  container.innerHTML = slots
    .map(
      (s) => `
      <div class="card">
        <div class="card-top">
          <div>
            <div class="meta-row">
              <span class="mono" style="font-weight:700;">${escapeHtml(s.course_code)}</span>
              <span class="pill">${escapeHtml(TYPE_LABELS[s.session_type] || s.session_type)}</span>
              ${s.lab_group ? `<span class="pill">${escapeHtml(s.lab_group)}</span>` : ''}
            </div>
            <div class="course-title">${escapeHtml(s.course_name)}</div>
          </div>
          <div class="meta-row mono">
            <span>${escapeHtml(String(s.start_time).slice(0, 5))}–${escapeHtml(String(s.end_time).slice(0, 5))}</span>
            ${s.room ? `<span>· ${escapeHtml(s.room)}</span>` : ''}
          </div>
        </div>
        <div class="status-row">
          ${STATUS_OPTIONS.map((opt) => {
            const active = s.status === opt.value ? `active-${opt.value}` : '';
            return `<button
              type="button"
              class="status-btn ${active}"
              data-slot="${escapeHtml(s.id)}"
              data-status="${escapeHtml(opt.value)}"
              data-current="${escapeHtml(s.status || '')}"
            >${escapeHtml(opt.label)}</button>`;
          }).join('')}
        </div>
      </div>`
    )
    .join('');
}

function renderExtras(extras) {
  const section = document.getElementById('extra-section');
  const list = document.getElementById('extra-list');

  if (extras.length === 0) {
    section.classList.add('hidden');
    list.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  list.innerHTML = extras
    .map(
      (ex) => `
      <div class="extra-row">
        <div>
          <span class="mono" style="font-weight:700;">${escapeHtml(ex.course_code)}</span>
          <strong>${escapeHtml(ex.course_name)}</strong>
          <span class="pill">${escapeHtml(ex.session_type)}</span>
        </div>
        <div style="display:flex; align-items:center; gap:0.65rem;">
          <span style="text-transform:capitalize; font-weight:600;">${escapeHtml(ex.status)}</span>
          <button type="button" class="btn btn-sm" data-delete-id="${escapeHtml(ex.id)}">Remove</button>
        </div>
      </div>`
    )
    .join('');
}

function renderCompliance(items) {
  const grid = document.getElementById('compliance-grid');
  if (items.length === 0) {
    grid.innerHTML = `<div class="card muted">No timetable published for your cohort yet.</div>`;
    return;
  }

  grid.innerHTML = items
    .map((c) => {
      const hint =
        c.totalCountable === 0
          ? `<p class="muted" style="margin:0.45rem 0 0;">No sessions logged yet.</p>`
          : c.sessionsToRecover > 0
            ? `<p class="hint-risk">Attend next ${c.sessionsToRecover} consecutive session${c.sessionsToRecover === 1 ? '' : 's'} to reach 75%.</p>`
            : `<p class="hint-safe">Safe buffer: ${c.permissibleAbsences} permissible absence${c.permissibleAbsences === 1 ? '' : 's'}.</p>`;

      return `
        <div class="card">
          <div class="card-top" style="align-items:center;">
            <span class="mono muted" style="font-weight:700;">${escapeHtml(c.course_code)}</span>
            <span class="badge badge-${escapeHtml(c.zone)}">${escapeHtml(ZONE_LABELS[c.zone])} ${c.rawPercentage.toFixed(1)}%</span>
          </div>
          <div class="course-title">${escapeHtml(c.course_name)}</div>
          <div class="stats">
            <div class="stat-line">
              <span>Raw Attended</span>
              <span class="mono"><strong>${c.present} / ${c.totalCountable}</strong></span>
            </div>
            ${c.excused > 0
              ? `<div class="stat-line"><span>Adjusted (incl. ${c.excused} OD/Med)</span><span class="mono"><strong>${c.adjustedPercentage.toFixed(1)}%</strong></span></div>`
              : ''}
            ${hint}
          </div>
        </div>`;
    })
    .join('');
}

function renderCourseOptions(courses) {
  const select = document.getElementById('extra-course');
  const openBtn = document.getElementById('open-extra-btn');
  openBtn.disabled = courses.length === 0;
  select.innerHTML = courses
    .map((c) => `<option value="${escapeHtml(c.course_code)}">${escapeHtml(c.course_code)} — ${escapeHtml(c.course_name)}</option>`)
    .join('');
}

// Event delegation for daily toggles
document.getElementById('class-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-slot]');
  if (!btn) return;

  const nextStatus = btn.dataset.current === btn.dataset.status ? null : btn.dataset.status;
  await fetch('/api/attendance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      timetable_id: btn.dataset.slot,
      date: currentDate,
      status: nextStatus,
    }),
  });
  await loadDashboard(currentDate);
});

// Event delegation for deleting extra classes
document.getElementById('extra-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-delete-id]');
  if (!btn) return;

  await fetch(`/api/attendance/${encodeURIComponent(btn.dataset.deleteId)}`, {
    method: 'DELETE',
  });
  await loadDashboard(currentDate);
});

// Navigation & logout
document.getElementById('prev-day').addEventListener('click', () => loadDashboard(shiftDate(currentDate, -1)));
document.getElementById('today-btn').addEventListener('click', () => loadDashboard(getTodayIST()));
document.getElementById('next-day').addEventListener('click', () => loadDashboard(shiftDate(currentDate, 1)));
document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

// Extra class modal
const modal = document.getElementById('extra-modal');
const extraErr = document.getElementById('extra-error');
document.getElementById('open-extra-btn').addEventListener('click', () => {
  extraErr.classList.add('hidden');
  modal.classList.remove('hidden');
});
document.getElementById('close-extra-btn').addEventListener('click', () => modal.classList.add('hidden'));

document.getElementById('extra-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  extraErr.classList.add('hidden');

  const res = await fetch('/api/attendance/extra', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      course_code: document.getElementById('extra-course').value,
      date: currentDate,
      session_type: document.getElementById('extra-type').value,
      status: document.getElementById('extra-status').value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    extraErr.textContent = data.error || 'Could not add class.';
    extraErr.classList.remove('hidden');
    return;
  }
  modal.classList.add('hidden');
  await loadDashboard(currentDate);
});

const toggleBtn = document.getElementById('theme-toggle');
const savedTheme = localStorage.getItem('theme');

if (savedTheme) {
  document.documentElement.setAttribute('data-theme', savedTheme);
}

function updateToggleLabel() {
  if (!toggleBtn) return;
  const isDark =
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    (!document.documentElement.getAttribute('data-theme') &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  toggleBtn.textContent = isDark ? 'Light Mode' : 'Dark Mode';
}

updateToggleLabel();

toggleBtn?.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isCurrentlyDark = current === 'dark' || (!current && prefersDark);
  const next = isCurrentlyDark ? 'light' : 'dark';

  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  updateToggleLabel();
});

loadDashboard(currentDate);