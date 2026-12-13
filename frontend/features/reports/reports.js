import { api, ApiError } from '../../shared/js/api.js';
import { requireSession } from '../../shared/js/auth.js';
import { showToast } from '../../shared/js/toast.js';
import { formatCurrency, formatDate } from '../../shared/js/helpers.js';

const REPORTE_ICONS = {
  summary: 'bar-chart-3',
  inventory: 'package',
  profits: 'pie-chart',
};

let catalogo = [];
let reporteActual = null;

async function load() {
  await requireSession();
  bindEvents();
  await cargarCatalogo();
}

async function cargarCatalogo() {
  const boton = document.getElementById('refreshReportsBtn');
  if (boton) boton.disabled = true;
  try {
    const { data } = await api.get('/reports');
    catalogo = data || [];
    renderCatalogo();
    if (reporteActual) {
      await verReporte(reporteActual.clave, true);
    }
  } finally {
    if (boton) boton.disabled = false;
  }
}

function renderCatalogo() {
  const tbody = document.getElementById('reportsTableBody');
  const contador = document.getElementById('reportsCount');
  if (contador) {
    contador.textContent = `${catalogo.length} ${catalogo.length === 1 ? 'reporte disponible' : 'reportes disponibles'}`;
  }
  if (!tbody) return;

  if (!catalogo.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="empty-cell">No hay reportes disponibles</td></tr>';
    return;
  }

  tbody.innerHTML = catalogo.map((reporte) => `
    <tr>
      <td>
        <div class="report-name">
          <span class="report-icon"><i data-lucide="${REPORTE_ICONS[reporte.clave] || 'file-text'}"></i></span>
          <div>
            <strong>${escapeHtml(reporte.nombre || 'Reporte')}</strong>
            <span class="report-key">${escapeHtml(reporte.clave || '')}</span>
          </div>
        </div>
      </td>
      <td>${escapeHtml(reporte.descripcion || 'Sin descripción')}</td>
      <td class="text-right">
        <button type="button" class="btn-secondary report-view-btn" data-reporte="${escapeHtml(reporte.clave)}">
          <i data-lucide="eye"></i>
          Ver reporte
        </button>
      </td>
    </tr>
  `).join('');

  refreshIcons();
}

async function verReporte(clave, silencioso = false) {
  const reporte = catalogo.find((item) => item.clave === clave);
  const nombre = reporte?.nombre || 'Reporte';
  prepararCarga(nombre);

  try {
    const { data } = await api.get(`/reports/${clave}`);
    reporteActual = { clave, nombre, data };
    renderReporte();
  } catch (err) {
    reporteActual = null;
    desactivarExportacion();
    mostrarVacio('No se pudo cargar el reporte', err.message || 'Intenta actualizar el listado.', 'alert-triangle');
    if (!silencioso) showToast(err.message || 'No se pudo cargar el reporte', 'error');
    throw err;
  }
}

function prepararCarga(nombre) {
  document.getElementById('reportTitle').textContent = `Cargando ${nombre.toLowerCase()}...`;
  document.getElementById('reportsUpdated').textContent = 'Consultando datos...';
  document.getElementById('reportKpis').innerHTML = '';
  document.getElementById('reportLayout').hidden = true;
  mostrarVacio('Cargando reporte', 'Consultando la información del servidor.', 'refresh-cw');
  desactivarExportacion();
}

function renderReporte() {
  const { clave, nombre, data } = reporteActual;
  const salida = construirReporte(clave, data);

  document.getElementById('reportTitle').textContent = nombre;
  document.getElementById('reportsUpdated').textContent = `Actualizado ${fechaHoraActual()}`;
  document.getElementById('reportKpis').innerHTML = salida.kpis;
  document.getElementById('reportDetail').innerHTML = salida.detalle;
  document.getElementById('reportChart').innerHTML = salida.grafico;
  document.getElementById('reportEmpty').hidden = true;
  document.getElementById('reportLayout').hidden = false;
  activarExportacion();
}

function construirReporte(clave, data) {
  if (clave === 'inventory') return construirInventario(data);
  if (clave === 'profits') return construirGanancias(data);
  return construirResumen(data);
}

function construirResumen(data) {
  const ingresos = Number(data.total_ingresos || 0);
  const egresos = Number(data.total_egresos || 0);
  const ganancia = Number(data.ganancia ?? (ingresos - egresos));

  const kpis = [
    kpi('Productos registrados', numero(data.total_productos), 'Artículos en catálogo'),
    kpi('Unidades en stock', numero(data.total_stock), 'Existencias disponibles'),
    kpi('Valor del inventario', formatCurrency(data.valor_inventario), 'Stock × precio de venta', 'is-blue'),
    kpi('Ingresos acumulados', formatCurrency(ingresos), 'Ventas y movimientos de caja', 'is-positive'),
    kpi('Egresos acumulados', formatCurrency(egresos), 'Compras y gastos operativos', 'is-negative'),
    kpi('Ganancia neta', formatCurrency(ganancia), 'Ingresos menos egresos', claseGanancia(ganancia)),
  ].join('');

  const detalle = tabla('Resumen general', ['Concepto', 'Detalle', 'Importe'], [
    ['Productos registrados', `${numero(data.total_productos)} artículos`, '—'],
    ['Unidades en stock', `${numero(data.total_stock)} unidades`, '—'],
    ['Valor del inventario', 'Stock valorizado a precio de venta', formatCurrency(data.valor_inventario)],
    ['Ingresos acumulados', 'Ventas y caja', formatCurrency(ingresos)],
    ['Egresos acumulados', 'Compras y gastos', formatCurrency(egresos)],
    ['Ganancia neta', 'Ingresos menos egresos', `<strong class="${claseGanancia(ganancia)}">${formatCurrency(ganancia)}</strong>`],
  ], [2]);

  const grafico = graficoBarras('Composición del balance', [
    { label: 'Ingresos', value: ingresos, display: formatCurrency(ingresos), color: 'is-green' },
    { label: 'Egresos', value: egresos, display: formatCurrency(egresos), color: 'is-red' },
  ], 'percent');

  return { kpis, detalle, grafico };
}

function construirInventario(items) {
  const productos = [...(items || [])].sort((a, b) => {
    const prioridad = (p) => {
      if (p.vencido) return 0;
      if (p.alerta_stock) return 1;
      if (p.alerta_vencimiento) return 2;
      return 3;
    };
    return prioridad(a) - prioridad(b) || String(a.nombre || '').localeCompare(String(b.nombre || ''));
  });

  const stockTotal = productos.reduce((sum, p) => sum + Number(p.stock || 0), 0);
  const valorInventario = productos.reduce((sum, p) => sum + Number(p.stock || 0) * Number(p.precio || 0), 0);
  const stockBajo = productos.filter((p) => p.alerta_stock).length;
  const vencidos = productos.filter((p) => p.vencido);
  const porVencer = productos.filter((p) => !p.vencido && p.alerta_vencimiento);
  const idsConAlerta = new Set([...vencidos, ...porVencer].map((p) => p.id));
  const vencidosIds = new Set(vencidos.map((p) => p.id));
  const porVencerIds = new Set(porVencer.map((p) => p.id));
  const stockBajoExclusivo = productos.filter((p) => p.alerta_stock && !vencidosIds.has(p.id) && !porVencerIds.has(p.id));
  const sinAlerta = productos.length - idsConAlerta.size - stockBajoExclusivo.length;

  const kpis = [
    kpi('Productos', numero(productos.length), 'Artículos en inventario'),
    kpi('Unidades en stock', numero(stockTotal), 'Existencias totales'),
    kpi('Valor del inventario', formatCurrency(valorInventario), 'Stock × precio', 'is-blue'),
    kpi('Stock bajo', numero(stockBajo), 'Requieren reposición', stockBajo ? 'is-negative' : ''),
    kpi('Por vencer', numero(porVencer.length), 'Dentro de los próximos 30 días', porVencer.length ? 'is-warning' : ''),
    kpi('Vencidos', numero(vencidos.length), 'Productos fuera de fecha', vencidos.length ? 'is-negative' : ''),
  ].join('');

  const filas = productos.map((p) => {
    const precio = Number(p.precio || 0);
    const descuento = Number(p.descuento_porcentaje || 0);
    const precioHtml = descuento > 0
      ? `${formatCurrency(precio)}<small class="report-price-note">−${descuento}% → ${formatCurrency(p.precio_con_descuento)}</small>`
      : formatCurrency(precio);
    return [
      `<strong>${escapeHtml(p.nombre || '—')}</strong><small class="report-row-note">${escapeHtml(p.codigo_barra || 'Sin código')}</small>`,
      numero(p.stock),
      precioHtml,
      p.fecha_vencimiento ? formatDate(p.fecha_vencimiento) : '—',
      estadoProducto(p),
    ];
  });

  const detalle = tabla('Detalle de inventario', ['Producto', 'Stock', 'Precio', 'Vencimiento', 'Estado'], filas, [1, 2]);

  const grafico = graficoBarras('Alertas del inventario', [
    { label: 'Vencidos', value: vencidos.length, display: numero(vencidos.length), color: 'is-red' },
    { label: 'Por vencer', value: porVencer.length, display: numero(porVencer.length), color: 'is-orange' },
    { label: 'Stock bajo', value: stockBajoExclusivo.length, display: numero(stockBajoExclusivo.length), color: 'is-blue' },
    { label: 'Sin alerta', value: Math.max(sinAlerta, 0), display: numero(Math.max(sinAlerta, 0)), color: 'is-green' },
  ], 'count');

  return { kpis, detalle, grafico };
}

function construirGanancias(data) {
  const ventas = data.ventas || [];
  const totalVentas = ventas.reduce((sum, venta) => sum + Number(venta.total || 0), 0);
  const ticket = ventas.length ? totalVentas / ventas.length : 0;
  const ingresos = Number(data.total_ingresos || 0);
  const egresos = Number(data.total_egresos || 0);
  const ganancia = Number(data.ganancia ?? (ingresos - egresos));

  const kpis = [
    kpi('Ingresos acumulados', formatCurrency(ingresos), 'Ventas y movimientos de caja', 'is-positive'),
    kpi('Egresos acumulados', formatCurrency(egresos), 'Compras y gastos operativos', 'is-negative'),
    kpi('Ganancia neta', formatCurrency(ganancia), 'Ingresos menos egresos', claseGanancia(ganancia)),
    kpi('Ventas registradas', numero(ventas.length), 'Comprobantes de venta'),
    kpi('Recaudado en ventas', formatCurrency(totalVentas), 'Total de ventas registradas', 'is-blue'),
    kpi('Ticket promedio', formatCurrency(ticket), 'Promedio por venta'),
  ].join('');

  const filas = ventas.map((venta) => [
    formatDate(venta.fecha),
    `#${escapeHtml(venta.id ?? '—')}`,
    escapeHtml(venta.cliente || 'Mostrador'),
    escapeHtml(venta.vendedor || `Usuario #${venta.usuario_id || '—'}`),
    `<span class="badge badge-info">${escapeHtml(venta.metodo_pago || '—')}</span>`,
    formatCurrency(venta.total),
  ]);

  const detalle = tabla('Detalle de ventas', ['Fecha', 'Venta', 'Cliente', 'Vendedor', 'Pago', 'Total'], filas, [5]);

  const porMetodo = new Map();
  ventas.forEach((venta) => {
    const metodo = venta.metodo_pago || 'Sin método';
    const actual = porMetodo.get(metodo) || 0;
    porMetodo.set(metodo, actual + Number(venta.total || 0));
  });

  const colores = ['is-blue', 'is-green', 'is-orange', 'is-red', 'is-slate'];
  const items = [...porMetodo.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([metodo, monto], indice) => ({
      label: metodo,
      value: monto,
      display: formatCurrency(monto),
      color: colores[indice % colores.length],
    }));

  const grafico = graficoBarras('Distribución por medio de pago', items, 'percent');

  return { kpis, detalle, grafico };
}

function kpi(etiqueta, valor, pista, modificador = '') {
  return `
    <div class="report-kpi ${modificador}">
      <span class="report-kpi-label">${escapeHtml(etiqueta)}</span>
      <strong>${valor}</strong>
      <small>${escapeHtml(pista)}</small>
    </div>`;
}

function tabla(titulo, cabeceras, filas, columnasNumericas = []) {
  const head = cabeceras.map((cabecera, indice) => (
    `<th class="${columnasNumericas.includes(indice) ? 'text-right' : ''}">${escapeHtml(cabecera)}</th>`
  )).join('');

  const body = filas.length
    ? filas.map((fila) => `<tr>${fila.map((celda, indice) => (
        `<td class="${columnasNumericas.includes(indice) ? 'text-right' : ''}">${celda}</td>`
      )).join('')}</tr>`).join('')
    : `<tr><td colspan="${cabeceras.length}" class="empty-cell">Sin datos disponibles</td></tr>`;

  return `
    <div class="report-detail-head">
      <h3>${escapeHtml(titulo)}</h3>
      <span>${filas.length} ${filas.length === 1 ? 'registro' : 'registros'}</span>
    </div>
    <div class="report-detail-scroll">
      <table>
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

function graficoBarras(titulo, items, modo) {
  if (!items.length) {
    return `
      <div class="report-chart-head"><h3>${escapeHtml(titulo)}</h3></div>
      <div class="report-chart-empty">Sin datos para graficar</div>`;
  }

  const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0);
  const maximo = Math.max(...items.map((item) => Number(item.value || 0)), 0);
  const barras = items.map((item) => {
    const base = modo === 'percent' ? total : maximo;
    const ancho = base > 0 ? Math.min((Number(item.value || 0) / base) * 100, 100) : 0;
    return `
      <div class="report-chart-row">
        <div class="report-chart-line">
          <span>${escapeHtml(item.label)}</span>
          <strong>${escapeHtml(item.display)}</strong>
        </div>
        <div class="report-bar-track">
          <span class="report-bar-fill ${item.color || 'is-blue'}" style="width:${ancho.toFixed(2)}%"></span>
        </div>
      </div>`;
  }).join('');

  return `
    <div class="report-chart-head">
      <h3>${escapeHtml(titulo)}</h3>
      <span>${modo === 'percent' ? 'Participación' : 'Comparativo'}</span>
    </div>
    <div class="report-chart-list">${barras}</div>`;
}

function estadoProducto(producto) {
  const badges = [];
  if (producto.vencido) badges.push('<span class="badge badge-danger">Vencido</span>');
  else if (['vence_hoy', 'critico'].includes(producto.nivel_vencimiento)) badges.push('<span class="badge badge-danger">Vence pronto</span>');
  else if (producto.nivel_vencimiento === 'proximo') badges.push('<span class="badge badge-warning">Por vencer</span>');

  if (producto.alerta_stock) badges.push('<span class="badge badge-warning">Stock bajo</span>');
  return badges.length ? badges.join(' ') : '<span class="badge badge-success">OK</span>';
}

function claseGanancia(valor) {
  if (Number(valor) > 0) return 'is-positive';
  if (Number(valor) < 0) return 'is-negative';
  return '';
}

function activarExportacion() {
  const exportar = document.getElementById('exportReportBtn');
  const imprimir = document.getElementById('printReportBtn');
  if (exportar) exportar.disabled = false;
  if (imprimir) imprimir.disabled = false;
}

function desactivarExportacion() {
  const exportar = document.getElementById('exportReportBtn');
  const imprimir = document.getElementById('printReportBtn');
  if (exportar) exportar.disabled = true;
  if (imprimir) imprimir.disabled = true;
}

function mostrarVacio(titulo, mensaje, icono = 'bar-chart-3') {
  const contenedor = document.getElementById('reportEmpty');
  if (!contenedor) return;
  contenedor.hidden = false;
  contenedor.innerHTML = `
    <span class="report-empty-icon"><i data-lucide="${icono}"></i></span>
    <strong>${escapeHtml(titulo)}</strong>
    <p>${escapeHtml(mensaje)}</p>`;
  refreshIcons();
}

function exportarCSV() {
  if (!reporteActual) return;
  const { clave, nombre, data } = reporteActual;
  const filas = [];

  if (clave === 'inventory') {
    filas.push(['Producto', 'Código', 'Stock', 'Stock mínimo', 'Precio', 'Vencimiento', 'Estado']);
    (data || []).forEach((producto) => {
      const estados = [];
      if (producto.vencido) estados.push('Vencido');
      else if (producto.alerta_vencimiento) estados.push('Por vencer');
      if (producto.alerta_stock) estados.push('Stock bajo');
      filas.push([
        producto.nombre,
        producto.codigo_barra,
        producto.stock,
        producto.stock_minimo,
        producto.precio,
        producto.fecha_vencimiento,
        estados.join(' / ') || 'OK',
      ]);
    });
  } else if (clave === 'profits') {
    filas.push(['Fecha', 'Venta', 'Cliente', 'Vendedor', 'Método de pago', 'Total']);
    (data.ventas || []).forEach((venta) => {
      filas.push([
        venta.fecha,
        venta.id,
        venta.cliente || 'Mostrador',
        venta.vendedor || `Usuario #${venta.usuario_id || ''}`,
        venta.metodo_pago,
        venta.total,
      ]);
    });
  } else {
    filas.push(['Concepto', 'Valor']);
    filas.push(['Productos registrados', data.total_productos]);
    filas.push(['Unidades en stock', data.total_stock]);
    filas.push(['Valor del inventario', data.valor_inventario]);
    filas.push(['Ingresos acumulados', data.total_ingresos]);
    filas.push(['Egresos acumulados', data.total_egresos]);
    filas.push(['Ganancia neta', data.ganancia]);
  }

  const contenido = '\uFEFF' + filas
    .map((fila) => fila.map(csvCelda).join(','))
    .join('\r\n');
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `reporte-${clave}-${fechaArchivo()}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
  showToast(`Reporte "${nombre}" exportado`);
}

function csvCelda(valor) {
  return `"${String(valor ?? '').replace(/"/g, '""')}"`;
}

function bindEvents() {
  document.getElementById('reportsTableBody')?.addEventListener('click', (event) => {
    const boton = event.target.closest('[data-reporte]');
    if (!boton) return;
    verReporte(boton.dataset.reporte).catch(() => {});
  });

  document.getElementById('refreshReportsBtn')?.addEventListener('click', () => {
    cargarCatalogo().catch((err) => showToast(err.message || 'No se pudieron actualizar los reportes', 'error'));
  });

  document.getElementById('exportReportBtn')?.addEventListener('click', exportarCSV);
  document.getElementById('printReportBtn')?.addEventListener('click', () => window.print());
}

function numero(valor) {
  return new Intl.NumberFormat('es-PE').format(Number(valor) || 0);
}

function fechaHoraActual() {
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function fechaArchivo() {
  const ahora = new Date();
  const dia = String(ahora.getDate()).padStart(2, '0');
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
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
    showToast(err.message || 'Error al cargar reportes', 'error');
  });
});
