# Índice de sistemas — GalacticIndustry / Asteroides

Mapa de navegación entre **mecánicas, código, documentación, decisiones, tareas y
pruebas**. No es un plan maestro ni una segunda fuente de verdad. La primera
tabla basta para localizar un sistema; las fichas de `docs/systems/` contienen el
detalle que necesita un agente antes de abrir código.

- **Código fuente (Android):** `src/com/example/codegame/`
- **Código fuente (Web):** `web/` — ver [Sistema Web](systems/web.md)
- **Estado operativo:** `docs/IMPLEMENTATION_TRACKER.json` (fuente canónica)
- **Resumen generado:** `docs/STATUS.md`
- **Especificación histórica:** `docs/MASTER_PLAN.md`
- **Decisiones:** `docs/DECISIONS.md`
- **Pruebas:** `docs/reference/pruebas.md` y `tools/tests/`
- **Coordinación entre sesiones:** `docs/CONCURRENCY.md`
- **Políticas permanentes:** `docs/policies/`
- **Inicio rápido:** `docs/start/README.md`
- **Referencia:** `docs/reference/`

Salvo que se indique otra ruta, los `.java` viven en `src/com/example/codegame/`.

**Estados:** `Implementado` = funciona y tiene pruebas; `Parcial` = funciona con
alcance limitado; `Planificado` = diseñado sin código; `Aplazado` = fuera del
alcance actual.

## Cómo usar este índice

1. Consulta `docs/STATUS.md` para saber qué tarea está activa y cuál es la próxima.
2. Localiza el sistema en la tabla rápida.
3. Abre **solo** su ficha en `docs/systems/`.
4. Abre **solo** los archivos y pruebas que la ficha señala.
5. Si el índice no cubre el sistema, haz una búsqueda dirigida y actualiza la
   ficha al terminar.

No leas todas las fichas ni todo `MASTER_PLAN.md` para una sola tarea.

## Tabla rápida

| Sistema | Estado | Ficha | Código principal | Documentación | Decisiones | Tareas | Pruebas |
|---|---|---|---|---|---|---|---|
| Continuidad y panel | Implementado | [continuity](systems/continuity.md) | `tools/sync-dashboard.py`, `tools/continuity.py`, `tools/continuity_model.py`, `tools/check-docs.py`, `docs/dashboard/*` | `dashboard/README.md`, `CONCURRENCY.md` | D-013, D-014, D-016, D-017, D-031…D-041 | T-003, T-006, T-007, UPD-001, UPD-002, UPD-005, UPD-006, UPD-008…UPD-014 | `sync-dashboard.py --check`, `check-docs.py`, `continuity_test.py` (30), `dashboard_versions_test.js/.py`, `check_docs_test.py`, `run-tests.sh --tools` |
| Piloto y supervivencia | Implementado | [survival](systems/survival.md) | `Pilot.java`, `LifeSupport.java`, `GameSession.java`, `GameWorld.java` | `MASTER_PLAN.md` §4.1, §4.5, §7, §13.2 | D-001, D-002 | T-102, T-201…T-210 | `01_logic`, `10_survival`, `05_death` |
| Nave, componentes y carga | Implementado | [ship](systems/ship.md) | `Ship.java`, `ShipLoadout.java`, `ShipModuleDef.java`, `ShipSlotDef.java`, `ShipSpec.java`, `Upgrades.java`, `CargoHold.java` | `MASTER_PLAN.md` §4.2–4.4, §6.4; UPD-006 §9 | D-010, D-025 | T-103, T-301…T-306, T-1101, T-1109, UPD-004, UPD-006 | `01_logic`, `11_cargo`, `23_ship_modules`, `33_equipment` |
| Movimiento y combustible | Implementado | [flight](systems/flight.md) | `Ship.java`, `MassModel.java`, `FuelPickup.java`, `Controls.java` | `MASTER_PLAN.md` §4.2, §13.1 | — | T-303, T-304, T-404, T-502 | `01_logic`, `02_navigation`, `03_controls` |
| Daños y reparaciones | Implementado | [damage](systems/damage.md) | `Ship.java`, `GameWorld.java`, `StationScreen.java`, `Upgrades.java` | `MASTER_PLAN.md` §4.3, §7.3 | D-001, D-002 | T-205, T-206, T-504 | `09_wing_damage`, `05_death`, `13_station` |
| Minería, misiles y tractor | Implementado | [mining](systems/mining.md) | `MiningLaser.java`, `EnergyCapacitor.java`, `Asteroid.java`, `Missile.java`, `OreFragment.java`, `TractorBeam.java` | `MASTER_PLAN.md` §6.1–6.3, §13.3 | D-003 | T-401…T-410 | `01_logic`, `12_mining`, `13_tractor` |
| Piloto automático | Implementado | [autopilot](systems/autopilot.md) | `Autopilot.java`, `MyGame.java`, `ShipModuleDef.java`, `ShipLoadout.java` | `MASTER_PLAN.md` §4.6, §12 | D-010 | T-404, T-502, T-1109, UPD-004 | `04_autopilot`, `12_mining`, `23_ship_modules` |
| Estaciones y acoplamiento | Implementado | [stations](systems/stations.md) | `Station.java`, `StationDef.java`, `StationEnergy.java`, `ContainmentField.java`, `DockingSystem.java`, `StationScreen.java`, `RescueService.java` | `MASTER_PLAN.md` §4.7, §8; UPD-006 §4–§5 | D-001, D-002, D-018, D-019 | T-501…T-507, UPD-004, UPD-006 | `13_station`, `30_docking_physical`, `23_ship_modules` |
| Comercio y economía | Implementado | [economy](systems/economy.md) | `Market.java`, `PriceModel.java`, `TradeService.java`, `MarketScreen.java`, `EconomySim.java` | `MASTER_PLAN.md` §9, §13.4 | D-002, D-005 | T-601…T-606 | `01_logic`, `14_market` |
| Contratos y misiones | Implementado (básico) | [contracts](systems/contracts.md) | `Mission.java`, `MissionService.java`, `Station.java` | `MASTER_PLAN.md` §8.3 | D-012 (aplazada) | T-1102 | `01_logic`, `13_station` |
| Pilotos autónomos | Parcial | [agents](systems/agents.md) | `PilotAgent.java`, `AgentRoster.java`, `AgentBrain.java`, `EconomySim.java` | `MASTER_PLAN.md` §10, §13.5 | D-007 | T-701…T-707 | `01_logic`, `15_agents` |
| Universo y viaje warp | Implementado | [universe](systems/universe.md) | `UniverseState.java`, `TravelService.java`, `SectorStreamer.java`, `MapScreen.java` | `MASTER_PLAN.md` §5, §11.3 | D-004, D-008, D-011 | T-801…T-808 | `16_universe`, `17_warp`, `18_map` |
| Estación personal | Implementado | [player-station](systems/player-station.md) | `PlayerStation.java`, `StationModule.java`, `ConstructionService.java` | `MASTER_PLAN.md` §8.5 | D-005 | T-901…T-908 | `17_player_station`, `14_market` |
| Interiores y avatar | Implementado | [interiors](systems/interiors.md) | `InteriorScene.java`, `Avatar.java`, `InteriorRenderer.java`, `NpcActor.java` | `MASTER_PLAN.md` §8.5; UPD-006 §8 | D-006, D-023 | T-1001…T-1007, UPD-006 | `18_interiors`, `29_first_ship` |
| Navegación, cartografía y comienzo | Implementado | [navigation](systems/navigation.md) | `Station.java`, `ContainmentField.java`, `StationEnergy.java`, `NavTarget.java`, `Sensors.java`, `LocalMapScreen.java`, `MapScreen.java`, `RadarScreen.java`, `TravelPlan.java`, `ShipMarket.java`, `ShipDealerScreen.java`, `EquipmentScreen.java`, `NpcActor.java` | [`updates/UPD-006.md`](updates/UPD-006.md) | D-017…D-025 | UPD-006-T01…T43 (T34 pospuesto) | `30_docking_physical`, `31_compass_radar`, `32_local_map`, `29_first_ship`, `33_equipment`, `34_conventional_travel`, `35_service_ship` |
| Interfaz, HUD y render | Implementado | [ui](systems/ui.md) | `MyGame.java`, `UiKit.java`, `PlayHud.java`, `OverlayRenderer.java` | `reference/arquitectura.md` §Interfaz, §Render; `reference/convenciones.md` | D-002, D-015 | T-007, T-504, T-1110, UPD-003 | `06_visual_menu`, `07_visual_play`, `08_visual_death`, `13_station`, `14_market`, `17_player_station`, `18_interiors`, `18_map`, `22_ui_polish` |
| Audio y música | Implementado (local) | [audio](systems/audio.md) | `AudioService.java`, `assets/audio/` | `MASTER_PLAN.md` §11.5 | D-009 | T-1104, T-1108 | `19_audio`, `21_music` |
| Persistencia y guardado | Implementado | [persistence](systems/persistence.md) | `SaveService.java`, `SaveCodec.java`, `GameSession.java` | `MASTER_PLAN.md` §11.3 | D-008 | T-104, T-505, T-605, T-803, T-905 | `01_logic`, `16_universe` |
| Web (port 1:1) | Implementado | [web](systems/web.md) | `web/js/**` (gdx-mini, core, render, screens, ui, app, shell, audio, input) | `web/README.md`, `updates/UPD-015.md` | D-049…D-054 | UPD-015 (T01…T41) | `node web/selftest/selftest.js`, `npm test`, `node web/test/smoke.js` |
| WebHarness (pruebas en teléfono) | Implementado (herramienta) | [harness/README.md](../harness/README.md) | `harness/src/**`, `harness/res/**` | `harness/README.md` | D-054, D-049 | S-131 | `adb install -r harness/build/app.apk && adb shell am start -n com.example.harness/.MainActivity` |
| Accesibilidad y localización | Parcial | [accessibility](systems/accessibility.md) | `MyGame.java`, `UiKit.java` | `reference/arquitectura.md` §Accesibilidad; `reference/convenciones.md` | — | T-1106 | `20_accessibility`, `22_ui_polish` |
| Facciones, combate y online | Aplazado | [deferred](systems/deferred.md) | — (no implementado) | `MASTER_PLAN.md` §11.6 | D-012 | T-107, T-1103 | — |

## Actualizaciones

El estado vigente (aprobación, progreso y sesiones) está en [`STATUS.md`](STATUS.md)
y en el tracker; aquí solo se enlaza el plan de cada actualización.

| Actualización | Versión | Contenido | Documento |
|---|---|---|---|
| `UPD-001` | 0.2 | Actualizaciones, revisiones y planes complementarios. | [`UPD-001.md`](updates/UPD-001.md) |
| `UPD-002` | 0.3 | Contexto por sistema y coordinación concurrente. | [`UPD-002.md`](updates/UPD-002.md) |
| `UPD-003` | 0.4 | Identidad visual de simulador espacial industrial. | [`UPD-003.md`](updates/UPD-003.md) |
| `UPD-004` | 0.5 | Compra e instalación de módulos de nave. | [`UPD-004.md`](updates/UPD-004.md) |
| `UPD-005` | 0.6 | Dashboard por versiones, selector y línea de tiempo. | [`UPD-005.md`](updates/UPD-005.md) |
| `UPD-006` | 0.7 | Exploración, navegación, personaje y comienzo de partida. | [`UPD-006.md`](updates/UPD-006.md) |
| `UPD-007` | 0.8 | Renovación gráfica del mundo (completa). | [`UPD-007.md`](updates/UPD-007.md) |
| `UPD-008` | 0.9 | Rediseño y organización del dashboard. | [`UPD-008.md`](updates/UPD-008.md) |
| `UPD-009` | 0.10 | Scroll interno en listas largas y pulido del panel. | [`UPD-009.md`](updates/UPD-009.md) |
| `UPD-010` | 0.11 | Reconstrucción visual del panel de continuidad. | [`UPD-010.md`](updates/UPD-010.md) |
| `UPD-011` | 0.12 | Indicadores derivados canónicos y verificación comprobable. | [`UPD-011.md`](updates/UPD-011.md) |
| `UPD-012` | 0.13 | Homogeneización del harness y estado operativo único. | [`UPD-012.md`](updates/UPD-012.md) |
| `UPD-013` | 0.14 | Salud, trazabilidad y acabado del harness. | [`UPD-013.md`](updates/UPD-013.md) |
| `UPD-014` | 0.15 | Aprobacion final, politicas, contexto, panel y refinamientos. | [`UPD-014.md`](updates/UPD-014.md) |
| `UPD-015` | 0.16 | Port del juego a HTML, JS y CSS (web/) — COMPLETADA. | [`UPD-015.md`](updates/UPD-015.md) |
| `UPD-016` | 0.17 | Estabilizacion del port web (HTML/JS/CSS) — EN_PROGRESO (validación del usuario pendiente). | [`UPD-016.md`](updates/UPD-016.md) |
| `UPD-017` | 0.18 | Estabilizacion del port web — lote del usuario (EN_PROGRESO). | [`UPD-017.md`](updates/UPD-017.md) |
| `UPD-018` | 0.19 | Autopilot de atraque anti-oscilacion y zoom limitado (port web). | [`UPD-018.md`](updates/UPD-018.md) |
| `UPD-019` | 0.20 | Sistema de pruebas web: autocontenido y sin procesos colgados. | [`UPD-019.md`](updates/UPD-019.md) |
| `UPD-020` | 0.21 | Dos zooms distintos (exterior e interior) y persistidos. | [`UPD-020.md`](updates/UPD-020.md) |

## Documentos de referencia

| Documento | Para qué |
|---|---|
| [`STATUS.md`](STATUS.md) | Etapa, tarea actual, próxima acción, conteos y sesiones. |
| [`IMPLEMENTATION_TRACKER.json`](IMPLEMENTATION_TRACKER.json) | Estado canónico de tareas, decisiones y sesiones. |
| [`MASTER_PLAN.md`](MASTER_PLAN.md) | Diseño histórico y fórmulas. No estado de ejecución. |
| [`DECISIONS.md`](DECISIONS.md) | Contexto y respuesta de cada decisión. |
| [`IMPLEMENTATION_LOG.md`](IMPLEMENTATION_LOG.md) | Historial narrativo hasta S-092. |
| [`sessions/`](sessions/) | Sesiones nuevas, una por archivo. |
| [`updates/README.md`](updates/README.md) | Flujo de actualizaciones `UPD-XXX`. |
| [`updates/UPD-006.md`](updates/UPD-006.md) | Exploración, navegación, personaje y comienzo de partida (COMPLETADA). |
| [`updates/UPD-007.md`](updates/UPD-007.md) | Renovación gráfica del mundo (COMPLETADA 2026-11-11, S-119). |
| [`updates/UPD-008.md`](updates/UPD-008.md) | Rediseño y organización del dashboard (COMPLETADA, S-102 → S-103). |
| [`updates/UPD-009.md`](updates/UPD-009.md) | Scroll interno en listas largas y pulido del panel (COMPLETADA, S-104). |
| [`updates/UPD-010.md`](updates/UPD-010.md) | Reconstrucción visual del panel de continuidad (COMPLETADA, S-105). |
| [`updates/UPD-011.md`](updates/UPD-011.md) | Indicadores derivados canónicos y verificación comprobable del panel (COMPLETADA). |
| [`updates/UPD-012.md`](updates/UPD-012.md) | Homogeneización del harness y estado operativo único. |
| [`updates/UPD-013.md`](updates/UPD-013.md) | Salud, trazabilidad y acabado del harness. |
| [`updates/UPD-014.md`](updates/UPD-014.md) | Aprobacion final, politicas, contexto, panel y refinamientos. |
| [`updates/UPD-015.md`](updates/UPD-015.md) | Port del juego a HTML, JS y CSS en `web/` (COMPLETADA 2026-11-12, S-120). |
| [`updates/UPD-016.md`](updates/UPD-016.md) | Estabilizacion del port web tras el playtest (EN_PROGRESO, S-124). |
| [`updates/UPD-017.md`](updates/UPD-017.md) | Estabilizacion del port web — lote del usuario, registro formal de S-125..S-127 (EN_PROGRESO, S-128). |
| [`updates/UPD-018.md`](updates/UPD-018.md) | Autopilot de atraque anti-oscilacion y zoom limitado en exteriores/interiores (S-133). |
| [`updates/UPD-019.md`](updates/UPD-019.md) | Harness E2E autocontenidos y autolimpiantes; barrendero de residuos (S-135). |
| [`updates/UPD-020.md`](updates/UPD-020.md) | Dos zooms (exterior/interior); persistencia aditiva en el v3 (S-142). |
| [`CONCURRENCY.md`](CONCURRENCY.md) | Bloqueos, escrituras atómicas y coordinación. |
| [`policies/`](policies/) | Reglas permanentes: arranque, continuidad, commits, actualizaciones, refinamiento, documentación, pruebas y juego. |
| [`start/README.md`](start/README.md) | Recorrido mínimo de 5 minutos. |
| [`reference/README.md`](reference/README.md) | Arquitectura, convenciones, pruebas y build. |
| [`dashboard/data.json`](dashboard/data.json) | Tracker y derivada juntos para HTTP; generado. |
| [`reference/pruebas.md`](reference/pruebas.md) | Pruebas de dispositivo y telemetría. |

## Mantenimiento del índice

- Cada agente actualiza **su** ficha cuando cambia arquitectura, clases,
  responsabilidades, dependencias, pruebas o problemas conocidos.
- No hay un agente dedicado a mantener el índice.
- Los cambios en `INDEX.md` deben ser localizados y verificados; si otra sesión
  está editando el mismo archivo, relee antes de escribir.
- Usa rutas reales; no inventes clases, archivos ni pruebas.
- Enlaza a la sección concreta de `MASTER_PLAN.md` o `reference/arquitectura.md`.
- No presentes una funcionalidad planificada o aplazada como implementada.
- `STATUS.md` es generado: no lo edites a mano.
- El tracker sigue siendo la fuente canónica; este índice no duplica su estado.
