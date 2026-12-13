import { login } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';

const form = document.getElementById('loginForm');
const togglePassword = document.getElementById('togglePassword');
const submitButton = document.getElementById('loginSubmit');
const submitText = document.getElementById('loginSubmitText');

if (window.lucide) window.lucide.createIcons();

togglePassword?.addEventListener('click', () => {
  const input = form?.querySelector('input[name="password"]');
  if (!input) return;

  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  togglePassword.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
  togglePassword.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
  if (window.lucide) window.lucide.createIcons();
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = form.email.value.trim();
  const password = form.password.value;

  if (submitButton) submitButton.disabled = true;
  if (submitText) submitText.textContent = 'Ingresando...';

  try {
    await login(email, password);
    irAlPanel();
  } catch (err) {
    showToast(err.message || 'No se pudo iniciar sesión', 'error');
  } finally {
    if (submitButton) submitButton.disabled = false;
    if (submitText) submitText.textContent = 'Iniciar sesión';
  }
});

const demoButtons = Array.from(document.querySelectorAll('[data-demo-email]'));

demoButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    const email = button.dataset.demoEmail;
    const password = button.dataset.demoPassword || 'admin123';

    if (submitButton) submitButton.disabled = true;
    demoButtons.forEach((item) => { item.disabled = true; });
    if (submitText) submitText.textContent = `Ingresando como ${email}...`;

    try {
      await login(email, password);
      irAlPanel();
    } catch (err) {
      showToast(err.message || 'No se pudo iniciar sesión', 'error');
      demoButtons.forEach((item) => { item.disabled = false; });
      if (submitButton) submitButton.disabled = false;
      if (submitText) submitText.textContent = 'Iniciar sesión';
    }
  });
});

function irAlPanel() {
  window.location.href = new URL('../dashboard/dashboard.html', import.meta.url).href;
}
