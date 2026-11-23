# Junie — Verificación y criterios de completado

Reglas para verificar que el trabajo está correctamente terminado, inspirado en el esquema de OpenCode donde la evidencia es ejecutable y los criterios son verificables.

## Definición de "Terminado"

Una tarea está **terminada** cuando **TODOS** estos criterios se cumplen:

| # | Criterio | Cómo verificar |
|---|---|---|
| 1 | ✅ Compila sin errores | `tcr -c 3 -m 2G -r 128M apkc build --inc` → exit 0 |
| 2 | ✅ Pruebas relevantes en verde | `java -cp "build/classes:jar/*" com.example.codegame.SelfTest` → All tests passed |
| 3 | ✅ Criterios de aceptación verificados | Comparar con la especificación de la tarea |
| 4 | ✅ Tracker actualizado | `python3 tools/continuity.py apply plan.json` → exit 0 |
| 5 | ✅ Sesión documentada | `docs/sessions/S-XXX.md` existe y está actualizada |
| 6 | ✅ Decisiones registradas | `docs/DECISIONS.md` actualizada con D-XXX |
| 7 | ✅ Ficha del sistema actualizada | `docs/systems/<sistema>.md` refleja los cambios |
| 8 | ✅ INDEX.md sincronizado | `docs/INDEX.md` apunta a los archivos correctos |
| 9 | ✅ Panel sincronizado | `python3 tools/sync-dashboard.py` + `--check` OK |
| 10 | ✅ Commit por tarea | `git log -1` muestra `T-XXX: ...` / `UPD-XXX-TNN: ...` |

El orquestador verifica **cada punto** antes de reportar al usuario que la tarea está terminada.

## Verificación por tipo de cambio

| Tipo de cambio | Verificación mínima | Verificación adicional |
|---|---|---|
| **Lógica de juego** (`src/...`) | `java -cp "build/classes:jar/*" com.example.codegame.SelfTest` | Actualizar SelfTest con nuevo caso |
| **Vuelo / economía / muerte / autopiloto** | SelfTest + tests específicos | `tools/run-tests.sh 01_logic 04_autopilot` |
| **Tracker / panel / docs** | `python3 tools/sync-dashboard.py --check` | `python3 tools/check-docs.py`, `tools/run-tests.sh --tools` |
| **Build / configuración** | `tcr -c 3 -m 2G -r 128M apkc build --inc` | `apkc run --inc` (si aplica) |
| **Pruebas** | `tools/run-tests.sh --list` → verificar suite | `tools/run-tests.sh <suite>` → exit 0 |
| **Panel web** | Servir `web/` + `adb reverse` + `adb shell am start` | Verificar en dispositivo |

## Contraste obligatorio

Antes de proponer cualquier cambio, el orquestador **debe** auditar el código real y clasificar:

| Clasificación | Significado |
|---|---|
| **IMPLEMENTADA** | El código refleja completamente la especificación |
| **PARCIAL** | Parte de la especificación está en código, pero no todo |
| **AUSENTE** | No hay código que implemente esta funcionalidad |
| **INCOMPLETA VISUALMENTE** | Existe pero tiene bugs visuales o de UI |
| **INCONSISTENTE** | El código y la documentación discrepan |
| **PLANIFICADA** | Está en el plan pero no se ha empezado |
| **POSPUESTO** | Se decidió aplazar la implementación |
| **POR VERIFICAR** | Se implementó pero no se ha verificado |

**Sin contraste → POR VERIFICAR.** Si documento y código discrepan, **prevalece el código.**

## Evidencia ejecutable

Todo informe de verificación debe contener:

### Con shell (subagente con permisos)

```
Comando ejecutado:
$ java -cp "build/classes:jar/*" com.example.codegame.SelfTest

Salida literal:
Running tests...
✓ testBasicDamage
✓ testShieldBonusApplied
✓ testArmorReduction
All tests passed.
```

### Sin shell (subagente de solo lectura)

```
Citas de evidencia:
- src/com/example/codegame/engine/CombatEngine.java:142-155: método calculateDamage con bonus de escudo
- src/com/example/codegame/test/CombatEngineTest.java:89-95: testShieldBonusApplied() presente
```

**Sin evidencia ejecutable → informe rechazado.**

## Validación del informe del subagente

El orquestador valida cada informe contra:

### ✅ Criterios de aceptación

1. **Resultado claro:** El subagente declara qué hizo y qué quedó.
2. **Evidencia ejecutable:** Comando con salida literal o citas `archivo:línea`.
3. **Incertidumbre declarada:** Si hay dudas, se declaran explícitamente.
4. **## Done cumplido:** Archivos exactos tocados + comando de verificación pasa.

### ❌ Criterios de rechazo

1. **Sin evidencia:** No hay comando ejecutado ni citas `archivo:línea`.
2. **Alcance excedido:** Archivos no autorizados fueron modificados.
3. **## Done incompleto:** Faltan archivos o el comando no pasa.
4. **Sin skill cargada:** El subagente no cargó `gi-game`.

**Acción al rechazar:** Devolver el informe sin evaluar su contenido. Re-delegar con declaración escrita de qué falló.

## Gates de aprobación humana

El orquestador **nunca cruza** estos gates sin aprobación explícita del usuario:

| Acción | Gate | Evidencia requerida |
|---|---|---|
| Aprobar `UPD-XXX` | Solo usuario | `approval.explicit=true` + `evidence` con cita literal |
| Implementar propuesta | Solo usuario | Aprobación escrita en tracker vía `continuity.py apply` |
| Commitear cambios | Solo usuario | Evidencia de build + tests + criterios verificados |
| `git push` | Solo usuario | Commit aprobado y verificado |
| Reasignar sesión | Solo usuario | `--allow-reassign --reason` con justificación |
| `tools/run-tests.sh --all` | Solo usuario | Petición explícita |

Un "sí" a otro tema **NO es aprobación**. Se requiere `approval.explicit=true` con `evidence` literal.

## Sincronización final

Después de verificar todo, el orquestador ejecuta:

1. `python3 tools/sync-dashboard.py` — regenera STATUS.md y panel.
2. `python3 tools/sync-dashboard.py --check` — valida consistencia.
3. `python3 tools/check-docs.py` — valida documentos.
4. `python3 tools/tests/continuity_test.py` — valida continuity.py.

Si algún paso falla, la tarea **no está terminada**.

## Anti-patrones de verificación

1. **Verificación parcial:** No verificar todos los criterios de "Terminado".
2. **Evidencia simulada:** No simular la ejecución de comandos. Ejecutarlos de verdad.
3. **Tests bypass:** No omitir tests fallando reduciendo assertions o comentando tests.
4. **Build omitido:** No saltar el build para "ahorrar tiempo".
5. **Panel desincronizado:** No dejar STATUS.md o el panel sin sincronizar.
6. **Commit mezclado:** No mezclar trabajo ajeno en un commit.
7. **Push sin pedir:** No hacer `git push` sin que el usuario lo pida explícitamente.

## Resumen del flujo de verificación

```
[SUBAGENTE] Retorna informe con evidencia
    ↓
[ORQUESTADOR] Valida estructura del informe
    ↓
    ├─→ Sin evidencia → RECHAZAR, re-delegar
    ├─→ Evidencia incompleta → RECHAZAR, re-delegar
    └─→ Evidencia completa → continuar
    ↓
[ORQUESTADOR] Verifica criterios de "Terminado"
    ↓
    ├─→ Compila? ✓/✗
    ├─→ Tests pasan? ✓/✗
    ├─→ Tracker actualizado? ✓/✗
    ├─→ Sesión documentada? ✓/✗
    ├─→ Ficha actualizada? ✓/✗
    └─→ Panel sincronizado? ✓/✗
    ↓
    ├─→ Todos ✓ → reportar al usuario
    └─→ Algún ✗ → identificar causa y corregir
    ↓
[USUARIO] Aprueba o rechaza
    ↓
[ORQUESTADOR] Si hay aprobación → commit y sync final
```
