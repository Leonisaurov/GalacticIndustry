package com.example.harness;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;

/**
 * WebHarness — WebView a pantalla completa para previsualizar y depurar la
 * build web de ASTEROIDES en un teléfono real (o emulador). Herramienta de
 * desarrollo: además de pintar, expone la consola y comandos {@code am} para
 * automatizar verificaciones.
 *
 * URL por defecto: http://127.0.0.1:8000/web/index.html?richman=1
 * Cambia la URL: arranca la Activity con un intent-extra "url":
 *   adb shell am start -n com.example.harness/.MainActivity -e url "<url>"
 *
 * Barra mínima (arriba-derecha):
 *   R    → purga caché y recarga (siempre sirve JS nuevo)
 *   CAP  → guarda el canvas en la galería (Pictures/harness-<ts>.jpg)
 *   LOG  → muestra/oculta el panel de consola (últimos 200 mensajes)
 *   JUMP → diálogo con las pantallas; salta cargando ?jump=<pantalla>
 *   ✕    → salir
 *
 * Acciones vía `am broadcast` (usables desde tools/harness.sh o a mano):
 *   com.example.harness.SHOT   → captura SÓLO el WebView en la galería;
 *                                 logea "SHOT <archivo>" por logcat
 *   com.example.harness.EVAL   → extra "js"; evalúa JS y logea "EVAL <valor>"
 *   com.example.harness.PANEL  → extra "panel"="on"|"off" (o toggle sin extra)
 *   com.example.harness.RELOAD → mismo que R
 *   com.example.harness.CLEAR  → vacía el buffer de consola
 */
public class MainActivity extends Activity {

    private static final String TAG = "WebHarness";
    private static final String DEFAULT_URL = "http://127.0.0.1:8000/web/index.html?richman=1";
    private static final int MAX_LINES = 200;
    /** Pantallas a las que JUMP puede saltar (mismas que tools/harness.sh jump). */
    private static final String[] JUMP_SCREENS = {
            "menu", "intro", "interior", "dealer", "playing", "docked",
            "market", "map", "localmap", "radar", "equipment", "death"
    };

    static final String ACTION_SHOT = "com.example.harness.SHOT";
    static final String ACTION_EVAL = "com.example.harness.EVAL";
    static final String ACTION_RELOAD = "com.example.harness.RELOAD";
    static final String ACTION_PANEL = "com.example.harness.PANEL";
    static final String ACTION_CLEAR = "com.example.harness.CLEAR";

    private WebView web;
    private String targetUrl = DEFAULT_URL;
    private TextView urlView;

    // Consola: buffer circular en memoria (LOG lo muestra en pantalla).
    private final ArrayDeque<String> consoleBuf = new ArrayDeque<>();
    private View consolePanel;
    private TextView consoleText;
    private android.widget.ScrollView consoleScroll;
    private boolean panelVisible = false;

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent == null) return;
            // Todo el trabajo toca vistas/WebView: ejecutarlo en el hilo UI.
            runOnUiThread(() -> dispatch(intent));
        }

        private void dispatch(Intent intent) {
            switch (intent.getAction() == null ? "" : intent.getAction()) {
                case ACTION_SHOT:
                    captureWebView();
                    break;
                case ACTION_EVAL:
                    String js = intent.getStringExtra("js");
                    String jsB64 = intent.getStringExtra("js_b64");
                    if (js == null && jsB64 != null && !jsB64.isEmpty()) {
                        try {
                            js = new String(Base64.decode(jsB64, Base64.DEFAULT), "UTF-8");
                        } catch (Exception e) {
                            Log.i(TAG, "EVAL error: js_b64 inválido (" + e.getMessage() + ")");
                            return;
                        }
                    }
                    if (js == null || js.isEmpty()) {
                        Log.i(TAG, "EVAL error: falta el extra 'js' (o 'js_b64')");
                        return;
                    }
                    evaluateSafely(js);
                    break;
                case ACTION_RELOAD:
                    reloadNoCache();
                    break;
                case ACTION_PANEL:
                    String p = intent.getStringExtra("panel");
                    if ("on".equals(p)) showPanel(true);
                    else if ("off".equals(p)) showPanel(false);
                    else showPanel(!panelVisible);
                    break;
                case ACTION_CLEAR:
                    clearConsole();
                    break;
                default:
                    Log.i(TAG, "acción desconocida: " + intent.getAction());
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Pantalla completa e inmersivo: sin barras del sistema.
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(
                WindowManager.LayoutParams.FLAG_FULLSCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                WindowManager.LayoutParams.FLAG_FULLSCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);

        // Combinar URL extra y "jump" en el target.
        String extraUrl = null;
        String extraJump = null;
        if (getIntent() != null) {
            extraUrl = getIntent().getStringExtra("url");
            extraJump = getIntent().getStringExtra("jump");
        }
        if (extraUrl != null && !extraUrl.isEmpty()) {
            targetUrl = extraUrl;
        }
        if (extraJump != null && !extraJump.isEmpty()) {
            String sep = targetUrl.contains("?") ? "&" : "?";
            targetUrl = targetUrl + sep + "jump=" + extraJump;
        }

        setContentView(R.layout.main);

        web = findViewById(R.id.web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        // Harness de desarrollo: nunca servir contenido cacheado.
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.clearCache(true);
        web.setBackgroundColor(Color.parseColor("#05070c"));

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                view.loadUrl(url);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                String line = cm.messageLevel() + " " + cm.message();
                if (cm.sourceId() != null && !cm.sourceId().isEmpty()) {
                    line += "  (" + cm.sourceId() + ":" + cm.lineNumber() + ")";
                }
                Log.i(TAG, "console: " + line);
                pushConsoleLine(line);
                return true;
            }
        });

        consolePanel = findViewById(R.id.console_panel);
        consoleText = findViewById(R.id.console_text);
        consoleScroll = findViewById(R.id.console_scroll);

        urlView = findViewById(R.id.url);
        urlView.setText(String.valueOf(targetUrl));

        Button reload = findViewById(R.id.reload);
        reload.setOnClickListener(v -> reloadNoCache());

        Button capture = findViewById(R.id.capture);
        capture.setOnClickListener(v -> captureWebView());

        Button log = findViewById(R.id.log);
        log.setOnClickListener(v -> showPanel(!panelVisible));

        Button jump = findViewById(R.id.jump);
        jump.setOnClickListener(v -> showJumpDialog());

        Button exit = findViewById(R.id.exit);
        exit.setOnClickListener(v -> finish());

        // Colocar inmersión DESPUÉS de setContentView (el decorView existirá).
        enableImmersive();

        // Registro dinámico del receptor de depuración (am broadcast …).
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_SHOT);
        filter.addAction(ACTION_EVAL);
        filter.addAction(ACTION_RELOAD);
        filter.addAction(ACTION_PANEL);
        filter.addAction(ACTION_CLEAR);
        if (Build.VERSION.SDK_INT >= 33) {
            // Depuración intencional: acepta am broadcast desde el shell (u otra uid).
            registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(receiver, filter);
        }

        web.loadUrl(targetUrl);
    }

    @Override
    protected void onDestroy() {
        try { unregisterReceiver(receiver); } catch (IllegalArgumentException ignored) { }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        // Reenviar BACK al juego (GameInput.backRequested) antes de navegar/salir.
        web.evaluateJavascript(
            "(function(){if(window.__harnessBack){window.__harnessBack();return 'game';}return 'none';})()",
            value -> runOnUiThread(() -> {
                if ("\"none\"".equals(value)) {
                    if (web.canGoBack()) web.goBack();
                    else finish();
                }
            }));
    }

    private void reloadNoCache() {
        web.clearCache(true);
        web.clearHistory();
        String sep = targetUrl.contains("?") ? "&" : "?";
        web.loadUrl(targetUrl + sep + "cb=" + System.currentTimeMillis());
        Toast.makeText(this, "recargando…", Toast.LENGTH_SHORT).show();
    }

    /** Diálogo JUMP: elegir pantalla y saltar (equivale a tools/harness.sh jump). */
    private void showJumpDialog() {
        new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle("JUMP — saltar a pantalla")
                .setItems(JUMP_SCREENS, (dialog, which) -> jumpTo(JUMP_SCREENS[which]))
                .setNegativeButton("cancelar", null)
                .show();
    }

    /** Recarga el WebView apuntando a ?jump=<screen> (mismo camino que el arranque). */
    private void jumpTo(String screen) {
        String cleaned = stripQueryParams(targetUrl, "jump", "cb");
        String sep = cleaned.contains("?") ? "&" : "?";
        targetUrl = cleaned + sep + "jump=" + screen;
        web.clearCache(true);
        web.clearHistory();
        web.loadUrl(targetUrl);
        if (urlView != null) urlView.setText(String.valueOf(targetUrl));
        Toast.makeText(this, "jump → " + screen, Toast.LENGTH_SHORT).show();
        Log.i(TAG, "JUMP " + screen);
    }

    /** Quita los parámetros {@code names} de la query de {@code url} (conserva base y el resto). */
    private String stripQueryParams(String url, String... names) {
        int q = url.indexOf('?');
        if (q < 0) return url;
        StringBuilder sb = new StringBuilder(url.substring(0, q));
        StringBuilder qs = new StringBuilder();
        for (String part : url.substring(q + 1).split("&")) {
            if (part.isEmpty()) continue;
            int eq = part.indexOf('=');
            String key = eq < 0 ? part : part.substring(0, eq);
            boolean drop = false;
            for (String n : names) {
                if (n.equals(key)) { drop = true; break; }
            }
            if (drop) continue;
            if (qs.length() > 0) qs.append('&');
            qs.append(part);
        }
        if (qs.length() > 0) sb.append('?').append(qs);
        return sb.toString();
    }

    /** Captura SÓLO el WebView (no el chrome del harness) en la galería. */
    private void captureWebView() {
        // Captura el canvas con JS → dataURL → MediaStore (mismo origen).
        // View.draw() sobre un WebView acelerado por GPU devuelve negro; por
        // eso se usa canvas.toDataURL() desde JS, que ve los píxeles reales.
        final String js = "(function() { try { var c = document.getElementById('game');"
                + " return c ? c.toDataURL('image/png') : 'NOCANVAS';"
                + " } catch (e) { return 'ERR:' + (e && e.message || e); } })()";
        web.evaluateJavascript(js, value -> {
            if (value == null) {
                Log.i(TAG, "SHOT error: evaluateJavascript sin respuesta");
                Toast.makeText(this, "captura: sin respuesta", Toast.LENGTH_SHORT).show();
                return;
            }
            String dataUrl = value;
            if (dataUrl.length() >= 2 && dataUrl.startsWith("\"") && dataUrl.endsWith("\"")) {
                dataUrl = dataUrl.substring(1, dataUrl.length() - 1);
            }
            if (!dataUrl.startsWith("data:image/png;base64,")) {
                Log.i(TAG, "SHOT error: " + dataUrl);
                Toast.makeText(this, "captura: " + dataUrl, Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                byte[] png = Base64.decode(dataUrl.substring("data:image/png;base64,".length()), Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(png, 0, png.length);
                if (bitmap == null) {
                    Log.i(TAG, "SHOT error: decodeByteArray nulo");
                    Toast.makeText(this, "captura: imagen nula", Toast.LENGTH_SHORT).show();
                    return;
                }
                String name = "harness-" + System.currentTimeMillis();
                String dest = MediaStore.Images.Media.insertImage(getContentResolver(), bitmap, name, "WebHarness");
                String result = dest == null || dest.isEmpty()
                        ? "error: la galería rechazó el insert"
                        : "guardada: Pictures/" + name + ".jpg (" + bitmap.getWidth() + "x" + bitmap.getHeight() + ")";
                Log.i(TAG, "SHOT " + result);
                Toast.makeText(this, result, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Log.i(TAG, "SHOT error: " + e);
                Toast.makeText(this, "captura: " + e.getMessage(), Toast.LENGTH_SHORT).show();
            }
        });
    }

    /** Evalúa JS arbitrario y logea el resultado con el prefijo EVAL. */
    private void evaluateSafely(String js) {
        try {
            web.evaluateJavascript(js, value -> {
                String result = value == null ? "null" : value;
                Log.i(TAG, "EVAL:" + result);
                writeDebugFile("harness-eval.txt", result);
                pushConsoleLine("EVAL " + result);
            });
        } catch (Exception e) {
            Log.i(TAG, "EVAL error: " + e.getMessage());
        }
    }

    /** Escribe un archivo en los archivos del propio harness (legible por adb shell). */
    private void writeDebugFile(String name, String contents) {
        try {
            File dir = getExternalFilesDir(null);
            if (dir == null) {
                Log.i(TAG, "writeDebugFile: getExternalFilesDir() nulo");
                return;
            }
            File f = new File(dir, name);
            try (FileOutputStream out = new FileOutputStream(f, false)) {
                out.write(contents.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception e) {
            Log.i(TAG, "writeDebugFile error: " + e.getMessage());
        }
    }

    private void pushConsoleLine(String line) {
        synchronized (consoleBuf) {
            while (consoleBuf.size() >= MAX_LINES) consoleBuf.pollFirst();
            consoleBuf.addLast(line);
        }
        if (panelVisible) {
            runOnUiThread(this::renderConsole);
        }
    }

    private void showPanel(boolean show) {
        panelVisible = show;
        if (consolePanel == null) return;
        consolePanel.setVisibility(show ? View.VISIBLE : View.GONE);
        if (show) renderConsole();
    }

    private void renderConsole() {
        if (consoleText == null) return;
        StringBuilder sb = new StringBuilder();
        synchronized (consoleBuf) {
            for (String line : consoleBuf) sb.append(line).append('\n');
        }
        consoleText.setText(sb.toString());
        // Scroll al final.
        if (consoleScroll != null) {
            consoleScroll.post(() -> consoleScroll.fullScroll(View.FOCUS_DOWN));
        }
    }

    private void clearConsole() {
        synchronized (consoleBuf) { consoleBuf.clear(); }
        if (panelVisible) consoleText.setText("");
        Log.i(TAG, "console: buffer vaciado");
    }

    private void enableImmersive() {
        View dv = getWindow().getDecorView();
        if (dv == null) return;
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        dv.setSystemUiVisibility(flags);
    }

    @Override
    public void onResume() {
        super.onResume();
        enableImmersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersive();
        }
    }
}
