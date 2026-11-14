# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

### Added

- Excepciones de dominio (`Retail\Exceptions`): `NotFoundException`, `ValidationException`, `UnauthorizedException` y `ForbiddenException`; los servicios ya no usan números HTTP.
- `Retail\Rules\CheckoutRules`: reglas puras del checkout (método de pago, carrito, stock, descuento por vencimiento y total).
- Pruebas unitarias de las reglas, de las excepciones y del flujo de `SalesService` con dobles (commit y rollback).
- Docker: `Dockerfile` multi-etapa (PHP 8.2 + Apache), `compose.yaml` con MySQL 8.0, `.dockerignore` y configuración de Apache/PHP.
- Endpoint público `GET /api/health` (200 operativo, 503 si MySQL no responde) y su prueba de humo.
- `docs/12factor.md`: matriz 12-Factor con brechas reconocidas.
- Job `docker` en CI: levanta compose, comprueba la salud y ejecuta el recorrido de humo.

- Autoload PSR-4 mediante `composer.json` y `backend/autoload.php`.
- Archivo `.env.example` y `.gitignore`.
- Estructura de repositorio: `.github/` (plantillas de issues, PR, CODEOWNERS y
  workflow de CI), `.editorconfig`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`,
  `SECURITY.md` y `CHANGELOG.md`.
- Workflow de GitHub Actions para validar sintaxis PHP y JavaScript.
- HU-101: alertas y descuentos automáticos por productos próximos a vencer
  (`GET /api/products/expiring`, tramos 10/15/20 % y descuento aplicado en el
  checkout).

### Changed

- El checkout valida el carrito antes de abrir la transacción y redondea el total de la venta a 2 decimales.
- `SalesService` recibe sus repositorios por el constructor (opcionales, con valores por defecto).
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
