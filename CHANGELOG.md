# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

## [0.5.2] - 2026-12-13

### Fixed

- Zona horaria (Issue #35): la sesión de MySQL usa el mismo desfase que PHP (`Database::comandoZonaHoraria`). Antes, `NOW()` y las columnas `TIMESTAMP` se guardaban en UTC mientras la aplicación usaba America/Lima, y los movimientos del Kardex hechos por la noche aparecían con la fecha del día siguiente. Los registros anteriores no se modifican.

### Added

- `DatabaseTimezoneTest`: pruebas del comando de zona horaria; la suite PHPUnit llega a 104 pruebas.
- `docs/pruebas-api.md`: matriz de solicitudes y respuestas reales de la API y brechas encontradas.

### Changed

- `docs/12factor.md`: el factor IX registra la prueba de base detenida (503 sin texto SQL y recuperación a los 25 s) y se documenta la brecha del contenedor sin usuario root.
## [0.5.1] - 2026-12-13

### Added

- CI: reporte de cobertura de PHPUnit (`pcov`) publicado como artefacto, y job de lint del contrato OpenAPI con Redocly que genera `api-reference.html` (`redocly.yaml`).
- Workflow `publish-image.yml`: al crear un tag `vX.Y.Z` publica la imagen en GHCR con tag de versión y SHA, y registra el digest.
- Dependabot semanal para Composer, GitHub Actions y Docker.
- `Retail\Utils\Logger` (logs JSON en una línea) y `RequestContext`: cada respuesta lleva `X-Request-Id` y los errores 500 devuelven el mismo `request_id`.
- Pruebas `EnvTest` y `LoggerTest`; la suite PHPUnit llega a 101 pruebas.
- Documentación: `CODE_STYLE.md`, `docs/ci-cd.md` y `docs/revision-cruzada.md` (matriz de observaciones P0 a P3).

### Changed

- `Database::connect()` exige `DB_HOST`, `DB_NAME` y `DB_USER` (`Env::require`) y falla de forma explícita en lugar de usar `localhost`/`root`.
- `docs/12factor.md`: los factores III, V y XI pasan a "Cumple".

### Fixed

- `docs/openapi.yaml`: dos descripciones con comas sin comillas rompían el lint.
## [0.5.0] - 2026-12-13

### Added

- Kardex de inventario (RF-1.11): tabla `movimientos_inventario`; las ventas registran una salida por línea y las compras una entrada, dentro de la misma transacción que cambia el stock. Consulta en `GET /api/inventory/movements` (filtros por producto, tipo, origen y fechas) y pantalla Kardex. `Retail\Rules\KardexRules` calcula los movimientos (ADR-003).
- Registro de compras a proveedores (RF-2.4, #12 reescrito sobre `main`): `POST /api/purchases` suma stock, deja la entrada en el Kardex y genera el egreso de caja con su comprobante.
- Migración `database/migrations/004_kardex_compras.sql`.
- Pruebas `KardexRulesTest`, `InventoryServiceTest` y `PurchaseServiceTest`, y comprobaciones de compras, Kardex y roles en la prueba de humo.
- Dashboard financiero (HU-301, #11): resumen y balance del periodo, serie de ingresos y egresos por día, top de productos, alertas de stock y movimientos, con filtros por fechas y categoría y exportación CSV/PDF.
- `FinanceServiceTest`: pruebas de los cálculos del dashboard (balance, serie por día, movimientos sin duplicar ventas) y de las validaciones de filtros y egresos.
- Prueba de humo del control de acceso: finanzas responde 401 sin sesión, 403 al vendedor y 200 al administrador.

### Changed

- Compras y Kardex solo para `administrador` y `repositor`; finanzas solo para `administrador`.
- Los endpoints de finanzas (`/finance/*`, `/income`, `/expenses`) exigen el rol `administrador` (revisión de #11 y #12).
- `FinanceService` usa excepciones de dominio (`ValidationException`) y recibe sus repositorios por el constructor.
- `database/README.md` separa los dos caminos: entorno nuevo (`schema.sql` + `seed.sql`, sin migraciones) o base existente (solo migraciones), y advierte que `schema.sql` borra datos.
- `seed.sql`: ventas, ingresos, facturas y egresos de demostración con fechas relativas para que el dashboard tenga datos.

### Known limitations

- Los comprobantes son boletas internas; no se distingue factura ni se emite UBL/SUNAT (RN-005 parcial).
- Lo comprado entra como stock sin lote: no se registra fecha de vencimiento al comprar, así que un producto perecible comprado no genera alertas de vencimiento hasta cargar su lote.
- Los ajustes manuales de stock y el inventario inicial no generan movimiento en el Kardex todavía.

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

## [0.3.0] - 2026-12-13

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

## [0.2.1] - 2026-12-13

### Added

- Excepciones de dominio (`Retail\Exceptions`): `NotFoundException`,
  `ValidationException`, `UnauthorizedException` y `ForbiddenException`; los
  servicios ya no usan números HTTP (#21).
- `Retail\Rules\CheckoutRules`: reglas puras del checkout (método de pago,
  carrito, stock, descuento por vencimiento y total) (#21).
- Pruebas unitarias de las reglas y de las excepciones de dominio (PHPUnit en CI).
- Docker: `Dockerfile`, `compose.yaml` y endpoint `GET /api/health` para
  levantar la aplicación y MySQL con un solo comando (#18).

### Changed

- Los servicios lanzan excepciones de dominio y los controladores las traducen
  a HTTP con `Response::fromException`.

## [0.2.0] - 2026-12-13

### Added

- Arquitectura modular en capas (`Routes → Controllers → Services →
  Repositories`) con autoload PSR-4 mediante `composer.json` y
  `backend/autoload.php` (#8).
- Sesión y autenticación con control de acceso por rol (#8).
- Archivo `.env.example` y `.gitignore`.
- Estructura de repositorio: `.github/` (plantillas de issues, PR, CODEOWNERS y
  workflow de CI), `.editorconfig`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`,
  `SECURITY.md` y `CHANGELOG.md`.
- Workflow de GitHub Actions para validar sintaxis PHP y JavaScript.

### Changed

- Backend reorganizado en `backend/src/` con namespaces `Retail\`.
- Frontend reorganizado por funcionalidad en `frontend/features/<modulo>/`.
- Código compartido del frontend movido a `frontend/shared/`.
- Configuración y middleware convertidos en clases (`Env`, `AuthMiddleware`,
  `CorsMiddleware`).
- README, `docs/architecture.md`, `database/README.md` y `.clinerules`
  actualizados a la nueva estructura.

### Removed

- `backend/config.php` (conexión `mysqli` legacy).
- `backend/middleware/validate.middleware.php` (sin uso).
- `database/retail.sql` (esquema legacy sustituido por `schema.sql`).
- Imágenes duplicadas en `frontend/assets/images/`.
