/* اختبار منطق app.js دون متصفح: تحميل الملف في سياق وهمي وفحص الدوال الأساسية */
const fs = require("fs"), vm = require("vm"), assert = require("assert");
const code = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const places = JSON.parse(fs.readFileSync(__dirname + "/../data/places.json", "utf8"));
const regions = JSON.parse(fs.readFileSync(__dirname + "/../data/regions.json", "utf8"));
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: { _m: {}, getItem(k){return this._m[k]||null;}, setItem(k,v){this._m[k]=v;} },
  document: { addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];} },
  window: {}, navigator: {}, location: { href: "http://x/", hash: "" },
  history: { replaceState(){} }, matchMedia: () => ({ matches: false })
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(code + `
;globalThis.__t = { haversine, fmtDist, catKey, matchesQuery, nearestOf, currentList, state, cardHTML, patternHTML };`, sandbox);
const t = sandbox.__t;
t.state.data = places; t.state.regions = regions.regions;

// المسافات: الرياض–جدة ~850 كم
const d = t.haversine(24.7136, 46.6753, 21.4858, 39.1925);
assert(d > 800 && d < 900, "Riyadh-Jeddah distance " + d);
assert.strictEqual(t.fmtDist(0.5), "500 م");

// التصنيفات
assert.strictEqual(t.catKey({category:"ديني",name:"المسجد النبوي"}), "ديني");
assert.strictEqual(t.catKey({category:"طبيعي",name:"وادي الديسة"}), "طبيعة");

// البحث بالمرادفات
const buraydah = places.landmarks.find(p => p.region === "القصيم");
assert(t.matchesQuery(buraydah, "القصيم"));
assert(places.landmarks.some(p => t.matchesQuery(p, "بحر")), "synonym بحر");
assert(places.landmarks.some(p => t.matchesQuery(p, "علا")), "synonym علا");

// القوائم والمرشحات
t.state.tab = "landmarks"; t.state.region = "القصيم"; t.state.cat = ""; t.state.query = "";
assert.strictEqual(t.currentList().length, 5, "Qassim landmarks");
t.state.region = ""; t.state.cat = "ساحل";
assert(t.currentList().length >= 3, "coast filter " + t.currentList().length);
t.state.cat = ""; t.state.tab = "hotels";
assert.strictEqual(t.currentList().length, 32, "hotels");
t.state.sort = "alpha";
const alpha = t.currentList();
assert(alpha[0].name.localeCompare(alpha[1].name, "ar") <= 0, "alpha sort");
t.state.sort = "nearest"; t.state.userLoc = { lat: 26.326, lng: 43.975 }; // بريدة
const near = t.currentList();
assert(near[0]._dist <= near[1]._dist, "nearest sort");
assert(near[0].region === "القصيم", "nearest hotel in Qassim, got " + near[0].name);

// أقرب فندق لمعلم
const taraf = places.landmarks[0];
const nh = t.nearestOf(taraf, places.hotels);
assert(nh && nh.km > 0, "nearest hotel");

// بطاقة بلا صورة = نمط، وبصورة = img
const noImg = places.landmarks.find(p => !(p.images || []).length);
assert(noImg && t.patternHTML(noImg).includes(noImg.name), "pattern fallback");
const withImg = places.landmarks.find(p => (p.images || []).length);
t.state.tab = "landmarks";
assert(t.cardHTML(withImg).includes("<img"), "card img");
assert(t.cardHTML(noImg).includes("pattern"), "card pattern");

// تغطية المناطق الـ13
const regs = new Set(places.landmarks.map(p => p.region));
assert.strictEqual(regs.size, 13, "13 regions landmarks");
assert(places.landmarks.length >= 39 && places.hotels.length >= 26, "minimum counts");
console.log("LOGIC TESTS PASSED:", places.landmarks.length, "landmarks,", places.hotels.length, "hotels");
