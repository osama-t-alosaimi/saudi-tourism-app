package com.osama.sauditourism.admin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLConnection;
import java.security.MessageDigest;
import java.util.regex.Pattern;

/**
 * تحديث داخلي آمن للوحة الإدارة من مرآة jsDelivr لمستودع المشروع.
 * يجلب admin-update.json؛ إن كان أحدث من المضمّن والمخزّن، ينزّل كل
 * ملف مدرج لمجلد تجهيز ويتحقق من SHA-256 والحجم، ولا يفعّل إلا
 * مجموعة كاملة سليمة بتبديل ذري تعمل من الفتح التالي. أي فشل يبقي
 * النسخة العاملة، وبيانات المسؤول المحلية (localStorage) لا تُمس.
 */
public final class AdminOtaUpdater {

    public static final String MIRROR_BASE =
            "https://cdn.jsdelivr.net/gh/osama-t-alosaimi/saudi-tourism-app@main/";
    public static final String MANIFEST = "admin-update.json";
    private static final String ENTRY = "admin.html";

    private static final Pattern SAFE_PATH =
            Pattern.compile("^[A-Za-z0-9._/-]+$");
    private static final long MAX_FILE_BYTES = 20L * 1024 * 1024;
    private static final long MAX_TOTAL_BYTES = 40L * 1024 * 1024;

    private final File otaDir;
    private final String mirrorBase;

    public AdminOtaUpdater(File filesDir) {
        this(filesDir, MIRROR_BASE);
    }

    public AdminOtaUpdater(File filesDir, String mirrorBase) {
        this.otaDir = new File(filesDir, "ota-admin");
        this.mirrorBase = mirrorBase.endsWith("/") ? mirrorBase : mirrorBase + "/";
    }

    public File currentDir() {
        return new File(otaDir, "current");
    }

    public int storedVersion() {
        File marker = new File(currentDir(), ".complete");
        File entry = new File(currentDir(), ENTRY);
        if (!marker.isFile() || !entry.isFile()) return 0;
        try {
            String text = new String(readAll(new FileInputStream(marker)), "UTF-8").trim();
            return Integer.parseInt(text);
        } catch (Exception e) {
            return 0;
        }
    }

    public void validateStored() {
        if (currentDir().exists() && storedVersion() == 0) {
            deleteTree(currentDir());
        }
    }

    public File resolve(String assetPath) {
        if (storedVersion() == 0) return null;
        File f = new File(currentDir(), assetPath);
        return f.isFile() ? f : null;
    }

    /** يرجع الإصدار المثبّت أو 0؛ لا يرمي أبداً. */
    public int checkAndInstall(int bundledVersion) {
        try {
            String manifestUrl = mirrorBase + MANIFEST
                    + (mirrorBase.startsWith("http")
                            ? "?t=" + System.currentTimeMillis() : "");
            JSONObject manifest = new JSONObject(
                    new String(fetch(manifestUrl, 1024 * 1024), "UTF-8"));
            int version = manifest.optInt("version", 0);
            int current = Math.max(bundledVersion, storedVersion());
            if (version <= current) return 0;
            JSONArray files = manifest.optJSONArray("files");
            if (files == null || files.length() == 0) return 0;

            File staging = new File(otaDir, "staging-" + version);
            deleteTree(staging);
            if (!staging.mkdirs()) return 0;

            long total = 0;
            for (int i = 0; i < files.length(); i++) {
                JSONObject entry = files.getJSONObject(i);
                String path = entry.optString("path", "");
                String sha = entry.optString("sha256", "");
                long bytes = entry.optLong("bytes", -1);
                if (!isSafePath(path) || sha.length() != 64
                        || bytes < 0 || bytes > MAX_FILE_BYTES) {
                    deleteTree(staging);
                    return 0;
                }
                total += bytes;
                if (total > MAX_TOTAL_BYTES) {
                    deleteTree(staging);
                    return 0;
                }
                byte[] data = fetch(mirrorBase + path, MAX_FILE_BYTES);
                if (data.length != bytes || !sha256Hex(data).equalsIgnoreCase(sha)) {
                    deleteTree(staging);
                    return 0;
                }
                File out = new File(staging, path);
                File parent = out.getParentFile();
                if (parent != null && !parent.exists() && !parent.mkdirs()) {
                    deleteTree(staging);
                    return 0;
                }
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(data);
                }
            }
            if (!new File(staging, ENTRY).isFile()) {
                deleteTree(staging);
                return 0;
            }
            try (FileOutputStream fos =
                         new FileOutputStream(new File(staging, ".complete"))) {
                fos.write(String.valueOf(version).getBytes("UTF-8"));
            }

            File previous = new File(otaDir, "previous");
            deleteTree(previous);
            boolean hadCurrent = currentDir().exists();
            if (hadCurrent && !currentDir().renameTo(previous)) {
                deleteTree(staging);
                return 0;
            }
            if (!staging.renameTo(currentDir())) {
                if (hadCurrent) previous.renameTo(currentDir());
                deleteTree(staging);
                return 0;
            }
            deleteTree(previous);
            return version;
        } catch (Exception e) {
            return 0;
        }
    }

    static boolean isSafePath(String path) {
        return path != null && !path.isEmpty()
                && !path.contains("..") && !path.startsWith("/")
                && SAFE_PATH.matcher(path).matches();
    }

    private static byte[] fetch(String url, long maxBytes) throws IOException {
        URLConnection conn = new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(60000);
        conn.setRequestProperty("User-Agent", "RahhalSaudiAdmin-OTA");
        conn.setUseCaches(false);
        try {
            if (conn instanceof HttpURLConnection
                    && ((HttpURLConnection) conn).getResponseCode() != 200) {
                throw new IOException(
                        "HTTP " + ((HttpURLConnection) conn).getResponseCode());
            }
            try (InputStream in = conn.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > maxBytes) throw new IOException("too large");
                }
                return out.toByteArray();
            }
        } finally {
            if (conn instanceof HttpURLConnection) {
                ((HttpURLConnection) conn).disconnect();
            }
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream input = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = input.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    static String sha256Hex(byte[] data) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder();
        for (byte b : digest) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] children = f.listFiles();
        if (children != null) {
            for (File child : children) deleteTree(child);
        }
        f.delete();
    }
}
