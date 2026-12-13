# ADR-001: Adoptar Trunk-Based Development

- Estado: aceptada
- Fecha: ____ (completar)

## Contexto
El Informe de Unidad I (secciones 2.1.2, 5.2 y 5.3) planteaba GitFlow con `develop` y `release/*`.
La guía de Semana 11 del curso establece Trunk-Based con ramas cortas y no admite mezclar ambos
modelos sin una decisión documentada.

## Decisión
`main` es la única rama larga. Se trabaja en ramas cortas con Pull Request, CI y revisión.
Los entornos DEV/QA/STAGING/PROD del informe se mapean a tags y a la configuración, no a ramas.

## Consecuencias
- Menos conflictos de integración; PRs pequeños y frecuentes.
- Hay que actualizar las secciones 2.1.2, 5.2 y 5.3 del informe.
- Se elimina `develop` del CI.
