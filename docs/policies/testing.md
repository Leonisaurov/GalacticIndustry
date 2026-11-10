# Política — Pruebas y verificación

[← Router](../../AGENTS.md) · [Pruebas de referencia](../reference/pruebas.md)

## Regla general

Verifica lo mínimo necesario para el cambio, pero verifica de verdad: una tarea
terminada sin pruebas ni evidencias no está terminada. No debilites una prueba,
no silencies errores y no añadas supresiones solo para pasar.

## Comandos

```sh
tools/run-tests.sh --list
tools/run-tests.sh 01_logic 04_autopilot
tools/run-tests.sh --tools          # harness sin dispositivo ni build
# tools/run-tests.sh --all          # solo si el usuario lo pide

java -cp "build/classes:jar/*" com.example.codegame.SelfTest
python3 tools/tests/continuity_test.py
python3 tools/check-docs.py
python3 tools/sync-dashboard.py --check
node tools/tests/dashboard_versions_test.js
```

## Criterios

- Pruebas de dispositivo con `tools/run-tests.sh`; no uses `adb` manual ni la
  suite completa por defecto. Las capturas son solo para diseño.
- Un cambio de lógica de vuelo, economía, muerte o piloto automático actualiza
  `SelfTest` y las pruebas afectadas.
- Un cambio de tracker, panel o enlaces ejecuta `--check`, `check-docs.py`,
  `continuity_test.py` y las pruebas del panel.
- Si cambia la duración o las fases de la muerte, ajusta `05_death` y
  `08_visual_death`.
- Conserva el estado de salida al filtrar la salida de una prueba.

## Definición de terminado

Compila, pasa sus pruebas, cumple criterios, no rompe lo existente, está en el
tracker, tiene sesión, decisiones y ficha actualizadas, `INDEX.md` correcto y
panel/`STATUS.md` sincronizados. Una etapa termina cuando todas sus tareas de
progreso están `COMPLETADO` o `POSPUESTO` justificadas y su gate está verificado.
