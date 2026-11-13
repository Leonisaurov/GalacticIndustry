package com.example.harness;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

/**
 * WebHarness — WebView a pantalla completa para previsualizar y depurar la
 * build web de ASTEROIDES en un teléfono real (o emulador).
 *
 * URL por defecto: http://127.0.0.1:8000/web/index.html?richman=1
 * Cambia la URL: arranca la Activity con un intent-extra "url":
 *   adb shell am start -n com.example.harness/.MainActivity -e url "<url>"
 *
 * Barra mínima en la esquina superior derecha:
 *   R  → recarga
 *   ✕  → salir (la app también sale con el botón Atrás)
 */
public class MainActivity extends Activity {

    private static final String DEFAULT_URL = "http://127.0.0.1:8000/web/index.html?richman=1";

    private WebView web;
    private String targetUrl = DEFAULT_URL;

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
        // URL desde el intent (si viene una distinta).
        if (getIntent() != null && getIntent().getStringExtra("url") != null) {
            targetUrl = getIntent().getStringExtra("url");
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
        // Harness de desarrollo: nunca servir contenido cacheado — la WebView
        // podría servir el JS viejo durante días (caché heurística) aunque el
        // servidor traiga un build nuevo. Siempre pedir a la red.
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
        web.setWebChromeClient(new WebChromeClient());

        TextView urlView = findViewById(R.id.url);
        urlView.setText(Uri.parse(targetUrl).getHost() == null ? targetUrl : targetUrl);

        Button reload = findViewById(R.id.reload);
        reload.setOnClickListener(v -> {
            web.clearCache(true);
            web.clearHistory();
            // cache-buster en la propia URL: garantiza JS nuevo aunque la
            // caché del disco sobreviviera al clearCache.
            String sep = targetUrl.contains("?") ? "&" : "?";
            web.loadUrl(targetUrl + sep + "cb=" + System.currentTimeMillis());
            Toast.makeText(this, "recargando…", Toast.LENGTH_SHORT).show();
        });

        Button exit = findViewById(R.id.exit);
        exit.setOnClickListener(v -> finish());

        Button capture = findViewById(R.id.capture);
        capture.setOnClickListener(v -> captureCanvas());

        // Colocar inmersión DESPUÉS de setContentView (el decorView existirá).
        enableImmersive();

        web.loadUrl(targetUrl);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        finish();
    }

    /** Guarda el canvas del juego en Downloads/harness-<timestamp>.png. */
    private void captureCanvas() {
        final String js = "(function() { try { var c = document.getElementById('game');"
                + " if (!c) return 'NOCANVAS';"
                + " return c.toDataURL('image/png'); } catch (e) { return 'ERR:' + e.getMessage(); } })()";
        web.evaluateJavascript(js, value -> {
            if (value == null) {
                Toast.makeText(this, "captura: sin respuesta", Toast.LENGTH_SHORT).show();
                return;
            }
            String dataUrl = value;
            if (dataUrl.startsWith("\"") && dataUrl.endsWith("\"")) {
                dataUrl = dataUrl.substring(1, dataUrl.length() - 1);
            }
            if (!dataUrl.startsWith("data:image/png;base64,")) {
                Toast.makeText(this, "captura: " + dataUrl, Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                byte[] png = Base64.decode(dataUrl.substring("data:image/png;base64,".length()), Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(png, 0, png.length);
                if (bitmap == null) {
                    Toast.makeText(this, "captura: imagen nula", Toast.LENGTH_SHORT).show();
                    return;
                }
                String name = "harness-" + System.currentTimeMillis();
                String dest = MediaStore.Images.Media.insertImage(getContentResolver(), bitmap, name, "harness");
                if (dest == null || dest.isEmpty()) {
                    Toast.makeText(this, "captura: galería rechazó el insert", Toast.LENGTH_SHORT).show();
                    return;
                }
                Toast.makeText(this, "guardado en galería (" + name + ")", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "captura: " + e.getMessage(), Toast.LENGTH_SHORT).show();
            }
        });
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

    private void showBarsSoon() {
        // El WebView puede mostrar barras; tras 800ms volver a ocultarlas.
        getWindow().getDecorView().postDelayed(this::enableImmersive, 800);
    }
}
