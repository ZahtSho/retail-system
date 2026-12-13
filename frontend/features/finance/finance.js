import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate } from '../../shared/js/helpers.js';
import { openModal, closeModal } from '../../shared/js/modal.js';

let ingresos = [];
let egresos = [];

async function load() {
  await requireSession();
  bindEvents();
  await cargarFinanzas();
}

async function cargarFinanzas() {
  const boton = document.getElementById('refreshFinanceBtn');
  if (boton) boton.disabled = true;
  try {
    const [respIngresos, respEgresos] = await Promise.all([
      api.get('/income'),
      api.get('/expenses'),
    ]);
    ingresos = respIngresos.data || [];
    egresos = respEgresos.data || [];
    renderResumen();
    render();
  } finally {
    if (boton) boton.disabled = false;
  }
}

function renderResumen() {
  const totalIngresos = ingresos.reduce((sum, i) => sum + Number(i.monto || 0), 0);
  const totalEgresos = egresos.reduce((sum, e) => sum + Number(e.monto || 0), 0);
  const saldo = totalIngresos - totalEgresos;
  document.getElementById('totalIngresos').textContent = formatCurrency(totalIngresos);
  document.getElementById('totalEgresos').textContent = formatCurrency(totalEgresos);
  const saldoEl = document.getElementById('saldoCaja');
  saldoEl.textContent = formatCurrency(saldo);
  saldoEl.classList.toggle('money-in', saldo > 0);
  saldoEl.classList.toggle('money-out', saldo < 0);
}

function movimientosOrdenados() {
  return [...ingresos, ...egresos]
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
}

function render() {
  const tbody = document.getElementById('financeTableBody');
  if (!tbody) return;

  const query = (document.getElementById('financeSearch')?.value || '').trim().toLowerCase();
  const tipo = document.getElementById('financeType')?.value || 'all';
  const metodo = document.getElementById('financeMethod')?.value || 'all';
  const todos = movimientosOrdenados();

  const filtrados = todos.filter((movimiento) => {
    if (tipo !== 'all' && movimiento.tipo !== tipo) return false;
    if (metodo !== 'all' && (movimiento.metodo_pago || '') !== metodo) return false;
    if (!query) return true;
    const texto = [
      formatDateTime(movimiento.fecha),
      movimiento.descripcion,
      movimiento.motivo,
      movimiento.comprobante,
      movimiento.metodo_pago,
      movimiento.tipo,
      movimiento.venta_id ? `venta ${movimiento.venta_id}` : '',
      movimiento.compra_id ? `compra ${movimiento.compra_id}` : '',
      movimiento.usuario_id ? `usuario ${movimiento.usuario_id}` : '',
    ].join(' ').toLowerCase();
    return texto.includes(query);
  });

  actualizarPie(todos.length, filtrados);

  if (!filtrados.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">${todos.length
      ? 'No se encontraron movimientos con esos filtros'
      : 'No hay movimientos financieros registrados'}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((movimiento) => {
    const esIngreso = movimiento.tipo === 'ingreso';
    const metodoPago = movimiento.metodo_pago || '—';
    const usuario = movimiento.usuario_id ? `Usuario #${movimiento.usuario_id}` : '—';
    const meta = [];

    if (movimiento.motivo && movimiento.motivo !== movimiento.descripcion) {
      meta.push(`<span>${escapeHtml(movimiento.motivo)}</span>`);
    }
    if (movimiento.comprobante) {
      meta.push(`<span>Comprobante: ${escapeHtml(movimiento.comprobante)}</span>`);
    }
    if (movimiento.venta_id) {
      meta.push(`<span>Venta #${movimiento.venta_id}</span>`);
    }
    if (movimiento.compra_id) {
      meta.push(`<span>Compra #${movimiento.compra_id}</span>`);
    }

    return `
      <tr>
        <td><span class="finance-date">${formatDateTime(movimiento.fecha)}</span></td>
        <td>
          <div class="finance-description">
            <strong>${escapeHtml(movimiento.descripcion || 'Sin descripción')}</strong>
            ${meta.length ? `<div class="finance-meta">${meta.join('')}</div>` : ''}
          </div>
        </td>
        <td>${escapeHtml(metodoPago)}</td>
        <td>${escapeHtml(usuario)}</td>
        <td><span class="badge ${esIngreso ? 'badge-success' : 'badge-danger'}">${esIngreso ? 'Ingreso' : 'Egreso'}</span></td>
        <td class="text-right"><strong class="${esIngreso ? 'money-in' : 'money-out'}">${esIngreso ? '+' : '−'} ${formatCurrency(movimiento.monto)}</strong></td>
      </tr>
    `;
  }).join('');
}

function actualizarPie(total, visibles) {
  const totalIngresos = visibles
    .filter((movimiento) => movimiento.tipo === 'ingreso')
    .reduce((sum, movimiento) => sum + Number(movimiento.monto || 0), 0);
  const totalEgresos = visibles
    .filter((movimiento) => movimiento.tipo === 'egreso')
    .reduce((sum, movimiento) => sum + Number(movimiento.monto || 0), 0);

  document.getElementById('financeCount').textContent = `Mostrando ${visibles.length} de ${total} movimientos`;
  document.getElementById('financeSubtotalIn').textContent = formatCurrency(totalIngresos);
  document.getElementById('financeSubtotalOut').textContent = formatCurrency(totalEgresos);
  document.getElementById('financeSubtotalNet').textContent = formatCurrency(totalIngresos - totalEgresos);
}

function bindEvents() {
  document.getElementById('financeSearch')?.addEventListener('input', render);
  document.getElementById('financeType')?.addEventListener('change', render);
  document.getElementById('financeMethod')?.addEventListener('change', render);
  document.getElementById('refreshFinanceBtn')?.addEventListener('click', () => {
    cargarFinanzas().catch((err) => showToast(err.message || 'No se pudieron actualizar las finanzas', 'error'));
  });

  document.getElementById('addIncomeBtn')?.addEventListener('click', () => openModal('incomeModal'));
  document.getElementById('addExpenseBtn')?.addEventListener('click', () => openModal('expenseModal'));
  document.getElementById('incomeForm')?.addEventListener('submit', guardarIngreso);
  document.getElementById('expenseForm')?.addEventListener('submit', guardarEgreso);
}

async function guardarIngreso(event) {
  event.preventDefault();
  const form = event.target;
  const boton = form.querySelector('button[type="submit"]');
  boton.disabled = true;
  try {
    await api.post('/income', {
      descripcion: form.descripcion.value.trim(),
      motivo: form.motivo.value.trim(),
      comprobante: form.comprobante.value.trim(),
      monto: Number(form.monto.value),
      metodo_pago: form.metodo_pago.value,
    });
    showToast('Ingreso de caja registrado');
    closeModal('incomeModal');
    form.reset();
    await cargarFinanzas();
  } catch (err) {
    showToast(err.message || 'No se pudo registrar el ingreso', 'error');
  } finally {
    boton.disabled = false;
  }
}

async function guardarEgreso(event) {
  event.preventDefault();
  const form = event.target;
  const boton = form.querySelector('button[type="submit"]');
  boton.disabled = true;
  try {
    await api.post('/expenses', {
      descripcion: form.descripcion.value.trim(),
      motivo: form.motivo.value.trim(),
      comprobante: form.comprobante.value.trim(),
      monto: Number(form.monto.value),
    });
    showToast('Egreso de caja registrado');
    closeModal('expenseModal');
    form.reset();
    await cargarFinanzas();
  } catch (err) {
    showToast(err.message || 'No se pudo registrar el egreso', 'error');
  } finally {
    boton.disabled = false;
  }
}

function formatDateTime(valor) {
  if (!valor) return '—';
  const texto = String(valor).replace('T', ' ');
  const [fecha, hora = ''] = texto.split(' ');
  const fechaFormateada = formatDate(fecha);
  return hora ? `${fechaFormateada} ${hora.slice(0, 5)}` : fechaFormateada;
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
    showToast(err.message || 'Error al cargar finanzas', 'error');
  });
});
