// Recursos visuales del proyecto (UPD-015-T40) — fuente única del panel.
// Vive en docs/dashboard/resources.js; lo consume docs/dashboard/index.html.
// `src` van relativos a la raíz del repo; el panel antepone GI_BASE ("../../").
window.GI_BASE = window.GI_BASE || "../../";

// ---------------------------------------------------------------- capturas
// Orden = flujo del juego. Mismas leyendas que usa el tablero.
window.GI_REFERENCES = [
  ["40_intro.png", "Intro: configurar la partida"],
  ["01_menu.png", "Menú principal (JUGAR)"],
  ["41_dealer.png", "Concesionario: catálogo de naves"],
  ["42_bought.png", "Nave comprada y lista"],
  ["03_play.png", "Partida en curso (vista general)"],
  ["04_play_thrust.png", "Acelerando (llama del motor)"],
  ["05_pause.png", "Pausa (SISTEMA / PAUSA)"],
  ["20_survival_hud.png", "HUD de supervivencia: O2 / HP / brecha"],
  ["21_cargo_hud.png", "HUD de bodega (UM)"],
  ["22_mining.png", "Láser MINE: bodega llena"],
  ["23_mining_beam.png", "Haz láser y EN I/ENERGÍA"],
  ["24_tractor.png", "Rayo tractor (2+ fragmentos)"],
  ["11_wing_lost.png", "Ala perdida (daño)"],
  ["12_station_repair.png", "Reparación en la estación"],
  ["07_death_a.png", "Muerte 1 · explosión inicial"],
  ["08_death_b.png", "Muerte 2 · ondas"],
  ["09_death_c.png", "Muerte 3 · fundido"],
  ["10_gameover.png", "Fin de partida (diálogo)"],
  ["25_station.png", "Nodriza: corredor EN CORREDOR"],
  ["34_pull_in.png", "Acoplamiento físico (PULL_IN)"],
  ["26_dock.png", "Acoplando en la boca"],
  ["28_rescue.png", "Rescate por combustible"],
  ["29_market.png", "Mercado nodriza (6 minerales)"],
  ["32_map.png", "Mapa estelar: descubrimiento y warp"],
  ["43_radar.png", "Radar circular (módulo)"],
  ["44_local_map.png", "Mapa local (zoom / niebla)"],
  ["45_equipment.png", "Equipamiento de la nave"],
  ["33_base.png", "Estación personal (plataforma)"],
  ["34_modules.png", "Módulos instalados (ranuras)"],
  ["35_management.png", "Gestión de la estación personal"],
  ["36_interior.png", "Interior: núcleo (cenital)"],
  ["37_interaction.png", "Interior: interacción con módulo"],
  ["39_exit.png", "Interior: salir a la nave"],
  ["40_accessibility.png", "Pausa con MENOS FLASH/MOVIM off"],
  ["41_accessibility_reduced.png", "Pausa con MENOS FLASH/MOVIM on"],
  ["41_music.png", "Música: menú (ambiente exploración)"],
];
window.GI_REFERENCE_DIR = "web/test/reference/";

// Comparativos APK vs port de la paridad visual (UPD-015-T35)
window.GI_COMPARE_SHOTS = [
  ["menu", "Menú"], ["intro", "Intro"], ["play", "Partida"], ["play_thrust", "Empuje"],
  ["pause", "Pausa"], ["over", "Fin de partida"], ["station", "Reparación"], ["market", "Mercado"],
  ["map", "Mapa estelar"], ["radar", "Radar"], ["local_map", "Mapa local"], ["equipment", "Equipamiento"],
  ["dealer", "Concesionario"], ["interior", "Interior"], ["management", "Gestión estación"],
];
window.GI_COMPARE_DIR = "web/test/shots/compare/";

// Icono propio del juego (UPD-015-T38)
window.GI_ICON_ASSETS = [
  ["web/assets/icon-512.png", "icon-512.png", "512 × 512"],
  ["web/assets/icon-192.png", "icon-192.png", "Android / PWA"],
  ["web/assets/icon-180.png", "icon-180.png", "apple-touch-icon"],
  ["web/assets/icon-32.png", "icon-32.png", "favicon"],
  ["web/assets/icon-maskable-512.png", "icon-maskable-512.png", "zona segura Android"],
  ["web/assets/og-image.png", "og-image.png", "1200 × 630 · og:image"],
  ["web/assets/icon.svg", "icon.svg", "fuente vectorial"],
];

// ------------------------------------------------------------- propuestas
// Estilo común: plano / blueprint industrial (D-015). Placa oscura,
// trazos cian, acentos ámbar; siluetas en acero. viewBox 0 0 64 64.
// `svg` = contenido interior; el tablero lo envuelve en <svg>.
// Campos: id, cat, title, target (dónde se usaría), rationale, svg.
window.GI_PROPOSAL_CATS = [
  ["hud", "HUD"],
  ["minerales", "Minerales"],
  ["modnave", "Módulos de nave"],
  ["modest", "Módulos de estación"],
  ["formas", "Formas y figuras"],
];
window.GI_PROPOSALS = [
  // ---- HUD (PlayHud: supervivencia, recursos, avisos)
  { id: "hud-o2", cat: "hud", title: "Tanque de oxígeno", target: "HUD · barra de O2", rationale: "El actual es un círculo-borla; un tanque dice «o2» sin texto y lee a 16 px.",
    svg: '<path d="M27 6h10" stroke="#E0A32E"/><path d="M32 6v6" stroke="#E0A32E"/><rect x="22" y="12" width="20" height="40" rx="10" stroke="#57c7d4"/><path d="M28 28h8M28 36h8M28 44h5" stroke="#57c7d4" opacity=".55"/><circle cx="51" cy="13" r="2.1" fill="#57c7d4" stroke="none" opacity=".9"/><circle cx="57" cy="6.5" r="1.4" fill="#57c7d4" stroke="none" opacity=".6"/>' },
  { id: "hud-hp", cat: "hud", title: "Placa de casco", target: "HUD · barra de casco", rationale: "Hexágono de placa industrial con la cruz en verde de siempre; misma lectura que el APK, más «nave».",
    svg: '<path d="M32 4 L56 18 V46 L32 60 L8 46 V18 Z" stroke="#57c7d4"/><path d="M32 22v20M22 32h20" stroke="#85D69E"/>' },
  { id: "hud-fuel", cat: "hud", title: "Gota de combustible", target: "HUD · reserva de combustible", rationale: "Gota ámbar sin letra; encaja con el chip de combustible del APK y con el mercado.",
    svg: '<path d="M32 6c0 0-15 21-15 34a15 15 0 0 0 30 0C47 27 32 6 32 6Z" stroke="#E0A32E"/><path d="M26 42a6.5 6.5 0 0 0 7 6" stroke="#FAC75C" opacity=".75"/>' },
  { id: "hud-energy", cat: "hud", title: "Rayo de energía", target: "HUD · EN I/ENERGÍA", rationale: "Rayo macizo; el EN I actual se confunde con texto a distancia.",
    svg: '<path d="M36 4 L17 37 h12 L24 60 L47 26 H34 L43 4 Z" fill="#F2B24C" stroke="#8C6B3D" stroke-width="2.4" stroke-linejoin="round"/>' },
  { id: "hud-cargo", cat: "hud", title: "Contenedor UM", target: "HUD · bodega (UM) y mercado", rationale: "Caja isométrica con cantonera ámbar; lectura de «carga ajena» sin depender del rótulo UM.",
    svg: '<path d="M9 23 L32 10 L55 23 V45 L32 56 L9 45 Z" stroke="#57c7d4"/><path d="M9 23 L32 35 L55 23 M32 35 V56" stroke="#57c7d4"/><path d="M18 17.2 L41 29" stroke="#E0A32E"/>' },
  { id: "hud-breach", cat: "hud", title: "Brecha / fuga O2", target: "HUD · aviso de brecha", rationale: "Placa con fisura y chorro escapando; sustituye al texto BRECHA cuando el rojo ya no basta.",
    svg: '<rect x="6" y="12" width="52" height="40" rx="3" stroke="#57c7d4"/><path d="M28 12 L24 22 L32 27 L25 37 L33 43 L30 52" stroke="#E05C57" stroke-width="2.6"/><path d="M40 22h9M42 32h11M40 42h9" stroke="#E05C57" opacity=".75"/>' },

  // ---- Minerales (mercado y bodega; precios HIELO…ORO)
  { id: "min-hielo", cat: "minerales", title: "Hielo", target: "Mercado y bodega · HIELO", rationale: "Cristales azules rosáceos: se distingue del cian del O2 por el blanco-hielo.",
    svg: '<path d="M25 54 L28 20 L35 6 L42 20 L45 54 Z" fill="#A9E6F7"/><path d="M7 54 L13 32 L20 26 L23 54 Z" fill="#57A8C4"/><path d="M43 54 L49 30 L57 36 L58 54 Z" fill="#2E7E97"/><path d="M35 6 L35 54" stroke="#0B1016" opacity=".3"/>' },
  { id: "min-silicato", cat: "minerales", title: "Silicato", target: "Mercado y bodega · SILICATO", rationale: "Bloque de sílex: la piedra base de construcción, tono hueso.",
    svg: '<path d="M11 27 L23 11 H43 L55 27 L47 51 H19 Z" fill="#B8B2A7"/><path d="M11 27 H55" stroke="#8E887C"/><circle cx="26" cy="38" r="1.7" fill="#6E685D"/><circle cx="39" cy="33" r="1.7" fill="#6E685D"/><circle cx="33" cy="45" r="1.4" fill="#6E685D"/>' },
  { id: "min-hierro", cat: "minerales", title: "Hierro", target: "Mercado y bodega · HIERRO", rationale: "Canto de hierro gris con vetas de óxido: lectura industrial inmediata.",
    svg: '<path d="M9 33 L17 14 L36 7 L55 20 L53 43 L32 57 L14 49 Z" fill="#A8ACB2"/><path d="M17 30 L30 24 L44 30 L50 22" stroke="#B46A35" stroke-width="3.4" fill="none"/><path d="M22 44 L34 38 L44 44" stroke="#6E7278" stroke-width="3" fill="none"/>' },
  { id: "min-cobre", cat: "minerales", title: "Cobre", target: "Mercado y bodega · COBRE", rationale: "Pepitas cálidas de cobre, con brillo: el metal «electrónica».",
    svg: '<circle cx="41" cy="30" r="13" fill="#D98E4A" stroke="#7C421C" stroke-width="2"/><circle cx="21" cy="39" r="12" fill="#D98E4A" stroke="#7C421C" stroke-width="2"/><circle cx="34" cy="50" r="8" fill="#A85F28" stroke="#7C421C" stroke-width="2"/><circle cx="37.5" cy="26.5" r="3.4" fill="#F2C189" opacity=".9"/><circle cx="17.5" cy="35.5" r="3" fill="#F2C189" opacity=".9"/>' },
  { id: "min-titanio", cat: "minerales", title: "Titanio", target: "Mercado y bodega · TITANIO", rationale: "Lingote hexagonal frío con bisel claro: el material de las mejoras.",
    svg: '<path d="M8 34 L18 20 H46 L56 34 L46 48 H18 Z" fill="#B9C6D4" stroke="#4E5B6B" stroke-width="2" stroke-linejoin="round"/><path d="M18 20 L26 34 H46" stroke="#7E8FA3" stroke-width="2" fill="none"/><path d="M15 27.5 L29 22.5" stroke="#E6ECF2" stroke-width="2.2" opacity=".8"/>' },
  { id: "min-oro", cat: "minerales", title: "Oro", target: "Mercado y bodega · ORO", rationale: "Pepita dorada con destello: la lectura universal de «alto valor».",
    svg: '<path d="M20 46 L12 31 L23 15 H43 L55 31 L45 47 Z" fill="#FFD166" stroke="#8C6B1D" stroke-width="2" stroke-linejoin="round"/><path d="M23 15 L31 31 H12 M43 15 L38 31 H55" stroke="#E0A32E" stroke-width="2" fill="none" opacity=".8"/><path d="M47 5 L47 12 M43.5 8.5 L50.5 8.5" stroke="#FFF3C4" stroke-width="1.8"/>' },

  // ---- Módulos de nave (ShipModuleDef; pantalla de equipamiento y concesionario)
  { id: "mod-autopilot", cat: "modnave", title: "AUTOPILOTO", target: "Equipamiento · ranura NAV", rationale: "Avión de papel sobre ruta discontinua: vuela solo. Distinto de la brújula (NAVEGACION).",
    svg: '<path d="M6 52 Q18 46 26 34" stroke="#E0A32E" stroke-dasharray="4 5"/><path d="M10 30 L54 10 L40 54 L32 38 Z" stroke="#57c7d4" stroke-linejoin="round"/><path d="M32 38 L54 10" stroke="#57c7d4"/>' },
  { id: "mod-mineria", cat: "modnave", title: "MINERIA", target: "Equipamiento · ranura MINING", rationale: "Barrena con emboque ámbar: el módulo que muerde el asteroide.",
    svg: '<path d="M21 7 H43 L36.5 20 H27.5 Z" stroke="#E0A32E" stroke-linejoin="round"/><path d="M17 12.5 H21 M43 12.5 H47" stroke="#E0A32E" opacity=".8"/><path d="M27.5 20 H36.5 L34.2 45 H29.8 Z" stroke="#57c7d4" stroke-linejoin="round"/><path d="M28.9 27 H35.1 M28.6 33.5 H35.4 M28.2 40 H35.8" stroke="#57c7d4" opacity=".55"/><path d="M29.5 45 L32 57 L34.5 45" stroke="#E0A32E" stroke-linejoin="round"/>' },
  { id: "mod-radar", cat: "modnave", title: "RADAR", target: "Equipamiento · ranura SENSOR y radar circular", rationale: "Arpa de ecos con contacto ámbar: sensores, no navegación.",
    svg: '<path d="M10 46 A26 26 0 0 1 54 46" stroke="#57c7d4"/><path d="M19 46 A17 17 0 0 1 45 46" stroke="#57c7d4"/><path d="M28 46 A8 8 0 0 1 36 46" stroke="#57c7d4"/><path d="M6 52 H58" stroke="#57c7d4"/><circle cx="46" cy="14" r="3.4" fill="#E0A32E" stroke="none"/><path d="M46 5.5v5M46 17.5v5M37.5 14h5M49.5 14h5" stroke="#E0A32E" stroke-width="2"/>' },
  { id: "mod-propulsion", cat: "modnave", title: "PROPULSION", target: "Equipamiento · ranura PROPULSION", rationale: "Tobera con doble llama: más empuje, velocidad y consumo.",
    svg: '<path d="M19 8 H45 L38.5 25 H25.5 Z" stroke="#57c7d4" stroke-linejoin="round"/><path d="M25.5 33 L32 52 L38.5 33" stroke="#E0A32E" stroke-linejoin="round"/><path d="M29 33 L32 44 L35 33" stroke="#FAC75C"/><path d="M12 15 H19 M45 15 H52" stroke="#57c7d4" opacity=".6"/>' },
  { id: "mod-herramientas", cat: "modnave", title: "HERRAMIENTAS", target: "Equipamiento · ranura UTILITY", rationale: "Emisor con cono tractor y anillo receptor: mayor alcance del tractor.",
    svg: '<path d="M23 6 H41 L37.5 15 H26.5 Z" stroke="#57c7d4" stroke-linejoin="round"/><path d="M27 15 L15 43 M37 15 L49 43" stroke="#57c7d4" stroke-dasharray="4 4"/><path d="M23.5 52 a8.5 8.5 0 0 0 17 0" stroke="#E0A32E"/><path d="M23.5 52 L28.6 43.5 M40.5 52 L35.4 43.5" stroke="#E0A32E"/>' },
  { id: "mod-navegacion", cat: "modnave", title: "NAVEGACION", target: "Equipamiento · ranura NAV", rationale: "Brújula con aguja ámbar y retícula: objetivos y rumbo, no ruta.",
    svg: '<circle cx="32" cy="32" r="20" stroke="#57c7d4"/><circle cx="32" cy="32" r="2" fill="#57c7d4" stroke="none"/><path d="M41 23 L34.8 34.8 L23 41 L29.2 29.2 Z" fill="#E0A32E" stroke="none"/><path d="M32 8v5" stroke="#57c7d4"/>' },
  { id: "mod-atraque", cat: "modnave", title: "ATRAQUE AUTO", target: "Equipamiento · ranura NAV (gratis al comprar nave)", rationale: "Mordazas convergiendo sobre el muelle: aproxima, alinea y acopla solo.",
    svg: '<path d="M8 19 L27 32 L8 45" stroke="#57c7d4" stroke-linejoin="round"/><path d="M56 19 L37 32 L56 45" stroke="#57c7d4" stroke-linejoin="round"/><rect x="29.5" y="17" width="5" height="30" rx="2" fill="#E0A32E" stroke="none"/>' },

  // ---- Módulos de estación personal (ModuleDef: ALMACEN, TALLER, REFINERIA, MERCADO)
  { id: "est-almacen", cat: "modest", title: "ALMACEN", target: "Estación personal · módulo STORAGE", rationale: "Tres cajones apilados: capacidad de mineral sin letra.",
    svg: '<rect x="7" y="33" width="22" height="18" stroke="#57c7d4"/><rect x="35" y="33" width="22" height="18" stroke="#57c7d4"/><rect x="21" y="12" width="22" height="17" stroke="#E0A32E"/><path d="M7 42 H29 M35 42 H57 M21 20.5 H43" stroke="#57c7d4" opacity=".55"/>' },
  { id: "est-taller", cat: "modest", title: "TALLER", target: "Estación personal · módulo REPAIR", rationale: "Engranaje grande: reparación y mantenimiento de casco y sistemas.",
    svg: '<circle cx="32" cy="32" r="9.5" stroke="#57c7d4"/><path d="M32 7v10M32 47v10M7 32h10M47 32h10M14.7 14.7l7.1 7.1M42.2 42.2l7.1 7.1M49.3 14.7l-7.1 7.1M21.8 42.2l-7.1 7.1" stroke="#57c7d4"/><circle cx="32" cy="32" r="2.6" fill="#E0A32E" stroke="none"/>' },
  { id: "est-refineria", cat: "modest", title: "REFINERIA", target: "Estación personal · módulo REFINERY", rationale: "Columna de destilación con gota de refina: mineral → valioso.",
    svg: '<rect x="22" y="6" width="15" height="46" stroke="#57c7d4"/><path d="M22 16h15M22 25h15M22 34h15" stroke="#57c7d4" opacity=".55"/><path d="M37 42h12v8" stroke="#57c7d4"/><path d="M53 51.5c0 0-4.3 5.6-4.3 8.6a4.3 4.3 0 0 0 8.6 0c0-3-4.3-8.6-4.3-8.6Z" fill="#E0A32E" stroke="none"/>' },
  { id: "est-mercado", cat: "modest", title: "MERCADO", target: "Estación personal · módulo MARKET", rationale: "Toldo de comercio y moneda: comprar y vender sin texto.",
    svg: '<path d="M8 23 L15 8 H49 L56 23 Z" stroke="#E0A32E" stroke-linejoin="round"/><path d="M8 23 q6 7.5 12 0 q6 7.5 12 0 q6 7.5 12 0 q6 7.5 12 0" stroke="#E0A32E" fill="none"/><path d="M13 28.5 V54 H51 V28.5" stroke="#57c7d4"/><path d="M28 54 V41 H36 V54" stroke="#57c7d4"/><circle cx="43.5" cy="35.5" r="3.1" stroke="#E0A32E"/><path d="M43.5 33.8v3.4" stroke="#E0A32E" stroke-width="1.6"/>' },

  // ---- Formas y figuras (siluetas de mundo: concesionario, mundo, estaciones)
  { id: "forma-minera", cat: "formas", title: "Silueta · Minero", target: "Concesionario / mundo · clase MINERO", rationale: "Morro en barrenas y flancos anchos: la clase que muerde roca.",
    svg: '<path fill="#4C667A" stroke="#8CA8B8" stroke-width="2" stroke-linejoin="round" d="M32 3 L37.5 14 L36 22 L50 25.5 L55.5 43 L39 40 L37.5 55 L26.5 55 L25 40 L8.5 43 L14 25.5 L28 22 L26.5 14 Z"/><path d="M27 9.5 L37 9.5" stroke="#E0A32E" stroke-width="2.6"/><path d="M25.5 16 L38.5 16" stroke="#E0A32E" stroke-width="1.8" opacity=".7"/><circle cx="32" cy="31" r="3.2" fill="#6BCCEB"/>' },
  { id: "forma-explorador", cat: "formas", title: "Silueta · Explorador", target: "Concesionario / mundo · clase EXPLORADOR", rationale: "Flecha larga y fina con estela: velocidad y alcance, no carga.",
    svg: '<path fill="#2E3A49" stroke="#57c7d4" stroke-width="2" stroke-linejoin="round" d="M32 2 L38.5 22 L52 42 L37 37.5 L34 54 L32 47 L30 54 L27 37.5 L12 42 L25.5 22 Z"/><circle cx="32" cy="19" r="2.6" fill="#6BCCEB"/><path d="M32 50 L32 59" stroke="#57c7d4" opacity=".5" stroke-dasharray="2 3"/>' },
  { id: "forma-transporte", cat: "formas", title: "Silueta · Transporte", target: "Concesionario / mundo · clase TRANSPORTE", rationale: "Casco romo con pods laterales y contenedores ámbar: toneladas, no rabia.",
    svg: '<path fill="#3B414D" stroke="#8CA8B8" stroke-width="2" stroke-linejoin="round" d="M23 10 H41 L45 22 V44 L39 56 H25 L19 44 V22 Z"/><rect x="7" y="24" width="11" height="19" rx="2.5" fill="#2A2F38" stroke="#8CA8B8"/><rect x="46" y="24" width="11" height="19" rx="2.5" fill="#2A2F38" stroke="#8CA8B8"/><rect x="26" y="28" width="12" height="5" fill="#E0A32E"/><rect x="26" y="37" width="12" height="5" fill="#E0A32E" opacity=".65"/>' },
  { id: "forma-asteroide", cat: "formas", title: "Asteroide con vetas", target: "Mundo · AsteroidType con vetas de mineral", rationale: "Canto irregular y dos vetas (ámbar M / cian C) que insinúan tipo sin rotulo.",
    svg: '<path fill="#3A3F4A" stroke="#565E6E" stroke-width="2.5" stroke-linejoin="round" d="M13 37 L9 22 L24 8 L45 6 L57 21 L52 44 L34 57 L17 51 Z"/><path d="M18 34 L30 27 L43 31 L50 24" stroke="#E0A32E" stroke-width="3" fill="none" opacity=".9"/><path d="M24 46 L36 40 L45 45" stroke="#57c7d4" stroke-width="2.2" fill="none" opacity=".55"/>' },
  { id: "forma-nodriza", cat: "formas", title: "Nodriza (muelle)", target: "Mundo · Station/nodriza, boca de atraque", rationale: "Hexágono industrial alargado con luces de navegación y boca de atraque ámbar.",
    svg: '<path fill="#2A3340" stroke="#4C667A" stroke-width="2" stroke-linejoin="round" d="M32 2 L45 15 L45 38 L39.5 54 L24.5 54 L19 38 L19 15 Z"/><path d="M19 22 H45 M19 33 H45" stroke="#4C667A" opacity=".85"/><circle cx="32" cy="10" r="1.6" fill="#E05C57"/><circle cx="23.5" cy="47" r="1.3" fill="#E0A32E"/><circle cx="40.5" cy="47" r="1.3" fill="#E0A32E"/><path d="M26 54 L32 46.5 L38 54" stroke="#E0A32E" stroke-width="2.4" fill="none"/>' },
  { id: "forma-estacion", cat: "formas", title: "Estación personal", target: "Mundo / estación personal · plataforma del jugador", rationale: "Núcleo hexagonal con paneles solares y baliza roja: «tu casa» industrial.",
    svg: '<path d="M32 4 V15" stroke="#8CA8B8" stroke-width="2.4"/><circle cx="32" cy="4.5" r="2.2" fill="#E05C57"/><path d="M4 27 L20 22.5 L20 39.5 L4 44 Z" fill="#1D2534" stroke="#4C6B80" stroke-width="1.6"/><path d="M60 27 L44 22.5 L44 39.5 L60 44 Z" fill="#1D2534" stroke="#4C6B80" stroke-width="1.6"/><path d="M9.3 28.4 L20 25.4 M9.3 36 L20 33" stroke="#4C6B80" stroke-width="1.2"/><path d="M54.7 28.4 L44 25.4 M54.7 36 L44 33" stroke="#4C6B80" stroke-width="1.2"/><path d="M32 15 L45 23 V41 L32 49 L19 41 V23 Z" fill="#2A3340" stroke="#8CA8B8" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="5.4" fill="#6BCCEB" opacity=".9"/><path d="M24 56 H40" stroke="#E0A32E" stroke-width="2.6"/>' },
];

// Envoltorio común del SVG de propuesta (placa oscura; funciona en tema claro y oscuro)
window.GI_proposalSvg = function (p, opts) {
  opts = opts || {};
  var size = opts.size || 64;
  return '<svg viewBox="0 0 64 64" width="' + size + '" height="' + size + '" fill="none" ' +
    'stroke="#57c7d4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" ' +
    'role="img" aria-label="' + p.title + '">' + p.svg + "</svg>";
};

// ------------------------------------------------------- paleta (D-015)
// Valores reales de web/js/render/Visuals.js y del tema grafito del panel y del port.
window.GI_PALETTE_GROUPS = [
  ["Fondos y paneles", [
    ["SKY_TOP", "#0A0D16", "cielo · parte alta"],
    ["SKY_BOTTOM", "#1D2534", "cielo · horizonte"],
    ["SKY_WARM", "#252830", "horizonte cálido"],
    ["PANEL", "#0B1016", "panel del HUD"],
    ["CARD", "#11161E", "tarjetas / concesionario"],
    ["STEEL_DARK", "#171F29", "motores y sombra"],
  ]],
  ["Acero y estructura", [
    ["STEEL", "#4C667A", "estructura base"],
    ["STEEL_LIGHT", "#8CA8B8", "remaches y luz"],
    ["GRID", "#4C6B80", "rejilla del mapa"],
  ]],
  ["Texto", [
    ["TEXT", "#E8EBE6", "texto principal"],
    ["TEXT_DIM", "#9EABB5", "texto secundario"],
    ["TEXT_OFF", "#6E7A87", "texto apagado"],
  ]],
  ["Acento industrial", [
    ["ACCENT", "#F5AD42", "ámbar principal"],
    ["GOLD", "#FAC75C", "ámbar claro / ORO"],
    ["ACCENT_DIM", "#8C6B3D", "ámbar apagado"],
  ]],
  ["Cian e información", [
    ["O2", "#6BCCEB", "oxígeno / cian principal"],
    ["INFO", "#70B8DB", "información"],
    ["LASER_C", "#73F2FF", "láser minería C"],
    ["LASER_S", "#DBEBFF", "láser tipo S"],
    ["TRACTOR", "#59FFC7", "rayo tractor"],
  ]],
  ["Estado y alertas", [
    ["HEALTH", "#85D69E", "casco / salud"],
    ["GOOD", "#8CDBA3", "éxito / compra"],
    ["WARN", "#F2B24C", "aviso"],
    ["DANGER", "#E05C57", "peligro / brecha"],
  ]],
];

// Tipografía del juego y del panel
window.GI_TYPE_SPECIMENS = [
  { name: "lsans-15 · bitmap", role: "fuente del juego (web/assets/fonts · assets/fonts). El port la dibuja tal cual; HUD, menús y pantallas.", sample: "ASTEROIDES 0123456789 O2 HP UM CREDITOS", sizes: [{ px: 15, label: "15 px · glifo entero" }] },
  { name: "Segoe UI / system-ui", role: "panel de continuidad y tablero (docs/dashboard). Menús de sistema e interfaz web.", sample: "ASTEROIDES — GALACTICINDUSTRY", sizes: [{ px: 20, label: "20 px" }, { px: 15, label: "15 px" }, { px: 11, label: "11 px" }] },
  { name: "ui-monospace · Menlo · Consolas", role: "datos: IDs, hex de paleta, telemetría, rutas.", sample: "UPD-015-T40 · #F5AD42 · O2 87%", sizes: [{ px: 16, label: "16 px" }, { px: 12, label: "12 px" }] },
];

// ------------------------------------------- recursos por subtarea (panel)
// taskId → lista de chips. Tipos:
//   image:    {type, src, caption, tag}     (src relativa a la raíz; BASE la resuelve)
//   proposal: {type:'proposal', id}          (enlaza al tablero: #propuesta-<id>)
//   link:     {type:'link', href, caption, tag}
function img(dir, file, caption, tag) {
  return { type: "image", src: dir + file, caption: caption, tag: tag || "APK" };
}
function proposal(id) {
  return { type: "proposal", id: id };
}
window.GI_RESOURCES = (function () {
  var r = {};
  r["UPD-015-T01"] = window.GI_REFERENCES.map(function (ref) {
    return img(window.GI_REFERENCE_DIR, ref[0], ref[1], "APK");
  });
  r["UPD-015-T35"] = window.GI_COMPARE_SHOTS.map(function (s) {
    return img(window.GI_COMPARE_DIR, s[0] + ".png", "Comparativa · " + s[1], "PARIDAD");
  });
  r["UPD-015-T38"] = window.GI_ICON_ASSETS.map(function (a) {
    return { type: "image", src: a[0], caption: a[1] + " — " + a[2], tag: "ICONO T38" };
  });
  r["UPD-015-T40"] = [{ type: "link", href: "#tablero", caption: "Ir al tablero de referencias y propuestas (abajo)", tag: "TABLERO T40" }];
  r["UPD-003-T01"] = [{ type: "link", href: "#paleta", caption: "Paleta D-015 y tipografía (tablero, abajo)", tag: "PALETA" }];
  r["UPD-007-T01"] = [proposal("forma-minera"), proposal("forma-explorador"), proposal("forma-transporte")];
  r["UPD-007-T03"] = [proposal("forma-asteroide")];
  r["UPD-007-T06"] = [proposal("forma-nodriza"), proposal("forma-estacion")];
  r["UPD-007-T11"] = [proposal("forma-estacion")];
  r["UPD-015-T16"] = [proposal("est-almacen"), proposal("est-taller"), proposal("est-refineria"), proposal("est-mercado")];
  r["UPD-015-T22"] = [proposal("hud-o2"), proposal("hud-hp"), proposal("hud-fuel"), proposal("hud-energy"), proposal("hud-cargo"), proposal("hud-breach")];
  r["UPD-015-T24"] = [proposal("min-hielo"), proposal("min-silicato"), proposal("min-hierro"), proposal("min-cobre"), proposal("min-titanio"), proposal("min-oro")];
  r["UPD-015-T26"] = [proposal("mod-autopilot"), proposal("mod-mineria"), proposal("mod-radar"), proposal("mod-propulsion"), proposal("mod-herramientas"), proposal("mod-navegacion"), proposal("mod-atraque")];
  return r;
})();

// ------------------------------------------ votos de propuestas (tablero)
// Estado en localStorage: { "hud-o2": { s: "aprobada"|"rechazada", n: "nota" } }
window.GI_VOTE_KEY = "gi-propuestas-v1";
window.GI_loadVotes = function () {
  try {
    var raw = window.localStorage.getItem(window.GI_VOTE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
};
window.GI_saveVotes = function (votes) {
  try { window.localStorage.setItem(window.GI_VOTE_KEY, JSON.stringify(votes)); } catch (e) { /* sin persistencia */ }
};
window.GI_voteOf = function (votes, id) {
  var v = votes[id];
  return v && v.s ? v.s : "pendiente";
};
window.GI_noteOf = function (votes, id) {
  var v = votes[id];
  return v && v.n ? v.n : "";
};
