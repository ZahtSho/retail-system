# ADR-002: Excepciones de dominio, reglas puras e inyección de dependencias

- Estado: aceptada
- Fecha: ____ (completar)

## Contexto
Los servicios lanzaban `Exception($mensaje, 404)`, mezclando la regla de negocio con el código HTTP
(contradice `docs/architecture.md`). Además construían sus repositorios con `new` en el constructor,
lo que impedía probarlos sin una base de datos, y parte de las reglas del checkout vivía dentro de un
repositorio.

## Decisión
- Excepciones por significado (`NotFoundException`, `ValidationException`, ...). Su código sigue siendo
  el estado HTTP, así `Response::fromException` no cambia.
- Reglas de negocio puras en `Retail\Rules` (primera: `CheckoutRules`), reutilizadas por el servicio
  y por el repositorio.
- `SalesService` recibe sus repositorios por constructor (opcionales, con valores por defecto).

## Consecuencias
- Las reglas y el flujo del checkout se prueban sin base de datos.
- Los demás servicios se irán migrando al mismo patrón en PRs posteriores.
- Un 400 por stock insuficiente se mantiene (no se cambió a 409) para no alterar el contrato actual.
