-- Contador atómico de comprobantes (TK-205, Issue #16).
-- Ejecutar una sola vez sobre la base "planet_color":
--   mysql -u root -p planet_color < database/migrations/003_correlativos_comprobantes.sql

CREATE TABLE IF NOT EXISTS correlativos (
  serie   VARCHAR(10)     NOT NULL PRIMARY KEY COMMENT 'B = boleta, F = factura',
  ultimo  BIGINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE = InnoDB;

-- Continúa desde el mayor número ya emitido de cada serie (no repite ni salta).
INSERT INTO correlativos (serie, ultimo)
SELECT s.serie,
       COALESCE((SELECT MAX(CAST(SUBSTRING(f.numero, 3) AS UNSIGNED))
                 FROM facturas f WHERE f.numero LIKE CONCAT(s.serie, '-%')), 0)
FROM (SELECT 'B' AS serie UNION ALL SELECT 'F') s
ON DUPLICATE KEY UPDATE ultimo = GREATEST(correlativos.ultimo, VALUES(ultimo));
