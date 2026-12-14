# ADR-003: Kardex en la misma transacción que el stock

- **Estado:** aceptada
- **Contexto:** RF-1.11 exige un Kardex: cada entrada o salida de stock debe quedar registrada. RF-2.4 exige registrar compras a proveedores.

## Decisión

1. Tabla `movimientos_inventario` con `stock_anterior`, `stock_nuevo`, `tipo`, `origen` y `referencia_id` (la compra o la venta).
2. Las **ventas** (`SalesService`) y las **compras** (`PurchaseService`) escriben el movimiento **dentro de la misma transacción** que cambia el stock. Si falla el Kardex, se revierte todo: no puede haber stock cambiado sin su movimiento.
3. El cálculo de cada movimiento es una regla pura (`KardexRules`), probada sin base de datos.
4. Una compra genera además un egreso de caja (`motivo = 'Compra'`, con `compra_id`).
5. El Kardex lo consultan `administrador` y `repositor`; registrar compras, los mismos roles.

## Consecuencias

- Lo comprado entra como **stock sin lote**: no se registra fecha de vencimiento al comprar, así que un producto perecible comprado no genera alertas de vencimiento hasta que se cargue su lote. Limitación conocida; ver CHANGELOG.
- Los ajustes manuales de stock y el inventario inicial no generan movimiento todavía (`tipo = 'ajuste'` y `origen = 'inventario_inicial'` quedan previstos en el esquema).
- Cambia el esquema: migración `004_kardex_compras.sql` y actualización de `schema.sql`.
