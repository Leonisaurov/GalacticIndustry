// Estado efímero que la pantalla entrega al HUD de partida en cada frame
// (HudView). Se reutiliza para no crear objetos en render().
export class HudView {
  constructor() {
    this.state = 0;
    this.runActive = false;
    this.canRecover = false;
    this.time = 0;
    this.throttle = 0;

    this.joyCx = 0;
    this.joyCy = 0;
    this.joyR = 1;
    this.knobX = 0;
    this.knobY = 0;
    this.joyAiming = false;

    /** Botones de la pantalla de juego. */
    this.pause = null;
    this.thrust = null;
    this.recover = null;
    this.dock = null;
    this.canDock = false;
    this.rescue = null;
    this.canRescue = false;
    this.map = null;
    this.canOpenMap = false;
    this.radar = null;
    this.canOpenRadar = false;
    this.buildBase = null;
    this.canBuildBase = false;
    this.rescueActive = false;
    this.rescueSeconds = 0;

    /** Brújula avanzada (módulo NAVEGACION); se publica en GameApp._drawHud
     *  con el chequeo de objetivo vivo (paridad MyGame 3382-3386). */
    this.hasNavigation = false;
    this.navTarget = null;
    /** Guiado de atraque manual (UPD-006-T06). */
    this.dockGuide = false;
    this.inDockCorridor = false;
    this.dockDistance = 0;
    this.dockLateral = 0;
    this.dockAngle = 0;
    this.dockSpeed = 0;
  }
}
