# CI/CD con GitHub Actions (Semana 16)

## Flujo

| Evento | Workflow | Qué hace |
|---|---|---|
| `pull_request` y `push` a `main` | `.github/workflows/ci.yml` | Sintaxis PHP/JS, PHPUnit con cobertura, lint OpenAPI, integración con MySQL, Docker (compose + salud + humo) |
| Tag `vX.Y.Z` | `.github/workflows/publish-image.yml` | Construye y publica la imagen en GHCR con tag de versión y SHA; registra el digest |
| Semanal | `.github/dependabot.yml` | Propone actualizaciones de Composer, GitHub Actions y Docker |

Un check en rojo bloquea la integración: el PR no se fusiona hasta que los 5 jobs principales pasen.

## Puertas de calidad (quality gates)

1. `Sintaxis PHP` y `Sintaxis JavaScript`: el código se puede interpretar.
2. `Pruebas unitarias`: PHPUnit; publica `coverage.txt` y `coverage.xml` como artefacto.
3. `Contrato OpenAPI`: Redocly valida `docs/openapi.yaml` y genera `api-reference.html` como artefacto.
4. `Integración con MySQL`: crea el esquema, carga el seed y ejecuta la prueba de humo, incluidas 5 ventas simultáneas.
5. `Docker`: construye la imagen, levanta compose, verifica `/api/health` y ejecuta la prueba de humo.

## Permisos y secretos

| Elemento | Valor | Motivo |
|---|---|---|
| `permissions` de `ci.yml` | `contents: read` | El CI solo lee el código |
| `permissions` de `publish-image.yml` | `contents: read`, `packages: write` solo en el job de publicación | Escribir la imagen en GHCR |
| Secretos propios | Ninguno | La publicación usa el `GITHUB_TOKEN` temporal del workflow |
| Actions de terceros | Oficiales de GitHub y de Docker, con versión mayor fijada | Reducir riesgo de cadena de suministro |

## Trazabilidad

`commit → Pull Request → ejecución del workflow → tag → imagen (tag SHA + digest)`.
Tras publicar una versión, anotar aquí el digest real de la imagen:

| Versión | Commit | Digest |
|---|---|---|
| v0.5.1 | `3854c11dc77a8a97ed54542753caddfb2bfb2946` | `sha256:96b713efa5d62573fffe85afd5c4efc1a61abeb9463c7d2d22b025cdda071964` |

## Fallos encontrados y correcciones (real)

- **Prueba de humo dependiente de la zona horaria**: el CI (UTC) y el contenedor (America/Lima) calculaban distinto el "ayer" de un lote vencido; se cambió a `-3 days` (PR #24).
- **Carrera en el número de comprobante**: dos ventas simultáneas obtenían el mismo correlativo; se corrigió con la tabla `correlativos` y se agregó una prueba de 5 ventas concurrentes (PR #23).
