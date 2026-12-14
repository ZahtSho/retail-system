-- Kardex y compras (RF-1.11, RF-2.4): tabla de movimientos de inventario y
-- comprobante en los egresos. Solo para bases ya creadas (el entorno nuevo usa schema.sql).
-- Ejecutar una sola vez sobre la base "planet_color":
--   mysql -u root -p planet_color < database/migrations/004_kardex_compras.sql

CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  producto_id     INT UNSIGNED NOT NULL,
  usuario_id      INT UNSIGNED NOT NULL,
  fecha           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tipo            ENUM('entrada','salida','ajuste') NOT NULL,
  cantidad        INT          NOT NULL COMMENT 'Positiva en entradas; negativa en salidas',
  stock_anterior  INT          NOT NULL,
  stock_nuevo     INT          NOT NULL,
  origen          ENUM('compra','venta','ajuste','inventario_inicial','devolucion') NOT NULL DEFAULT 'ajuste',
  referencia_id   INT UNSIGNED NULL COMMENT 'ID de la compra o venta que originó el movimiento',
  motivo          VARCHAR(255) NULL,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_movimientos_producto
    FOREIGN KEY (producto_id) REFERENCES productos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_movimientos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_movimientos_producto_fecha (producto_id, fecha),
  INDEX idx_movimientos_fecha (fecha),
  INDEX idx_movimientos_origen (origen, referencia_id)
) ENGINE = InnoDB;

-- Agrega la columna solo si todavía no existe (la migración se puede repetir).
SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'egresos' AND COLUMN_NAME = 'comprobante');
SET @sql := IF(@existe = 0,
  'ALTER TABLE egresos ADD COLUMN comprobante VARCHAR(100) NULL COMMENT ''Número o referencia del comprobante del proveedor'' AFTER motivo',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
