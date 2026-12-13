-- =============================================================================
-- 001_productos_estado.sql
-- Agrega el estado del producto para soportar la PRE-CARGA (borradores).
--
--   estado = 'publicado' -> visible en Productos, Ventas, Reportes (comportamiento normal)
--   estado = 'borrador'  -> pre-carga de empleados; OCULTO en todo lo anterior
--
-- Se mantiene `activo` para la baja lógica (eliminar). Son dos conceptos distintos:
--   activo = 0                      -> producto eliminado
--   activo = 1 AND estado='borrador' -> aún no dado de alta
--
-- Los productos que ya existen quedan automáticamente como 'publicado'
-- (por el DEFAULT), así que nada cambia para el catálogo actual.
--
-- Script IDEMPOTENTE: se puede ejecutar varias veces (por ejemplo, durante
-- la inicialización automática de MySQL en Docker) sin duplicar columnas.
-- =============================================================================

USE planet_color;

-- Columna productos.estado -------------------------------------------------
SET @columna_estado := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'productos'
    AND COLUMN_NAME = 'estado'
);

SET @sql := IF(
  @columna_estado = 0,
  'ALTER TABLE productos ADD COLUMN estado ENUM(''borrador'', ''publicado'') NOT NULL DEFAULT ''publicado'' COMMENT ''borrador = pre-carga de empleados (oculto); publicado = visible en tienda'' AFTER activo',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Índice idx_productos_estado ----------------------------------------------
SET @indice_estado := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'productos'
    AND INDEX_NAME = 'idx_productos_estado'
);

SET @sql := IF(
  @indice_estado = 0,
  'CREATE INDEX idx_productos_estado ON productos(estado, activo)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
