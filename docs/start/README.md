# Empezar en 5 minutos

[← Router](../../AGENTS.md) · [Índice](../INDEX.md) · [Estado](../STATUS.md)

## Qué es

GalacticIndustry: un arcade espacial en Java + libGDX 1.14.2 que se construye
con **apkc + apkc-deps**, sin Gradle. El plan base está cerrado; los cambios
posteriores se registran como actualizaciones `UPD-XXX`.

Sus dos plataformas viven en el mismo árbol:

- **Android** — el original (`src/`, libGDX 1.14.2).
- **Web** — el port HTML/JS/CSS en `web/` (port 1:1, UPD-015); igual que el
  APK se puede ejecutar en un teléfono real usando el `WebHarness` (`harness/`)
  o el navegador (`?richman=1` para pruebas).

## Recorrido mínimo

1. **Estado real:** `docs/STATUS.md` y `python3 tools/continuity.py status`.
2. **Mapa:** `docs/INDEX.md`; abre solo la ficha del sistema que vas a tocar.
3. **Reglas:** `AGENTS.md` y la política del tema (`docs/policies/`).
4. **Código:** `src/com/example/codegame/`; arquitectura en
   `docs/reference/arquitectura.md`.
5. **Pruebas:** `tools/run-tests.sh --list` y `docs/reference/pruebas.md`.
6. **Panel:** abre `docs/dashboard/index.html` con doble clic; funciona con
   `file://`, sin servidor ni red.

## Flujo de una sesión

```sh
git status --short
python3 tools/continuity.py status
python3 tools/continuity.py new-session --agent "..." --title "..."
python3 tools/continuity.py claim UPD-XXX-TNN --session S-XXX --agent "..."
# implementar, probar, verificar
python3 tools/continuity.py apply plan.json
python3 tools/sync-dashboard.py
python3 tools/continuity.py doctor
```

Una sesión no empieza la siguiente tarea sin autorización del usuario. No
implementes una propuesta sin aprobación explícita.

## Dónde mirar

| Necesito… | Documento |
|---|---|
| Arquitectura y fórmulas | `docs/reference/arquitectura.md` |
| Estilo y convenciones | `docs/reference/convenciones.md` |
| Pruebas de dispositivo | `docs/reference/pruebas.md` |
| Probar el port web en el teléfono | `harness/README.md` |
| Build y dependencias | `docs/reference/build.md` |
| Decisiones | `docs/DECISIONS.md` |
| Historial | `docs/MASTER_PLAN.md`, `docs/IMPLEMENTATION_LOG.md` |
