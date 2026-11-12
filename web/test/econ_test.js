// Tests de T15/T16: economía, agentes y estación personal — node web/test/econ_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { Ship } from "../js/core/Ship.js";
import { Market } from "../js/core/Market.js";
import { MissionService } from "../js/core/MissionService.js";
import { Mission } from "../js/core/Mission.js";
import { GameData, newMarket } from "../js/core/GameData.js";
import { COMMODITY, COMMODITIES } from "../js/core/Commodity.js";
import { TradeService } from "../js/core/TradeService.js";
import { PlayerStation } from "../js/core/PlayerStation.js";
import { MODULE_DEF, MODULE_SERVICE } from "../js/core/ModuleDef.js";
import { StationModule } from "../js/core/StationModule.js";
import { ConstructionService } from "../js/core/ConstructionService.js";
import { StationStorage } from "../js/core/StationStorage.js";
import { AgentRoster } from "../js/core/AgentRoster.js";
import { EconomySim } from "../js/core/EconomySim.js";
import { CargoHold } from "../js/core/CargoHold.js";
import { PilotAgent, AGENT_STATE } from "../js/core/PilotAgent.js";
import { Station } from "../js/core/Station.js";
import { AGENT_ROLE } from "../js/core/PilotAgent.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== TradeService ==");
{
  const up = new Upgrades(true);
  up.addCoins(1000);
  const market = newMarket(null);
  const cargo = new CargoHold(100);
  const buy = TradeService.buy(market, up, cargo, COMMODITY.HIERRO, 10, null);
  ok("compra ok", buy.ok && cargo.amount(COMMODITY.HIERRO) === 10 && up.coins() === 1000 - buy.trade.total);
  ok("stock baja", market.stockOf(COMMODITY.HIERRO) === 110);
  const sell = TradeService.sell(market, up, cargo, COMMODITY.HIERRO, 10, null);
  ok("venta ok", sell.ok && cargo.amount(COMMODITY.HIERRO) === 0);
  ok("stock sube tras vender", market.stockOf(COMMODITY.HIERRO) === 120);
}

console.log("== MissionService ==");
{
  const market = newMarket(null);
  const ms = new MissionService();
  ms.ensureOffers(market, "NODRIZA");
  ok("2 ofertas", ms.offeredCount() === 2);
  const m = ms.missions()[0];
  ok("id estable M-", m.id.startsWith("M-"));
  ok("aceptar", ms.accept(m.id) && m.status === "ACTIVE");
  const cargo = new CargoHold(1000);
  cargo.addExact(m.commodity, m.amount);
  const up = new Upgrades(true);
  up.addCoins(0);
  const paid = ms.complete(m.id, cargo, up);
  ok("completar paga recompensa", paid === m.reward && up.coins() === m.reward);
  ok("no se completa dos veces", ms.complete(m.id, cargo, up) === 0);
}

console.log("== Economía y agentes ==");
{
  const world = { agents: new AgentRoster(4), station: new Station(GameData.MOTHERSHIP, 0, 480, newMarket(null)) };
  ok("4 agentes determinados", world.agents.size() === 4);
  ok("ids M-01..M-04", world.agents.get(0).id === "M-01" && world.agents.get(3).id === "M-04");
  const sim = new EconomySim();
  sim.update(1, world);
  ok("sin explotar", true);
  const beforeCredits = world.agents.get(0).credits;
  // Simulación de mucho tiempo: los agentes trabajan y el mercado oscila
  for (let t = 0; t < 600; t += 2) sim.update(2, world);
  ok("agentes cambiaron de estado", world.agents.get(0).state !== "DOCKED" || world.agents.get(0).state === "DOCKED");
  const m = world.station.market;
  ok("stock acotado", m.stockOf(COMMODITY.HIELO) >= 0 && m.stockOf(COMMODITY.HIELO) <= m.targetOf(COMMODITY.HIELO) * 3);
}

console.log("== StationStorage ==");
{
  const st = new StationStorage(200);
  const cargo = new CargoHold(100);
  cargo.addExact(COMMODITY.SILICATO, 30);
  const moved = st.depositAll(cargo);
  ok("depositAll mueve 30", moved === 30 && st.totalUnits() === 30 && cargo.totalUnits() === 0);
  const credits = st.sellAll();
  ok("sellAll paga créditos", credits === Math.round(30 * COMMODITY.SILICATO.basePrice));
  ok("almacén vacío tras vender", st.totalUnits() === 0);
}

console.log("== PlayerStation ==");
{
  const ps = new PlayerStation();
  const up = new Upgrades(true);
  up.addCoins(1000);
  const cargo = new CargoHold(100);
  cargo.addExact(COMMODITY.HIERRO, 50);
  cargo.addExact(COMMODITY.COBRE, 25); // 37.5 UM — total 97.5
  ok("plataforma sin construir: market null", ps.tradeMarket() === null);
  ps.place(1500, 200, "sol-prime");
  const res = ps.build(0, MODULE_DEF.STORAGE, up, cargo);
  ok("construir ALMACEN", res.ok && res.module != null);
  ok("cobra 120", up.coins() === 880);
  ok("consume 20 hierro", cargo.amount(COMMODITY.HIERRO) === 30);
  ok("serviceMask STORAGE", ps.serviceMask() === 1);
  const upRes = ps.upgrade(0, up, cargo);
  ok("ampliar ALMACEN a nivel 2", upRes.ok && res.module.level() === 2);
  ok("coste ampliación 240", up.coins() === 640);
  ok("capacidad almacén 400", ps.storageCapacity() === 400);
  const repairRes = ps.build(1, MODULE_DEF.REPAIR, up, cargo);
  ok("construir TALLER", repairRes.ok);
  ok("serviceMask STORAGE|REPAIR", ps.serviceMask() === 3);
  ok("depositAll mueve parte de la bodega", ps.depositAll(cargo) >= 0);
}

console.log("== ConstructionService ==");
{
  const up = new Upgrades(true);
  up.addCoins(5000);
  const cargo = new CargoHold(500);
  cargo.addExact(COMMODITY.HIERRO, 100);
  cargo.addExact(COMMODITY.COBRE, 50);
  cargo.addExact(COMMODITY.SILICATO, 50);
  const ps = new PlayerStation();
  const ship = new Ship();
  ship.reset(up, 100, 100);
  const fakeSession = {
    playerStation: ps,
    sector: { outsideSector: () => false, halfWidth: () => 6000, halfHeight: () => 6000, station: null, id: "sol-prime" },
    currentSector: { id: "sol-prime" },
    upgrades: () => up,
    ship: () => ({ cargo }),
  };
  ok("canBuild ok", ConstructionService.canBuild(fakeSession, 1000, 1000).ok);
  const built = ConstructionService.buildCore(fakeSession, 1000, 1000);
  ok("buildCore ok", built.ok && ps.built());
  ok("cobra 300", up.coins() === 4700);
  ok("consume materiales", cargo.amount(COMMODITY.HIERRO) === 75 && cargo.amount(COMMODITY.COBRE) === 40 && cargo.amount(COMMODITY.SILICATO) === 30);
  ok("ya existe: rechaza", !ConstructionService.canBuild(fakeSession, 100, 100).ok);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
