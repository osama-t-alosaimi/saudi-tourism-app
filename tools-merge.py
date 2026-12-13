#!/usr/bin/env python3
"""دمج ملفات research/*.json في data/places.json مع تحقق أساسي."""
import json, glob, collections, sys, datetime, os
from urllib.parse import quote
base = os.path.dirname(os.path.abspath(__file__))
landmarks, hotels, seen = [], [], set()
for path in sorted(glob.glob(os.path.join(base, "research", "*.json"))):
    d = json.load(open(path, encoding="utf-8"))
    for key, target in (("landmarks", landmarks), ("hotels", hotels)):
        for item in d.get(key, []):
            if item["id"] in seen:
                print("DUPLICATE id skipped:", item["id"]); continue
            seen.add(item["id"]); target.append(item)
REGIONS = ["الرياض","مكة المكرمة","المدينة المنورة","القصيم","الشرقية","عسير","تبوك","حائل","الحدود الشمالية","جازان","نجران","الباحة","الجوف"]
problems = []
for p in landmarks + hotels:
    if p.get("region") not in REGIONS: problems.append(f"{p['id']}: region={p.get('region')}")
    if not (isinstance(p.get("lat"), (int, float)) and 16 <= p["lat"] <= 32.5): problems.append(f"{p['id']}: lat={p.get('lat')}")
    if not (isinstance(p.get("lng"), (int, float)) and 34 <= p["lng"] <= 56): problems.append(f"{p['id']}: lng={p.get('lng')}")
    for im in p.get("images") or []:
        im["url"] = quote(im.get("url", ""), safe=":/?&=#%._-~")
        if "wikimedia.org" not in im.get("url", "") and not im.get("url", "").startswith("data:"):
            problems.append(f"{p['id']}: non-Wikimedia image {im.get('url')}")
        if not im.get("license"): problems.append(f"{p['id']}: image without license")
for h in hotels:
    h.setdefault("rooms", []); h.setdefault("pricePerNight", None); h.setdefault("currency", "ر.س")
order = {r: i for i, r in enumerate(REGIONS)}
landmarks.sort(key=lambda p: (order.get(p["region"], 99), p["name"]))
hotels.sort(key=lambda p: (order.get(p["region"], 99), p["name"]))
out = {"version": "1.0", "updatedAt": datetime.date.today().isoformat(),
       "note": "صور Wikimedia Commons بتراخيص حرة مع النسبة؛ الأسعار لا تظهر إلا موثقة ومؤرخة.",
       "landmarks": landmarks, "hotels": hotels}
json.dump(out, open(os.path.join(base, "data", "places.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("landmarks", len(landmarks), dict(collections.Counter(p["region"] for p in landmarks)))
print("hotels", len(hotels), dict(collections.Counter(p["region"] for p in hotels)))
print("landmarks with images", sum(1 for p in landmarks if p.get("images")),
      "total landmark images", sum(len(p.get("images") or []) for p in landmarks))
print("hotels with images", sum(1 for p in hotels if p.get("images")))
print("PROBLEMS:", problems if problems else "none")
sys.exit(1 if problems else 0)
