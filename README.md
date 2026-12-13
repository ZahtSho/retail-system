# retail-system

Sistema de gestión retail (Planet Color): inventario, ventas, compras,
facturación, finanzas y reportes.

- **Backend:** PHP 8.1+ con PDO/MySQL, organizado en capas
  (`Routes → Controllers → Services → Repositories`) y autoload PSR-4.
- **Frontend:** HTML5 + CSS3 + JavaScript vanilla (módulos ES), sin frameworks.
- **Base de datos:** MySQL (scripts versionados en `database/`).

## Estructura

```
retail-system/
├── composer.json              # Autoload PSR-4: Retail\ -> backend/src/
├── .env.example               # Plantilla de variables de entorno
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
│       ├── Middleware/        # Autenticación y CORS
│       ├── Models/            # Entidades planas
│       ├── Repositories/      # SQL con PDO
│       ├── Routes/            # Despacho método HTTP + URL
│       ├── Services/          # Reglas de negocio
│       └── Utils/             # Response, Request, Validator, JWT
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
│   │   ├── finance/
│   │   └── reports/
│   └── shared/
│       ├── components/        # Fragmentos HTML (sidebar)
│       └── js/                # api, auth, helpers, modal, toast, load-component
├── database/                  # schema.sql, seed.sql, migraciones
└── docs/                      # Arquitectura, workflow y OpenAPI
```

## Puesta en marcha

1. Copiar `.env.example` a `.env` y ajustar las credenciales de MySQL (y `DB_PORT` si no es `3306`).
2. Crear la base de datos y cargar los scripts:

   **En CMD / Git Bash:**
   ```bash
   mysql -u root -p --default-character-set=utf8mb4 < database/schema.sql
   mysql -u root -p --default-character-set=utf8mb4 < database/seed_demo.sql
   ```

   **En PowerShell:**
   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -P 3306 --default-character-set=utf8mb4 -e "SOURCE database/schema.sql;"
   C:\xampp\mysql\bin\mysql.exe -u root -P 3306 --default-character-set=utf8mb4 -e "SOURCE database/seed_demo.sql;"
   ```
   *(Si tu usuario `root` tiene contraseña agrega `-p`, y si usas otro puerto cambia `3306` por tu puerto, por ejemplo `3308`.)*

3. Levantar servidor en Backend API PHP (Terminal 1):

   ```bash
   /c/xampp/php/php.exe -S 0.0.0.0:8000 -t backend/public backend/public/router.php
   ```

   ```powershell
   C:\xampp\php\php.exe -S 0.0.0.0:8000 -t backend/public backend/public/router.php
   ```

4. Levantar servidor en Frontend Web (Terminal 2):

   ```bash
   /c/xampp/php/php.exe -S 0.0.0.0:8080 -t frontend
   ```

   ```powershell
   C:\xampp\php\php.exe -S 0.0.0.0:8080 -t frontend
   ```

5. Verificar que la API responde y compartir la URL (en **PowerShell**):

   ```powershell
   Invoke-RestMethod "http://<TU_IP_LAN>:8000/api/ping"
   ```
   *(Obtén `<TU_IP_LAN>` ejecutando `ipconfig`. Si otro equipo en la misma red no puede entrar, habilita los puertos `8080` y `8000` en el Firewall de Windows.)*


## Docker para demo en LAN

Para levantar todo el sistema con Docker y exponerlo a otras laptops de la
red local, sigue la guía [DOCKER_LAN.md](DOCKER_LAN.md).

## Autoload

Las clases viven en el namespace `Retail\` y se autocargan desde `backend/src/`.
Si Composer está disponible:

```bash
composer dump-autoload
```

Sin Composer, `backend/autoload.php` registra un autoloader PSR-4 equivalente.
