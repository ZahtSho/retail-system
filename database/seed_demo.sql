-- =============================================================================
-- seed_demo.sql — Datos de demostración completos para "Planet Color"
-- =============================================================================
-- Ejecutar SIEMPRE después de:
--   1) schema.sql
--   2) migrations/001_productos_estado.sql
--   3) migrations/002_compras_caja_kardex.sql
--   4) seed.sql
--
-- Este script AMPLÍA los datos base (no los borra) para que todos los módulos
-- tengan contenido coherente: categorías, proveedores, productos publicados,
-- borradores (pre-carga), compras + egresos, ventas + ingresos + facturas y
-- el Kardex (movimientos_inventario).
--
-- Las fechas de movimientos se calculan con NOW()/CURDATE() para que, sin
-- importar cuándo se haga la exposición, las ventas/compras sean recientes y
-- las alertas de vencimiento del dashboard sigan apareciendo.
--
-- NOTA: está pensado para ejecutarse UNA VEZ sobre una base recién inicializada
-- (Docker) o sobre una BD que ya tenga cargado seed.sql. Es idempotente para
-- catálogos/productos (ON DUPLICATE KEY), pero las transacciones demo asumen
-- que no se han cargado antes.
-- =============================================================================

USE planet_color;

SET NAMES utf8mb4;

-- Fechas base reutilizadas en todo el script -------------------------------
SET @base := NOW();
SET @hoy  := CURDATE();

SET @f_open := DATE_SUB(@base, INTERVAL 120 DAY);

SET @f_c1 := DATE_SUB(@base, INTERVAL 95 DAY);
SET @f_c2 := DATE_SUB(@base, INTERVAL 88 DAY);
SET @f_c3 := DATE_SUB(@base, INTERVAL 80 DAY);
SET @f_c4 := DATE_SUB(@base, INTERVAL 70 DAY);
SET @f_c5 := DATE_SUB(@base, INTERVAL 60 DAY);
SET @f_c6 := DATE_SUB(@base, INTERVAL 45 DAY);
SET @f_c7 := DATE_SUB(@base, INTERVAL 30 DAY);
SET @f_c8 := DATE_SUB(@base, INTERVAL 15 DAY);
SET @f_c9 := DATE_SUB(@base, INTERVAL 7 DAY);

SET @f_v2  := DATE_SUB(@base, INTERVAL 55 DAY);
SET @f_v3  := DATE_SUB(@base, INTERVAL 48 DAY);
SET @f_v4  := DATE_SUB(@base, INTERVAL 40 DAY);
SET @f_v5  := DATE_SUB(@base, INTERVAL 33 DAY);
SET @f_v6  := DATE_SUB(@base, INTERVAL 25 DAY);
SET @f_v7  := DATE_SUB(@base, INTERVAL 18 DAY);
SET @f_v8  := DATE_SUB(@base, INTERVAL 12 DAY);
SET @f_v9  := DATE_SUB(@base, INTERVAL 6 DAY);
SET @f_v10 := DATE_SUB(@base, INTERVAL 1 DAY);

SET @f_in_capital     := DATE_SUB(@base, INTERVAL 110 DAY);
SET @f_in_alquiler    := DATE_SUB(@base, INTERVAL 3 DAY);
SET @f_eg_mantenimiento := DATE_SUB(@base, INTERVAL 4 DAY);

-- =============================================================================
-- 1. CATEGORÍAS (se suman a las 4 de seed.sql -> total 7)
-- =============================================================================
INSERT INTO categorias (id, nombre, descripcion) VALUES
  (5, 'Electrónica', 'Accesorios tecnológicos y periféricos de computadora'),
  (6, 'Limpieza',    'Artículos de limpieza y cuidado del hogar'),
  (7, 'Escolar',     'Útiles escolares, diccionarios y mochilas')
ON DUPLICATE KEY UPDATE
  descripcion = VALUES(descripcion);

-- =============================================================================
-- 2. PROVEEDORES (se suman a los 3 de seed.sql -> total 8)
--    La tabla no tiene columna RUC, así que se incluye en "contacto".
-- =============================================================================
UPDATE proveedores SET contacto = 'Carlos Vera - RUC 20547896321'  WHERE id = 1;
UPDATE proveedores SET contacto = 'Marisol Quiroz - RUC 20451237896' WHERE id = 2;
UPDATE proveedores SET contacto = 'Jorge Mamani - RUC 20602314578'  WHERE id = 3;

INSERT INTO proveedores (id, nombre, contacto, telefono, email) VALUES
  (4, 'TecnoAndes Perú S.A.C.',         'Luis Chávez - RUC 20548761234',    '987654321', 'ventas@tecnoandes-demo.test'),
  (5, 'Distribuidora LimpiaMax S.A.C.', 'Rosa Huamán - RUC 20601234567',    '986112233', 'ventas@limpiamax-demo.test'),
  (6, 'Útiles Escolares del Perú EIRL', 'Pedro Ccahuana - RUC 20487654321', '975334455', 'pedidos@utilesescolares-demo.test'),
  (7, 'Comercial San Martín S.R.L.',    'Ana Torres - RUC 20398765432',     '964223344', 'compras@sanmartin-demo.test'),
  (8, 'Bodega Central Lima S.A.C.',     'Miguel Rojas - RUC 20512398765',   '953112244', 'contacto@bodegacentral-demo.test')
ON DUPLICATE KEY UPDATE
  nombre   = VALUES(nombre),
  contacto = VALUES(contacto),
  telefono = VALUES(telefono),
  email    = VALUES(email);

-- =============================================================================
-- 3. CLIENTES (se suman a los 3 de seed.sql -> total 6)
-- =============================================================================
INSERT INTO clientes (id, nombre, documento, email, telefono) VALUES
  (4, 'María Fernanda Quispe',       '45678912',    'maria.quispe@demo.test',    '954334455'),
  (5, 'Distribuidora San Jorge SAC', '20556677889', 'ventas@sanjorge-demo.test', '954445566'),
  (6, 'Luis Alberto Ramos',          '41234567',    'luis.ramos@demo.test',      '954556677')
ON DUPLICATE KEY UPDATE
  nombre    = VALUES(nombre),
  documento = VALUES(documento),
  email     = VALUES(email),
  telefono  = VALUES(telefono);

-- =============================================================================
-- 4. CORRECCIÓN DE IMAGEN: "Resma de papel bond A4"
--    En seed.sql apuntaba a resma.jpg; se corrige al archivo real disponible.
-- =============================================================================
UPDATE productos
   SET imagen = 'prod_9ff2ab75bfcbd4ff.jpg'
 WHERE id = 4 OR nombre = 'Resma de papel bond A4';

-- =============================================================================
-- 5. PRODUCTOS PUBLICADOS (ids 7..25 -> 19 nuevos; con los 6 de seed = 25)
--    El stock indicado es el stock FINAL y coincide con el Kardex del punto 10.
--    Los vencimientos usan CURDATE() para que las alertas siempre se luzcan.
-- =============================================================================
INSERT INTO productos
  (id, nombre, codigo_barra, descripcion, categoria_id, marca, proveedor_id,
   pasillo, stock, stock_minimo, precio, fecha_vencimiento, imagen, activo, estado) VALUES
  (7,  'Gaseosa Coca-Cola 500ml.',      '7501234500067', 'Gaseosa de 500 ml, botella personal.',                 1, 'Coca-Cola', 8, 'B-2', 120, 15, 3.80, NULL,                             'https://placehold.co/200x200/fee2e2/991b1b?text=Coca-Cola', 1, 'publicado'),
  (8,  'Agua San Mateo 625ml',          '7501234500074', 'Agua mineral sin gas de 625 ml.',                      1, 'San Mateo', 3, 'B-2', 40,  12, 2.50, DATE_ADD(@hoy, INTERVAL 20 DAY),  'https://placehold.co/200x200/e0f2fe/0369a1?text=Agua',      1, 'publicado'),
  (9,  'Jugo de naranja Gloria 1L',     '7501234500081', 'Jugo de naranja en caja de 1 litro.',                  1, 'Gloria',    8, 'B-3', 25,  10, 6.90, DATE_ADD(@hoy, INTERVAL 8 DAY),   'https://placehold.co/200x200/fef3c7/b45309?text=Jugo',      1, 'publicado'),
  (10, 'Rehidratante Powerade 600ml',   '7501234500098', 'Bebida rehidratante sabor frutas de 600 ml.',          1, 'Powerade',  3, 'B-1', 55,  12, 4.20, DATE_SUB(@hoy, INTERVAL 3 DAY),   'powerade.jpg',                                              1, 'publicado'),
  (11, 'Archivador de palanca A4',      '7501234500104', 'Archivador de palanca tamaño A4, lomo ancho.',         2, 'Artesco',   2, 'C-4', 18,  10, 9.90, NULL,                             'https://placehold.co/200x200/e2e8f0/334155?text=Archivador', 1, 'publicado'),
  (12, 'Grapadora metálica M-500',      '7501234500111', 'Grapadora metálica de escritorio M-500.',              2, 'Artesco',   2, 'C-4', 30,   8, 18.50, NULL,                            'https://placehold.co/200x200/e2e8f0/334155?text=Grapadora', 1, 'publicado'),
  (13, 'Bolígrafo Pilot Azul (caja x12)','7501234500128','Caja de 12 bolígrafos azules punta media.',             2, 'Pilot',     2, 'C-5', 8,   10, 12.90, NULL,                            'https://placehold.co/200x200/e2e8f0/334155?text=Boligrafos', 1, 'publicado'),
  (14, 'Pelota de fútbol sala N°4',     '7501234500135', 'Pelota de fútbol sala tamaño 4, cuero sintético.',     3, 'Spalding',  1, 'A-1', 12,   5, 52.00, NULL,                            'Pelota.jpg',                                                1, 'publicado'),
  (15, 'Malla para vóley oficial',      '7501234500142', 'Malla de vóley con cable de acero.',                   3, 'Genérica',  1, 'A-2', 6,    5, 65.00, NULL,                            'https://placehold.co/200x200/dcfce7/166534?text=Malla',     1, 'publicado'),
  (16, 'Conos de entrenamiento x10',    '7501234500159', 'Set de 10 conos de entrenamiento.',                    3, 'Genérica',  1, 'A-2', 15,   5, 42.00, NULL,                            'https://placehold.co/200x200/dcfce7/166534?text=Conos',     1, 'publicado'),
  (17, 'Audífonos inalámbricos BT',     '7501234500166', 'Audífonos Bluetooth con estuche de carga.',            5, 'JBL',       4, 'E-2', 28,   8, 89.90, NULL,                            'https://placehold.co/200x200/ede9fe/6d28d9?text=Audifonos', 1, 'publicado'),
  (18, 'Cargador USB-C 20W',            '7501234500173', 'Cargador de pared USB-C de 20W.',                      5, 'Genérica',  4, 'E-2', 45,  10, 55.00, NULL,                            'https://placehold.co/200x200/ede9fe/6d28d9?text=Cargador',  1, 'publicado'),
  (19, 'Mouse inalámbrico Logitech M170','7501234500180','Mouse inalámbrico USB, diseño compacto.',              5, 'Logitech',  4, 'E-3', 40,  10, 49.90, NULL,                            'https://placehold.co/200x200/ede9fe/6d28d9?text=Mouse',     1, 'publicado'),
  (20, 'Detergente Bolívar 1kg',        '7501234500197', 'Detergente en polvo para ropa, 1 kg.',                 6, 'Bolívar',   5, 'D-1', 4,   12, 12.50, DATE_ADD(@hoy, INTERVAL 6 DAY),  'https://placehold.co/200x200/cffafe/155e75?text=Detergente', 1, 'publicado'),
  (21, 'Lejía Clorox 1L',               '7501234500203', 'Lejía desinfectante de 1 litro.',                      6, 'Clorox',    5, 'D-1', 45,  15, 4.50,  DATE_ADD(@hoy, INTERVAL 3 DAY),  'https://placehold.co/200x200/cffafe/155e75?text=Lejia',      1, 'publicado'),
  (22, 'Papel toalla Elite x2',         '7501234500210', 'Pack de 2 rollos de papel toalla.',                    6, 'Elite',     5, 'D-2', 30,  10, 10.90, NULL,                            'https://placehold.co/200x200/cffafe/155e75?text=Papel',      1, 'publicado'),
  (23, 'Diccionario Oxford Escolar',    '7501234500227', 'Diccionario Oxford escolar español-inglés.',           7, 'Oxford',    2, 'C-6', 12,   6, 39.90, NULL,                            'Diccionario_Oxford.jpg',                                    1, 'publicado'),
  (24, 'Mochila escolar reforzada',     '7501234500234', 'Mochila escolar con compartimento para laptop.',       7, 'Totto',     6, 'C-6', 14,   5, 59.90, NULL,                            'https://placehold.co/200x200/fce7f3/9d174d?text=Mochila',   1, 'publicado'),
  (25, 'Arroz Extra Costeño 1kg',       '7501234500241', 'Arroz extra blanco, bolsa de 1 kg.',                   4, 'Costeño',   8, 'D-3', 50,  20, 4.20,  DATE_ADD(@hoy, INTERVAL 60 DAY), 'https://placehold.co/200x200/fef9c3/854d0e?text=Arroz',     1, 'publicado')
ON DUPLICATE KEY UPDATE
  nombre            = VALUES(nombre),
  descripcion       = VALUES(descripcion),
  categoria_id      = VALUES(categoria_id),
  marca             = VALUES(marca),
  proveedor_id      = VALUES(proveedor_id),
  pasillo           = VALUES(pasillo),
  stock             = VALUES(stock),
  stock_minimo      = VALUES(stock_minimo),
  precio            = VALUES(precio),
  fecha_vencimiento = VALUES(fecha_vencimiento),
  imagen            = VALUES(imagen),
  activo            = VALUES(activo),
  estado            = VALUES(estado);

-- =============================================================================
-- 6. PRE-CARGA DE PRODUCTOS (BORRADORES) — ids 26..33
--    estado='borrador': aparecen SOLO en "Pre-carga de Productos".
-- =============================================================================
INSERT INTO productos
  (id, nombre, codigo_barra, descripcion, categoria_id, marca, proveedor_id,
   pasillo, stock, stock_minimo, precio, fecha_vencimiento, imagen, activo, estado) VALUES
  (26, 'Set de marcadores artísticos x12', '7501234500258', 'Caja de 12 plumones punta fina. Falta confirmar precio de venta.', 7, 'Faber-Castell', 6, NULL,  0,  5, 0.00, NULL, NULL, 1, 'borrador'),
  (27, 'Calculadora científica Casio',    '7501234500265', 'Pendiente validar modelo con el proveedor.',                      7, 'Casio',         6, NULL,  0,  3, 0.00, NULL, NULL, 1, 'borrador'),
  (28, 'Perforador metálico 2 huecos',     '7501234500272', 'Falta definir proveedor definitivo y precio.',                    2, 'Artesco',       2, NULL,  0,  5, 0.00, NULL, NULL, 1, 'borrador'),
  (29, 'Guantes de limpieza industrial',   '7501234500289', 'Guantes de nitrilo talla M. Precio referencial.',                 6, 'LimpiaMax',     5, 'D-2', 0, 10, 7.90, DATE_ADD(@hoy, INTERVAL 180 DAY), 'https://placehold.co/200x200/cffafe/155e75?text=Guantes', 1, 'borrador'),
  (30, 'Cable HDMI 1.5m',                  '7501234500296', 'Pendiente verificar compatibilidad 4K.',                          5, 'Genérica',      4, NULL,  0,  5, 0.00, NULL, 'https://placehold.co/200x200/ede9fe/6d28d9?text=HDMI', 1, 'borrador'),
  (31, 'Bebida energética Volt 500ml',     '7501234500302', 'Producto nuevo, falta foto definitiva.',                          1, 'Volt',          3, 'B-4', 0, 10, 3.90, DATE_ADD(@hoy, INTERVAL 120 DAY), NULL, 1, 'borrador'),
  (32, 'Balón de básquet N°7',             '7501234500319', 'Falta confirmar stock inicial.',                                  3, 'Genérica',      1, NULL,  0,  5, 0.00, NULL, NULL, 1, 'borrador'),
  (33, 'Borrador blanco grande',           '7501234500326', 'Insumo escolar, pendiente precio de venta.',                      7, 'Artesco',       2, 'E-1', 0, 10, 1.50, NULL, NULL, 1, 'borrador')
ON DUPLICATE KEY UPDATE
  nombre            = VALUES(nombre),
  descripcion       = VALUES(descripcion),
  categoria_id      = VALUES(categoria_id),
  marca             = VALUES(marca),
  proveedor_id      = VALUES(proveedor_id),
  pasillo           = VALUES(pasillo),
  stock             = VALUES(stock),
  stock_minimo      = VALUES(stock_minimo),
  precio            = VALUES(precio),
  fecha_vencimiento = VALUES(fecha_vencimiento),
  imagen            = VALUES(imagen),
  activo            = VALUES(activo),
  estado            = VALUES(estado);

-- =============================================================================
-- 7. COMPRAS A PROVEEDORES (9 compras históricas)
--    usuario_id: 3 = almacenero/repositor, 1 = administrador.
-- =============================================================================
INSERT INTO compras (id, proveedor_id, usuario_id, fecha, total) VALUES
  (1, 3, 3, @f_c1, 287.00),
  (2, 8, 3, @f_c2, 232.00),
  (3, 2, 1, @f_c3, 383.00),
  (4, 4, 3, @f_c4, 1875.00),
  (5, 5, 3, @f_c5, 392.40),
  (6, 1, 1, @f_c6, 1266.00),
  (7, 2, 3, @f_c7, 877.00),
  (8, 3, 1, @f_c8, 284.50),
  (9, 4, 3, @f_c9, 1146.50)
ON DUPLICATE KEY UPDATE
  proveedor_id = VALUES(proveedor_id),
  usuario_id   = VALUES(usuario_id),
  fecha        = VALUES(fecha),
  total        = VALUES(total);

-- Detalle de cada compra ------------------------------------------------------
INSERT INTO detalle_compra (compra_id, producto_id, cantidad, precio_unitario) VALUES
  (1, 7,  50, 2.60), (1, 8,  40, 1.60), (1, 10, 30, 3.10),
  (2, 9,  15, 4.80), (2, 25, 50, 3.20),
  (3, 11, 12, 6.50), (3, 13, 10, 8.50), (3, 23, 10, 22.00),
  (4, 17, 15, 45.00), (4, 18, 25, 28.00), (4, 19, 20, 25.00),
  (5, 20, 12, 7.20), (5, 21, 45, 2.80), (5, 22, 30, 6.00),
  (6, 14, 12, 38.00), (6, 15, 8, 45.00), (6, 16, 15, 30.00),
  (7, 12, 25, 12.00), (7, 24, 15, 35.00), (7, 11, 8, 6.50),
  (8, 7,  60, 2.55), (8, 10, 20, 3.05), (8, 9, 15, 4.70),
  (9, 17, 10, 44.00), (9, 19, 12, 24.50), (9, 18, 15, 27.50);

-- =============================================================================
-- 8. VENTAS HISTÓRICAS (9 nuevas; con la venta 1 de seed = 10)
-- =============================================================================
INSERT INTO ventas (id, cliente_id, usuario_id, fecha, motivo, metodo_pago, total) VALUES
  (2,  2, 2, @f_v2,  'Venta', 'Efectivo', 67.40),
  (3,  4, 2, @f_v3,  'Venta', 'Yape',     57.30),
  (4,  5, 2, @f_v4,  'Venta', 'Tarjeta',  484.50),
  (5,  3, 1, @f_v5,  'Venta', 'Plin',     516.50),
  (6,  6, 2, @f_v6,  'Venta', 'Efectivo', 227.40),
  (7,  2, 2, @f_v7,  'Venta', 'Yape',     105.10),
  (8,  4, 2, @f_v8,  'Venta', 'Tarjeta',  633.40),
  (9,  5, 2, @f_v9,  'Venta', 'Efectivo', 141.20),
  (10, 6, 2, @f_v10, 'Venta', 'Yape',     266.70)
ON DUPLICATE KEY UPDATE
  cliente_id  = VALUES(cliente_id),
  usuario_id  = VALUES(usuario_id),
  fecha       = VALUES(fecha),
  motivo      = VALUES(motivo),
  metodo_pago = VALUES(metodo_pago),
  total       = VALUES(total);

-- Detalle de cada venta -------------------------------------------------------
INSERT INTO detalle_venta (venta_id, producto_id, cantidad, precio_unitario) VALUES
  (2, 7, 5, 3.80), (2, 8, 4, 2.50), (2, 25, 3, 4.20), (2, 13, 2, 12.90),
  (3, 9, 3, 6.90), (3, 10, 4, 4.20), (3, 11, 2, 9.90),
  (4, 17, 2, 89.90), (4, 18, 3, 55.00), (4, 19, 2, 49.90), (4, 23, 1, 39.90),
  (5, 14, 3, 52.00), (5, 15, 2, 65.00), (5, 16, 4, 42.00), (5, 20, 5, 12.50),
  (6, 21, 6, 4.50), (6, 22, 4, 10.90), (6, 24, 2, 59.90), (6, 12, 2, 18.50),
  (7, 7, 8, 3.80), (7, 9, 2, 6.90), (7, 25, 5, 4.20), (7, 23, 1, 39.90),
  (8, 14, 2, 52.00), (8, 17, 3, 89.90), (8, 18, 2, 55.00), (8, 19, 3, 49.90),
  (9, 8, 6, 2.50), (9, 10, 5, 4.20), (9, 20, 4, 12.50), (9, 21, 5, 4.50), (9, 22, 3, 10.90),
  (10, 7, 10, 3.80), (10, 9, 4, 6.90), (10, 11, 3, 9.90), (10, 13, 4, 12.90), (10, 24, 2, 59.90);

-- =============================================================================
-- 9. CAJA: EGRESOS POR COMPRA + EGRESO EXTRAORDINARIO
--    Igual que PurchaseService: cada compra genera un egreso motivo 'Compra'.
-- =============================================================================
INSERT INTO egresos (id, fecha, descripcion, monto, motivo, comprobante, compra_id, usuario_id) VALUES
  (1, @f_c1, 'Compra a proveedor: Bebidas del Altiplano SRL',    287.00, 'Compra', 'F001-00001', 1, 3),
  (2, @f_c2, 'Compra a proveedor: Bodega Central Lima S.A.C.',   232.00, 'Compra', 'F001-00002', 2, 3),
  (3, @f_c3, 'Compra a proveedor: Papelera Sur EIRL',            383.00, 'Compra', 'F001-00003', 3, 1),
  (4, @f_c4, 'Compra a proveedor: TecnoAndes Perú S.A.C.',      1875.00, 'Compra', 'F001-00004', 4, 3),
  (5, @f_c5, 'Compra a proveedor: Distribuidora LimpiaMax S.A.C.',392.40, 'Compra', 'F001-00005', 5, 3),
  (6, @f_c6, 'Compra a proveedor: Distribuidora Andina SAC',    1266.00, 'Compra', 'F001-00006', 6, 1),
  (7, @f_c7, 'Compra a proveedor: Papelera Sur EIRL',            877.00, 'Compra', 'F001-00007', 7, 3),
  (8, @f_c8, 'Compra a proveedor: Bebidas del Altiplano SRL',    284.50, 'Compra', 'F001-00008', 8, 1),
  (9, @f_c9, 'Compra a proveedor: TecnoAndes Perú S.A.C.',      1146.50, 'Compra', 'F001-00009', 9, 3),
  (10, @f_eg_mantenimiento, 'Mantenimiento de aire acondicionado', 90.00, 'Gasto operativo', 'FT-5521', NULL, 1);

-- =============================================================================
-- 10. CAJA: INGRESOS POR VENTA + INGRESOS EXTRAORDINARIOS
--     Igual que SalesService: cada venta genera un ingreso por su método de pago.
-- =============================================================================
INSERT INTO ingresos (id, fecha, descripcion, motivo, comprobante, monto, metodo_pago, venta_id, usuario_id) VALUES
  (2,  @f_v2,  'Venta (Efectivo)', NULL, NULL, 67.40,  'Efectivo', 2,  2),
  (3,  @f_v3,  'Venta (Yape)',     NULL, NULL, 57.30,  'Yape',     3,  2),
  (4,  @f_v4,  'Venta (Tarjeta)',  NULL, NULL, 484.50, 'Tarjeta',  4,  2),
  (5,  @f_v5,  'Venta (Plin)',     NULL, NULL, 516.50, 'Plin',     5,  1),
  (6,  @f_v6,  'Venta (Efectivo)', NULL, NULL, 227.40, 'Efectivo', 6,  2),
  (7,  @f_v7,  'Venta (Yape)',     NULL, NULL, 105.10, 'Yape',     7,  2),
  (8,  @f_v8,  'Venta (Tarjeta)',  NULL, NULL, 633.40, 'Tarjeta',  8,  2),
  (9,  @f_v9,  'Venta (Efectivo)', NULL, NULL, 141.20, 'Efectivo', 9,  2),
  (10, @f_v10, 'Venta (Yape)',     NULL, NULL, 266.70, 'Yape',     10, 2),
  (11, @f_in_capital,  'Fondo inicial de caja (aporte de capital)', 'Aporte de capital',   'ACTA-001',     5000.00, 'Efectivo', NULL, 1),
  (12, @f_in_alquiler, 'Alquiler de espacio publicitario',          'Ingreso extraordinario','REC-2026-001', 150.00,  'Efectivo', NULL, 1);

-- =============================================================================
-- 11. FACTURAS / BOLETAS (una por venta nueva; la venta 1 ya tiene la suya)
-- =============================================================================
INSERT INTO facturas
  (id, numero, tipo, fecha, ruc, razon_social, email_cliente, descripcion_servicio, monto, estado, venta_id) VALUES
  (2,  'B-1000000002', 'boleta',  @f_v2,  '00000000000', 'Juana Pérez Condori',       'juana.perez@demo.test',    'Venta de mostrador', 67.40,  'Emitido', 2),
  (3,  'B-1000000003', 'boleta',  @f_v3,  '00000000000', 'María Fernanda Quispe',     'maria.quispe@demo.test',   'Venta de mostrador', 57.30,  'Emitido', 3),
  (4,  'F-1000000004', 'factura', @f_v4,  '20556677889', 'Distribuidora San Jorge SAC','ventas@sanjorge-demo.test','Venta corporativa',  484.50, 'Emitido', 4),
  (5,  'F-1000000005', 'factura', @f_v5,  '20123456789', 'Comercial Los Andes SAC',   'ventas@losandes-demo.test','Venta corporativa',  516.50, 'Emitido', 5),
  (6,  'B-1000000006', 'boleta',  @f_v6,  '00000000000', 'Luis Alberto Ramos',        'luis.ramos@demo.test',     'Venta de mostrador', 227.40, 'Emitido', 6),
  (7,  'B-1000000007', 'boleta',  @f_v7,  '00000000000', 'Juana Pérez Condori',       'juana.perez@demo.test',    'Venta de mostrador', 105.10, 'Emitido', 7),
  (8,  'B-1000000008', 'boleta',  @f_v8,  '00000000000', 'María Fernanda Quispe',     'maria.quispe@demo.test',   'Venta de mostrador', 633.40, 'Emitido', 8),
  (9,  'F-1000000009', 'factura', @f_v9,  '20556677889', 'Distribuidora San Jorge SAC','ventas@sanjorge-demo.test','Venta corporativa',  141.20, 'Emitido', 9),
  (10, 'B-1000000010', 'boleta',  @f_v10, '00000000000', 'Luis Alberto Ramos',        'luis.ramos@demo.test',     'Venta de mostrador', 266.70, 'Emitido', 10)
ON DUPLICATE KEY UPDATE
  fecha      = VALUES(fecha),
  ruc        = VALUES(ruc),
  razon_social = VALUES(razon_social),
  monto      = VALUES(monto),
  estado     = VALUES(estado),
  venta_id   = VALUES(venta_id);

-- =============================================================================
-- 12. KARDEX (movimientos_inventario)
--     Cada producto tiene su apertura y luego entradas/salidas en orden
--     cronológico. El último stock_nuevo coincide con productos.stock.
-- =============================================================================
INSERT INTO movimientos_inventario
  (producto_id, usuario_id, fecha, tipo, cantidad, stock_anterior, stock_nuevo, origen, referencia_id, motivo) VALUES

-- Productos de seed.sql (1..6): apertura + la venta #1 ya existente -----------
  (1, 3, '2026-08-01 08:00:00', 'entrada',  25, 0,  25, 'inventario_inicial', NULL, 'Inventario inicial'),
  (1, 2, '2026-09-10 10:30:00', 'salida',   -1, 25, 24, 'venta', 1, 'Venta #1 - Pelota de fútbol N°5'),
  (2, 3, '2026-08-01 08:00:00', 'entrada',  80, 0,  80, 'inventario_inicial', NULL, 'Inventario inicial'),
  (2, 2, '2026-09-10 10:30:00', 'salida',   -2, 80, 78, 'venta', 1, 'Venta #1 - Pepsi 500ml'),
  (3, 3, '2026-08-01 08:00:00', 'entrada',  40, 0,  40, 'inventario_inicial', NULL, 'Inventario inicial'),
  (4, 3, '2026-08-01 08:00:00', 'entrada',  60, 0,  60, 'inventario_inicial', NULL, 'Inventario inicial'),
  (5, 3, '2026-08-01 08:00:00', 'entrada', 120, 0, 120, 'inventario_inicial', NULL, 'Inventario inicial'),
  (6, 3, '2026-08-01 08:00:00', 'entrada',  35, 0,  35, 'inventario_inicial', NULL, 'Inventario inicial'),

-- Producto 7: apertura 33 + compra 50 + ventas 5,8 + compra 60 + venta 10 -----
  (7, 3, @f_open, 'entrada',  33, 0,   33, 'inventario_inicial', NULL, 'Inventario inicial'),
  (7, 3, @f_c1,  'entrada',  50, 33,  83, 'compra', 1, 'Compra #1 - Gaseosa Coca-Cola 500ml'),
  (7, 2, @f_v2,  'salida',   -5, 83,  78, 'venta', 2, 'Venta #2 - Gaseosa Coca-Cola 500ml'),
  (7, 2, @f_v7,  'salida',   -8, 78,  70, 'venta', 7, 'Venta #7 - Gaseosa Coca-Cola 500ml'),
  (7, 1, @f_c8,  'entrada',  60, 70, 130, 'compra', 8, 'Compra #8 - Gaseosa Coca-Cola 500ml'),
  (7, 2, @f_v10, 'salida',  -10, 130,120, 'venta', 10, 'Venta #10 - Gaseosa Coca-Cola 500ml'),

-- Producto 8 ------------------------------------------------------------------
  (8, 3, @f_open, 'entrada',  10, 0,  10, 'inventario_inicial', NULL, 'Inventario inicial'),
  (8, 3, @f_c1,  'entrada',  40, 10, 50, 'compra', 1, 'Compra #1 - Agua San Mateo 625ml'),
  (8, 2, @f_v2,  'salida',   -4, 50, 46, 'venta', 2, 'Venta #2 - Agua San Mateo 625ml'),
  (8, 2, @f_v9,  'salida',   -6, 46, 40, 'venta', 9, 'Venta #9 - Agua San Mateo 625ml'),

-- Producto 9 ------------------------------------------------------------------
  (9, 3, @f_open, 'entrada',   4, 0,   4, 'inventario_inicial', NULL, 'Inventario inicial'),
  (9, 3, @f_c2,  'entrada',  15, 4,  19, 'compra', 2, 'Compra #2 - Jugo de naranja Gloria 1L'),
  (9, 2, @f_v3,  'salida',   -3, 19, 16, 'venta', 3, 'Venta #3 - Jugo de naranja Gloria 1L'),
  (9, 2, @f_v7,  'salida',   -2, 16, 14, 'venta', 7, 'Venta #7 - Jugo de naranja Gloria 1L'),
  (9, 1, @f_c8,  'entrada',  15, 14, 29, 'compra', 8, 'Compra #8 - Jugo de naranja Gloria 1L'),
  (9, 2, @f_v10, 'salida',   -4, 29, 25, 'venta', 10, 'Venta #10 - Jugo de naranja Gloria 1L'),

-- Producto 10 -----------------------------------------------------------------
  (10, 3, @f_open, 'entrada', 14, 0,  14, 'inventario_inicial', NULL, 'Inventario inicial'),
  (10, 3, @f_c1,  'entrada',  30, 14, 44, 'compra', 1, 'Compra #1 - Rehidratante Powerade 600ml'),
  (10, 2, @f_v3,  'salida',   -4, 44, 40, 'venta', 3, 'Venta #3 - Rehidratante Powerade 600ml'),
  (10, 1, @f_c8,  'entrada',  20, 40, 60, 'compra', 8, 'Compra #8 - Rehidratante Powerade 600ml'),
  (10, 2, @f_v9,  'salida',   -5, 60, 55, 'venta', 9, 'Venta #9 - Rehidratante Powerade 600ml'),

-- Producto 11 -----------------------------------------------------------------
  (11, 3, @f_open, 'entrada',  3, 0,   3, 'inventario_inicial', NULL, 'Inventario inicial'),
  (11, 1, @f_c3,  'entrada',  12, 3,  15, 'compra', 3, 'Compra #3 - Archivador de palanca A4'),
  (11, 2, @f_v3,  'salida',   -2, 15, 13, 'venta', 3, 'Venta #3 - Archivador de palanca A4'),
  (11, 3, @f_c7,  'entrada',   8, 13, 21, 'compra', 7, 'Compra #7 - Archivador de palanca A4'),
  (11, 2, @f_v10, 'salida',   -3, 21, 18, 'venta', 10, 'Venta #10 - Archivador de palanca A4'),

-- Producto 12 -----------------------------------------------------------------
  (12, 3, @f_open, 'entrada',  7, 0,   7, 'inventario_inicial', NULL, 'Inventario inicial'),
  (12, 3, @f_c7,  'entrada',  25, 7,  32, 'compra', 7, 'Compra #7 - Grapadora metálica M-500'),
  (12, 2, @f_v6,  'salida',   -2, 32, 30, 'venta', 6, 'Venta #6 - Grapadora metálica M-500'),

-- Producto 13 -----------------------------------------------------------------
  (13, 3, @f_open, 'entrada',  4, 0,   4, 'inventario_inicial', NULL, 'Inventario inicial'),
  (13, 1, @f_c3,  'entrada',  10, 4,  14, 'compra', 3, 'Compra #3 - Bolígrafo Pilot Azul (caja x12)'),
  (13, 2, @f_v2,  'salida',   -2, 14, 12, 'venta', 2, 'Venta #2 - Bolígrafo Pilot Azul (caja x12)'),
  (13, 2, @f_v10, 'salida',   -4, 12,  8, 'venta', 10, 'Venta #10 - Bolígrafo Pilot Azul (caja x12)'),

-- Producto 14 -----------------------------------------------------------------
  (14, 3, @f_open, 'entrada',  5, 0,   5, 'inventario_inicial', NULL, 'Inventario inicial'),
  (14, 1, @f_c6,  'entrada',  12, 5,  17, 'compra', 6, 'Compra #6 - Pelota de fútbol sala N°4'),
  (14, 1, @f_v5,  'salida',   -3, 17, 14, 'venta', 5, 'Venta #5 - Pelota de fútbol sala N°4'),
  (14, 2, @f_v8,  'salida',   -2, 14, 12, 'venta', 8, 'Venta #8 - Pelota de fútbol sala N°4'),

-- Producto 15 (sin apertura: su primera entrada es la compra 6) ---------------
  (15, 1, @f_c6,  'entrada',   8, 0,   8, 'compra', 6, 'Compra #6 - Malla para vóley oficial'),
  (15, 1, @f_v5,  'salida',   -2, 8,   6, 'venta', 5, 'Venta #5 - Malla para vóley oficial'),

-- Producto 16 -----------------------------------------------------------------
  (16, 3, @f_open, 'entrada',  4, 0,   4, 'inventario_inicial', NULL, 'Inventario inicial'),
  (16, 1, @f_c6,  'entrada',  15, 4,  19, 'compra', 6, 'Compra #6 - Conos de entrenamiento x10'),
  (16, 1, @f_v5,  'salida',   -4, 19, 15, 'venta', 5, 'Venta #5 - Conos de entrenamiento x10'),

-- Producto 17 -----------------------------------------------------------------
  (17, 3, @f_open, 'entrada',  8, 0,   8, 'inventario_inicial', NULL, 'Inventario inicial'),
  (17, 3, @f_c4,  'entrada',  15, 8,  23, 'compra', 4, 'Compra #4 - Audífonos inalámbricos BT'),
  (17, 2, @f_v4,  'salida',   -2, 23, 21, 'venta', 4, 'Venta #4 - Audífonos inalámbricos BT'),
  (17, 2, @f_v8,  'salida',   -3, 21, 18, 'venta', 8, 'Venta #8 - Audífonos inalámbricos BT'),
  (17, 3, @f_c9,  'entrada',  10, 18, 28, 'compra', 9, 'Compra #9 - Audífonos inalámbricos BT'),

-- Producto 18 -----------------------------------------------------------------
  (18, 3, @f_open, 'entrada', 10, 0,  10, 'inventario_inicial', NULL, 'Inventario inicial'),
  (18, 3, @f_c4,  'entrada',  25, 10, 35, 'compra', 4, 'Compra #4 - Cargador USB-C 20W'),
  (18, 2, @f_v4,  'salida',   -3, 35, 32, 'venta', 4, 'Venta #4 - Cargador USB-C 20W'),
  (18, 2, @f_v8,  'salida',   -2, 32, 30, 'venta', 8, 'Venta #8 - Cargador USB-C 20W'),
  (18, 3, @f_c9,  'entrada',  15, 30, 45, 'compra', 9, 'Compra #9 - Cargador USB-C 20W'),

-- Producto 19 -----------------------------------------------------------------
  (19, 3, @f_open, 'entrada', 13, 0,  13, 'inventario_inicial', NULL, 'Inventario inicial'),
  (19, 3, @f_c4,  'entrada',  20, 13, 33, 'compra', 4, 'Compra #4 - Mouse inalámbrico Logitech M170'),
  (19, 2, @f_v4,  'salida',   -2, 33, 31, 'venta', 4, 'Venta #4 - Mouse inalámbrico Logitech M170'),
  (19, 2, @f_v8,  'salida',   -3, 31, 28, 'venta', 8, 'Venta #8 - Mouse inalámbrico Logitech M170'),
  (19, 3, @f_c9,  'entrada',  12, 28, 40, 'compra', 9, 'Compra #9 - Mouse inalámbrico Logitech M170'),

-- Producto 20 -----------------------------------------------------------------
  (20, 3, @f_open, 'entrada',  1, 0,   1, 'inventario_inicial', NULL, 'Inventario inicial'),
  (20, 3, @f_c5,  'entrada',  12, 1,  13, 'compra', 5, 'Compra #5 - Detergente Bolívar 1kg'),
  (20, 1, @f_v5,  'salida',   -5, 13,  8, 'venta', 5, 'Venta #5 - Detergente Bolívar 1kg'),
  (20, 2, @f_v9,  'salida',   -4, 8,   4, 'venta', 9, 'Venta #9 - Detergente Bolívar 1kg'),

-- Producto 21 -----------------------------------------------------------------
  (21, 3, @f_open, 'entrada', 11, 0,  11, 'inventario_inicial', NULL, 'Inventario inicial'),
  (21, 3, @f_c5,  'entrada',  45, 11, 56, 'compra', 5, 'Compra #5 - Lejía Clorox 1L'),
  (21, 2, @f_v6,  'salida',   -6, 56, 50, 'venta', 6, 'Venta #6 - Lejía Clorox 1L'),
  (21, 2, @f_v9,  'salida',   -5, 50, 45, 'venta', 9, 'Venta #9 - Lejía Clorox 1L'),

-- Producto 22 -----------------------------------------------------------------
  (22, 3, @f_open, 'entrada',  7, 0,   7, 'inventario_inicial', NULL, 'Inventario inicial'),
  (22, 3, @f_c5,  'entrada',  30, 7,  37, 'compra', 5, 'Compra #5 - Papel toalla Elite x2'),
  (22, 2, @f_v6,  'salida',   -4, 37, 33, 'venta', 6, 'Venta #6 - Papel toalla Elite x2'),
  (22, 2, @f_v9,  'salida',   -3, 33, 30, 'venta', 9, 'Venta #9 - Papel toalla Elite x2'),

-- Producto 23 -----------------------------------------------------------------
  (23, 3, @f_open, 'entrada',  4, 0,   4, 'inventario_inicial', NULL, 'Inventario inicial'),
  (23, 1, @f_c3,  'entrada',  10, 4,  14, 'compra', 3, 'Compra #3 - Diccionario Oxford Escolar'),
  (23, 2, @f_v4,  'salida',   -1, 14, 13, 'venta', 4, 'Venta #4 - Diccionario Oxford Escolar'),
  (23, 2, @f_v7,  'salida',   -1, 13, 12, 'venta', 7, 'Venta #7 - Diccionario Oxford Escolar'),

-- Producto 24 -----------------------------------------------------------------
  (24, 3, @f_open, 'entrada',  3, 0,   3, 'inventario_inicial', NULL, 'Inventario inicial'),
  (24, 3, @f_c7,  'entrada',  15, 3,  18, 'compra', 7, 'Compra #7 - Mochila escolar reforzada'),
  (24, 2, @f_v6,  'salida',   -2, 18, 16, 'venta', 6, 'Venta #6 - Mochila escolar reforzada'),
  (24, 2, @f_v10, 'salida',   -2, 16, 14, 'venta', 10, 'Venta #10 - Mochila escolar reforzada'),

-- Producto 25 -----------------------------------------------------------------
  (25, 3, @f_open, 'entrada',  8, 0,   8, 'inventario_inicial', NULL, 'Inventario inicial'),
  (25, 3, @f_c2,  'entrada',  50, 8,  58, 'compra', 2, 'Compra #2 - Arroz Extra Costeño 1kg'),
  (25, 2, @f_v2,  'salida',   -3, 58, 55, 'venta', 2, 'Venta #2 - Arroz Extra Costeño 1kg'),
  (25, 2, @f_v7,  'salida',   -5, 55, 50, 'venta', 7, 'Venta #7 - Arroz Extra Costeño 1kg');

-- =============================================================================
-- 13. VERIFICACIÓN RÁPIDA (aparece en los logs de inicialización de Docker)
-- =============================================================================
SELECT 'productos publicados' AS concepto, COUNT(*) AS total
  FROM productos WHERE activo = 1 AND estado = 'publicado'
UNION ALL SELECT 'productos borrador', COUNT(*) FROM productos WHERE activo = 1 AND estado = 'borrador'
UNION ALL SELECT 'proveedores',        COUNT(*) FROM proveedores
UNION ALL SELECT 'categorias',         COUNT(*) FROM categorias
UNION ALL SELECT 'compras',            COUNT(*) FROM compras
UNION ALL SELECT 'ventas',             COUNT(*) FROM ventas
UNION ALL SELECT 'movimientos kardex', COUNT(*) FROM movimientos_inventario
UNION ALL SELECT 'ingresos caja',      COUNT(*) FROM ingresos
UNION ALL SELECT 'egresos caja',       COUNT(*) FROM egresos;

-- =============================================================================
-- FIN seed_demo.sql
-- =============================================================================
