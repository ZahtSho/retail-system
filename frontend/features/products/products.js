import { api, urlImagen, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate, filaVacia, debounce } from '../../shared/js/helpers.js';
import { openModal, closeModal } from '../../shared/js/modal.js';

let categorias = [];
let proveedores = [];
let productoEditando = null;

async function load() {
  await requireSession();
  await cargarCatalogos();
  bindEvents();
  await cargarProductos();
}

async function cargarCatalogos() {
  const [cat, prov] = await Promise.all([
    api.get('/categories'),
    api.get('/suppliers'),
  ]);
  categorias = cat.data || [];
  proveedores = prov.data || [];
  llenarSelect('categoria_id', categorias);
  llenarSelect('proveedor_id', proveedores);
}

function llenarSelect(name, items) {
  const select = document.querySelector(`#addProductForm [name="${name}"]`);
  if (!select) return;
  select.innerHTML = '<option value="">Seleccione...</option>' +
    items.map((item) => `<option value="${item.id}">${item.nombre}</option>`).join('');
}

async function cargarProductos(search = '') {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const { data } = await api.get(`/products${query}`);
  render(data || []);
}

function render(items) {
  const tbody = document.getElementById('productsTableBody');
  const contador = document.getElementById('productsCount');
  if (!tbody) return;

  if (contador) {
    contador.textContent = `Mostrando ${items.length} producto${items.length === 1 ? '' : 's'}`;
  }

  if (!items.length) {
    tbody.innerHTML = filaVacia(8, 'No hay productos para mostrar');
    return;
  }

  tbody.innerHTML = items.map((p) => {
    const src = urlImagen(p.imagen);
    const img = src
      ? `<img class="table-thumb" src="${src}" alt="${escapeHtml(p.nombre)}">`
      : '<span class="table-thumb" aria-hidden="true">—</span>';
    const bajo = Number(p.stock) <= Number(p.stock_minimo);
    const pct = Number(p.descuento_porcentaje) || 0;
    const nivel = p.nivel_vencimiento;
    const claseVencimiento = (nivel === 'vencido' || nivel === 'vence_hoy')
      ? 'expiry-text is-danger'
      : nivel === 'critico' ? 'expiry-text is-warning'
      : nivel === 'proximo' ? 'expiry-text is-warning' : 'expiry-text';
    const precioHtml = pct > 0
      ? `<div><strong>${formatCurrency(p.precio_con_descuento)}</strong></div>
         <div class="price-old"><s>${formatCurrency(p.precio)}</s> −${pct}%</div>`
      : `<strong>${formatCurrency(p.precio)}</strong>`;
    const vencimientoHtml = `<span class="${claseVencimiento}">${formatDate(p.fecha_vencimiento)}</span>
      ${pct > 0 ? `<span class="badge badge-warning">−${pct}%</span>` : ''}`;
    return `<tr data-id="${p.id}">
      <td>${img}</td>
      <td><div class="product-cell-text"><strong>${escapeHtml(p.nombre)}</strong></div></td>
      <td>${escapeHtml(p.codigo_barra)}</td>
      <td><span class="category-pill">${escapeHtml(p.categoria || 'Sin categoría')}</span></td>
      <td><span class="stock-pill${bajo ? ' is-low' : ''}">${p.stock}</span></td>
      <td>${precioHtml}</td>
      <td>${vencimientoHtml}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn-secondary btn-kardex">Kardex</button>
          <button type="button" class="btn-secondary btn-editar">Editar</button>
          <button type="button" class="btn-danger btn-eliminar">Eliminar</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function bindEvents() {
  document.getElementById('addProductBtn')?.addEventListener('click', () => abrirFormulario());
  document.getElementById('openKardexBtn')?.addEventListener('click', () => abrirKardex());

  const search = document.getElementById('searchProduct');
  search?.addEventListener('input', debounce((event) => {
    cargarProductos(event.target.value.trim()).catch((err) => showToast(err.message, 'error'));
  }, 300));

  document.getElementById('productsTableBody')?.addEventListener('click', async (event) => {
    const fila = event.target.closest('tr[data-id]');
    if (!fila) return;
    const id = Number(fila.dataset.id);
    if (event.target.classList.contains('btn-editar')) {
      await abrirEdicion(id);
    } else if (event.target.classList.contains('btn-kardex')) {
      await abrirKardex(id);
    } else if (event.target.classList.contains('btn-eliminar')) {
      await eliminarProducto(id);
    }
  });

  document.getElementById('addProductForm')?.addEventListener('submit', guardarProducto);
}

function abrirFormulario(producto = null) {
  productoEditando = producto;
  const form = document.getElementById('addProductForm');
  form?.reset();
  const titulo = document.querySelector('#addProductModal .modal-title');
  if (titulo) titulo.textContent = producto ? 'Editar Producto' : 'Agregar Nuevo Producto';
  if (producto && form) {
    form.nombre.value = producto.nombre || '';
    form.codigo_barra.value = producto.codigo_barra || '';
    form.descripcion.value = producto.descripcion || '';
    form.categoria_id.value = producto.categoria_id || '';
    form.marca.value = producto.marca || '';
    form.proveedor_id.value = producto.proveedor_id || '';
    form.pasillo.value = producto.pasillo || '';
    form.stock.value = producto.stock ?? 0;
    form.stock_minimo.value = producto.stock_minimo ?? 5;
    form.precio.value = producto.precio ?? 0;
    form.fecha_vencimiento.value = producto.fecha_vencimiento
      ? String(producto.fecha_vencimiento).slice(0, 10) : '';
  }
  openModal('addProductModal');
}

async function abrirEdicion(id) {
  try {
    const { data } = await api.get(`/products/${id}`);
    abrirFormulario(data);
  } catch (err) {
    showToast(err.message || 'No se pudo cargar el producto', 'error');
  }
}

async function guardarProducto(event) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const boton = form.querySelector('button[type="submit"]');
  boton.disabled = true;
  try {
    if (productoEditando) {
      await api.post(`/products/${productoEditando.id}`, formData);
      showToast('Producto actualizado');
    } else {
      await api.post('/products', formData);
      showToast('Producto creado');
    }
    closeModal('addProductModal');
    form.reset();
    productoEditando = null;
    await cargarProductos(document.getElementById('searchProduct')?.value.trim() || '');
  } catch (err) {
    showToast(err.message || 'No se pudo guardar el producto', 'error');
  } finally {
    boton.disabled = false;
  }
}

async function eliminarProducto(id) {
  if (!confirm('¿Eliminar este producto?')) return;
  try {
    await api.del(`/products/${id}`);
    showToast('Producto eliminado');
    await cargarProductos(document.getElementById('searchProduct')?.value.trim() || '');
  } catch (err) {
    showToast(err.message || 'No se pudo eliminar', 'error');
  }
}

async function abrirKardex(productoId = null) {
  const titulo = document.getElementById('kardexTitle');
  const contenido = document.getElementById('kardexContent');
  if (!contenido) return;

  if (titulo) {
    titulo.textContent = productoId ? `Kardex del producto #${productoId}` : 'Kardex de inventario';
  }
  contenido.innerHTML = '<p style="color:#94a3b8;">Cargando movimientos...</p>';
  openModal('kardexModal');

  try {
    const url = productoId
      ? `/inventory/movements?producto_id=${encodeURIComponent(productoId)}`
      : '/inventory/movements';
    const peticiones = [api.get(url)];
    if (productoId) peticiones.push(api.get(`/products/${productoId}`));
    const [movimientos, producto] = await Promise.all(peticiones);

    if (producto?.data && titulo) {
      titulo.textContent = `Kardex: ${producto.data.nombre}`;
    }

    const items = movimientos.data || [];
    if (!items.length) {
      contenido.innerHTML = '<p style="color:#94a3b8;">No hay movimientos de inventario registrados.</p>';
      return;
    }

    contenido.innerHTML = `
      <table>
        <thead>
          <tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th>Origen</th><th>Cantidad</th><th>Stock</th><th>Motivo</th></tr>
        </thead>
        <tbody>
          ${items.map((m) => `
            <tr>
              <td>${formatDate(m.fecha)}</td>
              <td>${escapeHtml(m.producto || '')}</td>
              <td><span class="badge ${m.tipo === 'entrada' ? 'badge-info' : m.tipo === 'salida' ? 'badge-danger' : 'badge-warning'}">${escapeHtml(m.tipo)}</span></td>
              <td>${escapeHtml(m.origen)}</td>
              <td>${Number(m.cantidad) > 0 ? '+' : ''}${m.cantidad}</td>
              <td>${m.stock_anterior} &rarr; ${m.stock_nuevo}</td>
              <td>${escapeHtml(m.motivo || '—')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    contenido.innerHTML = `<p style="color:#dc2626;">${escapeHtml(err.message || 'No se pudo cargar el Kardex')}</p>`;
  }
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
    showToast(err.message || 'Error al cargar productos', 'error');
  });
});
