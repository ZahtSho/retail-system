# retail-system

Sistema de gestión retail (Planet Color): inventario, ventas, compras,
facturación, finanzas y reportes.

- **Backend:** PHP 8.1+ con PDO/MySQL, organizado en capas
  (`Routes → Controllers → Services → Repositories`) y autoload PSR-4.
- **Frontend:** HTML5 + CSS3 + JavaScript vanilla (módulos ES), sin frameworks.
- **Base de datos:** MySQL (scripts versionados en `database/`).

## Estado del proyecto (v0.5.1)

| Módulo | Estado | Referencia |
|---|---|---|
| Arquitectura modular, sesión y autenticación | Hecho | #8 |
| Docker, `compose.yaml` y `/api/health` | Hecho | #18 |
| Excepciones de dominio, reglas e inyección (TDD) | Hecho | #21 |
| POS y ventas | Hecho | #15 |
| Inventario con vencimiento y lotes (RN-001) | Hecho | #14 |
| IGV 18 % (desglose en comprobantes) | Hecho | #22 |
| Correlativo atómico de comprobantes | Hecho | #23 |
| Compras a proveedores (stock, egreso y comprobante) | Hecho | #12 |
| Kardex de inventario (entradas y salidas) | Hecho | #12 |
| Finanzas: dashboard, filtros y reportes (solo administrador) | Hecho | #11 |
| Factura (distinta de boleta), UBL/SUNAT | Fuera de alcance | CH-004 |
| 2FA por SMS, pasarelas de pago, modo sin conexión | Fuera de alcance | CH-004 |

Historial de cambios: [CHANGELOG.md](CHANGELOG.md).

## Estructura

```
retail-system/
├── composer.json              # Autoload PSR-4: Retail\ -> backend/src/
├── phpunit.xml                # Configuración de PHPUnit
├── .env.example               # Plantilla de variables de entorno
├── Dockerfile                 # Imagen multi-etapa (PHP 8.2 + Apache)
├── compose.yaml               # App + MySQL 8.0
├── docker/                    # Configuración de Apache y PHP
├── .github/                   # CI (GitHub Actions), plantillas y CODEOWNERS
├── backend/
│   ├── autoload.php           # Autoload PSR-4 (fallback sin Composer)
│   ├── public/                # Document root
│   │   ├── index.php          # Front controller
│   │   ├── router.php         # Router para `php -S`
│   │   ├── .htaccess
│   │   └── uploads/           # Imágenes de productos
│   └── src/
│       ├── Config/            # Database (PDO) y Env (.env)
│       ├── Controllers/       # Traducción HTTP <-> PHP
│       ├── Exceptions/        # Excepciones de dominio (404, 400/422, 401, 403)
│       ├── Middleware/        # Autenticación y CORS
│       ├── Models/            # Entidades planas
│       ├── Repositories/      # SQL con PDO (consultas preparadas)
│       ├── Routes/            # Despacho método HTTP + URL
│       ├── Rules/             # Reglas de negocio puras (checkout, IGV, comprobantes)
│       ├── Services/          # Casos de uso y transacciones
│       └── Utils/             # Response, Request, Validator, ExpiryPolicy, ProductSearch
├── frontend/
│   ├── index.html
│   ├── assets/css/            # Estilos globales
│   ├── features/              # Un directorio por módulo (HTML + JS)
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── products/
│   │   ├── drafts/
│   │   ├── sales/
│   │   ├── purchases/
│   │   ├── customers/
│   │   ├── suppliers/
│   │   ├── invoices/
│   │   ├── inventory/         # Kardex
│   │   ├── finance/
│   │   └── reports/
│   └── shared/
│       ├── components/        # Fragmentos HTML (sidebar)
│       └── js/                # api, auth, helpers, modal, toast, load-component
├── database/                  # schema.sql, seed.sql, migraciones
├── tests/
│   ├── Unit/                  # Pruebas PHPUnit (reglas, excepciones, servicios)
│   ├── smoke/                 # Prueba de humo de la API contra MySQL real
│   └── vencimiento_service_test.php   # Verificaciones de RN-001
└── docs/                      # Arquitectura, workflow, ADR, 12 factores y OpenAPI
```

## Puesta en marcha

1. Copiar `.env.example` a `.env` y ajustar las credenciales de MySQL.
2. Crear la base de datos y cargar los scripts:

   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```

   Si ya tenías la base creada, aplica las migraciones pendientes en orden
   (ver `database/README.md`); la `003` crea el contador de comprobantes y la `004` el Kardex.

3. Servir el backend (desarrollo):

   ```bash
   php -S localhost:8000 -t backend/public backend/public/router.php
   ```

4. Abrir `frontend/index.html` desde un servidor web (Apache/XAMPP o
   `php -S`) para que los módulos ES y `fetch()` funcionen.

En producción, el document root de Apache debe apuntar a `backend/public/`.
El frontend se sirve como archivos estáticos.

## Con Docker

Requiere Docker con Compose v2. No necesita PHP ni MySQL instalados.

```bash
docker compose up -d --build --wait
```

- Aplicación: <http://localhost:8000/app/> (usuario de demostración `admin@planetcolor.test` / `admin123`, solo desarrollo)
- API: <http://localhost:8000/api> · salud: <http://localhost:8000/api/health>
- Detener: `docker compose down` (añade `-v` para borrar también la base de datos)

La base se crea desde `database/schema.sql` y `database/seed.sql` solo la primera vez (volumen vacío).
Para cambiar el puerto o las credenciales de desarrollo, ver las variables `DOCKER_*` y `APP_PORT` en `.env.example`.
Estado de los 12 factores: [docs/12factor.md](docs/12factor.md).

## Pruebas

```bash
composer install
php vendor/bin/phpunit                  # pruebas unitarias (101 pruebas)
php tests/vencimiento_service_test.php  # verificaciones de RN-001
BASE=http://localhost:8000 bash tests/smoke/api_smoke.sh   # humo contra la API (requiere curl y jq)
```

La integración continua ejecuta, en cada PR hacia `main`: sintaxis de PHP y
JavaScript, pruebas unitarias, integración con MySQL (esquema, datos y
prueba de humo, incluidas ventas simultáneas) y construcción con Docker.

## Flujo de trabajo

Trunk-Based Development: ramas cortas desde `main`, un PR pequeño por cambio,
revisión de código y *Squash and merge* con los checks en verde. Detalle en
[docs/git-workflow.md](docs/git-workflow.md) y
[docs/adr/001-trunk-based.md](docs/adr/001-trunk-based.md). Para contribuir,
ver [CONTRIBUTING.md](CONTRIBUTING.md).

## Autoload

Las clases viven en el namespace `Retail\` y se autocargan desde `backend/src/`.
Si Composer está disponible:

```bash
composer dump-autoload
```

Sin Composer, `backend/autoload.php` registra un autoloader PSR-4 equivalente.