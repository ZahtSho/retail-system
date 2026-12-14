# Guía de estilo del código

Reglas que se revisan en cada Pull Request. Complementan [CONTRIBUTING.md](CONTRIBUTING.md) y `.editorconfig`.

## Principios (Clean Code)

- **Nombres que revelan intención**: `calcularDescuentoPorVencimiento()`, no `calc()` ni `proc2()`.
- **Funciones pequeñas con una sola responsabilidad**: si necesita un "y" para describirse, se divide.
- **Sin números ni textos mágicos**: las constantes tienen nombre (`TaxRules::IGV`, `ComprobanteRules::SERIE_BOLETA`).
- **Sin código muerto ni comentarios que repiten el código**: el comentario explica el *porqué*, no el *qué*.
- **Fallar de forma explícita**: ninguna configuración obligatoria tiene valor por defecto inseguro (`Env::require`).

## Capas del backend

| Capa | Hace | No hace |
|---|---|---|
| `Routes` / `Controllers` | Traducir HTTP a llamadas y respuestas; comprobar el rol (`AuthMiddleware::requireRole`) | Reglas de negocio ni SQL |
| `Services` | Casos de uso y transacciones; lanzan excepciones de dominio | Conocer códigos HTTP |
| `Rules` | Reglas puras (sin base de datos ni sesión), fáciles de probar | Leer `$_SESSION`, `$_POST` ni PDO |
| `Repositories` | SQL con PDO y consultas preparadas | Reglas de negocio |

## PHP

- PSR-12, `declare(strict_types=1)` en clases nuevas y espacio de nombres `Retail\`.
- Un archivo por clase, nombre del archivo igual al de la clase (PSR-4).
- Consultas SQL **siempre preparadas**; nunca concatenar datos del usuario.
- Dinero: operar en céntimos enteros y convertir al final (`TaxRules`).
- Errores de negocio: `NotFoundException` (404), `ValidationException` (400/422), `UnauthorizedException` (401), `ForbiddenException` (403). Un error inesperado se registra con `Logger::error` y se responde 500 genérico con `request_id`.
- Los servicios reciben sus dependencias por el constructor para poder usar dobles en las pruebas.

## JavaScript (frontend)

- Módulos ES, sin frameworks; `const`/`let`, nunca `var`; igualdad estricta (`===`).
- Un directorio por módulo en `frontend/features/<modulo>/`; el código compartido va en `frontend/shared/`.
- Toda llamada al servidor pasa por `shared/js/api.js`; no se usa `fetch` suelto.
- Mostrar datos del usuario con `textContent` o escapándolos, nunca con `innerHTML` sin escapar.

## SQL y base de datos

- Cambios de esquema: editar `database/schema.sql` **y** agregar una migración numerada en `database/migrations/`.
- Las migraciones deben poder repetirse sin error cuando sea posible (idempotentes).

## Pruebas

- Una regla nueva empieza con una prueba que falla (rojo), luego el código mínimo (verde) y después se refactoriza.
- Nombre de la prueba = comportamiento: `testRechazaStockInsuficiente`.
- Una prueba no depende de otra ni de la fecha actual del sistema.
- Antes del PR: `php vendor/bin/phpunit` y, si cambia la API, `bash tests/smoke/api_smoke.sh`.

## Commits y ramas

- Commits semánticos: `feat(modulo):`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
- Ramas cortas desde `main` (ADR-001), un PR pequeño por cambio, *Squash and merge* con los checks en verde.
- Nunca se versionan `.env`, contraseñas, tokens ni datos personales.

## Lista de revisión (Clean Code) para el PR

- [ ] Los nombres se entienden sin leer la implementación.
- [ ] Ninguna función hace más de una cosa.
- [ ] No hay duplicación evidente ni código comentado.
- [ ] Las reglas de negocio están en `Rules`/`Services`, no en controladores ni en el frontend.
- [ ] Hay pruebas para el caso feliz, el rechazo y los límites.
- [ ] Ningún secreto ni dato personal en el diff.
