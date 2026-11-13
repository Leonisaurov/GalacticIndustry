// ASTEROIDES · Web — Service Worker (UPD-015-T39, cache-first versionada).
// IMPORTANTE: en cada despliegue hay que subir el número de CACHE —
// el juego vive detrás de una caché-first y un visitante que ya tenga la
// versión anterior no vería los cambios hasta la nueva purga de cachés.
// Activa purge de caches antiguos y reclama clientes (skipWaiting + claim).
const CACHE = "asteroides-web-v3";

const PRECACHE = [
  "/assets/audio/alarm.wav",
  "/assets/audio/dock.wav",
  "/assets/audio/engine.wav",
  "/assets/audio/explosion.wav",
  "/assets/audio/impact.wav",
  "/assets/audio/laser.wav",
  "/assets/audio/missile.wav",
  "/assets/audio/module.wav",
  "/assets/audio/music/explore.mp3",
  "/assets/audio/music/tension.mp3",
  "/assets/audio/pickup.wav",
  "/assets/audio/trade.wav",
  "/assets/audio/warp.wav",
  "/assets/fonts/lsans-15.fnt",
  "/assets/fonts/lsans-15.png",
  "/assets/icon-180.png",
  "/assets/icon-192.png",
  "/assets/icon-32.png",
  "/assets/icon-512.png",
  "/assets/icon-maskable-512.png",
  "/assets/icon.svg",
  "/assets/og-image.png",
  "/css/game.css",
  "/index.html",
  "/js/app/GameApp.js",
  "/js/audio/AudioService.js",
  "/js/core/AgentBrain.js",
  "/js/core/AgentRoster.js",
  "/js/core/Asteroid.js",
  "/js/core/AsteroidType.js",
  "/js/core/Autopilot.js",
  "/js/core/Avatar.js",
  "/js/core/Cargo.js",
  "/js/core/CargoHold.js",
  "/js/core/Commodity.js",
  "/js/core/ConstructionService.js",
  "/js/core/ContainmentField.js",
  "/js/core/Controls.js",
  "/js/core/DockingSystem.js",
  "/js/core/Door.js",
  "/js/core/EconomySim.js",
  "/js/core/Effects.js",
  "/js/core/EnergyCapacitor.js",
  "/js/core/FuelPickup.js",
  "/js/core/GalaxyDef.js",
  "/js/core/GameData.js",
  "/js/core/GameSession.js",
  "/js/core/GameWorld.js",
  "/js/core/Interactable.js",
  "/js/core/InteriorInput.js",
  "/js/core/InteriorScene.js",
  "/js/core/JumpGate.js",
  "/js/core/LifeSupport.js",
  "/js/core/LoadoutPreview.js",
  "/js/core/Market.js",
  "/js/core/MassModel.js",
  "/js/core/MiningLaser.js",
  "/js/core/Missile.js",
  "/js/core/Mission.js",
  "/js/core/MissionService.js",
  "/js/core/ModuleDef.js",
  "/js/core/NavTarget.js",
  "/js/core/NpcActor.js",
  "/js/core/OreFragment.js",
  "/js/core/Pilot.js",
  "/js/core/PilotAgent.js",
  "/js/core/PlayerProfile.js",
  "/js/core/PlayerStation.js",
  "/js/core/PriceModel.js",
  "/js/core/RescueService.js",
  "/js/core/Room.js",
  "/js/core/SectorDef.js",
  "/js/core/SectorRuntime.js",
  "/js/core/SectorStreamer.js",
  "/js/core/Sensors.js",
  "/js/core/Ship.js",
  "/js/core/ShipClassDef.js",
  "/js/core/ShipConstants.js",
  "/js/core/ShipLoadout.js",
  "/js/core/ShipMarket.js",
  "/js/core/ShipModuleDef.js",
  "/js/core/ShipOffer.js",
  "/js/core/ShipSlotDef.js",
  "/js/core/ShipSpec.js",
  "/js/core/SimClock.js",
  "/js/core/Station.js",
  "/js/core/StationDef.js",
  "/js/core/StationEnergy.js",
  "/js/core/StationModule.js",
  "/js/core/StationStorage.js",
  "/js/core/StationTraffic.js",
  "/js/core/SystemDef.js",
  "/js/core/TractorBeam.js",
  "/js/core/TradeService.js",
  "/js/core/TravelConstants.js",
  "/js/core/TravelPlan.js",
  "/js/core/TravelService.js",
  "/js/core/UniverseState.js",
  "/js/core/Upgrades.js",
  "/js/gdx/BitmapFont.js",
  "/js/gdx/Color.js",
  "/js/gdx/Gdx.js",
  "/js/gdx/GdxArray.js",
  "/js/gdx/GlyphLayout.js",
  "/js/gdx/JavaString.js",
  "/js/gdx/MathUtils.js",
  "/js/gdx/OrthographicCamera.js",
  "/js/gdx/Random.js",
  "/js/gdx/Rectangle.js",
  "/js/gdx/ShapeRenderer.js",
  "/js/gdx/SpriteBatch.js",
  "/js/gdx/Texture.js",
  "/js/gdx/Vector2.js",
  "/js/gdx/Viewport.js",
  "/js/gdx/fitU.js",
  "/js/input/GameInput.js",
  "/js/main.js",
  "/js/render/DeathOverlay.js",
  "/js/render/InteriorRenderer.js",
  "/js/render/IntroSequence.js",
  "/js/render/OverlayRenderer.js",
  "/js/render/SpaceBackground.js",
  "/js/render/Visuals.js",
  "/js/save/SaveCodec.js",
  "/js/save/SaveService.js",
  "/js/save/SaveStore.js",
  "/js/save/Storage.js",
  "/js/screens/EquipmentScreen.js",
  "/js/screens/InteriorScreen.js",
  "/js/screens/LocalMapScreen.js",
  "/js/screens/MapScreen.js",
  "/js/screens/MarketScreen.js",
  "/js/screens/RadarScreen.js",
  "/js/screens/ShipDealerScreen.js",
  "/js/screens/StationManagementScreen.js",
  "/js/screens/StationScreen.js",
  "/js/shell/viewport.js",
  "/js/smoke.js",
  "/js/ui/Button.js",
  "/js/ui/GameState.js",
  "/js/ui/HudView.js",
  "/js/ui/PlayHud.js",
  "/js/ui/UiKit.js",
  "/manifest.webmanifest",
  "/package.json",
  "/sw.js",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // sw.js NUNCA sirve obsoleto (el navegador lo actualiza solo):
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
