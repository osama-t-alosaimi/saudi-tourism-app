#!/bin/bash
# Build «سياحة السعودية» Android APK from the web app in the parent folder.
# No Gradle: aapt2 + javac + d8 + zipalign + apksigner from the local SDK.
# The APK bundles the current web version (works offline) and then
# updates itself over the air from the jsDelivr mirror of the GitHub
# repo (see OtaUpdater.java + tools/make-update-manifest.py), so the
# user installs once and never reinstalls for content/UI updates.
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
AND_DIR="$APP_DIR/android"
SDK="${ANDROID_SDK:-$HOME/workspace/android-sdk}"
JAVA_HOME="${JAVA_HOME:-$SDK/jdk17}"
BT="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-36/android.jar"
export JAVA_HOME PATH="$JAVA_HOME/bin:$PATH"

# Refresh the OTA manifest so the bundled copy matches the web version,
# keeping its current version number unless OTA_VERSION overrides it.
if [ -z "${OTA_VERSION:-}" ] && [ -f "$APP_DIR/update.json" ]; then
  OTA_VERSION="$(python3 -c "import json;print(json.load(open('$APP_DIR/update.json'))['version'])")"
fi
python3 "$APP_DIR/tools/make-update-manifest.py" "${OTA_VERSION:-1}"

cd "$AND_DIR"
rm -rf assets build/classes build/dex
mkdir -p assets build/classes build/dex

# --- Web assets (admin panel and docs stay out of the visitor APK) ---
cp "$APP_DIR/index.html" "$APP_DIR/update.json" \
   "$APP_DIR/manifest.webmanifest" "$APP_DIR/sw.js" assets/
mkdir -p assets/css assets/js assets/data assets/icons
cp "$APP_DIR/css/style.css" assets/css/
cp "$APP_DIR/js/app.js" "$APP_DIR/js/i18n.js" assets/js/
cp "$APP_DIR/data/places.json" "$APP_DIR/data/regions.json" assets/data/
cp "$APP_DIR/icons/icon-192.png" "$APP_DIR/icons/icon-512.png" \
   "$APP_DIR/icons/icon-maskable-512.png" \
   "$APP_DIR/icons/apple-touch-icon.png" assets/icons/

# Asset sizes let MainActivity answer media Range requests.
python3 - <<'PY'
import json, os
sizes = {}
for root, _dirs, files in os.walk("assets"):
    for name in files:
        path = os.path.join(root, name)
        sizes[os.path.relpath(path, "assets")] = os.path.getsize(path)
with open("assets/asset-sizes.json", "w") as fh:
    json.dump(sizes, fh)
PY

# --- Compile resources and link the APK shell with assets ---
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/app-unsigned.apk \
  -I "$PLATFORM" --manifest AndroidManifest.xml \
  -A assets -R build/res.zip --auto-add-overlay

# --- Compile Java and dex it ---
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLATFORM" \
  -d build/classes src/com/osama/sauditourism/*.java
"$BT/d8" --lib "$PLATFORM" --min-api 24 --output build/dex \
  build/classes/com/osama/sauditourism/*.class

# --- Add dex, align, sign with the Saudi project keystore ---
# Independent key, never committed (see .gitignore). Keep it safe:
# future APKs must be signed with this same key to install as updates.
cd build && zip -q app-unsigned.apk -j dex/classes.dex && cd ..
"$BT/zipalign" -f 4 build/app-unsigned.apk build/app-aligned.apk
if [ ! -f saudi-tourism.keystore ]; then
  keytool -genkeypair -keystore saudi-tourism.keystore -alias saudi-tourism \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass sauditourism -keypass sauditourism \
    -dname "CN=Saudi Tourism, O=Saudi Tourism, C=SA"
fi
"$BT/apksigner" sign --ks saudi-tourism.keystore \
  --ks-pass pass:sauditourism --key-pass pass:sauditourism \
  --out build/saudi-tourism.apk build/app-aligned.apk
"$BT/apksigner" verify --verbose build/saudi-tourism.apk
"$BT/aapt" dump badging build/saudi-tourism.apk | head -5
ls -la build/saudi-tourism.apk
