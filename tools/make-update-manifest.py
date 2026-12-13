#!/usr/bin/env python3
"""Regenerate update.json (OTA manifest) after publishing web changes.

Usage: python3 tools/make-update-manifest.py [version]
Without a version, increments the version in the existing update.json.
The installed «سياحة السعودية» app downloads these files from the
jsDelivr mirror of the GitHub repo, verifies each SHA-256, and serves
them from the next launch — no reinstall needed for content/UI updates.
After publishing, purge the mirror cache for update.json and changed
files: https://purge.jsdelivr.net/gh/osama-t-alosaimi/saudi-tourism-app@main/<path>
"""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Interface + content + languages shipped over the air.
# The admin panel stays out of the visitor app.
FILES = [
    "index.html",
    "privacy.html",
    "manifest.webmanifest",
    "sw.js",
    "css/style.css",
    "js/i18n.js",
    "js/app.js",
    "js/auth.js",
    "js/config.js",
    "data/places.json",
    "data/regions.json",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "icons/icon-maskable-512.png",
    "icons/apple-touch-icon.png",
]


def main() -> None:
    manifest_path = os.path.join(ROOT, "update.json")
    if len(sys.argv) > 1:
        version = int(sys.argv[1])
    elif os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf-8") as fh:
            version = int(json.load(fh).get("version", 0)) + 1
    else:
        version = 1

    files = list(FILES)
    entries = []
    for rel in files:
        path = os.path.join(ROOT, rel)
        if not os.path.isfile(path):
            print(f"missing, skipped: {rel}", file=sys.stderr)
            continue
        with open(path, "rb") as fh:
            data = fh.read()
        entries.append({
            "path": rel,
            "sha256": hashlib.sha256(data).hexdigest(),
            "bytes": len(data),
        })

    manifest = {"version": version, "files": entries}
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    total = sum(e["bytes"] for e in entries)
    print(f"update.json version {version}: {len(entries)} files, {total} bytes")


if __name__ == "__main__":
    main()
