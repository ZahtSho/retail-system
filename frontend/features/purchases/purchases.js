import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate } from '../../shared/js/helpers.js';
import { openModal, closeModal } from '../../shared/js/modal.js';

let proveedores = [];
let productos = [];
let compras = [];

async function load() {
  await requireSession();
  await cargarCatalogos();
  bindEvents();
  agregarFilaProducto();
  await cargarCompras();
}

async function cargarCatalogos() {
  const [prov, prod] = await Promise.all([
    api.get('/suppliers'),
    api.get('/products'),
  ]);
  proveedores = prov.data || [];
  productos = prod.data || [];

  const select = document.querySelector('#purchaseForm [name="proveedor_id"]');
  if (select) {
    select.innerHTML = '<option value="">Seleccione un proveedor...</option>' +
      proveedores.map((p) => `<option value="${p.id}">${escapeHtml(p.nombre)}</option>`).join('');
  }
}

async function cargarCompras() {
  const { data } = await api.get('/purchases');
  compras = data || [];
  renderCompras();
}

function renderCompras() {
  const tbody = document.getElementById('purchasesTableBody');
  if (!tbody) return;

  const query = (document.getElementById('purchaseSearch')?.value || '').trim().toLowerCase();
  const filtradas = !query ? compras : compras.filter((c) => {
    const texto = [
      c.proveedor,
      c.usuario,
      c.fecha,
      formatDate(c.fecha),
      c.total,
    ].join(' ').toLowerCase();
    return texto.includes(query);
  });

  const contador = document.getElementById('purchasesCount');
  if (contador) {
    contador.textContent = `Mostrando ${filtradas.length} de ${compras.length} compras registradas`;
  }

  if (!filtradas.length) {
    const mensaje = compras.length ? 'No se encontraron compras con ese criterio' : 'No hay compras registradas';
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">${mensaje}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtradas.map((c) => {
    const totalItems = Number(c.total_items) || 0;
    return `
      <tr>
        <td class="muted-cell">${formatDate(c.fecha)}</td>
        <td><strong>${escapeHtml(c.proveedor || '—')}</strong></td>
        <td>${escapeHtml(c.usuario || '—')}</td>
        <td>${totalItems} ${totalItems === 1 ? 'producto' : 'productos'}</td>
        <td><strong>${formatCurrency(c.total)}</strong></td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn-secondary btn-detalle" data-id="${c.id}">
              <i data-lucide="eye"></i>
              Ver detalle
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  refreshIcons();
}

function agregarFilaProducto() {
  const contenedor = document.getElementById('purchaseItems');
  if (!contenedor) return;

  const fila = document.createElement('div');
  fila.className = 'purchase-item';
  fila.innerHTML = `
    <label class="purchase-line-field purchase-line-product">
      <span>Producto</span>
      <select class="item-producto" required>
        <option value="">Selecciona un producto...</option>
        ${productos.map((p) => `<option value="${p.id}" data-precio="${p.precio}" data-stock="${p.stock}">${escapeHtml(p.nombre)}</option>`).join('')}
      </select>
      <small class="purchase-line-stock">Stock actual: —</small>
    </label>
    <label class="purchase-line-field">
      <span>Cantidad</span>
      <input type="number" class="item-cantidad" min="1" step="1" value="1" required>
    </label>
    <label class="purchase-line-field">
      <span>Costo unit.</span>
      <input type="number" class="item-precio" min="0" step="0.01" value="0.00" required>
    </label>
    <div class="purchase-line-subtotal">
      <span>Subtotal</span>
      <strong class="item-subtotal">S/ 0.00</strong>
    </div>
    <button type="button" class="btn-danger btn-quitar-fila purchase-line-remove" title="Quitar producto" aria-label="Quitar producto">
      <i data-lucide="trash-2"></i>
    </button>
  `;
  contenedor.appendChild(fila);

  const select = fila.querySelector('.item-producto');
  select.addEventListener('change', () => {
    const opcion = select.selectedOptions[0];
    const precio = opcion?.dataset.precio;
    const stock = opcion?.dataset.stock;
    if (precio !== undefined) {
      fila.querySelector('.item-precio').value = Number(precio).toFixed(2);
    }
    const stockEl = fila.querySelector('.purchase-line-stock');
    if (stockEl) {
      stockEl.textContent = stock !== undefined && select.value
        ? `Stock actual: ${stock}`
        : 'Stock actual: —';
    }
    recalcularTotal();
  });

  fila.querySelector('.item-cantidad').addEventListener('input', recalcularTotal);
  fila.querySelector('.item-precio').addEventListener('input', recalcularTotal);
  fila.querySelector('.btn-quitar-fila').addEventListener('click', () => {
    const filas = contenedor.querySelectorAll('.purchase-item');
    if (filas.length <= 1) {
      showToast('La compra debe tener al menos un producto', 'error');
      return;
    }
    fila.remove();
    recalcularTotal();
  });

  refreshIcons();
  recalcularTotal();
}

function recalcularTotal() {
  let total = 0;
  document.querySelectorAll('#purchaseItems .purchase-item').forEach((fila) => {
    const cantidad = Number(fila.querySelector('.item-cantidad').value) || 0;
    const precio = Number(fila.querySelector('.item-precio').value) || 0;
    const subtotal = cantidad * precio;
    total += subtotal;
    const celda = fila.querySelector('.item-subtotal');
    if (celda) celda.textContent = formatCurrency(subtotal);
  });
  const totalEl = document.getElementById('purchaseTotal');
  if (totalEl) totalEl.textContent = formatCurrency(total);
}

async function guardarCompra(event) {
  event.preventDefault();
  const form = event.target;
  const boton = form.querySelector('button[type="submit"]');
  const proveedorId = Number(form.proveedor_id.value);

  const items = Array.from(document.querySelectorAll('#purchaseItems .purchase-item')).map((fila) => ({
    producto_id: Number(fila.querySelector('.item-producto').value),
    cantidad: Number(fila.querySelector('.item-cantidad').value),
    precio_unitario: Number(fila.querySelector('.item-precio').value),
  }));

  if (!proveedorId) {
    showToast('Seleccione un proveedor', 'error');
    return;
  }
  if (!items.length || items.some((i) => !i.producto_id || i.cantidad <= 0)) {
    showToast('Complete todos los productos de la compra', 'error');
    return;
  }

  boton.disabled = true;
  try {
    await api.post('/purchases', {
      proveedor_id: proveedorId,
      comprobante: form.comprobante.value.trim(),
      items,
    });
    showToast('Compra registrada y stock actualizado');
    closeModal('addPurchaseModal');
    form.reset();
    document.getElementById('purchaseItems').innerHTML = '';
    agregarFilaProducto();
    await cargarCompras();
  } catch (err) {
    showToast(err.message || 'No se pudo registrar la compra', 'error');
  } finally {
    boton.disabled = false;
  }
}

async function verDetalle(id) {
  try {
    const { data } = await api.get(`/purchases/${id}`);
    const items = data.items || [];
    const filas = items.map((item) => `
      <tr>
        <td>
          <div class="product-cell-text">
            <strong>${escapeHtml(item.producto || '')}</strong>
            <span>${escapeHtml(item.codigo_barra || 'Sin código')}</span>
          </div>
        </td>
        <td>${item.cantidad}</td>
        <td>${formatCurrency(item.precio_unitario)}</td>
        <td><strong>${formatCurrency(item.subtotal)}</strong></td>
      </tr>
    `).join('');

    document.getElementById('purchaseDetailContent').innerHTML = `
      <div class="detail-grid">
        <div class="detail-item">
          <span>Compra</span>
          <strong>#${data.id}</strong>
        </div>
        <div class="detail-item">
          <span>Proveedor</span>
          <strong>${escapeHtml(data.proveedor || '—')}</strong>
        </div>
        <div class="detail-item">
          <span>Fecha</span>
          <strong>${formatDate(data.fecha)}</strong>
        </div>
        <div class="detail-item">
          <span>Registrado por</span>
          <strong>${escapeHtml(data.usuario || '—')}</strong>
        </div>
      </div>
      <div class="detail-table-wrap">
        <table>
          <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
          <tbody>${filas || '<tr><td colspan="4" class="empty-cell">Sin productos</td></tr>'}</tbody>
        </table>
      </div>
      <div class="detail-total">
        <span>Total de la compra</span>
        <strong>${formatCurrency(data.total)}</strong>
      </div>
    `;
    openModal('purchaseDetailModal');
  } catch (err) {
    showToast(err.message || 'No se pudo cargar el detalle', 'error');
  }
}

function bindEvents() {
  document.getElementById('addPurchaseBtn')?.addEventListener('click', () => openModal('addPurchaseModal'));
  document.getElementById('addItemBtn')?.addEventListener('click', agregarFilaProducto);
  document.getElementById('purchaseForm')?.addEventListener('submit', guardarCompra);
  document.getElementById('purchaseSearch')?.addEventListener('input', renderCompras);
  document.getElementById('purchasesTableBody')?.addEventListener('click', (event) => {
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
    showToast(err.message || 'Error al cargar compras', 'error');
  });
});
