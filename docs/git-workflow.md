# Estrategia de ramas: Trunk-Based Development

Decisión registrada en `docs/adr/001-trunk-based.md`.

```
main        única rama larga; siempre integrable y verificable
feature/*   ramas cortas (1–2 días) desde main, una intención por rama
fix/*  docs/*  refactor/*   ídem para correcciones, documentación y refactors
```

## Flujo

1. `git switch main && git pull --ff-only`
2. `git switch -c feature/HU-203-ventas`
3. Commits pequeños con formato `tipo(modulo): [TK-ID] descripción`
   (tipos: feat, fix, test, docs, refactor, chore, ci).
4. `git fetch origin && git rebase origin/main` antes de abrir el PR.
5. Pull Request hacia `main` con la plantilla completa y `Closes #<issue>`.
6. CI en verde y al menos una aprobación de alguien distinto del autor.
7. Squash and merge y borrar la rama.
8. Versiones: tags semánticos (`v0.2.0`, `v1.0.0`) sobre `main`.

No se hace push directo a `main`. Si una funcionalidad queda a medias, se oculta
(por ejemplo, con el estado `borrador`) en vez de mantener una rama larga.
