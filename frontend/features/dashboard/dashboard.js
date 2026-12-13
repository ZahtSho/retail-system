import { api, urlImagen, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate } from '../../shared/js/helpers.js';

async function load() {
  await requireSession();
  const [resumen, vencimientos, productos] = await Promise.all([
    api.get('/reports/summary'),
    api.get('/products/expiring'),
    api.get('/products'),
  ]);
  render(resumen.data);
  renderStockBajo(productos.data);
  renderAlertas(vencimientos.data);
}

function render(data) {
  const totalProducts = document.getElementById('totalProducts');
  const totalStock = document.getElementById('totalStock');
  const inventoryValue = document.getElementById('inventoryValue');
  if (totalProducts) totalProducts.textContent = data.total_productos ?? 0;
  if (totalStock) totalStock.textContent = data.total_stock ?? 0;
  if (inventoryValue) inventoryValue.textContent = formatCurrency(data.valor_inventario);
}

function renderStockBajo(items) {
  const tbody = document.getElementById('lowStockTableBody');
  const etiqueta = document.getElementById('lowStockSummary');
  if (!tbody) return;

  const bajos = (items || [])
    .filter((p) => Number(p.stock) <= Number(p.stock_minimo))
    .sort((a, b) => Number(a.stock) - Number(b.stock));

  if (etiqueta) {
    etiqueta.textContent = bajos.length
      ? `${bajos.length} artículo${bajos.length === 1 ? '' : 's'} por reponer`
      : 'Sin productos por reponer';
    etiqueta.className = `badge ${bajos.length ? 'badge-warning' : 'badge-info'}`;
  }

  if (!bajos.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No hay productos con stock bajo.</td></tr>';
    return;
  }

  tbody.innerHTML = bajos.map((p) => {
    const src = urlImagen(p.imagen);
    const img = src
      ? `<img class="table-thumb" src="${src}" alt="${escapeHtml(p.nombre)}">`
      : '<span class="table-thumb" aria-hidden="true">—</span>';
    return `<tr>
      <td>
        <div class="product-cell">
          ${img}
          <div class="product-cell-text">
            <strong>${escapeHtml(p.nombre)}</strong>
            <span>${escapeHtml(p.codigo_barra || '')}</span>
          </div>
        </div>
      </td>
      <td><span class="category-pill">${escapeHtml(p.categoria || 'Sin categoría')}</span></td>
      <td>${escapeHtml(p.pasillo || '—')}</td>
      <td><span class="stock-pill is-low">${p.stock} uds.</span></td>
      <td>${p.stock_minimo} uds.</td>
    </tr>`;
  }).join('');
}

function renderAlertas(data) {
  const contenedor = document.getElementById('expiryAlerts');
  if (!contenedor) return;

  const resumen = data?.resumen || {};
  const productos = data?.productos || [];
  const etiqueta = document.getElementById('expirySummary');

  if (etiqueta) {
    etiqueta.textContent = productos.length
      ? `${resumen.vencidos || 0} vencidos · ${resumen.criticos || 0} críticos · ${resumen.proximos || 0} próximos`
      : 'Sin alertas';
    etiqueta.className = 'badge ' + (resumen.vencidos
      ? 'badge-danger'
      : productos.length ? 'badge-warning' : 'badge-info');
  }

  if (!productos.length) {
    contenedor.innerHTML = '<p class="empty-cell">No hay productos próximos a vencer.</p>';
    return;
  }

  contenedor.innerHTML = `
    <div class="table-scroll">
      <table>
        <thead>
          <tr><th>Producto</th><th>Vence</th><th>Estado</th><th>Descuento</th><th>Precio final</th></tr>
        </thead>
        <tbody>
          ${productos.map((p) => `
            <tr>
              <td><strong>${escapeHtml(p.nombre)}</strong></td>
              <td>${formatDate(p.fecha_vencimiento)}</td>
              <td>${badgeEstado(p.nivel_vencimiento, p.dias_restantes)}</td>
              <td>${Number(p.descuento_porcentaje) > 0 ? `−${p.descuento_porcentaje}%` : '—'}</td>
              <td>${Number(p.descuento_porcentaje) > 0
                ? `<strong>${formatCurrency(p.precio_con_descuento)}</strong> <s>${formatCurrency(p.precio)}</s>`
                : formatCurrency(p.precio)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function badgeEstado(nivel, dias) {
  if (nivel === 'vencido') {
    return `<span class="badge badge-danger">Vencido (${Math.abs(dias)} d)</span>`;
  }
  if (nivel === 'vence_hoy') {
    return '<span class="badge badge-danger">Vence hoy</span>';
  }
  if (nivel === 'critico') {
    return `<span class="badge badge-warning">Crítico (${dias} d)</span>`;
  }
  return `<span class="badge badge-info">Próximo (${dias} d)</span>`;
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
    showToast(err.message || 'Error al cargar el panel', 'error');
  });
});
