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
    private static final Color DOOR_C = new Color(0.35f, 0.95f, 0.85f, 0.9f);
    private static final Color AVATAR_C = new Color(0.45f, 0.95f, 1f, 1f);
    private static final Color TEXT_C = new Color(0.82f, 0.92f, 1f, 1f);
    private static final Color TEXT_DIM = new Color(0.55f, 0.70f, 0.85f, 1f);
    private static final Color SUIT_DARK = new Color(0.13f, 0.30f, 0.40f, 1f);
    private static final Color SUIT_MID = new Color(0.28f, 0.62f, 0.72f, 1f);
    private static final Color SUIT_LIGHT = new Color(0.55f, 0.90f, 1f, 1f);
    private static final Color AMBER = new Color(1f, 0.72f, 0.30f, 1f);
    private static final Color NPC_BODY = new Color(0.55f, 0.62f, 0.72f, 1f);
    private static final Color HIGHLIGHT = new Color(1f, 0.82f, 0.35f, 1f);

    private static final Color ROOM_WARM = new Color(1f, 0.80f, 0.52f, 1f);
    private static final Color REFINERY_HOT = new Color(1f, 0.58f, 0.15f, 1f);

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
            Room room = scene.rooms.get(i);
            boolean hub = "hub".equals(room.id);
            shapes.setColor(hub ? FLOOR_HUB : FLOOR);
            shapes.rect(room.x - room.width * 0.5f, room.y - room.height * 0.5f,
                    room.width, room.height);
            shapes.setColor(WALL);
            float left = room.x - room.width * 0.5f;
            float bottom = room.y - room.height * 0.5f;
            shapes.rect(left, bottom, room.width, 5f);
            shapes.rect(left, bottom + room.height - 5f, room.width, 5f);
            shapes.rect(left, bottom, 5f, room.height);
            shapes.rect(left + room.width - 5f, bottom, 5f, room.height);
            shapes.setColor(WALL_INNER);
            shapes.rect(left + 8f, bottom + 8f, room.width - 16f, 2f);
            // Sombras interiores en los bordes: profundidad sin luz extra.
            shapes.setColor(0f, 0f, 0f, 0.32f);
            shapes.rect(left + 5f, bottom + 5f, room.width - 10f, 4f);
            shapes.rect(left + 5f, bottom + room.height - 9f, room.width - 10f, 4f);
            shapes.rect(left + 5f, bottom + 5f, 4f, room.height - 10f);
            shapes.rect(left + room.width - 9f, bottom + 5f, 4f, room.height - 10f);
            // Marcas de suelo para dar escala.
            shapes.setColor(0.10f, 0.16f, 0.24f, 0.35f);
            for (float gx = left + 36f; gx < left + room.width - 20f; gx += 44f) {
                shapes.rect(gx, bottom + 12f, 1.2f, room.height - 24f);
            }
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
        drawDoors(scene, avatar, time);
        Interactable near = avatar == null ? null
                : scene.nearest(avatar.x, avatar.y);
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            Color color = item.action == Interactable.Action.EXIT
                    ? DOOR_C : Visuals.GOLD;
            float pulse = 0.75f + 0.25f * (float) Math.sin(time * 3f + i);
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
                    shapes.setColor(AMBER);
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
                    // Escritorio y holograma de nave (gira lento).
                    shapes.setColor(0.19f, 0.24f, 0.35f, 1f);
                    shapes.rect(x - 14f, y - 9f, 28f, 6.4f);
                    float ha = time * 1.4f;
                    shapes.setColor(0.35f, 0.95f, 1f, 0.75f);
                    shapes.triangle(x + MathUtils.cosDeg(ha) * 8f, y + 9f + MathUtils.sinDeg(ha) * 8f,
                            x + MathUtils.cosDeg(ha + 120f) * 8f, y + 9f + MathUtils.sinDeg(ha + 120f) * 8f,
                            x + MathUtils.cosDeg(ha + 240f) * 8f, y + 9f + MathUtils.sinDeg(ha + 240f) * 8f);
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
                    // Surtidor con visor y manguera.
                    shapes.setColor(0.24f, 0.26f, 0.31f, 1f);
                    shapes.rect(x - 9f, y - 11f, 15f, 22f);
                    shapes.setColor(0.98f, 0.72f, 0.25f, 0.92f);
                    shapes.rect(x - 6.6f, y + 1f, 10.4f, 4f);
                    shapes.setColor(0.32f, 0.33f, 0.37f, 1f);
                    shapes.rectLine(x + 6f, y + 1f, x + 15f, y - 8f, 2f);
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
                    shapes.setColor(AMBER.r, AMBER.g, AMBER.b, 0.9f);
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
        // Luz ambiental muy tenue por sala (profundidad).
        for (int i = 0; i < scene.rooms.size(); i++) {
            Room room = scene.rooms.get(i);
            art.glow(batch, room.x, room.y, room.width * 0.75f,
                    ROOM_WARM, 0.115f);
        }
        for (int i = 0; i < scene.interactables.size(); i++) {
            Interactable item = scene.interactables.get(i);
            switch (item.action) {
                case REFINERY:
                    art.glow(batch, item.x, item.y, 26f, REFINERY_HOT,
                            0.30f + 0.15f * (0.5f + 0.5f * MathUtils.sin(time * 2.4f)));
                    break;
                case FUEL:
                    art.glow(batch, item.x, item.y, 20f, Visuals.ACCENT, 0.16f);
                    break;
                case REPAIR:
                    art.glow(batch, item.x, item.y, 22f, Visuals.ACCENT,
                            0.17f + 0.09f * (0.5f + 0.5f * MathUtils.sin(time * 3.1f)));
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

    /** Puertas que se abren al acercarse, sin bloquear el movimiento. */
    private void drawDoors(InteriorScene scene, Avatar avatar, float time) {
        for (int i = 0; i < scene.doors.size(); i++) {
            Door door = scene.doors.get(i);
            float open = 0f;
            if (avatar != null) {
                float d = avatar.x == door.x && avatar.y == door.y ? 0f
                        : (float) Math.sqrt((avatar.x - door.x) * (avatar.x - door.x)
                        + (avatar.y - door.y) * (avatar.y - door.y));
                open = MathUtils.clamp(1f - d / 140f, 0f, 1f);
            }
            float pulse = 0.65f + 0.35f * MathUtils.sin(time * 2.4f + i);
            shapes.setColor(DOOR_C.r, DOOR_C.g, DOOR_C.b, 0.20f + 0.25f * open);
            shapes.circle(door.x, door.y, 22f, 18);
            float spread = 5f + open * 9f;
            // Postes de la puerta.
            shapes.setColor(0.22f, 0.34f, 0.46f, 1f);
            shapes.rect(door.x - spread - 6f, door.y - 14f, 3f, 28f);
            shapes.rect(door.x + spread + 3f, door.y - 14f, 3f, 28f);
            shapes.setColor(DOOR_C);
            shapes.rect(door.x - spread - 3f, door.y - 12f, 6f, 24f);
            shapes.rect(door.x + spread - 3f, door.y - 12f, 6f, 24f);
            // LED de estado: verde si abierta, cian si cerrada.
            shapes.setColor(open > 0.5f ? 0.35f : DOOR_C.r, open > 0.5f ? 0.95f : DOOR_C.g,
                    open > 0.5f ? 0.45f : DOOR_C.b, 0.55f + 0.35f * pulse);
            shapes.circle(door.x, door.y + 10f, 1.6f, 8);
            shapes.setColor(1f, 1f, 1f, 0.25f + 0.35f * pulse);
            shapes.circle(door.x, door.y, 2.4f, 8);
        }
    }

    /** Sprite cenital procedural: cabeza, visera, torso, mochila, brazos y piernas. */
    private void drawAvatar(Avatar avatar, float time) {
        float c = MathUtils.cosDeg(avatar.facingAngle);
        float s = MathUtils.sinDeg(avatar.facingAngle);
        float breathe = avatar.moving ? 0f
                : MathUtils.sin(avatar.idleTime * 2.2f) * 0.8f;
        float swing = avatar.moving ? MathUtils.sin(avatar.walkPhase) : 0f;
        float lift = avatar.moving ? MathUtils.cos(avatar.walkPhase) * 2.2f : 0f;

        // Sombra elíptica.
        shapes.setColor(0f, 0f, 0f, 0.35f);
        shapes.ellipse(avatar.x - 12f, avatar.y - 10f, 24f, 14f, 20);

        // Piernas (dos cápsulas que alternan).
        float legLen = 9f;
        float px = -s * 4.2f;
        float py = c * 4.2f;
        shapes.setColor(SUIT_DARK);
        shapes.rectLine(avatar.x - c * 2f + px, avatar.y - s * 2f + py,
                avatar.x - c * (2f + legLen) + px + c * swing * 2f,
                avatar.y - s * (2f + legLen) + py + s * swing * 2f, 4.6f);
        shapes.rectLine(avatar.x - c * 2f - px, avatar.y - s * 2f - py,
                avatar.x - c * (2f + legLen) - px - c * swing * 2f,
                avatar.y - s * (2f + legLen) - py - s * swing * 2f, 4.6f);

        // Mochila.
        shapes.setColor(SUIT_DARK);
        shapes.circle(avatar.x - c * 6f, avatar.y - s * 6f, 6.4f + breathe * 0.3f, 14);
        shapes.setColor(AMBER.r, AMBER.g, AMBER.b, 0.85f);
        shapes.circle(avatar.x - c * 8f, avatar.y - s * 8f, 1.8f, 8);

        // Torso.
        shapes.setColor(SUIT_MID);
        shapes.circle(avatar.x, avatar.y, 7.2f + breathe * 0.4f, 16);
        shapes.setColor(SUIT_LIGHT);
        shapes.rectLine(avatar.x + c * 4f, avatar.y + s * 4f,
                avatar.x + c * 1f, avatar.y + s * 1f, 2.4f);

        // Brazos con balanceo opuesto a las piernas.
        float ax = -s * 7f;
        float ay = c * 7f;
        shapes.setColor(SUIT_DARK);
        shapes.rectLine(avatar.x + ax, avatar.y + ay,
                avatar.x + ax + c * (6f + swing * 2f) + lift,
                avatar.y + ay + s * (6f + swing * 2f) + lift, 3.4f);
        shapes.rectLine(avatar.x - ax, avatar.y - ay,
                avatar.x - ax + c * (6f - swing * 2f) - lift,
                avatar.y - ay + s * (6f - swing * 2f) - lift, 3.4f);

        // Cabeza y visera orientada.
        float hx = avatar.x + c * 4.5f;
        float hy = avatar.y + s * 4.5f;
        shapes.setColor(0.82f, 0.92f, 1f, 1f);
        shapes.circle(hx, hy, 5.2f, 16);
        shapes.setColor(0.10f, 0.55f, 0.75f, 1f);
        shapes.circle(hx + c * 2.2f, hy + s * 2.2f, 3.2f, 12);
        shapes.setColor(0.75f, 1f, 1f, 0.9f);
        shapes.circle(hx + c * 3.2f, hy + s * 3.2f, 1.2f, 8);
    }

    /** NPC reducidos: cuerpo distinto y paso suave. */
    private void drawNpcs(InteriorScene scene, float time) {
        for (int i = 0; i < scene.npcs.size(); i++) {
            NpcActor npc = scene.npcs.get(i);
            float c = MathUtils.cosDeg(npc.facingAngle);
            float s = MathUtils.sinDeg(npc.facingAngle);
            float bob = npc.moving ? MathUtils.sin(npc.walkPhase) * 1.4f : 0f;
            shapes.setColor(0f, 0f, 0f, 0.28f);
            shapes.ellipse(npc.x - 9f, npc.y - 7f, 18f, 10f, 16);
            float swing = npc.moving ? MathUtils.sin(npc.walkPhase) : 0f;
            float px = -s * 3.6f;
            float py = c * 3.6f;
            // Piernas (alternan) y brazos.
            shapes.setColor(0.20f, 0.25f, 0.33f, 1f);
            shapes.rectLine(npc.x + px, npc.y,
                    npc.x + px - c * (7f + swing * 1.6f), npc.y - s * (7f + swing * 1.6f), 2.4f);
            shapes.rectLine(npc.x - px, npc.y,
                    npc.x - px - c * (7f - swing * 1.6f), npc.y - s * (7f - swing * 1.6f), 2.4f);
            shapes.rectLine(npc.x + px * 1.15f, npc.y - 1.5f,
                    npc.x + px * 1.15f + c * (6f - swing * 1.4f), npc.y - 1.5f + s * (6f - swing * 1.4f), 2f);
            shapes.rectLine(npc.x - px * 1.15f, npc.y - 1.5f,
                    npc.x - px * 1.15f + c * (6f + swing * 1.4f), npc.y - 1.5f + s * (6f + swing * 1.4f), 2f);
            // Mochila de tecnico: silueta alta y dos LED ambar.
            if ("TECH".equals(npc.role)) {
                shapes.setColor(0.16f, 0.19f, 0.26f, 1f);
                shapes.rect(npc.x - c * 3f - 3.2f, npc.y - s * 3f - 4.4f, 6.4f, 8.8f);
                shapes.setColor(AMBER.r, AMBER.g, AMBER.b, 0.85f);
                shapes.circle(npc.x - c * 5.5f, npc.y - s * 5.5f, 0.9f, 6);
            }
            // Torso con chaleco.
            shapes.setColor(NPC_BODY);
            shapes.circle(npc.x, npc.y + bob * 0.3f, 5.6f, 14);
            shapes.setColor(npc.color);
            shapes.circle(npc.x, npc.y + bob * 0.3f, 4.0f, 12);
            shapes.setColor(0f, 0f, 0f, 0.28f);
            shapes.circle(npc.x, npc.y + bob * 0.3f, 2.2f, 10);
            // Cabeza y equipo por rol.
            shapes.setColor(0.92f, 0.88f, 0.80f, 1f);
            shapes.circle(npc.x + c * 3.6f, npc.y + s * 3.6f, 3.0f + bob * 0.2f, 10);
            if ("DEALER".equals(npc.role)) {
                // Gorra plana dorada: visera + linea.
                shapes.setColor(0.95f, 0.72f, 0.30f, 1f);
                shapes.circle(npc.x + c * 3.0f, npc.y + s * 3.0f, 3.0f, 8);
                shapes.setColor(0.75f, 0.52f, 0.15f, 1f);
                shapes.circle(npc.x + c * 3.0f - s * 0f, npc.y + s * 3.0f, 3.0f, 8);
                shapes.setColor(0.95f, 0.72f, 0.30f, 1f);
                shapes.circle(npc.x + c * 4.4f, npc.y + s * 4.4f, 1.6f, 8);
            } else if ("TECH".equals(npc.role)) {
                // Visera naranja alta.
                shapes.setColor(1f, 0.55f, 0.15f, 0.95f);
                shapes.rectLine(npc.x + c * 4.2f - s * 1.8f, npc.y + s * 4.2f + c * 1.8f,
                        npc.x + c * 4.2f + s * 1.8f, npc.y + s * 4.2f - c * 1.8f, 1.6f);
            } else {
                // CIVIL: visera cian redonda.
                shapes.setColor(0.30f, 0.80f, 0.95f, 0.95f);
                shapes.circle(npc.x + c * 4.4f, npc.y + s * 4.4f, 1.1f, 8);
            }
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
