/**
 * shared/js/load-component.js
 * -----------------------------------------------------------------------
 * Carga fragmentos HTML reutilizables (ej. sidebar.html) dentro de un
 * contenedor marcado con [data-component], marca el ítem activo según
 * [data-page] y cablea la interacción del sidebar.
 * -----------------------------------------------------------------------
 */

import { getCurrentUser } from './auth.js';

const SIDEBAR_STORAGE_KEY = 'pc.sidebar.collapsed';

const ETIQUETAS_ROL = {
  administrador: 'Jefe Administrativo',
  vendedor: 'Cajero / Ventas',
  repositor: 'Almacén / Compras',
};

const MENU_POR_ROL = {
  vendedor: new Set(['dashboard', 'sales', 'customers', 'invoices']),
  repositor: new Set(['dashboard', 'products', 'drafts', 'purchases', 'suppliers']),
};

async function loadComponents() {
  const slots = document.querySelectorAll('[data-component]');

  for (const slot of slots) {
    const name = slot.dataset.component;
    try {
      const response = await fetch(new URL(`../components/${name}.html`, import.meta.url));
      if (!response.ok) throw new Error(`No se pudo cargar el componente "${name}"`);
      slot.innerHTML = await response.text();
    } catch (err) {
      console.error(err);
      slot.innerHTML = `<div class="skeleton">No se pudo cargar "${name}"</div>`;
    }
  }

  markActiveNavItem();
  bindSidebarToggle();
  bindMobileSidebar();
  bindUserPopover();
  enlazarCerrarSesion();
  await hydrateUser();
  if (window.lucide) window.lucide.createIcons();
}

function enlazarCerrarSesion() {
  const enlace = document.getElementById('logoutLink');
  if (!enlace) return;
  enlace.addEventListener('click', async (event) => {
    event.preventDefault();
    try {
      const { logout } = await import('./auth.js');
      await logout();
    } catch {
      // si la sesión ya expiró, igual se redirige al login
    }
    window.location.href = new URL('../../features/auth/login.html', import.meta.url).href;
  });
}

function markActiveNavItem() {
  const currentPage = document.body.dataset.page;
  if (!currentPage) return;
  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === currentPage);
  });
}

function bindSidebarToggle() {
  const sidebar = document.getElementById('app-sidebar');
  const button = document.getElementById('sidebar-toggle-btn');
  if (!sidebar || !button) return;

  const applyCollapsed = (collapsed) => {
    sidebar.classList.toggle('is-collapsed', collapsed);
    button.setAttribute('aria-expanded', String(!collapsed));
    button.setAttribute('aria-label', collapsed ? 'Expandir menú' : 'Contraer menú');
  };

  const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  applyCollapsed(saved && window.innerWidth > 860);

  button.addEventListener('click', () => {
    const collapsed = !sidebar.classList.contains('is-collapsed');
    applyCollapsed(collapsed);
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
  });
}

function bindMobileSidebar() {
  const sidebar = document.getElementById('app-sidebar');
  const button = document.getElementById('hamburgerBtn');
  if (!sidebar) return;

  const close = () => document.body.classList.remove('sidebar-open');

  button?.addEventListener('click', (event) => {
    event.stopPropagation();
    document.body.classList.toggle('sidebar-open');
  });

  sidebar.querySelectorAll('[data-nav], #logoutLink').forEach((el) => {
    el.addEventListener('click', close);
  });

  document.addEventListener('click', (event) => {
    if (!document.body.classList.contains('sidebar-open')) return;
    if (sidebar.contains(event.target) || button?.contains(event.target)) return;
    close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
}

function bindUserPopover() {
  const card = document.getElementById('user-card-btn');
  const popover = document.getElementById('user-popover');
  const sidebar = document.getElementById('app-sidebar');
  const toggle = document.getElementById('sidebar-toggle-btn');
  if (!card || !popover) return;

  const close = () => {
    popover.hidden = true;
    card.setAttribute('aria-expanded', 'false');
  };

  const open = () => {
    popover.hidden = false;
    card.setAttribute('aria-expanded', 'true');
  };

  card.addEventListener('click', () => {
    if (sidebar?.classList.contains('is-collapsed')) {
      sidebar.classList.remove('is-collapsed');
      localStorage.setItem(SIDEBAR_STORAGE_KEY, '0');
      toggle?.setAttribute('aria-expanded', 'true');
      toggle?.setAttribute('aria-label', 'Contraer menú');
      open();
      return;
    }
    if (popover.hidden) open();
    else close();
  });

  document.addEventListener('click', (event) => {
    if (popover.hidden) return;
    if (popover.contains(event.target) || card.contains(event.target)) return;
    close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
}

async function hydrateUser() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  const nombre = (user?.nombre || user?.email || 'Usuario').toString().trim();
  const email = (user?.email || 'Sin sesión').toString();
  const rolClave = normalizarRol(user?.rol);
  const rol = ETIQUETAS_ROL[rolClave] || (user?.rol || 'usuario').toString();
  const id = user?.id ? `#${user.id}` : '';

  applyRoleMenu(rolClave, Boolean(user));

  document.querySelectorAll('[data-user-name]').forEach((el) => {
    el.textContent = nombre;
  });
  document.querySelectorAll('[data-user-email]').forEach((el) => {
    el.textContent = email;
  });
  document.querySelectorAll('[data-user-role]').forEach((el) => {
    el.textContent = rol;
  });
  document.querySelectorAll('[data-user-id]').forEach((el) => {
    el.textContent = id;
  });
  document.querySelectorAll('[data-user-avatar]').forEach((el) => {
    el.textContent = getInitials(nombre);
  });
}

function normalizarRol(rol) {
  return String(rol ?? '').trim().toLowerCase();
}

function applyRoleMenu(rol, autenticado) {
  if (!autenticado) return;

  const permitidos = MENU_POR_ROL[rol];
  if (!permitidos) return;

  document.querySelectorAll('[data-nav]').forEach((enlace) => {
    enlace.hidden = !permitidos.has(enlace.dataset.nav);
  });

  document.querySelectorAll('.sidebar-group').forEach((grupo) => {
    const enlaces = grupo.querySelectorAll('[data-nav]');
    if (!enlaces.length) return;
    grupo.hidden = ![].some.call(enlaces, (enlace) => !enlace.hidden);
  });

  const paginaActual = document.body.dataset.page;
  if (paginaActual && !permitidos.has(paginaActual)) {
    window.location.href = new URL('../../features/dashboard/dashboard.html', import.meta.url).href;
  }
}

function getInitials(nombre) {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'PC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

document.addEventListener('DOMContentLoaded', loadComponents);
