import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate } from '../../shared/js/helpers.js';
import { openModal } from '../../shared/js/modal.js';

let facturas = [];

async function load() {
  await requireSession();
  bindEvents();
  await cargarFacturas();
}

async function cargarFacturas() {
  const boton = document.getElementById('refreshInvoicesBtn');
  if (boton) boton.disabled = true;
  try {
    const { data } = await api.get('/invoices');
    facturas = data || [];
    render();
  } finally {
    if (boton) boton.disabled = false;
  }
}

function render() {
  const tbody = document.getElementById('invoicesTableBody');
  if (!tbody) return;

  const query = (document.getElementById('invoiceSearch')?.value || '').trim().toLowerCase();
  const filtradas = !query ? facturas : facturas.filter((f) => {
    const texto = [f.tipo, f.numero, f.razon_social, f.ruc, f.estado, f.email_cliente].join(' ').toLowerCase();
    return texto.includes(query);
  });

  const contador = document.getElementById('invoicesCount');
  if (contador) {
    contador.textContent = `Mostrando ${filtradas.length} de ${facturas.length} comprobantes registrados`;
  }

  if (!filtradas.length) {
    const mensaje = facturas.length ? 'No se encontraron comprobantes con ese criterio' : 'No hay comprobantes registrados';
    tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">${mensaje}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtradas.map((f) => `
    <tr>
      <td><span class="badge badge-info">${escapeHtml(capitalizar(f.tipo || '—'))}</span></td>
      <td><span class="invoice-number">${escapeHtml(f.numero || '—')}</span></td>
      <td class="muted-cell">${formatDate(f.fecha)}</td>
      <td>
        <div class="contact-cell">
          <strong>${escapeHtml(f.razon_social || '—')}</strong>
          <span>${escapeHtml(f.ruc || 'Sin RUC')}</span>
        </div>
      </td>
      <td><strong>${formatCurrency(f.monto)}</strong></td>
      <td><span class="badge ${claseEstado(f.estado)}">${escapeHtml(f.estado || '—')}</span></td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn-secondary btn-detalle" data-id="${f.id}">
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
  const factura = facturas.find((f) => Number(f.id) === Number(id));
  if (!factura) return;

  document.getElementById('invoiceDetailContent').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item">
        <span>Tipo</span>
        <strong>${escapeHtml(capitalizar(factura.tipo || '—'))}</strong>
      </div>
      <div class="detail-item">
        <span>Número</span>
        <strong>${escapeHtml(factura.numero || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>Fecha</span>
        <strong>${formatDate(factura.fecha)}</strong>
      </div>
      <div class="detail-item">
        <span>Estado</span>
        <strong>${escapeHtml(factura.estado || '—')}</strong>
      </div>
      <div class="detail-item detail-item-full">
        <span>Cliente / Razón social</span>
        <strong>${escapeHtml(factura.razon_social || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>RUC</span>
        <strong>${escapeHtml(factura.ruc || '—')}</strong>
      </div>
      <div class="detail-item">
        <span>Venta asociada</span>
        <strong>${factura.venta_id ? `#${factura.venta_id}` : '—'}</strong>
      </div>
      <div class="detail-item detail-item-full">
        <span>Correo electrónico</span>
        <strong>${escapeHtml(factura.email_cliente || '—')}</strong>
      </div>
      <div class="detail-item detail-item-full">
        <span>Descripción</span>
        <strong>${escapeHtml(factura.descripcion_servicio || '—')}</strong>
      </div>
    </div>
    <div class="detail-total">
      <span>Monto total</span>
      <strong>${formatCurrency(factura.monto)}</strong>
    </div>
  `;
  openModal('invoiceDetailModal');
}

function claseEstado(estado) {
  const valor = String(estado || '').toLowerCase();
  if (valor.includes('anul') || valor.includes('rechaz')) return 'badge-danger';
  if (valor.includes('pend')) return 'badge-warning';
  return 'badge-info';
}

function capitalizar(texto) {
  const valor = String(texto || '');
  return valor ? valor.charAt(0).toUpperCase() + valor.slice(1) : '';
}

function bindEvents() {
  document.getElementById('invoiceSearch')?.addEventListener('input', render);
  document.getElementById('refreshInvoicesBtn')?.addEventListener('click', () => {
    cargarFacturas().catch((err) => showToast(err.message || 'No se pudieron actualizar los comprobantes', 'error'));
  });
  document.getElementById('invoicesTableBody')?.addEventListener('click', (event) => {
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
    showToast(err.message || 'Error al cargar facturas', 'error');
  });
});
