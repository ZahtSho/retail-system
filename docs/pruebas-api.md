# Pruebas de la API con curl (Semana 15)

Comparación del contrato `docs/openapi.yaml` con el comportamiento real del backend.
Fecha de la ejecución: 13/12/2026. Entorno: `docker compose up -d --build --wait`
(imagen construida desde `main`, MySQL 8.0), base cargada con `schema.sql` y `seed.sql`.
Usuarios de demostración del seed; no son credenciales reales.

## Matriz de solicitudes y respuestas

| # | Solicitud | Sesión | Esperado | Obtenido | Observación |
|---|---|---|---|---|---|
| 1 | `GET /api/health` | ninguna | 200 | 200 | `database: up` |
| 2 | `POST /api/auth/login` (administrador) | ninguna | 200 | 200 | rol `administrador`; la sesión se regenera (dos `Set-Cookie`) |
| 3 | `GET /api/products` | administrador | 200 | 200 | 6 productos con descuento por vencimiento (Powerade 20 %, Pepsi 10 %) |
| 4 | `GET /api/inventory/movements` | administrador | 200 | 200 | 1 entrada de la compra #1 (Pepsi, stock 77 a 87) |
| 5 | `GET /api/finance/dashboard` | administrador | 200 | 200 | resumen, serie por día, top de productos, alertas y movimientos |
| 6 | `POST /api/auth/login` (vendedor) | ninguna | 200 | 200 | rol `vendedor` |
| 7 | `GET /api/finance/dashboard` | vendedor | 403 | 403 | "Acceso denegado: permisos insuficientes" |
| 8 | `GET /api/inventory/movements` | vendedor | 403 | 403 | igual |
| 9 | `GET /api/products` | sin sesión | 401 | 401 | "No autenticado" |
| 10 | `GET /api/health` con la base detenida | ninguna | 503 | 503 | `database: down`, sin texto SQL |
| 11 | `GET /api/health` 25 s después de reiniciar la base | ninguna | 200 | 200 | la aplicación se reconecta sin reiniciarse |

Cada respuesta incluye el encabezado `X-Request-Id`.

## Hallazgos

- **Control de acceso:** coincide con el contrato. 401 sin sesión, 200 al administrador y 403 al vendedor en finanzas y Kardex.
- **Zona horaria:** `created_at` y las fechas del Kardex salen en UTC (por ejemplo `2026-12-14 00:57:42`), mientras la aplicación usa America/Lima (`20:57-05:00`). Por la noche las fechas pueden verse un día adelantadas. Es la misma causa del fallo que tuvo la prueba de humo en el CI (PR #24). Corrección pendiente: fijar la zona horaria de MySQL y de la aplicación en el mismo valor (Issue #35).
- Los caracteres como `Ã©` que se ven en la consola de PowerShell son la forma en que se muestra el UTF-8; los datos no están dañados.

## Cómo repetirlo

```powershell
Set-Content -Path login-admin.json -Value '{"email":"admin@planetcolor.test","password":"admin123"}' -Encoding ascii
curl.exe -i -c admin.txt -X POST http://localhost:8000/api/auth/login -H "Content-Type: application/json" --data-binary "@login-admin.json"
curl.exe -i -b admin.txt http://localhost:8000/api/inventory/movements
Remove-Item login-admin.json, admin.txt
```
