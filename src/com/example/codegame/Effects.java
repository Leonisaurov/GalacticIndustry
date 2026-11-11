package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;

/**
 * Partículas de explosiones, estelas y ondas de choque.
 *
 * Pool fijo preasignado: no hay asignaciones por spawn. Las cuotas por
 * categoría evitan que un emisor continuo (motor, misil, fuga) agote el
 * presupuesto de las explosiones. Las cuotas suman MAX_PARTICLES = 520 y son
 * techos duros: el spawn que las excede se descarta en silencio.
 */
class Effects {

    static final int MAX_PARTICLES = 520;
    private static final int MAX_SHOCKS = 24;

    /** Categorías de emisores; cuota = techo duro de partículas activas. */
    enum Category {
        ENGINE(120),
        MISSILE(80),
        LEAK(60),
        IMPACT(140),
        DEATH(120);

        final int quota;

        Category(int quota) {
            this.quota = quota;
        }
    }

    private static class Particle {
        float x, y, vx, vy, life, maxLife, size;
        Color color;
        Category category = Category.IMPACT;
    }

    private static class Shock {
        boolean active;
        float x, y, maxRadius, life, maxLife;
        Color color;
    }

    private final Particle[] pool = new Particle[MAX_PARTICLES];
    private int alive = 0;
    private final int[] catCount = new int[Category.values().length];

    private final Shock[] shockPool = new Shock[MAX_SHOCKS];

    Effects() {
        for (int i = 0; i < MAX_PARTICLES; i++) {
            pool[i] = new Particle();
        }
        for (int i = 0; i < MAX_SHOCKS; i++) {
            shockPool[i] = new Shock();
        }
    }

    // ---------- ciclo de vida de partículas ----------

    private Particle obtain(Category category) {
        int c = category.ordinal();
        if (alive >= MAX_PARTICLES || catCount[c] >= category.quota) {
            return null;
        }
        Particle p = pool[alive];
        alive++;
        catCount[c]++;
        return p;
    }

    private void free(int i) {
        Particle p = pool[i];
        catCount[p.category.ordinal()]--;
        alive--;
        Particle last = pool[alive];
        pool[i] = last;
        pool[alive] = p;
    }

    /** Partículas activas de una categoría (útil para pruebas y telemetría). */
    int activeCount(Category category) {
        return catCount[category.ordinal()];
    }

    /** Techo de partículas de una categoría (documentación ejecutable). */
    static int quota(Category category) {
        return category.quota;
    }

    // ---------- API ----------

    void burst(float x, float y, Color color, int count, float speed) {
        burst(x, y, color, count, speed, Category.IMPACT);
    }

    void burst(float x, float y, Color color, int count, float speed, Category category) {
        for (int i = 0; i < count; i++) {
            Particle p = obtain(category);
            if (p == null) {
                return;
            }
            p.x = x;
            p.y = y;
            float a = MathUtils.random(360f);
            float s = MathUtils.random(speed * 0.25f, speed);
            p.vx = MathUtils.cosDeg(a) * s;
            p.vy = MathUtils.sinDeg(a) * s;
            p.maxLife = MathUtils.random(0.28f, 0.65f);
            p.life = p.maxLife;
            p.size = MathUtils.random(2f, 5.5f);
            p.color = color;
            p.category = category;
        }
    }

    /** Chispa suelta para estelas de motor y de misiles. */
    void trail(float x, float y, float vx, float vy, Color color, float size, float life) {
        trail(x, y, vx, vy, color, size, life, Category.IMPACT);
    }

    void trail(float x, float y, float vx, float vy, Color color, float size, float life, Category category) {
        Particle p = obtain(category);
        if (p == null) {
            return;
        }
        p.x = x + MathUtils.random(-2f, 2f);
        p.y = y + MathUtils.random(-2f, 2f);
        p.vx = vx + MathUtils.random(-14f, 14f);
        p.vy = vy + MathUtils.random(-14f, 14f);
        p.maxLife = life;
        p.life = life;
        p.size = size;
        p.color = color;
        p.category = category;
    }

    /** Fogonazo: particula grande, sin velocidad, para destellos iniciales. */
    void flash(float x, float y, Color color, float size, float life) {
        Particle p = obtain(Category.DEATH);
        if (p == null) {
            return;
        }
        p.x = x;
        p.y = y;
        p.vx = 0f;
        p.vy = 0f;
        p.maxLife = life;
        p.life = life;
        p.size = size;
        p.color = color;
        p.category = Category.DEATH;
    }

    /** Onda expansiva circular. */
    void shock(float x, float y, Color color, float maxRadius) {
        for (int i = 0; i < MAX_SHOCKS; i++) {
            Shock s = shockPool[i];
            if (s.active) {
                continue;
            }
            s.active = true;
            s.x = x;
            s.y = y;
            s.maxRadius = maxRadius;
            s.maxLife = 0.42f;
            s.life = s.maxLife;
            s.color = color;
            return;
        }
        // Sin hueco libre se descarta en silencio: 24 ondas simultáneas son techo.
    }

    void update(float dt) {
        for (int i = alive - 1; i >= 0; i--) {
            Particle p = pool[i];
            p.life -= dt;
            if (p.life <= 0f) {
                free(i);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            float drag = Math.max(0f, 1f - 2.4f * dt);
            p.vx *= drag;
            p.vy *= drag;
        }
        for (int i = 0; i < MAX_SHOCKS; i++) {
            Shock s = shockPool[i];
            if (!s.active) {
                continue;
            }
            s.life -= dt;
            if (s.life <= 0f) {
                s.active = false;
            }
        }
    }

    void draw(ShapeRenderer shapes) {
        for (int i = 0; i < alive; i++) {
            Particle p = pool[i];
            float t = p.life / p.maxLife;
            shapes.setColor(p.color.r, p.color.g, p.color.b, t * t);
            shapes.circle(p.x, p.y, p.size * (0.35f + 0.65f * t) + 0.4f, 6);
        }
        for (int i = 0; i < MAX_SHOCKS; i++) {
            Shock s = shockPool[i];
            if (!s.active) {
                continue;
            }
            float p = 1f - s.life / s.maxLife;
            float ease = 1f - (1f - p) * (1f - p);
            float radius = s.maxRadius * (0.12f + 0.88f * ease);
            float alpha = (1f - p) * (1f - p);
            for (int k = 0; k < 22; k++) {
                float a = k * (360f / 22f) + p * 30f;
                shapes.setColor(s.color.r, s.color.g, s.color.b, alpha * 0.85f);
                shapes.circle(s.x + MathUtils.cosDeg(a) * radius,
                        s.y + MathUtils.sinDeg(a) * radius, 1.8f + 2.2f * (1f - p), 5);
            }
        }
    }

    /** Versión luminosa de las partículas para la pasada aditiva. */
    void drawGlow(SpriteBatch batch, Visuals art) {
        for (int i = 0; i < alive; i++) {
            Particle p = pool[i];
            float t = p.life / p.maxLife;
            float size = p.size * (2.4f + 1.8f * t);
            if (p.category == Category.LEAK) {
                art.smoke(batch, p.x, p.y, size * 1.5f, p.color, t * 0.32f);
            } else if (p.category == Category.DEATH || p.category == Category.IMPACT) {
                art.spark(batch, p.x, p.y, size, p.color, t * 0.6f);
            } else {
                art.glow(batch, p.x, p.y, size, p.color, t * 0.55f);
            }
        }
        for (int i = 0; i < MAX_SHOCKS; i++) {
            Shock s = shockPool[i];
            if (!s.active) {
                continue;
            }
            float p = 1f - s.life / s.maxLife;
            float ease = 1f - (1f - p) * (1f - p);
            float radius = s.maxRadius * (0.12f + 0.88f * ease);
            float alpha = (1f - p) * (1f - p);
            for (int k = 0; k < 22; k++) {
                float a = k * (360f / 22f) + p * 30f;
                art.glow(batch, s.x + MathUtils.cosDeg(a) * radius,
                        s.y + MathUtils.sinDeg(a) * radius,
                        10f * (1f - p) + 4f, s.color, alpha * 0.5f);
            }
        }
    }

    void clear() {
        alive = 0;
        for (int c = 0; c < catCount.length; c++) {
            catCount[c] = 0;
        }
        for (int i = 0; i < MAX_SHOCKS; i++) {
            shockPool[i].active = false;
        }
    }

    /** Número de partículas activas; útil para telemetría y pruebas. */
    int particleCount() {
        return alive;
    }
}
