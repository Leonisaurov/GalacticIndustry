# Política — Commits y conservación del trabajo

[← Router](../../AGENTS.md) · [Decisiones](../DECISIONS.md) (D-040, D-041)

## Cuándo

- Se commitea el trabajo terminado de una tarea o de un plan aprobado completo.
- Si quedan tareas pendientes, se commitea cada tarea terminada pero no hay
  commit de cierre ni se presenta el plan como terminado.
- Las propuestas pueden registrarse y commitearse como documentación; no se
  implementan ni se marcan aprobadas sin confirmación explícita.
- No se hace `push` salvo que el usuario lo pida.

## Protección del trabajo ajeno

1. Guarda la lista de archivos ya modificados al empezar.
2. No uses `git reset --hard`, `git clean`, `git checkout --` sobre archivos
   modificados, `git stash` ajeno ni `git add .`.
3. Selecciona archivos concretos, inspecciona el diff preparado y comprueba que
   solo incluye trabajo propio.
4. No mezcles varias tareas ni trabajo de otras sesiones en un commit.
5. No commitees generados: `build/`, `jar/`, `res/__deps/`,
   `deps.installed.json`, `R.java`, `Manifest.java`.

## Mensaje

Usa el ID y el título: `T-207: ...` o `UPD-002-T03: ...`. Si el repositorio pide
atribución, añade el pie correspondiente; si el usuario o las instrucciones
locales la niegan, omítelo.

La conservación del trabajo de todas las sesiones tiene prioridad sobre la
limpieza del repositorio.
