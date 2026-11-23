# Junie — Auditoría por frentes

Guía operativa para auditorías profundas por frentes paralelos, con fases de
descubrimiento y ejecución, muestras negativas y rondas sucesivas sin repetir.
Complementa `orchestration.md` y `subagent-delegation.md`.

## Cuándo usar esta guía

Usa esta guía cuando el usuario pida:
- Una auditoría profunda o revisión completa del producto.
- Verificar la paridad Java ↔ web.
- Revisar coherencia entre sistemas (matemática, economía, reglas críticas).
- "Dale otra revisada" después de una auditoría anterior.

No la uses para:
- Tareas de implementación directa (usa `subagent-delegation.md`).
- Investigación puntual de un solo archivo (usa un subagente investigador simple).
- Verificación de un cambio específico (usa `verification.md`).

## Fase 1 — Descubrimiento (solo informes)

En esta fase **no se modifica nada**. El objetivo es lanzar subagentes por frente,
consolidar hallazgos y entregar un informe al usuario para que decida si se resuelve.

### Flujo

1. **Identifica los frentes aplicables** según el alcance de la auditoría.
2. **Lanza subagentes en paralelo** (uno por frente, sin solapar).
3. **Consolida los informes** en una tabla unificada por frente.
4. **Entrega al usuario** con la pregunta: «¿resuelvo todo?».

### Encargo a subagente auditor

Cada subagente recibe un encargo con esta estructura:

```
## Frente: [nombre del frente, ej. "Render / UI / HUD"]

## Instrucciones
- Solo lectura. No propongas soluciones, solo descubrimientos.
- Máximo ~1200 palabras.
- Carga la skill `gi-game`.
- Aplica el contraste obligatorio (IMPLEMENTADA/PARCIAL/AUSENTE/POR VERIFICAR).

## Rutas exactas
- src/com/example/codegame/PlayHud.java
- src/com/example/codegame/UiKit.java
- src/com/example/codegame/OverlayRenderer.java
- web/js/render/ (si aplica paridad)

## Ya leído
- docs/systems/ui.md (ficha del sistema)
- docs/INDEX.md (tabla rápida, fila correspondiente)

## Formato de salida
Tabla con columnas:
| ID | Hallazgo | Evidencia (archivo:línea) | Gravedad | Veredicto |

Incluye **muestras negativas**: qué comprobaste y estaba bien.
Ejemplo: "ID: N-1 | Veredicto: OK | Se verificó que PlayHud actualiza FPS cada 60s."

## Done
- Tabla con hallazgos y muestras negativas.
- Máximo ~1200 palabras.
- Sin propuestas de solución.
```

### Frentes estándar

Elige los que apliquen al alcance de la auditoría:

| # | Frente | Sistemas relacionados |
|---|---|---|
| 1 | Render / UI / HUD / efectos / partículas | ui, web |
| 2 | Input / controles / joystick / slider / taps / teclado | ui, flight |
| 3 | Autopilot / mining / tractor / misiles / combate | autopilot, mining |
| 4 | Estaciones / economía / mercado / precios / docking | stations, economy |
| 5 | Universo / warp / misiones / agentes | universe, contracts, agents |
| 6 | Persistencia / guardado / migración / atomicidad | persistence |
| 7 | Audio / accesibilidad | audio, accessibility |
| 8 | Matemática / determinismo / float vs double / LUT / atan2 | flight, mining, web |
| 9 | Interiores / NPCs / cámara / geometría | interiors, navigation |

### Paralelización

- Lanza todos los frentes independientes en **un solo bloque** de subagentes.
- No repitas un frente ya cubierto en la ronda actual.
- Si un subagente falla, reanúdalo con el mismo contexto antes de lanzar otro.

## Estructura del informe consolidado

El orquestador consolida los informes de todos los frentes en un solo documento:

```markdown
## Auditoría consolidada — Ronda 1

### Frente: Render / UI / HUD

| ID | Hallazgo | Evidencia | Gravedad | Veredicto |
|---|---|---|---|---|
| A-1 | El HUD no actualiza el combustible en tiempo real | PlayHud.java:234 | Alta | CONFIRMADO |
| A-2 | OverlayRenderer dibuja partículas fuera de pantalla | OverlayRenderer.java:89 | Media | CONFIRMADO |
| N-1 | PlayHud actualiza FPS correctamente cada 60s | PlayHud.java:156 | — | OK |
| N-2 | UiKit usa colores accesibles para texto | UiKit.java:45 | — | OK |

### Frente: Matemática / determinismo

| ID | Hallazgo | Evidencia | Gravedad | Veredicto |
|---|---|---|---|---|
| M-1 | MathUtils.LUT usa float, web usa double | MathUtils.java:12, web/js/math.js:45 | Alta | CONFIRMADO |
| N-3 | atan2 en Java y web producen mismo resultado | MathUtils.java:78, web/js/math.js:90 | — | OK |

### Resumen
- Hallazgos confirmados: 3
- Muestras negativas (OK): 4
- Frentes cubiertos: 2 de 9

¿Resuelvo todo?
```

### Gravedad

| Nivel | Criterio |
|---|---|
| **Crítica** | Rompe funcionalidad core o causa pérdida de datos. |
| **Alta** | Funcionalidad incorrecta pero con workaround. |
| **Media** | Comportamiento inesperado en casos edge. |
| **Baja** | Estético, de rendimiento menor, o documentación. |

### Veredicto

| Veredicto | Significado |
|---|---|
| **CONFIRMADO** | Hay evidencia ejecutable o `archivo:línea` que lo respalda. |
| **INCIERTO** | No hay evidencia suficiente. No se aprueba como hallazgo. |
| **OK** | Muestra negativa: se comprobó y estaba bien. |

## Fase 2 — Ejecución (tras aprobación del usuario)

Tras la aprobación del usuario, el auditor entra en modo ejecución: **cubre todo,
no pares hasta terminar**.

### Flujo

1. **Secuencia las correcciones** por dependencia (matemática antes de render, etc.).
2. **Delega cada corrección** a un subagente implementador con alcance acotado.
3. **Verifica cada corrección** con evidencia ejecutable.
4. **Confirma al final** con evidencia que todo está cubierto.

### Reglas de ejecución

- Un hallazgo «menor» también se cubre si es accionable.
- Las únicas excepciones son las decisiones del usuario y las diferencias de
  plataforma documentadas: se nombran una por una y se justifican.
- Si la web está más avanzada que el APK, porta lo nuevo a Java.
- Si Java va delante, porta a la web.
- Frases prohibidas: «lo dejamos aquí», «para otra sesión», «no urgente», «cerramos».

### Verificación de cierre

Antes de decir «listo»:
1. Verifica que cada hallazgo tiene su corrección con evidencia.
2. Ejecuta `tcr -c 3 -m 2G -r 128M apkc build --inc`.
3. Ejecuta `java -cp "build/classes:jar/*" com.example.codegame.SelfTest`.
4. Ejecuta `node web/test/run_tests.mjs` (si hay cambios web).
5. Ejecuta `python3 tools/check-docs.py`.
6. Sincroniza panel: `python3 tools/sync-dashboard.py` + `--check`.

## Rondas sucesivas (sin repetir frente)

Cuando el usuario pida «vuelve a darle otra revisada», es una nueva ronda,
**no relanzar el mismo frente con el mismo título**.

### Reglas para ronda N (N > 1)

1. **Escribe en el encargo** qué frentes ya se cubrieron y qué hallazgos se
   confirmaron, para que el auditor no los redescubra.
2. **Cambia el ángulo**: otra capa, otro tipo de dato, otra condición límite,
   o profundiza donde las **muestras negativas** fueran débiles.
3. **Numera el título** del subagente (`Auditoría R2 — persistencia: atomicidad`),
   nunca repitas el título de la ronda anterior.
4. **Si no hay nada nuevo que decir**, dilo y termina la ronda: no lances un
   subagente «por llenar el puesto».

### Ejemplo de evolución de rondas

- Ronda 1: "Render / UI / HUD / efectos / partículas" → hallazgos A-1, A-2.
- Ronda 2: "Render R2: validación de coordenadas y clipping en bordes" →
  profundiza en el clipping que la R1 solo mencionó como muestra negativa débil.
- Ronda 3: "Render R3: paridad Java↔web en shaders y batch rendering" →
  cambia a la capa de paridad entre plataformas.

## Integración con el sistema de continuidad

La auditoría se integra con `continuity.py`:

1. **Abre sesión** con `python3 tools/continuity.py new-session ...` si no existe.
2. **Reserva la tarea** con `python3 tools/continuity.py claim ...` (exige
   `approval.explicit=true` con evidencia).
3. **Documenta los hallazgos** en `docs/sessions/S-XXX.md`.
4. **Actualiza el tracker** solo tras aprobación del usuario.
5. **Sincroniza** con `python3 tools/sync-dashboard.py` + `--check`.

## Anti-patrones

1. **Repetir frente sin cambiar ángulo:** No relances el mismo frente con el mismo
   título. Cambia la capa, el tipo de dato o la condición límite.
2. **Informe sin muestras negativas:** Un informe que solo lista problemas sin
   decir qué comprobó y estaba bien es incompleto.
3. **Evidencia vacía:** Sin comando ejecutado o `archivo:línea`, el hallazgo es
   `INCIERTO`, nunca `CONFIRMADO`.
4. **Fase 2 sin aprobación:** No entres en ejecución sin la aprobación explícita
   del usuario.
5. **Cierre prematuro:** No digas «listo» sin verificar todos los hallazgos con
   evidencia ejecutable.
6. **Polling de subagentes:** No hagas polling. El padre recibe el informe cuando
   el hijo queda idle.
