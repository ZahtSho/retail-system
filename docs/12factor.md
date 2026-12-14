# Matriz 12-Factor (Semana 14)

Estado real del proyecto al momento de este documento. "Parcial" y "Pendiente" son brechas
reconocidas, no incumplimientos ocultos. Verificar cada fila contra el repositorio antes de entregar.

| # | Factor | Estado | Evidencia | Brecha / siguiente paso |
|---|--------|--------|-----------|-------------------------|
| I | Código base | Cumple | Un repositorio, `main` + ramas cortas (ADR-001) | — |
| II | Dependencias | Cumple | `composer.json` + `composer.lock`; imagen con `composer install --no-dev` | Extensiones PHP declaradas solo en el `Dockerfile` (`pdo_mysql`) |
| III | Configuración | Cumple | Credenciales por variables de entorno (`DB_*`) en `compose.yaml` y `.env` local; `.env` no se versiona; `Database::connect()` usa `Env::require` y falla de forma explícita si falta `DB_HOST`, `DB_NAME` o `DB_USER` (`EnvTest`) | — |
| IV | Servicios de apoyo | Cumple | MySQL como recurso adjunto, ubicado por `DB_HOST` (`db` en compose) | — |
| V | Construir, publicar, ejecutar | Cumple | `docker compose build` genera la imagen; releases con tags; `publish-image.yml` publica en GHCR con tag de versión y SHA al crear un tag `vX.Y.Z` | Anotar el digest real tras la primera publicación (`docs/ci-cd.md`) |
| VI | Procesos sin estado | Pendiente | — | Las sesiones PHP se guardan en archivos del contenedor y las fotos en el volumen `uploads`; no es stateless. Alternativas: sesiones en BD/Redis y almacenamiento de objetos |
| VII | Asignación de puertos | Cumple | Apache escucha en el 80 del contenedor; compose lo publica en `${APP_PORT:-8000}` | — |
| VIII | Concurrencia | Pendiente | — | Escalar a varias réplicas exige resolver el factor VI |
| IX | Desechabilidad | Parcial | Arranque rápido; `HEALTHCHECK` y `GET /api/health`; con la BD detenida responde 503 sin texto SQL y 25 s después de reiniciarla vuelve a 200 sin reiniciar la app (13/12/2026) | No se probó el apagado ordenado (SIGTERM) del contenedor |
| X | Paridad dev/prod | Parcial | Misma imagen y MySQL 8.0 en compose y CI | El desarrollo en XAMPP usa MariaDB, que puede diferir de MySQL 8 |
| XI | Logs | Cumple | Apache envía acceso y error a stdout/stderr; `Logger` emite una línea JSON con nivel, mensaje y `request_id`; la respuesta lleva el encabezado `X-Request-Id` y los errores 500 devuelven el mismo `request_id` (`LoggerTest`) | — |
| XII | Procesos administrativos | Parcial | `schema.sql` y `seed.sql` se cargan al crear el volumen | No hay ejecutor de migraciones; `database/migrations/` se aplica a mano |

## Comandos

```bash
docker compose up -d --build --wait   # construir, levantar y esperar a que estén sanos
curl http://localhost:8000/api/health  # {"success":true,"data":{"status":"ok",...}}
docker compose logs -f app             # logs de la aplicación
docker compose down -v                 # detener y borrar volúmenes (reinicia la BD)
```

## Verificación pendiente

Anotar aquí el resultado real de cada comprobación antes de entregar:

- [ ] `docker compose up -d --build --wait` termina con ambos servicios en estado *healthy*
- [ ] `curl http://localhost:8000/api/health` devuelve 200
- [ ] `bash tests/smoke/api_smoke.sh` pasa contra el contenedor
- [ ] Login y navegación en `http://localhost:8000/app/`
- [x] Con `docker compose stop db`, `GET /api/health` devuelve 503 y no expone texto SQL; tras `start db` y 25 s vuelve a 200 (verificado el 13/12/2026)
- [ ] Las imágenes de productos del seed se ven en la tienda

## Brechas conocidas fuera de esta entrega

- **Contenedor como usuario no-root:** el Dockerfile no define USER y Apache corre como root dentro del contenedor. Pasarlo a no-root exige usar un puerto sin privilegios y revisar los permisos de uploads; se deja como mejora.
- **Sesiones y archivos subidos con estado** (factor VI) y **ejecutor de migraciones** (factor XII), descritos en la tabla.
