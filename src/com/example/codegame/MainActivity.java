package com.example.codegame;

import android.os.Bundle;
import com.badlogic.gdx.backends.android.AndroidApplication;
import com.badlogic.gdx.backends.android.AndroidApplicationConfiguration;

public class MainActivity extends AndroidApplication {

    private MyGame game;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        AndroidApplicationConfiguration cfg = new AndroidApplicationConfiguration();

        cfg.useAccelerometer = false; 
        cfg.useCompass = false;
        cfg.useImmersiveMode = true;
        // Arranques de prueba para la automatización:
        //  test_mode   -> nave inmortal + telemetría JSON por logcat
        //  debug_death -> partida con explosión final inmediata
        //  wing_test   -> nace con alas y sistemas dañados
        //  survival_test -> O2 bajo, salud dañada y fuga para el HUD
        boolean testMode = getIntent() != null
                && getIntent().getBooleanExtra("test_mode", false);
        boolean debugDeath = getIntent() != null
                && getIntent().getBooleanExtra("debug_death", false);
        boolean slowDeath = getIntent() != null
                && getIntent().getBooleanExtra("slow_death", false);
        boolean autopilotTest = getIntent() != null
                && getIntent().getBooleanExtra("autopilot_test", false);
        boolean wingTest = getIntent() != null
                && getIntent().getBooleanExtra("wing_test", false);
        boolean survivalTest = getIntent() != null
                && getIntent().getBooleanExtra("survival_test", false);
        boolean pilotDeathTest = getIntent() != null
                && getIntent().getBooleanExtra("pilot_death_test", false);
        boolean recoveryTest = getIntent() != null
                && getIntent().getBooleanExtra("recovery_test", false);
        boolean cargoTest = getIntent() != null
                && getIntent().getBooleanExtra("cargo_test", false);
        boolean miningTest = getIntent() != null
                && getIntent().getBooleanExtra("mining_test", false);
        boolean tractorTest = getIntent() != null
                && getIntent().getBooleanExtra("tractor_test", false);
        boolean stationTest = getIntent() != null
                && getIntent().getBooleanExtra("station_test", false);
        boolean dockingTest = getIntent() != null
                && getIntent().getBooleanExtra("docking_test", false);
        boolean stationServiceTest = getIntent() != null
                && getIntent().getBooleanExtra("station_service_test", false);
        boolean rescueTest = getIntent() != null
                && getIntent().getBooleanExtra("rescue_test", false);
        boolean marketTest = getIntent() != null
                && getIntent().getBooleanExtra("market_test", false);
        boolean boundsTest = getIntent() != null
                && getIntent().getBooleanExtra("bounds_test", false);
        boolean warpTest = getIntent() != null
                && getIntent().getBooleanExtra("warp_test", false);
        boolean baseTest = getIntent() != null
                && getIntent().getBooleanExtra("base_test", false);
        boolean moduleTest = getIntent() != null
                && getIntent().getBooleanExtra("module_test", false);
        boolean interiorTest = getIntent() != null
                && getIntent().getBooleanExtra("interior_test", false);
        boolean interiorMgmtTest = getIntent() != null
                && getIntent().getBooleanExtra("interior_mgmt_test", false);
        boolean starterTest = getIntent() != null
                && getIntent().getBooleanExtra("starter_test", false);
        boolean collisionTest = getIntent() != null
                && getIntent().getBooleanExtra("collision_test", false);
        boolean fieldTest = getIntent() != null
                && getIntent().getBooleanExtra("field_test", false);
        boolean manualDockTest = getIntent() != null
                && getIntent().getBooleanExtra("manual_dock_test", false);
        boolean navTest = getIntent() != null
                && getIntent().getBooleanExtra("nav_test", false);
        boolean thrustTest = getIntent() != null
                && getIntent().getBooleanExtra("thrust_test", false);
        boolean compassTest = getIntent() != null
                && getIntent().getBooleanExtra("compass_test", false);
        boolean brokeTest = getIntent() != null
                && getIntent().getBooleanExtra("broke_test", false);
        boolean reduceFlash = getIntent() != null
                && getIntent().getBooleanExtra("reduce_flash", false);
        boolean reduceMotion = getIntent() != null
                && getIntent().getBooleanExtra("reduce_motion", false);
        this.game = new MyGame(testMode, debugDeath, slowDeath, autopilotTest,
                wingTest, survivalTest, pilotDeathTest, recoveryTest, cargoTest,
                miningTest, tractorTest, stationTest, dockingTest,
                stationServiceTest, rescueTest, marketTest, boundsTest,
                warpTest, baseTest, moduleTest, interiorTest,
                interiorMgmtTest);
        if (starterTest) {
            game.enableStarterTest();
        }
        if (collisionTest) {
            game.enableCollisionTest();
        }
        if (fieldTest) {
            game.enableFieldTest();
        }
        if (manualDockTest) {
            game.enableManualDockTest();
        }
        if (navTest) {
            game.enableNavTest();
        }
        if (thrustTest) {
            game.enableThrustTest();
        }
        if (compassTest) {
            game.enableCompassTest();
        }
        if (brokeTest) {
            game.enableBrokeTest();
        }
        if (reduceFlash) {
            game.enableReduceFlashTest();
        }
        if (reduceMotion) {
            game.enableReduceMotionTest();
        }
        initialize(game, cfg);
    }

    @Override
    public void onBackPressed() {
        // El juego decide qué hacer con Atrás; así no se cierra una partida por
        // accidente. Desde el menú, MyGame termina la aplicación.
        if (game != null) {
            game.requestBack();
            return;
        }
        super.onBackPressed();
    }
}
