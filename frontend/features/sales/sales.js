import { api, ApiError, urlImagen } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, debounce } from '../../shared/js/helpers.js';
import { openModal, closeModal } from '../../shared/js/modal.js';

let productos = [];
let carrito = [];

async function load() {
  await requireSession();
  bindEvents();
  await cargarProductos();
}

async function cargarProductos(search = '') {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const { data } = await api.get(`/products${query}`);
  productos = data || [];
  renderProductos();
}

function renderProductos() {
  const lista = document.getElementById('productsList');
  const contador = document.getElementById('productsCount');
  if (!lista) return;

  if (contador) {
    contador.textContent = `${productos.length} ${productos.length === 1 ? 'artículo' : 'artículos'}`;
  }

  if (!productos.length) {
    lista.innerHTML = `
      <div class="pos-empty">
        <i data-lucide="package-search"></i>
        <strong>No hay productos disponibles</strong>
        <span>Prueba con otro nombre o código de barras.</span>
      </div>`;
    refreshIcons();
    return;
  }

  lista.innerHTML = productos.map((p) => {
    const pct = Number(p.descuento_porcentaje) || 0;
    const stock = Number(p.stock) || 0;
    const stockMinimo = Number(p.stock_minimo) || 0;
    const precioHtml = pct > 0
      ? `<span class="pos-item-price">${formatCurrency(p.precio_con_descuento)}</span>
         <span class="pos-item-old-price">${formatCurrency(p.precio)}</span>`
      : `<span class="pos-item-price">${formatCurrency(p.precio)}</span>`;
    const vencidoHtml = p.nivel_vencimiento === 'vencido'
      ? '<span class="badge badge-danger">Vencido</span>' : '';
    const stockHtml = stock <= stockMinimo
      ? `<span class="stock-pill is-low">Stock ${stock}</span>`
      : `<span class="stock-pill">Stock ${stock}</span>`;
    const imageUrl = urlImagen(p.imagen);
    const thumb = imageUrl
      ? `<img class="pos-thumb" src="${escapeHtml(imageUrl)}" alt="" loading="lazy">`
      : `<span class="pos-thumb pos-thumb-placeholder"><i data-lucide="package"></i></span>`;

    return `
      <div class="pos-item">
        <div class="pos-item-main">
          ${thumb}
          <div class="pos-item-info">
            <div class="pos-item-name">
              <strong>${escapeHtml(p.nombre)}</strong>
              ${vencidoHtml}
            </div>
            <div class="pos-item-meta">
              <span class="pos-code">${escapeHtml(p.codigo_barra || 'Sin código')}</span>
              ${stockHtml}
              ${pct > 0 ? `<span class="badge badge-warning">−${pct}%</span>` : ''}
            </div>
          </div>
        </div>
        <div class="pos-item-side">
          <div class="pos-item-prices">${precioHtml}</div>
          <button type="button" class="btn-primary btn-agregar" data-id="${p.id}" ${stock <= 0 ? 'disabled' : ''}>
            <i data-lucide="plus"></i>
            ${stock <= 0 ? 'Agotado' : 'Agregar'}
          </button>
        </div>
      </div>`;
  }).join('');

  refreshIcons();
}

function renderCarrito() {
  const tbody = document.getElementById('cartTable');
  const totalEl = document.getElementById('cartTotal');
  const countEl = document.getElementById('cartCount');
  if (!tbody) return;

  const total = calcularTotal();
  const cantidadTotal = carrito.reduce((acc, item) => acc + item.cantidad, 0);

  if (countEl) {
    countEl.textContent = `${cantidadTotal} ${cantidadTotal === 1 ? 'ítem' : 'ítems'}`;
  }

  if (!carrito.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">El carrito está vacío</td></tr>';
    if (totalEl) totalEl.textContent = '0.00';
    return;
  }

  tbody.innerHTML = carrito.map((item) => `
    <tr data-id="${item.producto_id}">
      <td>
        <div class="cart-product">
          <strong>${escapeHtml(item.nombre)}</strong>
          <span>${formatCurrency(item.precio)} c/u</span>
        </div>
      </td>
      <td>
        <input type="number" min="1" max="${item.stock}" value="${item.cantidad}" class="cart-qty cantidad-item" aria-label="Cantidad de ${escapeHtml(item.nombre)}">
      </td>
      <td>
        ${Number(item.descuento) > 0
          ? `<div class="cart-price"><strong>${formatCurrency(item.precio)}</strong><span>${formatCurrency(item.precio_base)} −${item.descuento}%</span></div>`
          : `<span class="cart-price-simple">${formatCurrency(item.precio)}</span>`}
      </td>
      <td><strong class="cart-line-total">${formatCurrency(item.precio * item.cantidad)}</strong></td>
      <td>
        <button type="button" class="btn-danger btn-quitar cart-remove" aria-label="Quitar ${escapeHtml(item.nombre)}">
          <i data-lucide="trash-2"></i>
        </button>
      </td>
    </tr>
  `).join('');

  if (totalEl) totalEl.textContent = total.toFixed(2);
  refreshIcons();
}

function calcularTotal() {
  return carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
}

function renderResumenPago() {
  const summary = document.getElementById('paymentSummary');
  const totalEl = document.getElementById('paymentTotal');
  if (!summary) return;

  summary.innerHTML = carrito.map((item) => `
    <div class="payment-summary-row">
      <span>${item.cantidad} × ${escapeHtml(item.nombre)}</span>
      <strong>${formatCurrency(item.precio * item.cantidad)}</strong>
    </div>
  `).join('');

  if (totalEl) totalEl.textContent = formatCurrency(calcularTotal());
}

function agregarAlCarrito(id) {
  const producto = productos.find((p) => Number(p.id) === Number(id));
  if (!producto) return;
  if (Number(producto.stock) <= 0) {
    showToast('Sin stock disponible', 'error');
    return;
  }
  const existente = carrito.find((item) => Number(item.producto_id) === Number(id));
  if (existente) {
    if (existente.cantidad + 1 > Number(producto.stock)) {
      showToast('No hay más stock para este producto', 'error');
      return;
    }
    existente.cantidad += 1;
  } else {
    const descuento = Number(producto.descuento_porcentaje) || 0;
    carrito.push({
      producto_id: Number(producto.id),
      nombre: producto.nombre,
      precio: descuento > 0 ? Number(producto.precio_con_descuento) : Number(producto.precio),
      precio_base: Number(producto.precio),
      descuento,
      stock: Number(producto.stock),
      cantidad: 1,
    });
  }
  renderCarrito();
}

function bindEvents() {
  document.getElementById('productsList')?.addEventListener('click', (event) => {
    const btn = event.target.closest('.btn-agregar');
    if (btn) agregarAlCarrito(btn.dataset.id);
  });

  document.getElementById('cartTable')?.addEventListener('click', (event) => {
    const btn = event.target.closest('.btn-quitar');
    if (!btn) return;
    const id = Number(btn.closest('tr').dataset.id);
    carrito = carrito.filter((item) => item.producto_id !== id);
    renderCarrito();
  });

  document.getElementById('cartTable')?.addEventListener('change', (event) => {
    if (!event.target.classList.contains('cantidad-item')) return;
    const id = Number(event.target.closest('tr').dataset.id);
    const item = carrito.find((c) => c.producto_id === id);
    if (!item) return;
    let cantidad = Number(event.target.value);
    if (cantidad < 1) cantidad = 1;
    if (cantidad > item.stock) {
      cantidad = item.stock;
      showToast('La cantidad supera el stock', 'error');
    }
    item.cantidad = cantidad;
    renderCarrito();
  });

  document.getElementById('searchProduct')?.addEventListener('input', debounce((event) => {
    cargarProductos(event.target.value.trim()).catch((err) => showToast(err.message, 'error'));
  }, 300));

  document.getElementById('scanBarcodeBtn')?.addEventListener('click', () => {
    const input = document.getElementById('searchProduct');
    input?.focus();
    showToast('Escribe o escanea el código de barras en el buscador');
  });

  document.getElementById('checkoutBtn')?.addEventListener('click', () => {
    if (!carrito.length) {
      showToast('El carrito está vacío', 'error');
      return;
    }
    renderResumenPago();
    openModal('paymentModal');
  });

  document.getElementById('confirmPaymentBtn')?.addEventListener('click', confirmarPago);
}

async function confirmarPago() {
  const metodo = document.getElementById('paymentMethod')?.value || 'Efectivo';
  const boton = document.getElementById('confirmPaymentBtn');
  if (boton) boton.disabled = true;
  try {
    const { data } = await api.post('/sales/checkout', {
      items: carrito.map((item) => ({
        producto_id: item.producto_id,
        cantidad: item.cantidad,
      })),
      metodo_pago: metodo,
    });
    const numero = data?.factura?.numero ? ` Factura ${data.factura.numero}.` : '';
    showToast(`Venta registrada.${numero}`);
    carrito = [];
    renderCarrito();
    closeModal('paymentModal');
    await cargarProductos(document.getElementById('searchProduct')?.value.trim() || '');
  } catch (err) {
    showToast(err.message || 'No se pudo registrar la venta', 'error');
  } finally {
    if (boton) boton.disabled = false;
  }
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
    showToast(err.message || 'Error al cargar ventas', 'error');
  });
});
