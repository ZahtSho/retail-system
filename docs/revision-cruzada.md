# Revisión de código cruzada (Semana 13)

Registro de las observaciones recibidas en los Pull Requests y de cómo se resolvieron.
Los datos de esta tabla salen de las revisiones reales en GitHub; las columnas marcadas
*(completar)* las llena el equipo con el enlace al comentario y el nombre del revisor.
No se debe agregar ninguna fila que no exista en GitHub.

## Escala de prioridad

| Nivel | Significado | Regla |
|---|---|---|
| P0 | Seguridad, pérdida de datos o sistema roto | Bloquea el merge |
| P1 | Defecto funcional o riesgo alto | Se corrige antes del merge |
| P2 | Mejora de calidad o mantenibilidad | Se corrige o se registra con responsable |
| P3 | Sugerencia de estilo | Opcional |

## Matriz de observaciones

| PR | Observación del revisor | Tipo | Prioridad | Decisión | Resolución | Responsable | Enlace |
|---|---|---|---|---|---|---|---|
| #12 (compras) | Falta control de roles en compras e inventario | Seguridad | P0 | Aceptada | `AuthMiddleware::requireRole` en `PurchaseController` e `InventoryController` (administrador, repositor); PR #26 | Autor del PR | *(completar)* |
| #12 (compras) | Migración falla por objetos duplicados y no es repetible | Defecto | P1 | Aceptada | Migración `004` idempotente (columna agregada solo si no existe); PR #26 | Autor del PR | *(completar)* |
| #11 (finanzas) | La migración es incompatible con el `schema.sql` | Defecto | P1 | Aceptada | Se unificó el esquema y se documentó en `database/README.md`; PR #25 | Autor del PR | *(completar)* |
| #11 (finanzas) | `schema.sql` hace DROP y borra datos | Riesgo | P1 | Aceptada | `database/README.md` separa entorno nuevo (schema + seed) de base existente (solo migraciones) y advierte del borrado; PR #25 | Autor del PR | *(completar)* |
| #11 (finanzas) | El dashboard no exige rol administrador | Seguridad | P0 | Aceptada | `requireRole(['administrador'])` en `FinanceController` y prueba de humo 401/200/403; PR #25 | Autor del PR | *(completar)* |
| #11 (finanzas) | Regenerar el id de sesión al iniciar sesión | Seguridad | P1 | Ya resuelta | Ya estaba implementada en #8 (`session_regenerate_id`) | — | *(completar)* |
| #11 (finanzas) | Faltan pruebas funcionales | Pruebas | P2 | Aceptada | `FinanceServiceTest` (11 pruebas) y sección de acceso por rol en la prueba de humo; PR #25 | Autor del PR | *(completar)* |

## Desacuerdo resuelto con evidencia

Los PR #11 y #12 se reescribieron sobre `main` en lugar de integrarse tal cual: sus ramas partían de una base
anterior al squash de #8 y de #21, así que tenían 10 conflictos y no usaban excepciones de dominio.
Se conservó el comportamiento funcional y se reconstruyó con pruebas (PR #25 y #26). Los PR originales
se cerraron con un comentario que enlaza a los que los reemplazan.

## Segunda revisión

| PR | Revisor de la segunda vuelta | Resultado | Enlace |
|---|---|---|---|
| #25 | *(completar)* | *(completar)* | *(completar)* |
| #26 | *(completar)* | *(completar)* | *(completar)* |

## Retrospectiva

Funcionó:
1. Los checks de CI detectaron un fallo real que las pruebas locales no veían (prueba de humo sensible a la zona horaria).
2. Una observación "Changes requested" escrita con ubicación y propuesta se pudo cerrar con un commit y una prueba.

A mejorar:
1. Pedir la revisión cuando el PR aún es pequeño: #11 y #12 acumularon demasiados cambios y terminaron en conflicto.
2. Usar la plantilla de PR completa (Issue, pruebas ejecutadas, riesgos) para que el revisor no tenga que reconstruirlo.

## Deuda diferida

| Tema | Motivo | Responsable |
|---|---|---|
| Ingresos y egresos manuales (RF-2.1/2.2) y fecha de vencimiento al comprar | Fuera del alcance de esta entrega (CH-004) | *(completar)* |
| Sesiones sin estado y ejecutor de migraciones | Documentado en `docs/12factor.md` | *(completar)* |
