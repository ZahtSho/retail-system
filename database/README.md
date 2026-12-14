# database/

- `schema.sql` — Estructura completa de la base de datos `planet_color`
  (tablas, llaves foráneas, índices).
- `seed.sql` — Datos iniciales de prueba (ficticios, sin contraseñas ni datos
  reales).
- `migrations/` — Cambios incrementales aplicados después del esquema base
  (por ejemplo, nuevas columnas o estados).

## Cómo aplicar los scripts

Hay **dos caminos, nunca los dos a la vez**:

**1. Entorno nuevo (desarrollo, Docker, CI): `schema.sql` + `seed.sql`.**
`schema.sql` ya contiene el estado final de todas las tablas, incluidos los
cambios de las migraciones. **No se ejecutan migraciones** después.

```bash
mysql -u root -p < schema.sql
mysql -u root -p < seed.sql
```

> `schema.sql` empieza con `DROP TABLE IF EXISTS`: **borra los datos** de la base
> `planet_color`. Úsalo solo en bases de desarrollo o de prueba, nunca en una
> base con datos reales.

**2. Base de datos ya existente con datos: solo `migrations/`, en orden numérico.**
No se ejecuta `schema.sql`. Cada migración es para bases creadas antes de ese cambio:

```bash
mysql -u root -p planet_color < migrations/001_productos_estado.sql
mysql -u root -p planet_color < migrations/002_lotes_vencimiento.sql
mysql -u root -p planet_color < migrations/003_correlativos_comprobantes.sql
mysql -u root -p planet_color < migrations/004_kardex_compras.sql
```

Al añadir un cambio de esquema: se actualiza `schema.sql` **y** se crea la
siguiente migración numerada (`004_...`), para que ambos caminos terminen igual.

## Convenciones usadas

- Nombres de tabla en `snake_case`, plural (`productos`, `detalle_venta`).
- Toda tabla tiene `id` autoincremental como llave primaria.
- Toda fecha de auditoría usa `TIMESTAMP` con `DEFAULT CURRENT_TIMESTAMP`.
- Las llaves foráneas usan `ON DELETE RESTRICT` salvo que se documente lo
  contrario (para no perder historial de ventas/compras al borrar un
  producto o cliente).
