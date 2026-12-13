# Planet Color · Demo en red local con Docker

Guía corta para levantar el sistema en una LAN y permitir que compañeros y
evaluadores entren desde sus laptops con distintos roles.

## 1. Requisitos

- Docker Desktop instalado y con el motor de Linux iniciado.
- Estar conectado a la misma red Wi-Fi/LAN que las laptops de los invitados.
- Puertos **8080** (frontend) y **8000** (API) libres en tu PC.

> Los comandos usan Docker Compose v2 (`docker compose`). Si tu instalación
> solo tiene la versión clásica, reemplaza `docker compose` por
> `docker-compose`.

## 2. Levantar los contenedores

Desde la raíz del proyecto:

```powershell
docker compose up -d --build
```

Ver el estado:

```powershell
docker compose ps
```

Ver logs (útil si algo no arranca):

```powershell
docker compose logs -f backend
docker compose logs -f db
```

> La primera vez, MySQL tarda unos segundos en cargar `schema.sql`, las
> migraciones y `seed.sql`. El backend espera a que la base esté sana.

## 3. Ver tu IP local

En PowerShell:

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
  Select-Object InterfaceAlias, IPAddress
```

También puedes ejecutar `ipconfig` y buscar la **Dirección IPv4** de tu
adaptador Wi-Fi/Ethernet (por ejemplo `192.168.1.50`).

## 4. Abrir el puerto en el firewall de Windows

Abre **PowerShell como Administrador** y ejecuta:

```powershell
New-NetFirewallRule `
  -DisplayName "Planet Color LAN" `
  -Direction Inbound `
  -Action Allow `
  -Protocol TCP `
  -LocalPort 8080,8000 `
  -Profile Private
```

> Si Windows clasificó la red como **Pública**, cambia `-Profile Private` por
> `-Profile Any` solo durante la presentación.

Si usas CMD como administrador, el equivalente es:

```cmd
netsh advfirewall firewall add rule name="Planet Color LAN" dir=in action=allow protocol=TCP localport=8080,8000
```

Para eliminar la regla al terminar la presentación:

```powershell
Remove-NetFirewallRule -DisplayName "Planet Color LAN"
```

## 5. Abrir el sistema desde las laptops

Suponiendo que tu IP local es `192.168.1.50`:

| Servicio | URL |
| --- | --- |
| Frontend | `http://192.168.1.50:8080` |
| API (prueba) | `http://192.168.1.50:8000/api/ping` |

El frontend detecta automáticamente el host desde el que se abre y apunta la
API al puerto `8000` de ese mismo host, así que no hay que editar `localhost`
en cada laptop.

Comprueba desde otra laptop con PowerShell:

```powershell
Test-NetConnection 192.168.1.50 -Port 8080
Test-NetConnection 192.168.1.50 -Port 8000
Invoke-RestMethod http://192.168.1.50:8000/api/ping
```

Si `Test-NetConnection` falla, revisa que Docker Desktop esté iniciado, que
ambas laptops estén en la misma red y que la regla de firewall esté activa.

## 6. Usuarios demo (acceso rápido)

Todos usan la contraseña **`admin123`**. En `login.html` también hay tres
botones de acceso rápido para entrar con un clic.

| Perfil | Correo | Rol interno | Acceso principal |
| --- | --- | --- | --- |
| Jefe Administrativo | `admin@planetcolor.test` | `administrador` | Todo el sistema |
| Cajero / Ventas | `vendedor@planetcolor.test` | `vendedor` | Ventas, clientes, facturación |
| Almacén / Compras | `repositor@planetcolor.test` | `repositor` | Productos, pre-carga, compras, proveedores |

## 7. Reiniciar la demo con datos limpios

Para borrar la base de datos y volver a cargar el seed desde cero:

```powershell
docker compose down -v
docker compose up -d --build
```

> `-v` elimina el volumen de MySQL. Úsalo solo cuando quieras reiniciar los
> datos de demostración.

Para detener sin borrar datos:

```powershell
docker compose down
```

## 8. Problemas comunes

- **El puerto 8080 u 8000 está ocupado:** detén el programa que lo esté usando.
  La URL base del frontend apunta fijamente al puerto `8000` de la API.
- **La página carga pero el login falla:** revisa `docker compose logs -f db`;
  si MySQL no terminó de inicializar, espera unos segundos y recarga.
- **Funciona en tu PC pero no en otra:** verifica la IP, la regla de firewall y
  que no estés usando `localhost` en la laptop del invitado.
- **La API responde pero el navegador bloquea la petición:** el CORS del backend
  acepta `localhost`, nombres de equipo y rangos IPv4 privados
  (`10.x`, `172.16-31.x`, `192.168.x`, `169.254.x`).
