package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.BitmapFont;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;

/**
 * Dibuja un interior cenital con formas y texto. No crea objetos por frame; las
 * etiquetas usan los nombres ya existentes en las salas e interactuables.
 *
 * <p>UPD-006: sprite cenital procedural del personaje (T19), animación de
 * caminata y reposo (T20), puertas animadas y resaltado del interactuable más
 * cercano (T21), y NPC básicos (T41).</p>
 */
final class InteriorRenderer {

    private static final Color FLOOR = new Color(0.085f, 0.125f, 0.205f, 1f);
    private static final Color FLOOR_HUB = new Color(0.100f, 0.155f, 0.250f, 1f);
    private static final Color WALL = new Color(0.28f, 0.52f, 0.82f, 0.85f);
    private static final Color WALL_INNER = new Color(0.10f, 0.20f, 0.34f, 1f);
    /** Verde de seguridad industrial (OSHA) para SALIDA/egress. */
    private static final Color DOOR_C = new Color(0.30f, 0.85f, 0.48f, 0.9f);
    private static final Color TEXT_C = new Color(0.82f, 0.92f, 1f, 1f);
    private static final Color TEXT_DIM = new Color(0.55f, 0.70f, 0.85f, 1f);
    private static final Color SUIT_MID = new Color(0.28f, 0.62f, 0.72f, 1f);
    private static final Color SUIT_LIGHT = new Color(0.55f, 0.90f, 1f, 1f);
    private static final Color HIGHLIGHT = new Color(1f, 0.82f, 0.35f, 1f);

    private static final Color ROOM_WARM = new Color(1f, 0.80f, 0.52f, 1f);
    private static final Color REFINERY_HOT = new Color(1f, 0.58f, 0.15f, 1f);
    // Casco y paneles (silueta organica de nave)
    private static final Color HULL_OUT = new Color(0.065f, 0.115f, 0.185f, 1f);
    private static final Color HULL_PLATE = new Color(0.155f, 0.28f, 0.44f, 1f);
    private static final Color FLOOR_SEAM = new Color(0.070f, 0.108f, 0.165f, 1f);
    private static final Color PANEL = new Color(0.225f, 0.35f, 0.525f, 1f);
    private static final Color PANEL_DARK = new Color(0.125f, 0.205f, 0.325f, 1f);
    private static final Color RIVET = new Color(0.52f, 0.68f, 0.86f, 0.9f);
    private static final Color VENT = new Color(0.055f, 0.085f, 0.135f, 1f);
    private static final Color HAZARD_Y = new Color(0.94f, 0.78f, 0.20f, 1f);
    private static final Color HAZARD_D = new Color(0.09f, 0.09f, 0.09f, 1f);
    private static final Color STRIP_CORE = new Color(1f, 0.86f, 0.58f, 0.95f);
    private static final Color CHEVRON = new Color(0.145f, 0.24f, 0.36f, 1f);

    private final ShapeRenderer shapes;
    private final SpriteBatch batch;
    private final BitmapFont font;

    InteriorRenderer(ShapeRenderer shapes, SpriteBatch batch, BitmapFont font) {
        this.shapes = shapes;
        this.batch = batch;
        this.font = font;
    }

    void draw(InteriorScene scene, Avatar avatar, float time) {
        draw(scene, avatar, time, null);
    }

    void draw(InteriorScene scene, Avatar avatar, float time, Ship playerShip) {
        if (scene == null) {
            return;
        }
        for (int i = 0; i < scene.rooms.size(); i++) {
            drawRoom(scene, scene.rooms.get(i), time);
        }
        // La nave del jugador anclada en el hangar.
        if (playerShip != null && scene.kind == InteriorScene.Kind.MOTHERSHIP) {
            Room hangar = null;
            for (int i = 0; i < scene.rooms.size(); i++) {
                if ("hangar".equals(scene.rooms.get(i).id)) {
                    hangar = scene.rooms.get(i);
                    break;
                }
            }
            if (hangar != null) {
                Ship.drawBody(shapes, hangar.x - 10f, hangar.y + 10f, 90f, 52f,
                        false, 0.97f, time,
                        playerShip.part[Ship.WING_LEFT], playerShip.part[Ship.WING_RIGHT],
                        playerShip.shipClass, playerShip.shipCategory, null);
            }
        }
        drawProps(scene, time);
        drawRoomCorridors(scene);
        drawDoors(scene, avatar, time);
        Interactable near = avatar == null ? null
                : scene.nearest(avatar.x, avatar.y);
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            Color color = item.action == Interactable.Action.EXIT
                    ? DOOR_C : Visuals.GOLD;
            float pulse = Visuals.reduceFlash ? 0.75f
                    : 0.75f + 0.25f * (float) Math.sin(time * 3f + i);
            shapes.setColor(color.r, color.g, color.b, 0.16f * pulse);
            shapes.circle(item.x, item.y, item.radius, 22);
            shapes.setColor(color);
            shapes.circle(item.x, item.y, 9f, 16);
            shapes.setColor(0.03f, 0.05f, 0.08f, 0.85f);
            shapes.circle(item.x, item.y, 4f, 10);
            if (item == near) {
                shapes.setColor(HIGHLIGHT.r, HIGHLIGHT.g, HIGHLIGHT.b, 0.90f);
                shapes.circle(item.x, item.y, item.radius + 5f, 24);
                shapes.setColor(FLOOR);
                shapes.circle(item.x, item.y, item.radius + 1.5f, 22);
            }
        }
        drawNpcs(scene, time);
        if (avatar != null) {
            drawAvatar(avatar, time);
        }
    }

    /** Mobiliario y props estaticos guiados por la accion de cada interactuable. */
    private void drawProps(InteriorScene scene, float time) {
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            float x = item.x;
            float y = item.y;
            switch (item.action) {
                case STORAGE:
                    // Cajas y palet.
                    shapes.setColor(0.19f, 0.24f, 0.15f, 1f);
                    shapes.rect(x - 14f, y - 13f, 11f, 8f);
                    shapes.rect(x + 3f, y - 13f, 11f, 8f);
                    shapes.setColor(0.27f, 0.33f, 0.20f, 1f);
                    shapes.rect(x - 6f, y - 4f, 11f, 8f);
                    shapes.setColor(0.55f, 0.72f, 0.32f, 0.9f);
                    shapes.rect(x - 13f, y + 6f, 26f, 1.6f);
                    break;
                case REPAIR:
                    // Banco de trabajo y brazo articulado.
                    shapes.setColor(0.23f, 0.28f, 0.37f, 1f);
                    shapes.rect(x - 17f, y - 6f, 34f, 8f);
                    shapes.setColor(0.34f, 0.42f, 0.55f, 1f);
                    shapes.rectLine(x - 11f, y + 2f, x - 6f, y + 13f, 2.2f);
                    shapes.rectLine(x - 6f, y + 13f, x + 3f, y + 10f, 2f);
                    shapes.setColor(Visuals.ACCENT);
                    shapes.circle(x + 3f, y + 10f, 1.7f, 8);
                    break;
                case REFINERY:
                    // Crisol luminoso y tuberias.
                    shapes.setColor(0.30f, 0.34f, 0.43f, 1f);
                    shapes.rect(x - 24f, y - 2f, 13f, 3.6f);
                    shapes.rect(x + 11f, y - 2f, 13f, 3.6f);
                    shapes.setColor(0.15f, 0.16f, 0.20f, 1f);
                    shapes.circle(x, y, 10f, 14);
                    shapes.setColor(1f, 0.60f, 0.16f, 0.95f);
                    shapes.circle(x, y, 5.8f, 12);
                    break;
                case MARKET:
                    // Mostrador y carteles de precio.
                    shapes.setColor(0.30f, 0.23f, 0.10f, 1f);
                    shapes.rect(x - 19f, y - 7f, 38f, 9f);
                    shapes.setColor(0.98f, 0.78f, 0.36f, 0.92f);
                    shapes.rect(x - 16f, y + 3.4f, 6.4f, 4.4f);
                    shapes.rect(x + 10f, y + 3.4f, 6.4f, 4.4f);
                    break;
                case EXIT:
                    // Postes verdes de la esclusa.
                    shapes.setColor(0.10f, 0.30f, 0.22f, 1f);
                    shapes.rect(x - 14f, y - 13f, 4.4f, 26f);
                    shapes.rect(x + 9.6f, y - 13f, 4.4f, 26f);
                    shapes.setColor(0.35f, 1f, 0.55f, 0.95f);
                    shapes.rect(x - 14f, y + 8.6f, 4.4f, 3.2f);
                    shapes.rect(x + 9.6f, y + 8.6f, 4.4f, 3.2f);
                    break;
                case BUY_SHIP:
                    // Escritorio y holograma de nave (gira lento): silueta compuesta
                    // con casco rombo, 2 alas triangulares y motor con glow
                    // (UPD-007-T11 / N-2). Misma paleta holografica cian, sin
                    // allocations por frame.
                    shapes.setColor(0.19f, 0.24f, 0.35f, 1f);
                    shapes.rect(x - 14f, y - 9f, 28f, 6.4f);
                    float ha = time * 1.4f;
                    float hfx = MathUtils.cosDeg(ha);
                    float hfy = MathUtils.sinDeg(ha);
                    float hpx = -hfy;
                    float hpy = hfx;
                    float hcx = x;
                    float hcy = y + 9f;
                    // Alas en flecha (2 triangulos), detras del casco.
                    shapes.setColor(0.35f, 0.95f, 1f, 0.34f);
                    shapes.triangle(hcx + hfx * 2.5f - hpx * 3.2f, hcy + hfy * 2.5f - hpy * 3.2f,
                            hcx - hfx * 5f - hpx * 8f, hcy - hfy * 5f - hpy * 8f,
                            hcx - hfx * 5f - hpx * 2.8f, hcy - hfy * 5f - hpy * 2.8f);
                    shapes.triangle(hcx + hfx * 2.5f + hpx * 3.2f, hcy + hfy * 2.5f + hpy * 3.2f,
                            hcx - hfx * 5f + hpx * 8f, hcy - hfy * 5f + hpy * 8f,
                            hcx - hfx * 5f + hpx * 2.8f, hcy - hfy * 5f + hpy * 2.8f);
                    // Glow tenue del motor, tras el casco.
                    shapes.setColor(0.55f, 0.95f, 1f, 0.22f);
                    shapes.circle(hcx - hfx * 8.6f, hcy - hfy * 8.6f, 4.2f, 12);
                    shapes.setColor(0.35f, 0.95f, 1f, 0.50f);
                    shapes.circle(hcx - hfx * 8.8f, hcy - hfy * 8.8f, 2.2f, 10);
                    // Casco rombo (2 triangulos compartiendo eje).
                    shapes.setColor(0.35f, 0.95f, 1f, 0.75f);
                    shapes.triangle(hcx + hfx * 10f, hcy + hfy * 10f,
                            hcx + hfx * 0.5f - hpx * 3.8f, hcy + hfy * 0.5f - hpy * 3.8f,
                            hcx - hfx * 8f, hcy - hfy * 8f);
                    shapes.triangle(hcx + hfx * 10f, hcy + hfy * 10f,
                            hcx - hfx * 8f, hcy - hfy * 8f,
                            hcx + hfx * 0.5f + hpx * 3.8f, hcy + hfy * 0.5f + hpy * 3.8f);
                    // Tobera del motor sobre el glow.
                    shapes.setColor(0.55f, 0.95f, 1f, 0.88f);
                    shapes.circle(hcx - hfx * 8.8f, hcy - hfy * 8.8f, 1.3f, 8);
                    break;
                case EQUIP:
                    // Rack vertical con 4 ranuras LED.
                    shapes.setColor(0.17f, 0.21f, 0.30f, 1f);
                    shapes.rect(x - 14f, y - 11f, 28f, 22f);
                    for (int k = 0; k < 4; k++) {
                        shapes.setColor(k == 1 ? 0.35f : 0.10f, k == 1 ? 0.9f : 0.16f, k == 1 ? 0.45f : 0.22f, 0.9f);
                        shapes.circle(x - 9f + k * 6f, y, 1.7f, 8);
                    }
                    break;
                case FUEL:
                    // Surtidor con visor y manguera hacia el tanque (N-6).
                    shapes.setColor(0.24f, 0.26f, 0.31f, 1f);
                    shapes.rect(x - 9f, y - 11f, 15f, 22f);
                    shapes.setColor(0.98f, 0.72f, 0.25f, 0.92f);
                    shapes.rect(x - 6.6f, y + 1f, 10.4f, 4f);
                    shapes.setColor(0.32f, 0.33f, 0.37f, 1f);
                    shapes.rectLine(x + 6f, y + 1f, x + 15f, y - 8f, 2f);
                    // Tanque vertical: cuerpo, tapa y nivel de combustible.
                    shapes.setColor(0.20f, 0.22f, 0.27f, 1f);
                    shapes.rect(x + 15.5f, y - 11f, 8f, 22f);
                    shapes.setColor(0.34f, 0.36f, 0.41f, 1f);
                    shapes.rect(x + 15f, y + 11f, 9f, 2.4f);
                    // Ventana del nivel con la linea de combustible (2/3 lleno).
                    shapes.setColor(0.05f, 0.07f, 0.10f, 1f);
                    shapes.rect(x + 17f, y - 8f, 3.6f, 16f);
                    shapes.setColor(Visuals.ACCENT.r, Visuals.ACCENT.g, Visuals.ACCENT.b, 0.9f);
                    shapes.rect(x + 17.4f, y - 8f, 2.8f, 10.6f);
                    shapes.setColor(1f, 0.86f, 0.45f, 1f);
                    shapes.rect(x + 17.4f, y + 2.4f, 2.8f, 1.2f);
                    // Brida donde la manguera entra al tanque.
                    shapes.setColor(0.42f, 0.44f, 0.50f, 1f);
                    shapes.circle(x + 15.5f, y - 8f, 1.3f, 6);
                    break;
                case CONTRACTS:
                    // Tablon con papeles.
                    shapes.setColor(0.32f, 0.25f, 0.12f, 1f);
                    shapes.rect(x - 13f, y - 10f, 26f, 20f);
                    shapes.setColor(0.92f, 0.88f, 0.76f, 0.95f);
                    shapes.rect(x - 9f, y + 1.4f, 5.6f, 4.2f);
                    shapes.rect(x + 3.4f, y + 1.4f, 5.6f, 4.2f);
                    shapes.rect(x - 9f, y - 5.4f, 5.6f, 4.2f);
                    break;
                case BOARD_SHIP:
                    // Anillo de amarre y espinas.
                    shapes.setColor(0.35f, 0.85f, 1f, 0.55f);
                    shapes.circle(x, y, 8.4f, 16);
                    shapes.setColor(0.22f, 0.58f, 0.75f, 0.55f);
                    for (int k = 0; k < 4; k++) {
                        float a = k * 90f;
                        shapes.rectLine(x + MathUtils.cosDeg(a) * 4f, y + MathUtils.sinDeg(a) * 4f,
                                x + MathUtils.cosDeg(a) * 8.4f, y + MathUtils.sinDeg(a) * 8.4f, 1.8f);
                    }
                    break;
                case REST:
                    // Dos literas y lampara.
                    shapes.setColor(0.15f, 0.21f, 0.34f, 1f);
                    shapes.rect(x - 16f, y - 13f, 12.5f, 27f);
                    shapes.rect(x + 3.5f, y - 13f, 12.5f, 27f);
                    shapes.setColor(0.09f, 0.14f, 0.26f, 1f);
                    shapes.rect(x - 13.8f, y - 10.8f, 8f, 9.4f);
                    shapes.rect(x - 13.8f, y + 2.6f, 8f, 9.4f);
                    shapes.rect(x + 5.7f, y - 10.8f, 8f, 9.4f);
                    shapes.rect(x + 5.7f, y + 2.6f, 8f, 9.4f);
                    shapes.setColor(Visuals.ACCENT.r, Visuals.ACCENT.g, Visuals.ACCENT.b, 0.9f);
                    shapes.circle(x, y + 17f, 1.7f, 8);
                    break;
                default:
                    break;
            }
        }
    }

    /** Pasada aditiva: luz calida de salas, lamparas y nucleo de refineria. */
    void drawGlow(InteriorScene scene, Visuals art, SpriteBatch batch, float time) {
        if (scene == null) {
            return;
        }
        // Luz ambiental tenue + charcos calidos de las tiras por sala.
        for (int i = 0; i < scene.rooms.size(); i++) {
            Room room = scene.rooms.get(i);
            art.glow(batch, room.x, room.y, room.width * 0.75f,
                    ROOM_WARM, 0.10f);
            float stripY = room.y + room.height * 0.31f;
            art.glow(batch, room.x, stripY, room.width * 0.30f, ROOM_WARM, 0.17f);
            art.glow(batch, room.x - room.width * 0.26f, stripY,
                    room.width * 0.18f, ROOM_WARM, 0.15f);
            art.glow(batch, room.x + room.width * 0.26f, stripY,
                    room.width * 0.18f, ROOM_WARM, 0.15f);
        }
        for (int i = 0; i < scene.rooms.size(); i++) {
            Room room = scene.rooms.get(i);
            if ("dealer".equals(room.id)) {
                art.glow(batch, room.x, room.y + room.height * 0.5f - 40f,
                        44f, Visuals.INFO, 0.13f);
            } else if ("cockpit".equals(room.id)) {
                art.glow(batch, room.x, room.y + room.height * 0.5f - 34f,
                        60f, Visuals.INFO, 0.16f);
            } else if ("technical".equals(room.id)) {
                art.glow(batch, room.x - room.width * 0.5f + 38f, room.y - 40f,
                        24f, Visuals.INFO, 0.12f);
            } else if ("living".equals(room.id)) {
                art.glow(batch, room.x + 60f, room.y + 30f, 22f, ROOM_WARM, 0.15f);
            }
        }
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            switch (item.action) {
                case REFINERY:
                    art.glow(batch, item.x, item.y, 26f, REFINERY_HOT,
                            0.30f + 0.15f * (Visuals.reduceFlash ? 0.5f
                                    : (0.5f + 0.5f * MathUtils.sin(time * 2.4f))));
                    break;
                case FUEL:
                    art.glow(batch, item.x, item.y, 20f, Visuals.ACCENT, 0.16f);
                    break;
                case REPAIR:
                    art.glow(batch, item.x, item.y, 22f, Visuals.ACCENT,
                            0.17f + 0.09f * (Visuals.reduceFlash ? 0.5f
                                    : (0.5f + 0.5f * MathUtils.sin(time * 3.1f))));
                    break;
                case MARKET:
                    art.glow(batch, item.x, item.y, 26f, Visuals.GOLD, 0.13f);
                    break;
                case REST:
                    art.glow(batch, item.x, item.y + 12f, 18f, Visuals.ACCENT, 0.17f);
                    break;
                case EXIT:
                    art.glow(batch, item.x, item.y, 22f, Visuals.GOOD, 0.18f);
                    break;
                case BOARD_SHIP:
                    art.glow(batch, item.x, item.y, 26f, Visuals.INFO, 0.16f);
                    break;
                default:
                    break;
            }
        }
    }

    /** Sala con silueta de casco: placa octagonal, paneles, cables, tiras y extras. */
    private void drawRoom(InteriorScene scene, Room room, float time) {
        boolean hub = "hub".equals(room.id);
        float cx = room.x;
        float cy = room.y;
        float w = room.width;
        float h = room.height;
        float left = cx - w * 0.5f;
        float bottom = cy - h * 0.5f;

        // Placa de casco exterior y placa de acero (borde octagonal).
        octagon(cx, cy, w + 18f, h + 18f, 16f, HULL_OUT);
        octagon(cx, cy, w + 4f, h + 4f, 12f, HULL_PLATE);

        // Suelo con juntas de placa (2x2).
        shapes.setColor(hub ? FLOOR_HUB : FLOOR);
        shapes.rect(left + 20f, bottom + 20f, w - 40f, h - 40f);
        shapes.setColor(FLOOR_SEAM);
        shapes.rect(cx - 0.7f, bottom + 22f, 1.4f, h - 44f);
        shapes.rect(left + 22f, cy - 0.7f, w - 44f, 1.4f);
        shapes.setColor(RIVET.r, RIVET.g, RIVET.b, 0.75f);
        for (int sx = -1; sx <= 1; sx += 2) {
            for (int sy = -1; sy <= 1; sy += 2) {
                shapes.circle(cx + sx * (w * 0.5f - 26f), cy + sy * (h * 0.5f - 26f), 1.4f, 6);
            }
        }

        // Paneles de pared con remaches; un lado lleva rejilla de ventilacion.
        drawWallPanels(left, bottom, w, h, room);

        // Cables a lo largo de un lado (deterministico por id).
        drawCables(room);

        // Desgaste: manchas tenues deterministicas.
        drawWear(room);

        // Chevrones de paso en puertas (apuntan hacia dentro de la sala).
        drawDoorChevrons(scene, room);

        // Tiras de luz calidas + soportes.
        drawLightStrips(room, time);

        // Extras por identidad de sala o modulo.
        drawRoomExtras(room, time);

        // Sombra interior perimetral (oclusion) y marcas de suelo.
        float sl = left + 20f;
        float sb = bottom + 20f;
        float sw = w - 40f;
        float sh = h - 40f;
        shapes.setColor(0f, 0f, 0f, 0.30f);
        shapes.rect(sl, sb, sw, 4f);
        shapes.rect(sl, sb + sh - 4f, sw, 4f);
        shapes.rect(sl, sb, 4f, sh);
        shapes.rect(sl + sw - 4f, sb, 4f, sh);
        shapes.setColor(0.11f, 0.17f, 0.26f, 0.4f);
        for (float gx = sl + 30f; gx < sl + sw - 20f; gx += 46f) {
            shapes.rect(gx, sb + 8f, 1.1f, sh - 16f);
        }
    }

    private void octagon(float cx, float cy, float w, float h, float chamfer, Color color) {
        float l = cx - w * 0.5f;
        float r = cx + w * 0.5f;
        float b = cy - h * 0.5f;
        float t = cy + h * 0.5f;
        float k = chamfer;
        float[] vx = { l + k, r - k, r, r, r - k, l + k, l, l };
        float[] vy = { t, t, t - k, b + k, b, b, b + k, t - k };
        shapes.setColor(color);
        for (int i = 0; i < 8; i++) {
            int j = (i + 1) % 8;
            shapes.triangle(cx, cy, vx[i], vy[i], vx[j], vy[j]);
        }
    }

    /** Paneles de acero a lo largo de las cuatro paredes, con remaches y una rejilla. */
    private void drawWallPanels(float left, float bottom, float w, float h, Room room) {
        float bh = 13f;
        float gap = 3f;
        int hc = room.id.hashCode();
        int seed = (hc == Integer.MIN_VALUE) ? Integer.MAX_VALUE : Math.abs(hc);
        // Lado superior e inferior
        for (int side = 0; side < 4; side++) {
            boolean horizontal = side < 2;
            float span = horizontal ? w : h;
            float bandPos = side == 0 ? bottom + h - bh - 2f
                    : side == 1 ? bottom + 2f
                    : side == 2 ? left + w - bh - 2f
                    : left + 2f;
            int segments = Math.max(3, (int) (span / 58f));
            float segW = (span - 24f - (segments - 1) * gap) / segments;
            for (int i = 0; i < segments; i++) {
                float segPos = (horizontal ? left : bottom) + 12f
                        + i * (segW + gap);
                boolean vent = (seed + side * 7 + i * 13) % 11 == 0;
                shapes.setColor((i + side) % 2 == 0 ? PANEL : PANEL_DARK);
                if (horizontal) {
                    shapes.rect(segPos, bandPos, segW, bh);
                } else {
                    shapes.rect(bandPos, segPos, bh, segW);
                }
                if (vent) {
                    shapes.setColor(VENT);
                    if (horizontal) {
                        shapes.rect(segPos + 3f, bandPos + 3f, segW - 6f, bh - 6f);
                        shapes.setColor(0.16f, 0.22f, 0.32f, 1f);
                        for (float lx = segPos + 6f; lx < segPos + segW - 4f; lx += 5f) {
                            shapes.rect(lx, bandPos + 3f, 1.4f, bh - 6f);
                        }
                    } else {
                        shapes.rect(bandPos + 3f, segPos + 3f, bh - 6f, segW - 6f);
                        shapes.setColor(0.16f, 0.22f, 0.32f, 1f);
                        for (float ly = segPos + 6f; ly < segPos + segW - 4f; ly += 5f) {
                            shapes.rect(bandPos + 3f, ly, bh - 6f, 1.4f);
                        }
                    }
                } else {
                    // Remaches en las esquinas del panel.
                    shapes.setColor(RIVET);
                    float inset = 2.6f;
                    if (horizontal) {
                        shapes.circle(segPos + inset, bandPos + inset, 0.9f, 5);
                        shapes.circle(segPos + segW - inset, bandPos + inset, 0.9f, 5);
                        shapes.circle(segPos + inset, bandPos + bh - inset, 0.9f, 5);
                        shapes.circle(segPos + segW - inset, bandPos + bh - inset, 0.9f, 5);
                    } else {
                        shapes.circle(bandPos + inset, segPos + inset, 0.9f, 5);
                        shapes.circle(bandPos + bh - inset, segPos + inset, 0.9f, 5);
                        shapes.circle(bandPos + inset, segPos + segW - inset, 0.9f, 5);
                        shapes.circle(bandPos + bh - inset, segPos + segW - inset, 0.9f, 5);
                    }
                }
            }
        }
    }

    /** Carrera de cable con dos empalmes a lo largo de un lado (determinista). */
    private void drawCables(Room room) {
        int hc2 = room.id.hashCode();
        int side = ((hc2 == Integer.MIN_VALUE) ? Integer.MAX_VALUE : Math.abs(hc2)) % 4;
        float left = room.x - room.width * 0.5f;
        float bottom = room.y - room.height * 0.5f;
        float w = room.width;
        float h = room.height;
        shapes.setColor(0.10f, 0.16f, 0.24f, 1f);
        if (side == 0) {
            shapes.rect(left + 22f, bottom + h - 26f, w - 44f, 2.6f);
            shapes.setColor(0.36f, 0.48f, 0.64f, 1f);
            shapes.rect(left + w * 0.33f, bottom + h - 28.4f, 4f, 7f);
            shapes.rect(left + w * 0.66f, bottom + h - 28.4f, 4f, 7f);
        } else if (side == 1) {
            shapes.rect(left + 22f, bottom + 23f, w - 44f, 2.6f);
            shapes.setColor(0.36f, 0.48f, 0.64f, 1f);
            shapes.rect(left + w * 0.33f, bottom + 21f, 4f, 7f);
            shapes.rect(left + w * 0.66f, bottom + 21f, 4f, 7f);
        } else if (side == 2) {
            shapes.rect(left + w - 25f, bottom + 22f, 2.6f, h - 44f);
            shapes.setColor(0.36f, 0.48f, 0.64f, 1f);
            shapes.rect(left + w - 28f, bottom + h * 0.33f, 7f, 4f);
            shapes.rect(left + w - 28f, bottom + h * 0.66f, 7f, 4f);
        } else {
            shapes.rect(left + 22f, bottom + 22f, 2.6f, h - 44f);
            shapes.setColor(0.36f, 0.48f, 0.64f, 1f);
            shapes.rect(left + 19f, bottom + h * 0.33f, 7f, 4f);
            shapes.rect(left + 19f, bottom + h * 0.66f, 7f, 4f);
        }
    }

    /** Manchas de desgaste tenues (deterministas por sala). */
    private void drawWear(Room room) {
        int hc = room.id.hashCode();
        int seed = (hc == Integer.MIN_VALUE) ? Integer.MAX_VALUE : Math.abs(hc);
        for (int i = 0; i < 3; i++) {
            float hx = hashId(room.id, 11 + i * 7);
            float hy = hashId(room.id, 23 + i * 5);
            float wx = room.x + (hx - 0.5f) * (room.width - 80f);
            float wy = room.y + (hy - 0.5f) * (room.height - 80f);
            float rx = 14f + hashId(room.id, 31 + i * 3) * 26f;
            float ry = 9f + hashId(room.id, 47 + i * 3) * 16f;
            shapes.setColor(0f, 0f, 0f, 0.16f);
            shapes.ellipse(wx - rx, wy - ry, rx * 2f, ry * 2f, 14);
        }
    }

    private static float hashId(String id, int k) {
        int h = id.hashCode() * 374761393 + k * 668265263;
        h = (h ^ (h >>> 13)) * 1274126177;
        h = h ^ (h >>> 16);
        return (h & 0xffffff) / (float) 0x1000000;
    }

    /** Chevrones amarelos/negros en el umbral de cada puerta (apuntando a la sala). */
    private void drawDoorChevrons(InteriorScene scene, Room room) {
        for (int i = 0; i < scene.doors.size(); i++) {
            Door door = scene.doors.get(i);
            float left = room.x - room.width * 0.5f;
            float bottom = room.y - room.height * 0.5f;
            if (door.x < left - 1f || door.x > left + room.width + 1f
                    || door.y < bottom - 1f || door.y > bottom + room.height + 1f) {
                continue;
            }
            // Direccion hacia el interior de la sala.
            float dx = room.x - door.x;
            float dy = room.y - door.y;
            float len = Math.max(0.001f, (float) Math.sqrt(dx * dx + dy * dy));
            float nx = dx / len;
            float ny = dy / len;
            // Perpendicular del chevron.
            float px = -ny;
            float py = nx;
            for (int c = 0; c < 3; c++) {
                float base = 10f + c * 9f;
                float tipx = door.x + nx * (base + 9f);
                float tipy = door.y + ny * (base + 9f);
                float w1 = 13f;
                shapes.setColor(c % 2 == 0 ? HAZARD_Y : HAZARD_D);
                shapes.triangle(tipx, tipy,
                        door.x + nx * base + px * w1, door.y + ny * base + py * w1,
                        door.x + nx * base - px * w1, door.y + ny * base - py * w1);
            }
        }
    }

    /** Tiras de luz calida en el techo de la sala. */
    private void drawLightStrips(Room room, float time) {
        float len = room.width * 0.52f;
        float x = room.x - len * 0.5f;
        float y = room.y + room.height * 0.31f;
        shapes.setColor(0.16f, 0.15f, 0.12f, 1f);
        shapes.rect(x - 4f, y - 3f, len + 8f, 7f);
        shapes.setColor(STRIP_CORE);
        shapes.rect(x, y - 1.6f, len, 3.2f);
        shapes.setColor(0.45f, 0.36f, 0.20f, 1f);
        shapes.rect(x - 8f, y - 3f, 4f, 7f);
        shapes.rect(x + len + 4f, y - 3f, 4f, 7f);
    }

    /** Extras por identidad de sala o tipo de modulo. */
    private void drawRoomExtras(Room room, float time) {
        // Escotillas y juntas curvas del casco (N-1), deterministas por id.
        drawHullOpenings(room);
        String id = room.id;
        float left = room.x - room.width * 0.5f;
        float bottom = room.y - room.height * 0.5f;
        float w = room.width;
        float h = room.height;
        if ("hangar".equals(id)) {
            // Chevrones grandes del suelo de la bahia.
            shapes.setColor(CHEVRON);
            for (int i = 0; i < 2; i++) {
                float cy = room.y - 40f + i * 55f;
                shapes.triangle(room.x - 70f, cy, room.x, cy + 34f, room.x + 70f, cy);
                shapes.triangle(room.x - 44f, cy + 10f, room.x, cy + 36f, room.x + 44f, cy + 10f);
            }
            // Pinzas de amarre en los muros laterales.
            for (int side = -1; side <= 1; side += 2) {
                float wallX = side < 0 ? left + 26f : left + w - 26f;
                for (int k = -1; k <= 1; k++) {
                    float cy = room.y + k * 52f;
                    shapes.setColor(0.20f, 0.33f, 0.48f, 1f);
                    shapes.rect(wallX - 5f, cy - 12f, 10f, 24f);
                    shapes.setColor(0.45f, 0.66f, 0.88f, 1f);
                    shapes.rect(wallX - 3f, cy - 8f, 6f, 16f);
                }
            }
            // Columnas de cable en las esquinas superiores.
            for (int side = -1; side <= 1; side += 2) {
                float cx = room.x + side * (w * 0.5f - 46f);
                shapes.setColor(0.12f, 0.18f, 0.27f, 1f);
                shapes.rect(cx - 2.4f, bottom + h - 60f, 4.8f, 38f);
                shapes.setColor(0.38f, 0.5f, 0.68f, 1f);
                shapes.rect(cx - 3.6f, bottom + h - 66f, 7.2f, 6f);
                shapes.rect(cx - 3.6f, bottom + h - 30f, 7.2f, 6f);
            }
            return;
        }
        if ("workshop".equals(id)) {
            // Carril de grua con dos carros y un gancho.
            shapes.setColor(0.14f, 0.2f, 0.3f, 1f);
            shapes.rect(left + 20f, bottom + h - 34f, w - 40f, 5f);
            shapes.setColor(0.36f, 0.5f, 0.68f, 1f);
            shapes.rect(left + w * 0.30f, bottom + h - 36f, 8f, 9f);
            shapes.rect(left + w * 0.68f, bottom + h - 36f, 8f, 9f);
            shapes.setColor(0.2f, 0.28f, 0.4f, 1f);
            shapes.rectLine(left + w * 0.30f + 4f, bottom + h - 27f, left + w * 0.30f + 4f, bottom + h - 60f, 1.6f);
            shapes.setColor(Visuals.ACCENT);
            shapes.circle(left + w * 0.30f + 4f, bottom + h - 62f, 2.2f, 8);
            // Tablas de herramientas.
            for (int k = 0; k < 2; k++) {
                float ty = bottom + 46f + k * 40f;
                shapes.setColor(0.17f, 0.23f, 0.34f, 1f);
                shapes.rect(left + 24f, ty, 26f, 22f);
                shapes.setColor(0.42f, 0.54f, 0.7f, 1f);
                for (int d = 0; d < 6; d++) {
                    shapes.circle(left + 29.5f + (d % 3) * 8f, ty + 5.5f + (d / 3) * 10f, 1.1f, 5);
                }
            }
            return;
        }
        if ("commerce".equals(id)) {
            // Estanterias con cajas en el muro superior.
            shapes.setColor(0.14f, 0.19f, 0.28f, 1f);
            shapes.rect(left + 26f, bottom + h - 34f, w - 52f, 4.4f);
            for (int i = 0; i < 5; i++) {
                float bx = left + 34f + i * ((w - 68f) / 5f);
                shapes.setColor(0.24f, 0.3f, 0.42f, 1f);
                shapes.rect(bx, bottom + h - 46f, (w - 68f) / 5f - 7f, 11f);
            }
            shapes.setColor(0.2f, 0.26f, 0.38f, 1f);
            shapes.rect(left + w - 74f, bottom + 24f, 34f, 14f);
            shapes.setColor(0.3f, 0.38f, 0.52f, 1f);
            shapes.rect(left + w - 66f, bottom + 14f, 18f, 10f);
            return;
        }
        if ("technical".equals(id)) {
            // Tuberias verticales con bridas.
            for (int i = 0; i < 3; i++) {
                float px = left + w - 34f - i * 9f;
                shapes.setColor(0.18f, 0.28f, 0.38f, 1f);
                shapes.rect(px, bottom + 26f, 4.6f, h - 52f);
                shapes.setColor(0.4f, 0.55f, 0.72f, 1f);
                shapes.rect(px - 1.4f, bottom + h * 0.38f, 7.4f, 3f);
                shapes.rect(px - 1.4f, bottom + h * 0.68f, 7.4f, 3f);
            }
            // Consolas con LED.
            for (int k = 0; k < 2; k++) {
                float cy = bottom + 40f + k * 52f;
                shapes.setColor(0.16f, 0.22f, 0.33f, 1f);
                shapes.rect(left + 24f, cy, 30f, 20f);
                shapes.setColor(0.2f, 0.8f, 0.95f, 0.9f);
                shapes.circle(left + 30f, cy + 14f, 1.3f, 6);
                shapes.circle(left + 37f, cy + 14f, 1.3f, 6);
                shapes.setColor(0.45f, 0.9f, 0.5f, 0.9f);
                shapes.circle(left + 44f, cy + 14f, 1.3f, 6);
            }
            return;
        }
        if ("living".equals(id)) {
            // Armarios en el muro derecho y mesa redonda.
            for (int k = 0; k < 2; k++) {
                float ty = bottom + 34f + k * 84f;
                shapes.setColor(0.15f, 0.22f, 0.33f, 1f);
                shapes.rect(left + w - 46f, ty, 18f, 64f);
                shapes.setColor(0.38f, 0.5f, 0.68f, 1f);
                shapes.rect(left + w - 40f, ty + 28f, 6f, 2.4f);
            }
            shapes.setColor(0.18f, 0.24f, 0.35f, 1f);
            shapes.circle(room.x + 60f, room.y + 30f, 15f, 18);
            shapes.setColor(0.3f, 0.38f, 0.52f, 1f);
            shapes.circle(room.x + 60f, room.y + 30f, 10f, 14);
            return;
        }
        if ("dealer".equals(id)) {
            // Carta estelar en el muro superior.
            float chartW = 74f;
            float chartH = 34f;
            float chartX = room.x - chartW * 0.5f;
            float chartY = bottom + h - 52f;
            shapes.setColor(0.07f, 0.12f, 0.2f, 1f);
            shapes.rect(chartX, chartY, chartW, chartH);
            shapes.setColor(0.35f, 0.85f, 1f, 0.9f);
            float[][] stars = {{ -26, 8 }, { -12, -6 }, { 2, 10 }, { 16, -4 }, { 28, 7 }};
            for (int i = 0; i < stars.length; i++) {
                shapes.circle(chartX + chartW * 0.5f + stars[i][0],
                        chartY + chartH * 0.5f + stars[i][1], 1.5f, 6);
            }
            shapes.setColor(0.35f, 0.85f, 1f, 0.45f);
            shapes.rectLine(chartX + chartW * 0.5f - 26f, chartY + chartH * 0.5f + 8f,
                    chartX + chartW * 0.5f - 12f, chartY + chartH * 0.5f - 6f, 1f);
            shapes.rectLine(chartX + chartW * 0.5f - 12f, chartY + chartH * 0.5f - 6f,
                    chartX + chartW * 0.5f + 2f, chartY + chartH * 0.5f + 10f, 1f);
            shapes.rectLine(chartX + chartW * 0.5f + 2f, chartY + chartH * 0.5f + 10f,
                    chartX + chartW * 0.5f + 16f, chartY + chartH * 0.5f - 4f, 1f);
            return;
        }
        if ("hub".equals(id)) {
            // Anillo de stencil central del pasillo.
            shapes.setColor(0.13f, 0.2f, 0.3f, 0.9f);
            shapes.ellipse(room.x - 34f, room.y - 34f, 68f, 68f, 24);
            shapes.setColor(0.045f, 0.075f, 0.13f, 0.9f);
            shapes.ellipse(room.x - 24f, room.y - 24f, 48f, 48f, 22);
            shapes.setColor(0.28f, 0.42f, 0.58f, 0.8f);
            shapes.ellipse(room.x - 15f, room.y - 15f, 30f, 30f, 18);
            return;
        }
        if ("cockpit".equals(id)) {
            // Consola bajo la pared superior.
            shapes.setColor(0.13f, 0.19f, 0.29f, 1f);
            shapes.rect(left + 30f, bottom + h - 44f, w - 60f, 22f);
            shapes.setColor(0.12f, 0.55f, 0.75f, 1f);
            shapes.rect(left + 44f, bottom + h - 38f, (w - 88f) / 2.4f, 9f);
            shapes.setColor(0.25f, 0.75f, 0.9f, 1f);
            shapes.rect(left + w - 44f - (w - 88f) / 3.2f, bottom + h - 38f, (w - 88f) / 3.2f, 9f);
            shapes.setColor(0.2f, 0.26f, 0.38f, 1f);
            shapes.rect(room.x - 16f, bottom + 24f, 32f, 22f);
            return;
        }
        if (room.module != null) {
            // Salas de modulo de la estacion personal: decorar por servicio.
            switch (room.module.service) {
                case STORAGE:
                    shapes.setColor(0.19f, 0.24f, 0.15f, 1f);
                    shapes.rect(left + 26f, bottom + 26f, 15f, 11f);
                    shapes.rect(left + 45f, bottom + 26f, 15f, 11f);
                    shapes.rect(left + 35f, bottom + 38f, 15f, 11f);
                    break;
                case REPAIR:
                    shapes.setColor(0.23f, 0.28f, 0.37f, 1f);
                    shapes.rect(left + 24f, bottom + 26f, 40f, 10f);
                    shapes.setColor(0.36f, 0.44f, 0.57f, 1f);
                    shapes.rectLine(left + 32f, bottom + 36f, left + 40f, bottom + 52f, 2f);
                    break;
                case REFINERY:
                    shapes.setColor(0.15f, 0.17f, 0.22f, 1f);
                    shapes.circle(left + w - 44f, bottom + 40f, 11f, 12);
                    shapes.setColor(1f, 0.6f, 0.17f, 0.9f);
                    shapes.circle(left + w - 44f, bottom + 40f, 6.4f, 10);
                    shapes.setColor(0.3f, 0.35f, 0.44f, 1f);
                    shapes.rect(left + 24f, bottom + 38f, 22f, 3.6f);
                    break;
                case MARKET:
                default:
                    shapes.setColor(0.28f, 0.22f, 0.1f, 1f);
                    shapes.rect(left + 26f, bottom + 26f, 34f, 9f);
                    shapes.setColor(0.98f, 0.78f, 0.36f, 0.9f);
                    shapes.rect(left + 31f, bottom + 14f, 6f, 4f);
                    shapes.rect(left + 47f, bottom + 14f, 6f, 4f);
                    break;
            }
            return;
        }
        // Rejilla de ventilacion por defecto.
        shapes.setColor(VENT);
        shapes.rect(left + 26f, bottom + 30f, 26f, 13f);
        shapes.setColor(0.16f, 0.22f, 0.32f, 1f);
        for (float lx = left + 30f; lx < left + 48f; lx += 5f) {
            shapes.rect(lx, bottom + 31f, 1.4f, 11f);
        }
    }

    /**
     * Escotillas y uniones curvas del casco (UPD-007-T16 / N-1): 1-2 portholes
     * (aro metalico + vidrio atenuado + glow tenue) sobre las paredes largas y
     * 1-2 solapas curvas de media luna tapando la junta entre paneles. Todo
     * determinista por hash de roomId, sin allocations.
     */
    private void drawHullOpenings(Room room) {
        float w = room.width;
        float h = room.height;
        boolean horizontal = w >= h;
        float span = horizontal ? w : h;
        if (span < 150f) {
            return;
        }
        float left = room.x - w * 0.5f;
        float bottom = room.y - h * 0.5f;
        // Portholes: hash decide 1 o 2 y la fraccion de muro de cada uno.
        float p0 = 0.26f + 0.48f * hashId(room.id, 71);
        float p1 = 0.26f + 0.48f * hashId(room.id, 89);
        if (hashId(room.id, 61) >= 0.5f) {
            if (horizontal) {
                drawPorthole(left + p0 * w, bottom + h - 8.5f);
                drawPorthole(left + p1 * w, bottom + 8.5f);
            } else {
                drawPorthole(left + 8.5f, bottom + p0 * h);
                drawPorthole(left + w - 8.5f, bottom + p1 * h);
            }
        } else if (horizontal) {
            drawPorthole(left + p0 * w, bottom + h - 8.5f);
        } else {
            drawPorthole(left + 8.5f, bottom + p0 * h);
        }
        // Solapas curvas (1-2) entre paneles de la misma pared larga.
        int joints = hashId(room.id, 97) >= 0.5f ? 2 : 1;
        float j0 = 0.24f + 0.42f * hashId(room.id, 103);
        if (joints == 2) {
            // La segunda solapa se despega de la primera sin salir del muro.
            float j1 = 0.24f + 0.42f * hashId(room.id, 113) + 0.18f;
            if (j1 > 0.8f) {
                j1 -= 0.42f;
            }
            if (horizontal) {
                drawJoint(left + j0 * w, bottom + h - 8.5f, 180f);
                drawJoint(left + j1 * w, bottom + h - 8.5f, 180f);
            } else {
                drawJoint(left + 8.5f, bottom + j0 * h, 90f);
                drawJoint(left + 8.5f, bottom + j1 * h, 90f);
            }
        } else if (horizontal) {
            drawJoint(left + j0 * w, bottom + h - 8.5f, 180f);
        } else {
            drawJoint(left + 8.5f, bottom + j0 * h, 90f);
        }
    }

    /** Escotilla de casco: glow tenue, aro metalico y vidrio atenuado. */
    private void drawPorthole(float px, float py) {
        shapes.setColor(0.55f, 0.75f, 0.95f, 0.10f);
        shapes.circle(px, py, 7.5f, 14);
        shapes.setColor(0.44f, 0.54f, 0.68f, 1f);
        shapes.circle(px, py, 4.6f, 14);
        shapes.setColor(0.07f, 0.11f, 0.18f, 1f);
        shapes.circle(px, py, 3.4f, 12);
        shapes.setColor(0.42f, 0.62f, 0.88f, 0.30f);
        shapes.circle(px, py, 2.6f, 12);
        shapes.setColor(1f, 1f, 1f, 0.55f);
        shapes.circle(px + 0.8f, py + 0.8f, 0.6f, 5);
    }

    /** Solapa curva entre paneles: media luna de placa con remache en cada punta. */
    private void drawJoint(float jx, float jy, float startDeg) {
        shapes.setColor(PANEL);
        shapes.arc(jx, jy, 4.6f, startDeg, 180f, 12);
        shapes.setColor(RIVET);
        shapes.circle(jx + MathUtils.cosDeg(startDeg) * 4.6f,
                jy + MathUtils.sinDeg(startDeg) * 4.6f, 0.9f, 5);
        shapes.circle(jx + MathUtils.cosDeg(startDeg + 180f) * 4.6f,
                jy + MathUtils.sinDeg(startDeg + 180f) * 4.6f, 0.9f, 5);
    }


    /**
     * Pasillos que literalmente conectan las salas: puente de suelo entre los
     * vanos de cada puerta con vigas laterales remachadas. Se adapta a cualquier
     * combinacion de modulos de la estacion personal y a la nodriza.
     */
    private void drawRoomCorridors(InteriorScene scene) {
        if (scene == null) {
            return;
        }
        for (int i = 0; i < scene.doors.size(); i++) {
            Door door = scene.doors.get(i);
            Room a = scene.room(door.fromRoomId);
            Room b = scene.room(door.toRoomId);
            if (a == null || b == null) {
                continue;
            }
            boolean axisX = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
            if (axisX) {
                float x1 = a.x < b.x ? a.x + a.width * 0.5f - 12f : b.x + b.width * 0.5f - 12f;
                float x2 = a.x < b.x ? b.x - b.width * 0.5f + 12f : a.x - a.width * 0.5f + 12f;
                drawCorridor(a, b, true, x1, x2, door.y);
            } else {
                float y1 = a.y < b.y ? a.y + a.height * 0.5f - 12f : b.y + b.height * 0.5f - 12f;
                float y2 = a.y < b.y ? b.y - b.height * 0.5f + 12f : a.y - a.height * 0.5f + 12f;
                drawCorridor(a, b, false, y1, y2, door.x);
            }
        }
    }

    /** Puente de suelo entre dos salas en el vano de una puerta. */
    private void drawCorridor(Room a, Room b, boolean axisX, float from, float to, float center) {
        float len = Math.abs(to - from);
        if (len <= 1f) {
            return;
        }
        float lo = Math.min(from, to);
        float half = 13.5f;
        float vigaT = 6.5f;
        // Suelo continuo.
        shapes.setColor(FLOOR_CORRIDOR);
        if (axisX) {
            shapes.rect(lo, center - half, len, half * 2f);
        } else {
            shapes.rect(center - half, lo, half * 2f, len);
        }
        // Vigas laterales con remaches.
        shapes.setColor(HULL_PLATE);
        if (axisX) {
            shapes.rect(lo - 2f, center + half, len + 4f, vigaT);
            shapes.rect(lo - 2f, center - half - vigaT, len + 4f, vigaT);
        } else {
            shapes.rect(center + half, lo - 2f, vigaT, len + 4f);
            shapes.rect(center - half - vigaT, lo - 2f, vigaT, len + 4f);
        }
        shapes.setColor(PANEL_DARK);
        if (axisX) {
            shapes.rect(lo, center + half + 2f, len, vigaT - 4f);
            shapes.rect(lo, center - half - vigaT + 2f, len, vigaT - 4f);
        } else {
            shapes.rect(center + half + 2f, lo, vigaT - 4f, len);
            shapes.rect(center - half - vigaT + 2f, lo, vigaT - 4f, len);
        }
        shapes.setColor(RIVET);
        float step = 13f;
        for (float t = lo + 7f; t < lo + len - 2f; t += step) {
            if (axisX) {
                shapes.circle(t, center + half + vigaT * 0.5f, 1f, 6);
                shapes.circle(t, center - half - vigaT * 0.5f, 1f, 6);
            } else {
                shapes.circle(center + half + vigaT * 0.5f, t, 1f, 6);
                shapes.circle(center - half - vigaT * 0.5f, t, 1f, 6);
            }
        }
        // Junta de suelo discontinua (guia industrial) en el eje del pasillo.
        shapes.setColor(GUIDE_DASH);
        for (float t = lo + 5f; t < lo + len - 3f; t += 11f) {
            if (axisX) {
                shapes.rect(t, center - 1.1f, 5.5f, 2.2f);
            } else {
                shapes.rect(center - 1.1f, t, 2.2f, 5.5f);
            }
        }
    }

    /** Puertas que se abren al acercarse, sin bloquear el movimiento. */
    /** Color del pasillo: placas de suelo continuas como el resto del casco. */
    private static final Color FLOOR_CORRIDOR = new Color(0.088f, 0.128f, 0.195f, 1f);
    private static final Color GUIDE_DASH = new Color(0.94f, 0.78f, 0.20f, 0.65f);

    /**
     * Vanos de paso tipo pasillo: suelo continuo, marco de placas con remaches
     * y dintel con luz cálida. Sin círculos de glow ni portal de teletransporte.
     */
    private void drawDoors(InteriorScene scene, Avatar avatar, float time) {
        for (int i = 0; i < scene.doors.size(); i++) {
            Door door = scene.doors.get(i);
            Room a = scene.room(door.fromRoomId);
            Room b = scene.room(door.toRoomId);
            boolean axisX = a == null || b == null
                    || Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
            float open = 0f;
            if (avatar != null) {
                float dx = avatar.x - door.x;
                float dy = avatar.y - door.y;
                float d = (float) Math.sqrt(dx * dx + dy * dy);
                open = MathUtils.clamp(1f - d / 150f, 0f, 1f);
            }
            float half = 12.5f + open * 2.5f;
            float wallT = 21f;
            float jambT = 6.5f;

            if (axisX) {
                // Pasillo en horizontal: hueco en el muro vertical.
                shapes.setColor(FLOOR_CORRIDOR);
                shapes.rect(door.x - wallT, door.y - half, wallT * 2f, half * 2f);
                // Marco: vigas superior e inferior con remaches.
                drawDoorJamb(door.x - wallT - 2f, door.y + half, wallT * 2f + 4f, jambT, false);
                drawDoorJamb(door.x - wallT - 2f, door.y - half - jambT, wallT * 2f + 4f, jambT, false);
                // Junta de suelo discontinua (señal industrial) a lo largo del paso.
                shapes.setColor(GUIDE_DASH);
                for (int k = -1; k <= 1; k++) {
                    shapes.rect(door.x + k * 10f - 3f, door.y - 1.1f, 6f, 2.2f);
                }
            } else {
                // Pasillo en vertical: hueco en el muro horizontal.
                shapes.setColor(FLOOR_CORRIDOR);
                shapes.rect(door.x - half, door.y - wallT, half * 2f, wallT * 2f);
                // Marco: vigas a ambos lados con remaches.
                drawDoorJamb(door.x + half, door.y - wallT - 2f, jambT, wallT * 2f + 4f, true);
                drawDoorJamb(door.x - half - jambT, door.y - wallT - 2f, jambT, wallT * 2f + 4f, true);
                shapes.setColor(GUIDE_DASH);
                for (int k = -1; k <= 1; k++) {
                    shapes.rect(door.x - 1.1f, door.y + k * 10f - 3f, 2.2f, 6f);
                }
            }

            // Dintel con luz cálida (ámbar), más viva con el avatar cerca.
            float lamp = 0.45f + 0.55f * open;
            shapes.setColor(0.30f, 0.24f, 0.12f, 1f);
            if (axisX) {
                shapes.rect(door.x - 7f, door.y + half + jambT, 14f, 2.6f);
                shapes.setColor(Visuals.ACCENT.r, Visuals.ACCENT.g, Visuals.ACCENT.b, lamp);
                shapes.circle(door.x, door.y + half + jambT + 1.3f, 1.35f, 8);
            } else {
                shapes.rect(door.x + half + jambT, door.y - 7f, 2.6f, 14f);
                shapes.setColor(Visuals.ACCENT.r, Visuals.ACCENT.g, Visuals.ACCENT.b, lamp);
                shapes.circle(door.x + half + jambT + 1.3f, door.y, 1.35f, 8);
            }
        }
    }

    private void drawDoorJamb(float x, float y, float w, float h, boolean vertical) {
        shapes.setColor(HULL_PLATE);
        shapes.rect(x, y, w, h);
        shapes.setColor(0.10f, 0.17f, 0.27f, 1f);
        if (vertical) {
            shapes.rect(x + 1.6f, y + 3f, w - 3.2f, h - 6f);
        } else {
            shapes.rect(x + 3f, y + 1.6f, w - 6f, h - 3.2f);
        }
        shapes.setColor(RIVET);
        float inset = 2.4f;
        shapes.circle(x + inset, y + inset, 1f, 6);
        shapes.circle(x + w - inset, y + inset, 1f, 6);
        shapes.circle(x + inset, y + h - inset, 1f, 6);
        shapes.circle(x + w - inset, y + h - inset, 1f, 6);
    }

    /** Color de traje por rol de NPC (limb/torso/light/helmet). */
    private static final Color[][] NPC_SUITS = {
            { new Color(0.34f, 0.24f, 0.17f, 1f), new Color(0.82f, 0.55f, 0.32f, 1f),
              new Color(0.96f, 0.76f, 0.50f, 1f), new Color(0.92f, 0.88f, 0.80f, 1f) },
            { new Color(0.17f, 0.32f, 0.24f, 1f), new Color(0.45f, 0.70f, 0.55f, 1f),
              new Color(0.66f, 0.90f, 0.74f, 1f), new Color(0.92f, 0.88f, 0.80f, 1f) },
            { new Color(0.24f, 0.20f, 0.36f, 1f), new Color(0.60f, 0.50f, 0.78f, 1f),
              new Color(0.78f, 0.68f, 0.96f, 1f), new Color(0.92f, 0.88f, 0.80f, 1f) },
            { new Color(0.30f, 0.28f, 0.15f, 1f), new Color(0.72f, 0.68f, 0.42f, 1f),
              new Color(0.90f, 0.88f, 0.60f, 1f), new Color(0.92f, 0.88f, 0.80f, 1f) },
    };
    private static final Color SUIT_LIMB = new Color(0.16f, 0.22f, 0.30f, 1f);
    private static final Color SUIT_SEAM = new Color(0.05f, 0.09f, 0.13f, 1f);
    private static final Color SUIT_BOOT = new Color(0.10f, 0.13f, 0.18f, 1f);
    private static final Color BACKPACK = new Color(0.13f, 0.17f, 0.25f, 1f);
    private static final Color TANK = new Color(0.30f, 0.40f, 0.52f, 1f);
    private static final Color VISOR_PLAYER = new Color(0.10f, 0.62f, 0.82f, 1f);
    private static final Color VISOR_CIVIL = new Color(0.30f, 0.85f, 0.98f, 1f);
    private static final Color VISOR_TECH = new Color(1f, 0.56f, 0.16f, 1f);
    private static final Color VISOR_DEALER = new Color(0.98f, 0.78f, 0.36f, 1f);
    private static final Color VISOR_WORKSHOP = new Color(0.70f, 0.92f, 0.34f, 1f);

    /** Personaje articulado: extremidades de 2 huesos, casco con visera y mochila con tanque. */
    private void drawCharacter(float x, float y, float facingAngle, float walkPhase,
                               boolean moving, float idleTime, Color limb, Color torso,
                               Color torsoLight, Color helmet, String role,
                               float time) {
        float c = MathUtils.cosDeg(facingAngle);
        float s = MathUtils.sinDeg(facingAngle);
        float px = -s;
        float py = c;
        // Reposo: balanceo sutil de extremidades ademas de la respiracion (N-3).
        float swing = moving ? MathUtils.sin(walkPhase)
                : MathUtils.sin(idleTime * 1.4f) * 0.10f;
        float breathe = moving ? 0f : MathUtils.sin(idleTime * 2.2f) * 0.7f;
        // Ciclo de caminata de 4 fases (N-4): contacto, paso, contacto opuesto,
        // paso. El BOB vertical levanta torso+cabeza entre los dos contactos
        // del ciclo (|cos| pica en fase 0 y PI, vale en los pasos de PI/2 y
        // 3PI/2); los pies no reciben bob.
        float bob = moving ? Math.abs(MathUtils.cos(walkPhase)) * 0.5f : 0f;
        float bx = x;
        float by = y + bob;

        // Sombra eliptica.
        shapes.setColor(0f, 0f, 0f, 0.35f);
        shapes.ellipse(x - 12f, y - 10f, 24f, 14f, 20);

        // Piernas: cadera -> rodilla -> bota (2 huesos).
        drawLeg(x, y, c, s, px, py, 1f, swing, limb);
        drawLeg(x, y, c, s, px, py, -1f, swing, limb);

        // Brazos: hombro -> codo -> mano (2 huesos, balanceo opuesto).
        drawArm(x, y, c, s, px, py, 1f, -swing, limb);
        drawArm(x, y, c, s, px, py, -1f, swing, limb);

        // Torso con peto segmentado: base, costura central y placas (con bob).
        float breatheR = 7.2f + breathe * 0.4f;
        shapes.setColor(limb);
        shapes.circle(bx, by, breatheR + 0.9f, 16);
        shapes.setColor(torso);
        shapes.circle(bx, by, breatheR, 16);
        // Placas del peto: lineas transversales al frente.
        shapes.setColor(torsoLight);
        shapes.rectLine(bx + c * 2.6f - px * 4.2f, by + s * 2.6f - py * 4.2f,
                bx + c * 2.6f + px * 4.2f, by + s * 2.6f + py * 4.2f, 1.6f);
        shapes.setColor(SUIT_SEAM);
        shapes.rectLine(bx + c * 0.4f - px * 5.2f, by + s * 0.4f - py * 5.2f,
                bx + c * 0.4f + px * 5.2f, by + s * 0.4f + py * 5.2f, 1.1f);
        shapes.rectLine(bx + c * 5.0f - px * 3.4f, by + s * 5.0f - py * 3.4f,
                bx + c * 5.0f + px * 3.4f, by + s * 5.0f + py * 3.4f, 1.1f);
        // Costura central a lo largo del frente.
        shapes.rectLine(bx + c * 1.2f, by + s * 1.2f, bx + c * 6.4f, by + s * 6.4f, 1.1f);

        // Mochila con tanque: trasera desplazada, 2 cilindros y LED ambar.
        shapes.setColor(BACKPACK);
        shapes.circle(bx - c * 6.4f, by - s * 6.4f, 5.6f, 14);
        shapes.setColor(TANK);
        shapes.rectLine(bx - c * 6.4f - px * 2.3f, by - s * 6.4f - py * 2.3f,
                bx - c * 9.2f - px * 2.3f, by - s * 9.2f - py * 2.3f, 1.9f);
        shapes.rectLine(bx - c * 6.4f + px * 2.3f, by - s * 6.4f + py * 2.3f,
                bx - c * 9.2f + px * 2.3f, by - s * 9.2f + py * 2.3f, 1.9f);
        shapes.setColor(Visuals.ACCENT);
        shapes.circle(bx - c * 8.2f, by - s * 8.2f, 1.5f, 8);

        // Hombreras: mas grandes para TECH, planas para DEALER.
        float padR = "TECH".equals(role) ? 3.3f : "DEALER".equals(role) ? 2.3f : 2.8f;
        shapes.setColor(limb);
        shapes.circle(bx + px * 7.4f, by + py * 7.4f, padR, 10);
        shapes.circle(bx - px * 7.4f, by - py * 7.4f, padR, 10);
        shapes.setColor(torsoLight);
        shapes.circle(bx + px * 7.4f, by + py * 7.4f, padR * 0.55f, 8);
        shapes.circle(bx - px * 7.4f, by - py * 7.4f, padR * 0.55f, 8);

        // Cinturon de herramientas del WORKSHOP: 2 riñoneras a los costados
        // de la cadera (N-5: casco/visera y cinturon; nada mas).
        if ("WORKSHOP".equals(role)) {
            shapes.setColor(0.16f, 0.13f, 0.09f, 1f);
            shapes.rect(bx + px * 6.6f - 1.7f, by + py * 6.6f - 1.7f, 3.4f, 3.4f);
            shapes.rect(bx - px * 6.6f - 1.7f, by - py * 6.6f - 1.7f, 3.4f, 3.4f);
        }

        // Casco: aro oscuro + domo claro.
        shapes.setColor(SUIT_SEAM);
        shapes.circle(bx + c * 4.6f, by + s * 4.6f, 5.6f, 16);
        shapes.setColor(helmet);
        shapes.circle(bx + c * 4.6f, by + s * 4.6f, 4.7f, 16);
        // Visera orientada al frente + reflejo diagonal.
        Color visor = "TECH".equals(role) ? VISOR_TECH
                : "DEALER".equals(role) ? VISOR_DEALER
                : "WORKSHOP".equals(role) ? VISOR_WORKSHOP : VISOR_CIVIL;
        if (role == null) {
            visor = VISOR_PLAYER;
        }
        shapes.setColor(SUIT_SEAM);
        shapes.circle(bx + c * 6.7f, by + s * 6.7f, 3.15f, 12);
        shapes.setColor(visor.r * 0.32f, visor.g * 0.32f, visor.b * 0.32f, 1f);
        shapes.circle(bx + c * 6.7f, by + s * 6.7f, 2.55f, 12);
        shapes.setColor(visor);
        shapes.circle(bx + c * 6.9f, by + s * 6.9f, 1.5f, 10);
        shapes.setColor(1f, 1f, 1f, 0.9f);
        shapes.circle(bx + c * 7.3f + 0.55f, by + s * 7.3f + 0.45f, 0.7f, 6);
        // Casco del WORKSHOP con tinte ocre de taller (silueta distinta).
        if ("WORKSHOP".equals(role)) {
            shapes.setColor(0.52f, 0.58f, 0.34f, 0.30f);
            shapes.circle(bx + c * 4.6f, by + s * 4.6f, 4.7f, 16);
        }

        // Antena de TECH con punta parpadeante.
        if ("TECH".equals(role)) {
            shapes.setColor(TANK);
            shapes.rectLine(bx - c * 8.6f, by - s * 8.6f, bx - c * 12.4f, by - s * 12.4f, 1.1f);
            float tip = Visuals.reduceFlash ? 0.4f
                    : 0.4f + 0.6f * (MathUtils.sin(time * 5.4f) > 0f ? 1f : 0.12f);
            shapes.setColor(VISOR_TECH.r, VISOR_TECH.g, VISOR_TECH.b, tip);
            shapes.circle(bx - c * 12.6f, by - s * 12.6f, 1.05f, 6);
        }
    }

    private void drawLeg(float x, float y, float c, float s, float px, float py,
                         float side, float swing, Color limb) {
        float step = swing * side;
        float hipX = x + px * side * 3.9f;
        float hipY = y + py * side * 3.9f;
        float kneeX = hipX - c * (4.6f + step * 2.1f);
        float kneeY = hipY - s * (4.6f + step * 2.1f);
        float bootX = hipX - c * (9.4f + step * 3.1f) - px * side * 0.6f;
        float bootY = hipY - s * (9.4f + step * 3.1f) - py * side * 0.6f;
        shapes.setColor(limb);
        shapes.rectLine(hipX, hipY, kneeX, kneeY, 3.4f);
        shapes.rectLine(kneeX, kneeY, bootX, bootY, 2.9f);
        shapes.setColor(SUIT_BOOT);
        shapes.circle(kneeX, kneeY, 1.7f, 7);
        shapes.circle(bootX, bootY, 2.3f, 8);
    }

    private void drawArm(float x, float y, float c, float s, float px, float py,
                         float side, float swing, Color limb) {
        float step = swing * side;
        float shX = x + px * side * 6.6f;
        float shY = y + py * side * 6.6f;
        float elbowX = shX - c * (3.4f - step * 1.8f) + px * side * 0.8f;
        float elbowY = shY - s * (3.4f - step * 1.8f) + py * side * 0.8f;
        float handX = shX - c * (7.6f - step * 2.6f) + px * side * 1.5f;
        float handY = shY - s * (7.6f - step * 2.6f) + py * side * 1.5f;
        shapes.setColor(limb);
        shapes.rectLine(shX, shY, elbowX, elbowY, 3f);
        shapes.rectLine(elbowX, elbowY, handX, handY, 2.5f);
        shapes.setColor(SUIT_BOOT);
        shapes.circle(elbowX, elbowY, 1.4f, 7);
        shapes.circle(handX, handY, 1.9f, 8);
    }

    private void drawAvatar(Avatar avatar, float time) {
        drawCharacter(avatar.x, avatar.y, avatar.facingAngle, avatar.walkPhase,
                avatar.moving, avatar.idleTime,
                SUIT_LIMB, SUIT_MID, SUIT_LIGHT, SUIT_LIGHT, null, time);
    }

    /** NPCs con el mismo lenguaje articulado que el avatar; silueta por rol. */
    private void drawNpcs(InteriorScene scene, float time) {
        for (int i = 0; i < scene.npcs.size(); i++) {
            NpcActor npc = scene.npcs.get(i);
            Color[] suit = NPC_SUITS[Math.floorMod(i, NPC_SUITS.length)];
            drawCharacter(npc.x, npc.y, npc.facingAngle, npc.walkPhase,
                    npc.moving, npc.walkPhase * 0.5f + 1.7f,
                    SUIT_LIMB, suit[1], suit[2], suit[3], npc.role, time);
        }
    }

    /** Etiquetas de salas, interactuables y personajes; requiere batch normal. */
    void drawLabels(InteriorScene scene, Avatar avatar) {
        font.getData().setScale(0.55f);
        Interactable near = avatar == null ? null
                : scene.nearest(avatar.x, avatar.y);
        for (int i = 0; i < scene.rooms.size(); i++) {
            Room room = scene.rooms.get(i);
            font.setColor(TEXT_DIM);
            font.draw(batch, room.name, room.x - room.width * 0.5f + 14f,
                    room.y + room.height * 0.5f - 16f);
        }
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            font.setColor(item == near ? HIGHLIGHT
                    : item.action == Interactable.Action.EXIT ? DOOR_C : TEXT_C);
            font.draw(batch, item.label, item.x - item.label.length() * 2.6f,
                    item.y - item.radius - 8f);
        }
        if (avatar != null) {
            font.setColor(TEXT_C);
            font.draw(batch, "TU", avatar.x - 7f, avatar.y + Avatar.RADIUS + 18f);
        }
        font.getData().setScale(1f);
    }
}
