package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;

/**
 * Fondo espacial compartido por menú, partida y tienda: degradado, estrellas
 * con parallax, nebulosas y el planeta decorativo. No conoce el estado del
 * juego; MyGame le pasa el tiempo y la cámara.
 */
final class SpaceBackground {

    static final float STAR_CELL = 280f;
    static final int STARS_PER_CELL = 3;

    private static final Color PLANET_LEFT = new Color();
    private static final Color PLANET_RIGHT = new Color();
    private static final Color DUST_TINT = new Color(0.85f, 0.78f, 0.62f, 1f);
    private static final Color COMET_TINT = new Color(0.82f, 0.88f, 1f, 1f);

    private final SpriteBatch batch;
    private final ShapeRenderer shapes;
    private final Visuals art;
    /** Tiempo acumulado para el parpadeo y el desplazamiento. */
    float time;
    /** Tonos de nebulosa: 3 variantes derivadas de la galaxia actual. */
    private final Color nebulaA = new Color();
    private final Color nebulaB = new Color();
    private final Color nebulaC = new Color();
    /** Color de estrella de la galaxia (GalaxyDef.starColor) y mezcla 0-1. */
    private final Color starTarget = new Color(1f, 1f, 1f, 1f);
    private float starMix;
    /** Rascar para teñir cada estrella sin allocations por frame. */
    private static final Color STAR_MIX = new Color();

    SpaceBackground(SpriteBatch batch, ShapeRenderer shapes, Visuals art) {
        this.batch = batch;
        this.shapes = shapes;
        this.art = art;
        nebulaA.set(Visuals.NEBULA_PURPLE);
        nebulaB.set(Visuals.NEBULA_BLUE);
        nebulaC.set(Visuals.NEBULA_TEAL);
    }

    /**
     * Entorno del cielo: galaxia (colores reales de su nebulosa) y perfil del
     * sector (tinte frio/calido). Se llama al cambiar de sector o galaxia.
     */
    void setEnvironment(GalaxyDef galaxy, SectorDef.Profile profile) {
        float r = 1f, g = 1f, b = 1f;
        if (profile == SectorDef.Profile.CINTURON) {
            r = 1.08f; g = 0.98f; b = 0.82f;
        } else if (profile == SectorDef.Profile.METALICO) {
            r = 1.15f; g = 0.92f; b = 0.66f;
        } else if (profile == SectorDef.Profile.HELADO) {
            r = 0.78f; g = 0.92f; b = 1.18f;
        }
        if (galaxy == null) {
            starMix = 0f;
            nebulaA.set(Visuals.NEBULA_PURPLE.r * r, Visuals.NEBULA_PURPLE.g * g, Visuals.NEBULA_PURPLE.b * b, 1f);
            nebulaB.set(Visuals.NEBULA_BLUE.r * r, Visuals.NEBULA_BLUE.g * g, Visuals.NEBULA_BLUE.b * b, 1f);
            nebulaC.set(Visuals.NEBULA_TEAL.r * r, Visuals.NEBULA_TEAL.g * g, Visuals.NEBULA_TEAL.b * b, 1f);
            return;
        }
        int hex = galaxy.nebulaColor;
        float gr = ((hex >> 16) & 0xff) / 255f;
        float gg = ((hex >> 8) & 0xff) / 255f;
        float gb = (hex & 0xff) / 255f;
        // X-2: el color de estrella de la galaxia tiñe las estrellas (mezcla
        // sutil 0.35 fija, determinista).
        int sext = galaxy.starColor;
        starTarget.set(((sext >> 16) & 0xff) / 255f, ((sext >> 8) & 0xff) / 255f,
                (sext & 0xff) / 255f, 1f);
        starMix = 0.35f;
        // Tono principal de la galaxia, variante mas clara y variante profunda.
        nebulaA.set(clamp(gr * 1.15f * r), clamp(gg * 1.15f * g), clamp(gb * 1.15f * b), 1f);
        nebulaB.set(clamp(gr * 1.55f * r + 0.03f), clamp(gg * 1.55f * g + 0.03f), clamp(gb * 1.55f * b + 0.04f), 1f);
        nebulaC.set(clamp(gr * 0.62f * r), clamp(gg * 0.62f * g), clamp(gb * 0.66f * b), 1f);
    }

    private static float clamp(float v) {
        return v < 0f ? 0f : v > 1f ? 1f : v;
    }

    void gradient(float camX, float camY, float ww, float wh) {
        float hw = ww * 0.5f + STAR_CELL;
        float hh = wh * 0.5f + STAR_CELL;
        shapes.rect(camX - hw, camY - hh, hw * 2f, hh * 2f,
                Visuals.SKY_WARM, Visuals.SKY_BOTTOM, Visuals.SKY_TOP, Visuals.SKY_TOP);
    }

    /** Estrellas en tres capas de parallax. unit = unidades del mundo por unidad de dibujo. */
    void stars(float camX, float camY, float ww, float wh, float unit, float intensity) {
        float hw = ww * 0.5f;
        float hh = wh * 0.5f;
        for (int layer = 0; layer < 3; layer++) {
            float par = 0.22f + 0.28f * layer;
            float ox = camX * par;
            float oy = camY * par;
            float cell = STAR_CELL * unit;
            int x0 = (int) Math.floor((ox - hw) / cell) - 1;
            int x1 = (int) Math.floor((ox + hw) / cell) + 1;
            int y0 = (int) Math.floor((oy - hh) / cell) - 1;
            int y1 = (int) Math.floor((oy + hh) / cell) + 1;
            for (int gx = x0; gx <= x1; gx++) {
                for (int gy = y0; gy <= y1; gy++) {
                    for (int k = 0; k < STARS_PER_CELL; k++) {
                        float h1 = hash(gx, gy, k * 7 + layer * 131);
                        float h2 = hash(gx, gy, k * 11 + layer * 197 + 5);
                        float h3 = hash(gx, gy, k * 17 + layer * 251 + 9);
                        float px = (gx + hash(gx, gy, k * 3 + layer * 41)) * cell - ox;
                        float py = (gy + hash(gx, gy, k * 5 + layer * 67 + 2)) * cell - oy;
                        float tw = 0.55f + 0.45f * MathUtils.sin(time * 1.7f + h1 * 31f);
                        float size = (1.8f + h2 * 3.2f + layer * 0.9f) * unit;
                        float alpha = (0.34f + layer * 0.19f + 0.27f * tw) * intensity;
                        Color c;
                        if (h3 < 0.08f) {
                            c = Visuals.WARN;
                        } else if (h3 < 0.30f) {
                            c = Visuals.ACCENT;
                        } else {
                            c = Color.WHITE;
                        }
                        if (starMix > 0f) {
                            // X-2: tinte de galaxia sobre el color base,
                            // determinista y sin allocations (rascar fijo).
                            STAR_MIX.set(c.r + (starTarget.r - c.r) * starMix,
                                    c.g + (starTarget.g - c.g) * starMix,
                                    c.b + (starTarget.b - c.b) * starMix, 1f);
                            c = STAR_MIX;
                        }
                        art.star(batch, camX + px, camY + py, size, c, alpha);
                        if (layer == 2 && h3 > 0.965f) {
                            float big = size * 3.4f;
                            art.star(batch, camX + px, camY + py, big, c, alpha * 0.45f);
                            art.glow(batch, camX + px, camY + py, big * 1.7f, c, alpha * 0.18f);
                        }
                    }
                }
            }
        }
    }

    /** Nubes de nebulosa muy tenues para dar color y profundidad al fondo. */
    void nebula(float camX, float camY, float ww, float wh, float unit, float intensity) {
        float hw = ww * 0.5f;
        float hh = wh * 0.5f;
        float cell = 1450f * unit;
        for (int layer = 0; layer < 3; layer++) {
            float par = 0.10f + 0.09f * layer;
            float ox = camX * par;
            float oy = camY * par;
            int x0 = (int) Math.floor((ox - hw) / cell) - 1;
            int x1 = (int) Math.floor((ox + hw) / cell) + 1;
            int y0 = (int) Math.floor((oy - hh) / cell) - 1;
            int y1 = (int) Math.floor((oy + hh) / cell) + 1;
            for (int gx = x0; gx <= x1; gx++) {
                for (int gy = y0; gy <= y1; gy++) {
                    float h = hash(gx, gy, 701 + layer * 17);
                    if (h < 0.06f) {
                        continue;
                    }
                    float px = (gx + hash(gx, gy, 733 + layer * 17)) * cell - ox;
                    float py = (gy + hash(gx, gy, 767 + layer * 17)) * cell - oy;
                    float size = (760f + hash(gx, gy, 799 + layer * 17) * 980f) * unit;
                    Color c = h < 0.60f ? nebulaA
                            : h < 0.82f ? nebulaB : nebulaC;
                    float alpha = (0.120f + 0.140f * hash(gx, gy, 823 + layer * 17)) * intensity;
                    art.cloud(batch, camX + px, camY + py, size, size * 0.82f, c, alpha);
                }
            }
        }
    }

    /** Motas de polvo con parallax; derivan despacio y titilan. */
    void dust(float camX, float camY, float ww, float wh, float unit, float intensity) {
        float hw = ww * 0.5f;
        float hh = wh * 0.5f;
        for (int layer = 0; layer < 2; layer++) {
            float par = 0.30f + 0.24f * layer;
            float ox = camX * par;
            float oy = camY * par;
            float cell = 420f * unit;
            int x0 = (int) Math.floor((ox - hw) / cell) - 1;
            int x1 = (int) Math.floor((ox + hw) / cell) + 1;
            int y0 = (int) Math.floor((oy - hh) / cell) - 1;
            int y1 = (int) Math.floor((oy + hh) / cell) + 1;
            for (int gx = x0; gx <= x1; gx++) {
                for (int gy = y0; gy <= y1; gy++) {
                    float h = hash(gx, gy, 911 + layer * 23);
                    if (h < 0.55f) {
                        continue;
                    }
                    float px = (gx + hash(gx, gy, 929 + layer * 23)) * cell - ox
                            + MathUtils.sin(time * 0.6f + h * 21f) * 6f * unit;
                    float py = (gy + hash(gx, gy, 947 + layer * 23)) * cell - oy
                            + MathUtils.cos(time * 0.5f + h * 17f) * 6f * unit;
                    float tw = 0.5f + 0.5f * MathUtils.sin(time * 1.25f + h * 33f);
                    float alpha = (0.07f + 0.08f * tw) * intensity;
                    art.star(batch, camX + px, camY + py, (1.0f + h * 1.1f) * unit, DUST_TINT, alpha);
                }
            }
        }
    }

    /** Cometa ocasional: racha determinista, una ventana cada ~17 s. */
    void comets(float camX, float camY, float ww, float wh) {
        float period = 17f;
        float p = time % period;
        if (p > 1.8f) {
            return;
        }
        float t = p / 1.8f;
        float dir = hash((int) (time / period), 13, 7) > 0.5f ? 1f : -1f;
        float drift = hash((int) (time / period), 17, 5);
        float cx = camX + dir * (t * 1.5f - 0.75f) * ww;
        float cy = camY + wh * (0.28f + 0.30f * drift) - t * wh * 0.16f;
        float fade = MathUtils.sin(t * MathUtils.PI);
        art.star(batch, cx, cy, 4.2f, Color.WHITE, 0.85f * fade);
        for (int k = 1; k <= 5; k++) {
            art.glow(batch, cx - dir * k * 26f, cy + t * k * 7f, 30f - k * 4f,
                    COMET_TINT, Math.max(0f, 0.32f - k * 0.055f) * fade);
        }
    }

    /**
     * Planeta lejano fijado por la semilla del sector: un cuerpo bandado
     * permanentemente en esa seccion del cielo, apenas se mueve con la camara.
     */
    void farPlanet(float camX, float camY, long seed, float unit) {
        int lo = (int) (seed & 0xffffffffL);
        int hi = (int) ((seed >>> 32) & 0xffffffffL);
        float h = hash(lo, hi, 4711);
        float ang = h * 360f;
        float dist = (620f + 340f * hash(lo, hi, 4723)) * unit;
        float px = camX * 0.06f + MathUtils.cosDeg(ang) * dist;
        float py = camY * 0.06f + MathUtils.sinDeg(ang) * dist;
        planet(px, py, (90f + 70f * h) * unit);
    }

    /** Planeta con bandas y sombreado lateral, dibujado con franjas horizontales. */
    void planet(float cx, float cy, float r) {
        int bands = 44;
        for (int i = 0; i < bands; i++) {
            float t0 = i / (float) bands;
            float t1 = (i + 1) / (float) bands;
            float y0 = -r + 2f * r * t0;
            float y1 = -r + 2f * r * t1;
            float ym = (y0 + y1) * 0.5f;
            float half = (float) Math.sqrt(Math.max(0f, r * r - ym * ym));
            if (half <= 0f) {
                continue;
            }
            float band = 0.5f + 0.30f * MathUtils.sin(ym * 0.115f + 2.1f)
                    + 0.20f * MathUtils.sin(ym * 0.035f + 0.6f);
            float br = 0.20f + 0.13f * band;
            float bg = 0.28f + 0.16f * band;
            float bb = 0.52f + 0.22f * band;
            // Luz desde arriba-izquierda: borde izquierdo claro, derecho en sombra.
            PLANET_LEFT.set(Math.min(1f, br * 1.55f), Math.min(1f, bg * 1.55f),
                    Math.min(1f, bb * 1.45f), 1f);
            PLANET_RIGHT.set(br * 0.28f, bg * 0.28f, bb * 0.28f, 1f);
            shapes.rect(cx - half, cy + y0, half * 2f, (y1 - y0) + 1f,
                    PLANET_LEFT, PLANET_RIGHT, PLANET_RIGHT, PLANET_LEFT);
        }
    }

    /** Número pseudoaleatorio en [0, 1) determinista para una celda y un índice. */
    static float hash(int x, int y, int k) {
        int h = x * 374761393 + y * 668265263 + k * 1442695041;
        h = (h ^ (h >>> 13)) * 1274126177;
        h = h ^ (h >>> 16);
        return (h & 0xffffff) / (float) 0x1000000;
    }
}
