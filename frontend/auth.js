const authForm = document.querySelector('#auth-form');
const authMessage = document.querySelector('#auth-message');
const passwordToggleButtons = document.querySelectorAll('[data-toggle-password]');
const pageMode = document.body.dataset.authMode;
const token = localStorage.getItem('skillswap_token');

const showMessage = (message, tone = 'info') => {
  if (!authMessage) {
    return;
  }

  authMessage.textContent = message;
  authMessage.style.background =
    tone === 'error' ? 'rgba(139, 30, 30, 0.08)' : 'rgba(44, 122, 123, 0.08)';
  authMessage.style.borderColor =
    tone === 'error' ? 'rgba(139, 30, 30, 0.16)' : 'rgba(44, 122, 123, 0.16)';
};

const apiRequest = async (path, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
};

const setSession = (payload) => {
  localStorage.setItem('skillswap_token', payload.token);
  localStorage.setItem('skillswap_user', JSON.stringify(payload.user));
};

const redirectIfAuthenticated = async () => {
  if (!token) {
    return;
  }

  try {
    const response = await fetch('/api/users/me', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error('Session expired.');
    }

    window.location.href = './index.html';
  } catch (_error) {
    localStorage.removeItem('skillswap_token');
    localStorage.removeItem('skillswap_user');
  }
};

const submitAuthForm = async (event) => {
  event.preventDefault();

  const formData = new FormData(authForm);
  const payload = Object.fromEntries(formData.entries());
  const endpoint = pageMode === 'signup' ? 'register' : 'login';

  try {
    const response = await apiRequest(`/api/users/${endpoint}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    setSession(response);
    window.location.href = './index.html';
  } catch (error) {
    showMessage(error.message, 'error');
  }
};

passwordToggleButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const passwordInput = button.parentElement?.querySelector('input[type="password"], input[type="text"]');
    if (!passwordInput) {
      return;
    }

    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    button.textContent = isHidden ? 'Hide' : 'Show';
  });
});

authForm?.addEventListener('submit', submitAuthForm);
redirectIfAuthenticated();
