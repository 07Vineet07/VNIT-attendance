const errorBox = document.getElementById('auth-error');
const googleSection = document.getElementById('google-auth-section');
const registerForm = document.getElementById('register-form');

let pendingCredential = null;

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

async function handleGoogleCredentialResponse(response) {
  clearError();
  pendingCredential = response.credential;

  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: pendingCredential }),
    });

    const data = await res.json();
    if (!res.ok) {
      pendingCredential = null;
      return showError(data.error || 'Google sign-in failed.');
    }

    if (data.needsRegistration) {
      document.getElementById('reg-name').value = data.full_name || '';
      document.getElementById('reg-email').value = data.email || '';
      googleSection.classList.add('hidden');
      registerForm.classList.remove('hidden');
      return;
    }

    window.location.href = '/dashboard';
  } catch {
    pendingCredential = null;
    showError('Network error during Google sign-in.');
  }
}

async function initGoogleAuth() {
  try {
    const res = await fetch('/api/auth/config');
    const data = await res.json();
    if (!res.ok || !data.googleClientId) {
      return showError('Google Sign-In is not configured on the server.');
    }

    const waitForGoogle = setInterval(() => {
      if (window.google?.accounts?.id) {
        clearInterval(waitForGoogle);
        window.google.accounts.id.initialize({
          client_id: data.googleClientId,
          callback: handleGoogleCredentialResponse,
        });
        window.google.accounts.id.renderButton(
          document.getElementById('google-signin-btn'),
          {
            theme: 'outline',
            size: 'large',
            width: 320,
            text: 'signin_with',
          }
        );
      }
    }, 50);
  } catch {
    showError('Could not load Google Sign-In.');
  }
}

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  if (!pendingCredential) {
    return showError('Please sign in with Google first.');
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: pendingCredential,
        full_name: document.getElementById('reg-name').value,
        batch: document.getElementById('reg-batch').value,
        branch: document.getElementById('reg-branch').value,
        section: document.getElementById('reg-section').value,
        lab_group: document.getElementById('reg-lab').value,
      }),
    });

    const data = await res.json();
    if (!res.ok) return showError(data.error || 'Registration failed.');
    window.location.href = '/dashboard';
  } catch {
    showError('Network error during registration.');
  }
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

initGoogleAuth();