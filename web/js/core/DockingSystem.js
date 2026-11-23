// Acople de la nave a una estación (DockingSystem).
export const MAX_DOCK_SPEED = 26;

export const DockingSystem = {
  MAX_DOCK_SPEED,

  canDockPlayer(world) {
    return world != null && world.playerStation != null && world.ship != null
      && !world.ship.docked
      && world.playerStation.inSector(world.sector.id)
      && world.playerStation.canDock(world.ship.pos, world.ship.vel.len());
  },

  canDock(world) {
    return world != null && world.ship != null && !world.ship.docked
      && ((world.station != null
        && world.station.canDockAngle(world.ship.pos, world.ship.vel.len(), world.ship.heading))
        || DockingSystem.canDockPlayer(world));
  },

  dock(world) {
    if (!DockingSystem.canDock(world)) return false;
    const player = DockingSystem.canDockPlayer(world);
    world.dockedAtPlayer = player;
    world.ship.docked = true;
    world.ship.vel.setZero();
    world.ship.thrusting = false;
    world.ship.laser.stop();
    world.ship.tractor.stop();
    world.pilot.cancel();
    if (!player && world.station != null) {
      world.station.snapToDock(world.ship.pos);
    }
    return true;
  },

  undock(world) {
    if (!world || !world.ship) return;
    const player = world.dockedAtPlayer;
    world.ship.docked = false;
    world.dockedAtPlayer = false;
    world.ship.vel.setZero();
    world.ship.thrusting = false;
    if (!player && world.station != null && !world.station.inDockCorridorPoint(world.ship.pos)) {
      // Al despegar se sale por la boca, nunca desde dentro del casco.
      world.ship.pos.set(world.station.dockPoint);
    }
  },
};
