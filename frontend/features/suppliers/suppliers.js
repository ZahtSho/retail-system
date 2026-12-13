import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { openModal } from '../../shared/js/modal.js';

let proveedores = [];

async function load() {
  await requireSession();
  bindEvents();
  await cargarProveedores();
}

async function cargarProveedores() {
  const boton = document.getElementById('refreshSuppliersBtn');
  if (boton) boton.disabled = true;
  try {
    const { data } = await api.get('/suppliers');
    proveedores = data || [];
    render();
  } finally {
    if (boton) boton.disabled = false;
  }
}

function render() {
  const tbody = document.getElementById('suppliersTableBody');
  if (!tbody) return;

  const query = (document.getElementById('supplierSearch')?.value || '').trim().toLowerCase();
  const filtrados = !query ? proveedores : proveedores.filter((p) => {
    const texto = [p.nombre, p.contacto, p.telefono, p.email].join(' ').toLowerCase();
    return texto.includes(query);
  });

  const contador = document.getElementById('suppliersCount');
  if (contador) {
    contador.textContent = `Mostrando ${filtrados.length} de ${proveedores.length} proveedores registrados`;
  }

  if (!filtrados.length) {
    const mensaje = proveedores.length ? 'No se encontraron proveedores con ese criterio' : 'No hay proveedores registrados';
    tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${mensaje}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((p) => `
    <tr>
      <td>
        <div class="contact-cell">
          <strong>${escapeHtml(p.nombre || '—')}</strong>
          <span>Proveedor #${p.id}</span>
        </div>
      </td>
      <td>${escapeHtml(p.contacto || '—')}</td>
      <td class="${p.telefono ? 'contact-number' : 'muted-cell'}">${escapeHtml(p.telefono || '—')}</td>
      <td class="${p.email ? '' : 'muted-cell'}">${escapeHtml(p.email || '—')}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn-secondary btn-detalle" data-id="${p.id}">
            <i data-lucide="eye"></i>
            Ver
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  refreshIcons();
}

function verDetalle(id) {
  const proveedor = proveedores.find((p) => Number(p.id) === Number(id));
  if (!proveedor) return;

  document.getElementById('supplierDetailContent').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item detail-item-full">
        <span>Razón social / Empresa</span>
        <strong>${escapeHtml(proveedor.nombre || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>Contacto comercial</span>
        <strong>${escapeHtml(proveedor.contacto || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>Teléfono</span>
        <strong>${escapeHtml(proveedor.telefono || '—')}</strong>
      </div>
      <div class="detail-item detail-item-full">
        <span>Correo electrónico</span>
        <strong>${escapeHtml(proveedor.email || '—')}</strong>
      </div>
    </div>
  `;
  openModal('supplierDetailModal');
}

function bindEvents() {
  document.getElementById('supplierSearch')?.addEventListener('input', render);
  document.getElementById('refreshSuppliersBtn')?.addEventListener('click', () => {
    cargarProveedores().catch((err) => showToast(err.message || 'No se pudieron actualizar los proveedores', 'error'));
  });
  document.getElementById('suppliersTableBody')?.addEventListener('click', (event) => {
    const boton = event.target.closest('.btn-detalle');
    if (boton) verDetalle(Number(boton.dataset.id));
  });
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.addEventListener('DOMContentLoaded', () => {
  load().catch((err) => {
    if (err instanceof ApiError && err.statusCode === 401) return;
    showToast(err.message || 'Error al cargar proveedores', 'error');
  });
});
