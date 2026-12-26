const errorBox = document.getElementById('auth-error');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabs = document.querySelectorAll('.tab');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const mode = tab.dataset.tab;
    tabs.forEach((t) => t.classList.toggle('active', t === tab));
    loginForm.classList.toggle('hidden', mode !== 'login');
    registerForm.classList.toggle('hidden', mode !== 'register');
    clearError();
  });
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value,
    }),
  });

  const data = await res.json();
  if (!res.ok) return showError(data.error || 'Sign-in failed.');
  window.location.href = '/dashboard';
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: document.getElementById('reg-name').value,
      email: document.getElementById('reg-email').value,
      password: document.getElementById('reg-password').value,
      batch: document.getElementById('reg-batch').value,
      branch: document.getElementById('reg-branch').value,
      section: document.getElementById('reg-section').value,
      lab_group: document.getElementById('reg-lab').value,
    }),
  });

  const data = await res.json();
  if (!res.ok) return showError(data.error || 'Registration failed.');
  window.location.href = '/dashboard';
});