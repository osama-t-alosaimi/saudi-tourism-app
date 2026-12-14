package com.osama.sauditourism.admin;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * إدارة رحّال السعودية — لوحة المسؤول كتطبيق مستقل.
 * الأصول مضمّنة وتُقدَّم من أصل https افتراضي ليعمل fetch وlocalStorage
 * دون اتصال. منتقي ملفات النظام لرفع صور الجهاز واستيراد JSON،
 * وجسر AdminBridge يحفظ التصدير في مجلد التنزيلات. زر الرجوع يرجع
 * خطوة داخل اللوحة ولا يخرج إلا من حالتها الابتدائية.
 */
public class AdminActivity extends Activity {

    private static final String ORIGIN_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + ORIGIN_HOST + "/assets/admin.html";
    private static final int FILE_CHOOSER = 42;

    private WebView webView;
    private AdminOtaUpdater ota;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ota = new AdminOtaUpdater(getFilesDir());
        ota.validateStored();
        startOtaCheck();

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(false);
        settings.setSupportZoom(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " RahhalSaudiAdmin/1.0");

        webView.addJavascriptInterface(new Bridge(), "AdminBridge");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = params.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(intent, FILE_CHOOSER);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (ORIGIN_HOST.equals(uri.getHost())) {
                    return serveAsset(uri.getPath());
                }
                return null; // صور مرخصة بعيدة تُحمَّل عند وجود اتصال
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (ORIGIN_HOST.equals(uri.getHost())) return false;
                String scheme = uri.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)
                        || "tel".equals(scheme) || "mailto".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER || fileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                result = new Uri[count];
                for (int i = 0; i < count; i++) {
                    result[i] = data.getClipData().getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    /** جسر التصدير: يحفظ JSON في التنزيلات (MediaStore دون صلاحيات). */
    public final class Bridge {
        @JavascriptInterface
        public void saveJson(final String name, final String content) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    boolean ok = writeToDownloads(
                            name == null || name.isEmpty() ? "places.json" : name,
                            content == null ? "" : content);
                    Toast.makeText(AdminActivity.this,
                            ok ? "حُفظ الملف في التنزيلات ✅"
                               : "تعذّر الحفظ في التنزيلات",
                            Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    private boolean writeToDownloads(String name, String content) {
        try {
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, name);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                values.put(MediaStore.Downloads.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS);
                Uri uri = getContentResolver().insert(
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return false;
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) return false;
                    out.write(bytes);
                }
                return true;
            }
            File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) return false;
            try (java.io.FileOutputStream out =
                         new java.io.FileOutputStream(new File(dir, name))) {
                out.write(bytes);
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void startOtaCheck() {
        final int bundled = bundledOtaVersion();
        new Thread(new Runnable() {
            @Override public void run() {
                int installed = ota.checkAndInstall(bundled);
                if (installed > 0) {
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            Toast.makeText(AdminActivity.this,
                                    "وصل تحديث للوحة الإدارة ✅ سيعمل عند الفتح التالي",
                                    Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }
        }, "admin-ota-check").start();
    }

    private int bundledOtaVersion() {
        try (InputStream in = getAssets().open(AdminOtaUpdater.MANIFEST)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new JSONObject(out.toString("UTF-8")).optInt("version", 0);
        } catch (Exception e) {
            return 0;
        }
    }

    private WebResourceResponse serveAsset(String path) {
        if (path == null || !path.startsWith("/assets/")) return null;
        String assetPath = path.substring("/assets/".length());
        if (assetPath.isEmpty() || assetPath.contains("..")) return null;
        try {
            File otaFile = ota != null ? ota.resolve(assetPath) : null;
            InputStream in = otaFile != null
                    ? new FileInputStream(otaFile)
                    : getAssets().open(assetPath);
            String mime = mimeType(assetPath);
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            headers.put("Cache-Control", "no-cache");
            String encoding = (mime.startsWith("text/") || mime.contains("json")
                    || mime.contains("javascript")) ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, in);
        } catch (FileNotFoundException e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    new HashMap<>(),
                    new java.io.ByteArrayInputStream(new byte[0]));
        } catch (Exception e) {
            return null;
        }
    }

    private static String mimeType(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript(
            "(window.__adminBack && window.__adminBack()) ? '1' : '0'",
            new ValueCallback<String>() {
                @Override public void onReceiveValue(String value) {
                    if ("\"1\"".equals(value)) return;
                    if (webView.canGoBack()) webView.goBack();
                    else AdminActivity.super.onBackPressed();
                }
            });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
