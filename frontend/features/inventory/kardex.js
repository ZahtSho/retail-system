import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatDate, filaVacia } from '../../shared/js/helpers.js';

function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function cargarProductos() {
  const { data } = await api.get('/products');
  const select = document.getElementById('kardexProducto');
  if (!select) return;
  select.innerHTML = '<option value="">Todos</option>' +
    (data || []).map((p) => `<option value="${p.id}">${escapeHtml(p.nombre)}</option>`).join('');
}

function parametros() {
  const form = document.getElementById('kardexFiltros');
  const params = new URLSearchParams();
  new FormData(form).forEach((valor, clave) => {
    if (String(valor).trim() !== '') params.set(clave, String(valor));
  });
  return params.toString();
}

function render(items) {
  const tbody = document.getElementById('kardexTableBody');
  if (!tbody) return;
  if (!items.length) {
    tbody.innerHTML = filaVacia(9, 'No hay movimientos con esos filtros');
    return;
  }
  tbody.innerHTML = items.map((m) => {
    const cantidad = Number(m.cantidad);
    const color = cantidad < 0 ? '#dc2626' : '#16a34a';
    return `
      <tr>
        <td>${formatDate(m.fecha)}</td>
        <td>${escapeHtml(m.producto)}</td>
        <td>${escapeHtml(m.tipo)}</td>
        <td style="color:${color}; font-weight:600;">${cantidad > 0 ? '+' : ''}${cantidad}</td>
        <td>${m.stock_anterior}</td>
        <td>${m.stock_nuevo}</td>
        <td>${escapeHtml(m.origen)}${m.referencia_id ? ' #' + m.referencia_id : ''}</td>
        <td>${escapeHtml(m.usuario)}</td>
        <td>${escapeHtml(m.motivo || '')}</td>
      </tr>`;
  }).join('');
}

async function cargarMovimientos() {
  const query = parametros();
  const { data } = await api.get(`/inventory/movements${query ? '?' + query : ''}`);
  render(data || []);
}

function mostrarError(err) {
  if (err instanceof ApiError && err.statusCode === 401) return;
  if (err instanceof ApiError && err.statusCode === 403) {
    showToast('Tu rol no tiene acceso al Kardex', 'error');
    return;
  }
  showToast(err.message || 'Error al cargar el Kardex', 'error');
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await requireSession();
    await cargarProductos();
    document.getElementById('kardexFiltros').addEventListener('submit', (event) => {
      event.preventDefault();
      cargarMovimientos().catch(mostrarError);
    });
    await cargarMovimientos();
  } catch (err) {
    mostrarError(err);
  }
});
