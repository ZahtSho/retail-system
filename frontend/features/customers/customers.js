import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { openModal } from '../../shared/js/modal.js';

let clientes = [];

async function load() {
  await requireSession();
  bindEvents();
  await cargarClientes();
}

async function cargarClientes() {
  const boton = document.getElementById('refreshCustomersBtn');
  if (boton) boton.disabled = true;
  try {
    const { data } = await api.get('/customers');
    clientes = data || [];
    render();
  } finally {
    if (boton) boton.disabled = false;
  }
}

function render() {
  const tbody = document.getElementById('customersTableBody');
  if (!tbody) return;

  const query = (document.getElementById('customerSearch')?.value || '').trim().toLowerCase();
  const filtrados = !query ? clientes : clientes.filter((c) => {
    const texto = [c.nombre, c.documento, c.email, c.telefono].join(' ').toLowerCase();
    return texto.includes(query);
  });

  const contador = document.getElementById('customersCount');
  if (contador) {
    contador.textContent = `Mostrando ${filtrados.length} de ${clientes.length} clientes registrados`;
  }

  if (!filtrados.length) {
    const mensaje = clientes.length ? 'No se encontraron clientes con ese criterio' : 'No hay clientes registrados';
    tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${mensaje}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((c) => {
    const documento = String(c.documento || '').trim();
    const tipoDoc = documento.length === 11 ? 'RUC' : documento.length === 8 ? 'DNI' : 'DOC';
    const docHtml = documento
      ? `<span class="doc-pill ${tipoDoc === 'RUC' ? 'is-ruc' : ''}">${tipoDoc} ${escapeHtml(documento)}</span>`
      : '<span class="muted-cell">—</span>';

    return `
      <tr>
        <td><strong>${escapeHtml(c.nombre || '—')}</strong></td>
        <td>${docHtml}</td>
        <td class="${c.email ? '' : 'muted-cell'}">${escapeHtml(c.email || '—')}</td>
        <td class="${c.telefono ? 'contact-number' : 'muted-cell'}">${escapeHtml(c.telefono || '—')}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn-secondary btn-detalle" data-id="${c.id}">
              <i data-lucide="eye"></i>
              Ver
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  refreshIcons();
}

function verDetalle(id) {
  const cliente = clientes.find((c) => Number(c.id) === Number(id));
  if (!cliente) return;
  const documento = String(cliente.documento || '').trim();
  const tipoDoc = documento.length === 11 ? 'RUC' : documento.length === 8 ? 'DNI' : 'Documento';

  document.getElementById('customerDetailContent').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item detail-item-full">
        <span>Nombre / Razón social</span>
        <strong>${escapeHtml(cliente.nombre || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>${tipoDoc}</span>
        <strong>${escapeHtml(documento || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>Teléfono</span>
        <strong>${escapeHtml(cliente.telefono || '—')}</strong>
      </div>
      <div class="detail-item detail-item-full">
        <span>Correo electrónico</span>
        <strong>${escapeHtml(cliente.email || '—')}</strong>
      </div>
    </div>
  `;
  openModal('customerDetailModal');
}

function bindEvents() {
  document.getElementById('customerSearch')?.addEventListener('input', render);
  document.getElementById('refreshCustomersBtn')?.addEventListener('click', () => {
    cargarClientes().catch((err) => showToast(err.message || 'No se pudieron actualizar los clientes', 'error'));
  });
  document.getElementById('customersTableBody')?.addEventListener('click', (event) => {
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
    showToast(err.message || 'Error al cargar clientes', 'error');
  });
});
