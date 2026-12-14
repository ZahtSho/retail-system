# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

### Known limitations

- Los comprobantes son boletas internas sin IGV 18 % (RN-005 parcial; PR #10 pendiente).
- Correlativo de comprobantes sin bloqueo de concurrencia (Issue #16).
- Compras (PR #12) y finanzas (PR #11) pendientes de integrar.

## [0.4.0] - 2026-12-13

### Added

- IGV 18 % (RN-005, #22): `Retail\Rules\TaxRules` desglosa el total en subtotal e IGV (en céntimos, sin descuadres); `GET /api/invoices` devuelve `subtotal` e `igv` y la pantalla de comprobantes los muestra. No cambia el esquema.
- Correlativo atómico de comprobantes (TK-205, #23): tabla `correlativos` incrementada con un solo `UPDATE` dentro de la transacción de la venta; `Retail\Rules\ComprobanteRules` define el formato `B-0000000001` / `F-…`.
- Migración `database/migrations/003_correlativos_comprobantes.sql`.
- Prueba de humo de 5 ventas simultáneas con sesiones distintas; el CI arranca el servidor con 4 workers.
- Suite PHPUnit: 62 pruebas, 125 aserciones.

### Fixed

- Dos ventas simultáneas podían recibir el mismo número de comprobante y la segunda fallaba con un 500 (Issue #16).

### Upgrade

- Las bases ya creadas deben ejecutar la migración 003; sin ella el cobro falla con "No existe el correlativo de la serie".

### Known limitations

- Los comprobantes son boletas internas; no se distingue factura ni se emite UBL/SUNAT (RN-005 parcial).
- Compras (#12) y finanzas (#11) pendientes de integrar.

## [0.3.0] - YYYY-MM-DD

### Added

- POS y registro de ventas (#15).
- HU-101: alertas y descuentos automáticos por productos próximos a vencer
  (`GET /api/products/expiring`, tramos 10/15/20 % y descuento aplicado en el
  checkout), con control por lote (#14).
- Prueba unitaria de vencimiento `tests/vencimiento_service_test.php`
  (15 verificaciones) ejecutada en CI.
- Pruebas de `SalesService` con dobles (commit y rollback); la suite PHPUnit
  llega a 49 pruebas.

### Changed

- El checkout valida el carrito antes de abrir la transacción y redondea el
  total de la venta a 2 decimales.
- El descuento de stock por lote lanza `ValidationException` en lugar de una
  excepción genérica.
- `SalesService` valida el cajero de la sesión y hace rollback si hay una
  transacción abierta.

## [0.2.1] - YYYY-MM-DD

### Added

- Excepciones de dominio (`Retail\Exceptions`): `NotFoundException`,
  `ValidationException`, `UnauthorizedException` y `ForbiddenException`; los
  servicios ya no usan números HTTP (#21).
- `Retail\Rules\CheckoutRules`: reglas puras del checkout (método de pago,
  carrito, stock, descuento por vencimiento y total) (#21).
- Pruebas unitarias de las reglas, de las