# Sistema — Universo, galaxias y viaje warp

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Implementado** |
| Código | `UniverseState.java`, `GalaxyDef.java`, `SystemDef.java`, `SectorDef.java`, `SectorRuntime.java`, `SectorStreamer.java`, `TravelService.java`, `JumpGate.java`, `MapScreen.java` |
| Documentación | `MASTER_PLAN.md` §5, §11.3; `reference/arquitectura.md` §Universo y galaxias (datos), §Sector finito (runtime), §Streaming de sectores y regiones, §Viaje warp y TravelService, §Mapa de sectores |
| Decisiones | D-004 (warp libre y streaming), D-008 (guardado), D-011 (galaxias reales y ficticias) |
| Tareas | T-801…T-808 |
| Pruebas | `01_logic`, `16_universe`, `17_warp`, `18_map` |

## 1. Descripción

Universo jerárquico (universo → galaxia → sistema → sector) con sectores finitos
y carga dinámica. El viaje warp tiene coste y puede usar puertas de salto
opcionales. El mapa permite seleccionar destinos conocidos.

## 2. Estado real

| Parte | Estado | Detalle |
|---|---|---|
| Jerarquía | Implementado | `UniverseState` y definiciones. |
| Sectores finitos | Implementado | `SectorDef` y `SectorRuntime`. |
| Streaming | Implementado | `SectorStreamer` carga/descarga sectores. |
| Viaje warp | Implementado | `TravelService` con coste. |
| Puertas de salto | Implementado (opcional) | `JumpGate`. |
| Mapa | Implementado | `MapScreen` con destinos y descubrimiento. |
| Galaxias reales/ficticias | Parcial | Datos y diferenciación; contenido limitado al inicial. |
| Persistencia de sectores no visitados | Parcial | Snapshots resumidos, no detalle completo. |

## 3. Componentes y responsabilidades

| Componente | Responsabilidad |
|---|---|
| `UniverseState` | Jerarquía, descubrimiento y snapshots. |
| `GalaxyDef` / `SystemDef` / `SectorDef` | Datos estáticos. |
| `SectorRuntime` | Snapshot del sector activo. |
| `SectorStreamer` | Carga y descarga de sectores. |
| `TravelService` | Coste, destino y transición warp. |
| `JumpGate` | Puerta opcional. |
| `MapScreen` | Mapa, selección y viaje. |

## 4. Flujo

1. `GameSession` crea el universo y el sector inicial.
2. `SectorStreamer` carga el sector activo y descarga los lejanos.
3. `MapScreen` muestra destinos descubiertos.
4. `TravelService` valida combustible/coste y cambia de sector.
5. El sector anterior se guarda como snapshot.

## 5. Decisiones aplicables

- **D-004:** viaje warp libre, sin puertas obligatorias; sectores finitos y carga
  dinámica.
- **D-008:** guardado local JSON con backup.
- **D-011:** galaxias reales y ficticias; sin exactitud astronómica.

## 6. Tareas relacionadas

T-801…T-808: universo, sectores, streaming, warp, mapa y contenido.

## 7. Pruebas existentes

`01_logic` (jerarquía y snapshots), `16_universe` (streaming), `17_warp`
(viaje), `18_map` (mapa).

## 8. Problemas conocidos

- Los sectores no visitados solo conservan un snapshot resumido; no se simula su
  detalle completo.
- El contenido de galaxias es limitado; la arquitectura permite ampliarlo.
- El viaje warp consume recursos; no duplicar costes en documentos.

## 9. Dependencias

Nave y combustible, estaciones, persistencia, mapa/HUD y economía.


## 10. Propuesta UPD-006 (histórica, superada)

> **Nota 2026-11-22 (S-169):** UPD-006 fue completada (cierre con D-029) y su
> alcance fue superado por `UPD-007` (§11). Esta sección se conserva tal como
> se escribió antes de la aprobación.

`UPD-006` propone, pendiente de aprobación global:

- Mapa de navegación 2D con galaxias, sistemas, regiones, estaciones, nodriza y
  puntos de interés.
- Posiciones derivadas de `mapX`/`mapY` y centroides; escala de universo ampliada
  manteniendo el streaming.
- Viaje convencional sin warp entre sistemas y galaxias, con tiempos mayores.
- Warp opcional como ventaja tecnológica, con energía/combustible.
- El mapa muestra ambos modos y sus requisitos.

Decisiones: `D-021`. En la época de la propuesta aún no se había modificado el código del universo ni el warp (llegó con UPD-006-COMPLETADA/UPD-007).

## 11. UPD-007 (v0.8, 2026-11-10)

Fondo vivo y identidad galáctica:

- Fuente única de gradiente (`Visuals.skyGradient`) en TODAS las pantallas;
  eliminados los `rect` inline duplicados (Station/Market/Map/Dealer/Equipment/
  OverlayRenderer/LocalMap/Radar/Intro).
- `GalaxyDef.nebulaColor/starColor` renderizados en partida y en el mapa
  (halos/discos por galaxia e iconos de sistema; caché por IdentityHashMap).
- Mapa del universo con nebulosa de fondo e identidad galáctica por nodo.
- Tinte por `SectorDef.Profile` (HELADO/METALICO/CINTURON) en nebulosas.
- Viñeta global 0.55 → 0.30; viñeta roja acoplada a daño reciente (no
  invulnerabilidad); pulsos periódicos < 3 Hz (D-043).
- Polvo con parallax (2 capas), cometas deterministas (~17 s), planeta lejano
  por semilla de sector; nebulosa con cobertura casi total y alpha subido.
