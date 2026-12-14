#!/usr/bin/env python3
"""Regenerate admin-update.json (OTA manifest for «إدارة رحّال السعودية»).

Usage: python3 tools/make-admin-update-manifest.py [version]
Without a version, increments the version in the existing manifest.
The installed admin app downloads these files from the jsDelivr mirror
of the GitHub repo, verifies each SHA-256, and serves them from the
next launch; local admin data (localStorage) is never touched.
After publishing, purge the mirror cache for admin-update.json and
changed files.
"""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FILES = [
    "admin.html",
    "admin.webmanifest",
    "css/style.css",
    "js/admin.js",
    "data/places.json",
    "data/regions.json",
    "icons/admin-192.png",
    "icons/admin-512.png",
]


def main() -> None:
    manifest_path = os.path.join(ROOT, "admin-update.json")
    if len(sys.argv) > 1:
        version = int(sys.argv[1])
    elif os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf-8") as fh:
            version = int(json.load(fh).get("version", 0)) + 1
    else:
        version = 1

    entries = []
    for rel in FILES:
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
    print(f"admin-update.json version {version}: {len(entries)} files, {total} bytes")


if __name__ == "__main__":
    main()
