package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;
import com.badlogic.gdx.math.Vector2;

/**
 * Estación nodriza instanciada en el sector inicial: posición, radio, zona
 * segura y almacén. Se dibuja a gran escala y gira lentamente.
 */
final class Station {

    static final float STORAGE_CAPACITY = 2000f;

    private static final Color HULL_DARK = new Color(0.09f, 0.11f, 0.18f, 1f);
    private static final Color HULL_MID = new Color(0.22f, 0.28f, 0.40f, 1f);
    private static final Color HULL_LIGHT = new Color(0.42f, 0.52f, 0.68f, 1f);
    private static final Color LIGHT = new Color(0.45f, 0.95f, 1f, 1f);
    private static final Color LIGHT_WARM = new Color(1f, 0.78f, 0.35f, 1f);
    /** Campo apagado: rojo tenue, mas lento que el campo activo. */
    private static final Color FIELD_OFF = new Color(1f, 0.32f, 0.30f, 1f);
    /** Placa de panel del casco (puerta de bahía). */
    private static final Color PANEL = new Color(0.225f, 0.35f, 0.525f, 1f);
    /** Remache de acero. */
    private static final Color RIVET = new Color(0.52f, 0.68f, 0.86f, 0.9f);

    final StationDef def;
    final Vector2 pos = new Vector2();
    /** Boca de atraque, fija respecto al centro (UPD-006-T02). */
    final Vector2 dockPoint = new Vector2();
    /** Punto de espera del corredor de aproximación. */
    final Vector2 approachPoint = new Vector2();
    /** Eje unitario del centro a la boca. */
    final Vector2 dockAxis = new Vector2(0f, -1f);
    /** Energía del campo de contención (UPD-006-T04). */
    final StationEnergy energy;
    final StationStorage storage;
    /** Mercado de la estación (stock y precios). */
    final Market market;
    /** Contratos ofrecidos por la estación. */
    final MissionService missions = new MissionService();
    private float rotation;

    Station(StationDef def, float x, float y) {
        this(def, x, y, null);
    }

    Station(StationDef def, float x, float y, Market market) {
        this.def = def;
        this.pos.set(x, y);
        this.energy = StationEnergy.of(def);
        this.storage = new StationStorage(STORAGE_CAPACITY);
        this.market = market != null ? market : GameData.newMarket();
        this.missions.ensureOffers(this.market, def == null ? "NODRIZA" : def.name);
        updateDockGeometry();
    }

    /** Recalcula boca, espera y eje a partir de la definición. */
    void updateDockGeometry() {
        float angle = def == null ? StationDef.DEFAULT_DOCK_ANGLE : def.dockAngleDeg;
        dockAxis.set(MathUtils.cosDeg(angle), MathUtils.sinDeg(angle));
        float offset = def == null ? 0f : def.dockOffset;
        float approach = def == null ? offset + 220f : def.approachDistance;
        dockPoint.set(pos.x + dockAxis.x * offset, pos.y + dockAxis.y * offset);
        approachPoint.set(pos.x + dockAxis.x * approach,
                pos.y + dockAxis.y * approach);
    }

    /** Distancia al punto de atraque. */
    float distanceToDock(Vector2 point) {
        return point == null ? -1f : point.dst(dockPoint);
    }

    /**
     * Corredor de entrada: cápsula entre el punto de espera y la boca. Dentro
     * del corredor no se aplica la colisión del casco.
     */
    boolean inDockCorridor(float x, float y) {
        float half = def == null ? StationDef.DEFAULT_APPROACH_HALF_WIDTH
                : def.approachHalfWidth;
        return distanceToSegment(x, y, approachPoint.x, approachPoint.y,
                dockPoint.x, dockPoint.y) <= half;
    }

    boolean inDockCorridor(Vector2 point) {
        return point != null && inDockCorridor(point.x, point.y);
    }

    /** Desviación lateral con signo respecto al eje de entrada (u). */
    float lateralDeviation(float x, float y) {
        float dx = x - pos.x;
        float dy = y - pos.y;
        return dx * -dockAxis.y + dy * dockAxis.x;
    }

    /** Ángulo que debe mirar la nave para entrar: hacia el centro. */
    float dockHeading() {
        return wrapDeg(def == null ? StationDef.DEFAULT_DOCK_ANGLE + 180f
                : def.dockAngleDeg + 180f);
    }

    /** Ángulo que debe mirar la nave al salir: nariz hacia afuera (eje de atraque). */
    float exitHeading() {
        return wrapDeg(def == null ? StationDef.DEFAULT_DOCK_ANGLE
                : def.dockAngleDeg);
    }

    /** Error de rumbo respecto al eje de entrada, en grados [0, 180]. */
    float headingError(float headingDeg) {
        float error = Math.abs(wrapDeg(headingDeg - dockHeading()));
        return Math.min(180f, error);
    }

    /**
     * Acople completo (UPD-006-T02): boca, velocidad, orientación y corredor.
     * Se mantiene la variante de dos argumentos para la compatibilidad de la
     * documentación y las pruebas antiguas (solo proximidad y velocidad).
     */
    boolean canDock(Vector2 point, float speed) {
        if (point == null) {
            return false;
        }
        return distanceTo(point) <= def.dockRadius && speed < def.dockMaxSpeed;
    }

    boolean canDock(Vector2 point, float speed, float headingDeg) {
        if (point == null) {
            return false;
        }
        return distanceToDock(point) <= def.dockPointRadius
                && speed < def.dockMaxSpeed
                && headingError(headingDeg) <= def.dockMaxAngle
                && inDockCorridor(point);
    }

    /** Coloca la nave en la boca al completar el acople. */
    void snapToDock(Vector2 shipPos) {
        if (shipPos != null) {
            shipPos.set(dockPoint);
        }
    }

    private static float distanceToSegment(float px, float py,
                                           float ax, float ay, float bx, float by) {
        float dx = bx - ax;
        float dy = by - ay;
        float len2 = dx * dx + dy * dy;
        if (len2 <= 0.0001f) {
            return (float) Math.sqrt((px - ax) * (px - ax) + (py - ay) * (py - ay));
        }
        float t = ((px - ax) * dx + (py - ay) * dy) / len2;
        t = MathUtils.clamp(t, 0f, 1f);
        float cx = ax + dx * t;
        float cy = ay + dy * t;
        return (float) Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
    }

    private static float wrapDeg(float a) {
        return ((a % 360f) + 540f) % 360f - 180f;
    }

    void update(float dt) {
        missions.update(dt);
        rotation += dt * 4f;
        if (rotation >= 360f) {
            rotation -= 360f;
        }
    }

    float distanceTo(Vector2 point) {
        return point == null ? -1f : point.dst(pos);
    }

    boolean inSafeZone(float x, float y) {
        float dx = x - pos.x;
        float dy = y - pos.y;
        return dx * dx + dy * dy < def.safeRadius * def.safeRadius;
    }

    boolean inSafeZone(Vector2 point) {
        return point != null && inSafeZone(point.x, point.y);
    }

    void draw(ShapeRenderer shapes, float time) {
        float r = def.radius;
        float bob = MathUtils.sin(time * 0.6f) * 3f;

        drawContainmentRing(shapes, time);

        // Sombra y casco exterior poligonal industrial (coherente con el casco de interiores).
        boolean forgeCore = def.upgrades;
        octagon(shapes, pos.x, pos.y - 8f + bob, r * 1.12f, r * 1.06f, r * 0.34f, 0f, 0f, 0f, 0.45f);
        octagon(shapes, pos.x, pos.y + bob, r, r * 0.88f, r * 0.30f, HULL_DARK);
        octagon(shapes, pos.x, pos.y + bob, r * 0.90f, r * 0.78f, r * 0.26f, HULL_MID);
        octagon(shapes, pos.x, pos.y + bob, r * 0.72f, r * 0.62f, r * 0.20f, HULL_DARK);

        // Placas de casco alrededor del octágono con remaches. La variante
        // capital promete 16 paneles (stations.md:102-103): se reparten en dos
        // anillos alternos y se espacian las luces de mercado para no apiñar.
        boolean capital = r >= 180f;
        int panels = capital ? 16 : 8;
        float outerK = capital ? 0.88f : 0.82f;
        float outerYK = capital ? 0.76f : 0.70f;
        float panelR = r * (capital ? 0.046f : 0.060f);
        for (int i = 0; i < panels; i++) {
            float ringK = capital && i % 2 == 1 ? 0.70f : 1f;
            float a = i * (360f / panels) + rotation;
            float px = pos.x + MathUtils.cosDeg(a) * r * outerK * ringK;
            float py = pos.y + bob + MathUtils.sinDeg(a) * r * outerYK * ringK;
            shapes.setColor(i % 2 == 0 ? HULL_LIGHT : HULL_MID);
            shapes.circle(px, py, panelR, 8);
            if (def.market && i % 2 == 1 && (!capital || i % 4 == 1)) {
                shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b,
                        0.55f + 0.35f * MathUtils.sin(time * 2.6f + i));
                shapes.circle(px, py, r * 0.022f, 6);
            }
        }

        // Arriostramientos angulares y nucleo poligonal.
        for (int i = 0; i < 4; i++) {
            float a = 45f + i * 90f + rotation * 0.30f;
            float ex = pos.x + MathUtils.cosDeg(a) * r * 0.60f;
            float ey = pos.y + bob + MathUtils.sinDeg(a) * r * 0.52f;
            shapes.setColor(HULL_LIGHT);
            shapes.rectLine(pos.x, pos.y + bob, ex, ey, r * 0.030f);
            shapes.setColor(HULL_DARK);
            shapes.rectLine(pos.x + MathUtils.cosDeg(a + 6f) * r * 0.18f,
                    pos.y + bob + MathUtils.sinDeg(a + 6f) * r * 0.16f,
                    ex, ey, r * 0.014f);
        }
        octagon(shapes, pos.x, pos.y + bob, r * 0.34f, r * 0.30f, r * 0.10f, HULL_MID);
        octagon(shapes, pos.x, pos.y + bob, r * 0.26f, r * 0.22f, r * 0.08f, HULL_DARK);
        if (forgeCore) {
            // Nucleo ambar: la estacion tiene talleres (capacidad de mejora/forja).
            shapes.setColor(LIGHT_WARM);
        } else {
            shapes.setColor(LIGHT);
        }
        shapes.circle(pos.x, pos.y + bob, r * 0.115f, 24);
        shapes.setColor(1f, 1f, 1f, 0.9f);
        shapes.circle(pos.x, pos.y + bob, r * 0.055f, 18);
        // Antena de capital: mastil con punta parpadeante y cruceta.
        if (r >= 180f) {
            float spireBase = pos.y + bob + r * 0.88f;
            float spireTop = pos.y + bob + r * 1.30f;
            shapes.setColor(HULL_LIGHT);
            shapes.rectLine(pos.x, spireBase, pos.x, spireTop, r * 0.030f);
            shapes.rectLine(pos.x - r * 0.10f, pos.y + bob + r * 1.06f,
                    pos.x + r * 0.10f, pos.y + bob + r * 1.06f, r * 0.018f);
            float tipBlink = 0.35f + 0.65f * (MathUtils.sin(time * 4.5f) > 0f ? 1f : 0f);
            shapes.setColor(1f, 0.32f, 0.30f, tipBlink);
            shapes.circle(pos.x, spireTop + r * 0.02f, r * 0.028f, 8);
        }

        // Bahía de acople: fondo en sombra (hueco de la puerta industrial).
        float bx = dockPoint.x;
        float by = dockPoint.y + bob;
        float doorHalf = r * 0.34f;
        float doorH = r * 0.18f;
        float frameT = r * 0.038f;
        shapes.setColor(0.028f, 0.042f, 0.065f, 1f);
        Visuals.roundRect(shapes, bx - doorHalf, by - doorH * 0.5f, doorHalf * 2f, doorH, frameT * 0.5f);
        float blink = 0.55f + 0.45f * MathUtils.sin(time * 3.2f);
        for (int i = 0; i < 6; i++) {
            float a = 30f + i * 60f;
            shapes.setColor(0.35f, 0.90f, 1f, 0.45f * blink);
            shapes.circle(pos.x + MathUtils.cosDeg(a) * r * 1.01f,
                    pos.y + bob + MathUtils.sinDeg(a) * r * 1.01f, r * 0.022f, 8);
        }

        drawDockGuides(shapes, time, blink);
    }


    /** Octágono relleno por abanico de triangulos sobre los vertices (shape renderer). */
    private void octagon(ShapeRenderer shapes, float cx, float cy, float halfW, float halfH,
                         float chamfer, Color color) {
        octagon(shapes, cx, cy, halfW, halfH, chamfer, color.r, color.g, color.b, color.a);
    }

    private void octagon(ShapeRenderer shapes, float cx, float cy, float halfW, float halfH,
                         float chamfer, float r, float g, float b, float a) {
        float l = cx - halfW;
        float rgt = cx + halfW;
        float bot = cy - halfH;
        float top = cy + halfH;
        float k = Math.min(chamfer, Math.min(halfW, halfH) * 0.8f);
        float[] vx = { l + k, rgt - k, rgt, rgt, rgt - k, l + k, l, l };
        float[] vy = { top, top, top - k, bot + k, bot, bot, bot + k, top - k };
        shapes.setColor(r, g, b, a);
        for (int i = 0; i < 8; i++) {
            int j = (i + 1) % 8;
            shapes.triangle(cx, cy, vx[i], vy[i], vx[j], vy[j]);
        }
    }
    /** Anillo de contención con pulsos y marcas cada 45 grados (UPD-006-T04). */
    private void drawContainmentRing(ShapeRenderer shapes, float time) {
        float ring = def.safeRadius;
        if (ring <= 0f) {
            return;
        }
        boolean active = energy.active();
        float pulse = 0.55f + 0.45f * MathUtils.sin(time * 1.1f);
        Color c = active ? LIGHT : FIELD_OFF;
        // Relleno tenue del disco de contencion.
        shapes.setColor(c.r, c.g, c.b, active ? 0.06f + 0.04f * pulse : 0.035f);
        shapes.circle(pos.x, pos.y, ring, 72);
        // Dashes rotatorios brillantes (campo activo) o rojos lentos (apagado).
        int DOTS = 36;
        for (int i = 0; i < DOTS; i++) {
            float a = i * (360f / DOTS) + rotation * 0.25f;
            float dx = pos.x + MathUtils.cosDeg(a) * ring;
            float dy = pos.y + MathUtils.sinDeg(a) * ring;
            boolean on = (i % 6) < 4;
            float alpha;
            if (active) {
                alpha = on ? 0.42f + 0.20f * pulse : 0.10f;
            } else {
                alpha = MathUtils.sin(time * 2.1f + i * 0.8f) > 0.55f ? 0.16f : 0.05f;
            }
            shapes.setColor(c.r, c.g, c.b, alpha);
            shapes.circle(dx, dy, active ? 2.0f : 1.5f, 6);
        }
    }

    /** Luces de guía del corredor y de la boca de atraque (UPD-006-T02). */
    private void drawDockGuides(ShapeRenderer shapes, float time, float blink) {
        float half = def.approachHalfWidth;
        for (int side = -1; side <= 1; side += 2) {
            float ox = -dockAxis.y * half * side;
            float oy = dockAxis.x * half * side;
            for (int i = 0; i <= 4; i++) {
                float t = i / 4f;
                float x = approachPoint.x + (dockPoint.x - approachPoint.x) * t + ox;
                float y = approachPoint.y + (dockPoint.y - approachPoint.y) * t + oy;
                float phase = (i * 0.22f - time * 1.6f) % 1f;
                if (phase < 0f) {
                    phase += 1f;
                }
                shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b,
                        0.20f + 0.55f * (1f - phase) * blink);
                shapes.circle(x, y, 3.4f, 8);
            }
        }
        // Corredor tenue.
        shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b, 0.05f);
        shapes.rectLine(approachPoint.x, approachPoint.y, dockPoint.x, dockPoint.y,
                half * 2f);
    }

    /** Labio de la bahía: marco, hojas, patines y boca. Se dibuja DESPUÉS de la nave. */
    void drawBayLip(ShapeRenderer shapes, float time) {
        float r = def.radius;
        float bob = MathUtils.sin(time * 0.6f) * 3f;
        float bx = dockPoint.x;
        float by = dockPoint.y + bob;
        float doorHalf = r * 0.34f;
        float doorH = r * 0.18f;
        float frameT = r * 0.038f;
        // Marco exterior envejecido (anillo abierto: la nave se ve entrar).
        float outerX = bx - doorHalf - frameT;
        float outerY = by - doorH * 0.5f - frameT * 0.6f;
        float outerW = (doorHalf + frameT) * 2f;
        float outerH = doorH + frameT * 1.6f;
        shapes.setColor(HULL_LIGHT);
        shapes.rect(outerX, outerY, frameT, outerH);
        shapes.rect(outerX + outerW - frameT, outerY, frameT, outerH);
        shapes.rect(outerX + frameT, outerY, outerW - 2f * frameT, frameT);
        shapes.rect(outerX + frameT, outerY + outerH - frameT, outerW - 2f * frameT, frameT);
        float mT = frameT * 0.45f;
        float ix0 = bx - doorHalf - mT;
        float iy0 = by - doorH * 0.5f - frameT * 0.15f;
        float iw = (doorHalf + mT) * 2f;
        float ih = doorH + frameT * 0.75f;
        shapes.setColor(HULL_MID);
        shapes.rect(ix0, iy0, mT, ih);
        shapes.rect(ix0 + iw - mT, iy0, mT, ih);
        shapes.rect(ix0 + mT, iy0 + ih - frameT * 0.35f, iw - 2f * mT, frameT * 0.35f);
        shapes.rect(ix0 + mT, iy0, iw - 2f * mT, frameT * 0.40f);
        // Dos hojas deslizantes entreabiertas sobre el hueco.
        shapes.setColor(PANEL.r, PANEL.g, PANEL.b, 1f);
        shapes.rect(bx - doorHalf, by - doorH * 0.5f, doorHalf * 0.34f, doorH);
        shapes.rect(bx + doorHalf * 0.66f, by - doorH * 0.5f, doorHalf * 0.34f, doorH);
        // Filos de las hojas con remaches.
        shapes.setColor(HULL_LIGHT);
        shapes.rect(bx - doorHalf + doorHalf * 0.34f - 1.6f, by - doorH * 0.5f, 3.2f, doorH);
        shapes.rect(bx + doorHalf * 0.66f - 1.6f, by - doorH * 0.5f, 3.2f, doorH);
        shapes.setColor(RIVET);
        for (float rx = bx - doorHalf + 8f; rx < bx + doorHalf - 4f; rx += 22f) {
            shapes.circle(rx, by - doorH * 0.30f, 1.1f, 6);
            shapes.circle(rx, by + doorH * 0.30f, 1.1f, 6);
        }
        // Luz ámbar sobre la puerta + 2 lámparas de extremo.
        shapes.setColor(0.94f, 0.78f, 0.20f, 0.92f);
        shapes.rect(bx - doorHalf * 0.45f, by - doorH * 0.5f - frameT * 0.1f, doorHalf * 0.9f, frameT * 0.30f);
        shapes.setColor(Visuals.GOOD);
        shapes.circle(bx - doorHalf - frameT * 0.5f, by, 2.1f, 8);
        shapes.setColor(Visuals.DANGER);
        shapes.circle(bx + doorHalf + frameT * 0.5f, by, 2.1f, 8);
        // Patines salientes bajo la boca (pasillo de atraque mecánico).
        shapes.setColor(HULL_DARK);
        shapes.rectLine(bx - doorHalf * 0.72f, by - doorH * 0.5f + 2f,
                bx - doorHalf * 0.72f, by + doorH * 0.55f + 20f, r * 0.035f);
        shapes.rectLine(bx + doorHalf * 0.72f, by - doorH * 0.5f + 2f,
                bx + doorHalf * 0.72f, by + doorH * 0.55f + 20f, r * 0.035f);
        shapes.setColor(HULL_LIGHT);
        shapes.rectLine(bx - doorHalf * 0.72f, by + doorH * 0.55f + 14f,
                bx - doorHalf * 0.72f, by + doorH * 0.55f + 20f, r * 0.040f);
        shapes.rectLine(bx + doorHalf * 0.72f, by + doorH * 0.55f + 14f,
                bx + doorHalf * 0.72f, by + doorH * 0.55f + 20f, r * 0.040f);
        // Boca: marco mecánico de alineación con chevron sobre la placa.
        float mw = def.dockPointRadius * 1.45f;
        shapes.setColor(HULL_LIGHT);
        shapes.rect(dockPoint.x - mw, dockPoint.y - 10f, mw * 2f, 4f);
        shapes.rect(dockPoint.x - mw, dockPoint.y - 10f, 4.4f, 18f);
        shapes.rect(dockPoint.x + mw - 4.4f, dockPoint.y - 10f, 4.4f, 18f);
        shapes.setColor(0.08f, 0.11f, 0.17f, 1f);
        shapes.rect(dockPoint.x - mw + 4.4f, dockPoint.y - 7.6f, mw * 2f - 8.8f, 1.6f);
        shapes.setColor(0.94f, 0.78f, 0.20f, 0.85f);
        for (int i = -1; i <= 1; i++) {
            float cx = dockPoint.x + i * 14f;
            shapes.triangle(cx, dockPoint.y - 2f, cx + 5f, dockPoint.y + 3f, cx - 5f, dockPoint.y + 3f);
        }
        // Eje de alineación del empuje.
        shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b, 0.42f);
        shapes.rectLine(dockPoint.x, dockPoint.y + 6f,
                dockPoint.x + dockAxis.x * 46f, dockPoint.y + dockAxis.y * 46f, 2f);
    }

    void drawGlow(SpriteBatch batch, Visuals art, float time) {
        float pulse = 0.7f + 0.3f * MathUtils.sin(time * 1.8f);
        // Luz de bahia funcional (calida); nada mistico.
        art.glow(batch, pos.x, pos.y - def.radius * 0.92f,
                def.radius * 0.42f, LIGHT_WARM, 0.16f * pulse);
        boolean active = energy.active();
        float ring = def.safeRadius;
        if (ring > 0f) {
            float rp = 0.6f + 0.4f * MathUtils.sin(time * (active ? 1.1f : 2.1f));
            Color c = active ? LIGHT : FIELD_OFF;
            for (int i = 0; i < 4; i++) {
                float a = i * 90f + rotation * 0.10f;
                art.glow(batch, pos.x + MathUtils.cosDeg(a) * ring,
                        pos.y + MathUtils.sinDeg(a) * ring,
                        26f, c, (active ? 0.20f : 0.08f) * rp);
            }
        }
    }

}
