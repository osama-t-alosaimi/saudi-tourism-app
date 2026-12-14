/* اختبار DOM كامل: تشغيل التطبيق فعلياً في jsdom على خادم محلي */
const { JSDOM } = require("jsdom");
const assert = require("assert");
(async () => {
  const errors = [];
  const dom = await JSDOM.fromURL("http://localhost:8765/index.html", {
    resources: "usable", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = (u, o) => fetch(new URL(u, "http://localhost:8765/"), o);
      window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener(){} }));
      window.scrollTo = () => {};
      window.addEventListener("error", e => errors.push(String(e.message)));
    }
  });
  const { window } = dom; const doc = window.document;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(3500);
  const cards = () => doc.querySelectorAll("#grid .card").length;
  console.log("landmark cards:", cards());
  assert.strictEqual(cards(), 84, "84 landmark cards");
  assert(doc.querySelector("#countHotels").textContent === "32", "hotel count");
  assert(doc.querySelectorAll(".region-pill").length === 14, "region pills");
  assert(doc.querySelector("#heroPlace").textContent.length > 3, "hero place");

  // اختيار منطقة القصيم
  [...doc.querySelectorAll(".region-pill")].find(b => b.dataset.region === "القصيم").click();
  await wait(300);
  assert.strictEqual(cards(), 11, "Qassim cards " + cards());
  assert(!doc.querySelector("#regionCard").classList.contains("hidden"), "region card visible");
  assert(doc.querySelector("#regionCard").textContent.includes("بريدة"), "region capital");

  // كل المملكة + بحث بمرادف
  [...doc.querySelectorAll(".region-pill")].find(b => b.dataset.region === "").click();
  const input = doc.querySelector("#searchInput");
  input.value = "علا"; input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await wait(500);
  console.log("search علا cards:", cards());
  assert(cards() >= 2, "synonym search");
  doc.querySelector("#searchClear").click(); await wait(300);
  assert.strictEqual(cards(), 84, "after clear");

  // فلتر ساحل
  [...doc.querySelectorAll(".chip")].find(b => b.dataset.cat === "ساحل").click();
  await wait(300);
  console.log("coast cards:", cards());
  assert(cards() >= 3 && cards() < 84, "coast filter");
  [...doc.querySelectorAll(".chip")].find(b => b.dataset.cat === "").click(); await wait(300);

  // خريطة
  doc.querySelector("#viewMap").click(); await wait(300);
  const pins = doc.querySelectorAll(".map-pin").length;
  console.log("map pins:", pins);
  assert.strictEqual(pins, 84, "map pins");
  doc.querySelector("#viewGrid").click(); await wait(200);

  // تفاصيل معلم + مفضلة + تقييم + تعليق
  doc.querySelector("#grid .card").click(); await wait(400);
  assert(!doc.querySelector("#detail").classList.contains("hidden"), "detail open");
  assert(doc.querySelector("#detailSheet").textContent.includes("المصادر"), "sources in detail");
  // v1.2.0: ترتيب صفحة التفاصيل وزر الموقع والمعرض والرجوع
  const sheet = doc.querySelector("#detailSheet");
  const order = [".detail-hero", ".detail-intro", ".detail-actions", ".detail-section", ".sources"]
    .map(sel => sheet.innerHTML.indexOf(sel.replace(".", "")));
  assert(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), "detail order hero>intro>actions>sections>sources " + order);
  assert(sheet.querySelector(".detail-hero-title h2"), "title on hero image");
  const locBtn = sheet.querySelector(".detail-loc-btn");
  assert(locBtn && /google\.com\/maps\/search\/\?api=1&query=-?\d+\.\d+,-?\d+\.\d+/.test(locBtn.getAttribute("href")), "location button coords " + (locBtn && locBtn.getAttribute("href")));
  assert([...sheet.querySelectorAll(".detail-actions a")].some(a => a.getAttribute("href").includes("/maps/dir/")), "directions button");
  const thumbs = sheet.querySelectorAll("[data-thumb]");
  if (thumbs.length > 1) { thumbs[1].click(); await wait(200);
    assert(doc.querySelector(".gal-count").textContent.includes("2 /"), "gallery thumb switch"); }
  assert(doc.querySelector("#detailBack"), "back button present");
  doc.querySelector("#dFav").click(); await wait(200);
  doc.querySelector('[data-rate="5"]').click(); await wait(200);
  doc.querySelector("#commentText").value = "تجربة رائعة";
  doc.querySelector("#commentForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(200);
  assert(doc.querySelector("#commentList").textContent.includes("تجربة رائعة"), "comment saved");
  doc.querySelector("#detailBack").click(); await wait(200);
  assert(doc.querySelector("#detail").classList.contains("hidden"), "back closes detail");

  // فنادق
  doc.querySelector("#tabHotels").click(); await wait(400);
  assert.strictEqual(cards(), 32, "hotel cards");
  assert(doc.querySelector("#grid").textContent.includes("السعر عند التواصل"), "no invented prices");
  doc.querySelector("#grid .card").click(); await wait(400);
  const hsheet = doc.querySelector("#detailSheet");
  assert(hsheet.textContent.includes("المرافق والغرف"), "hotel section");
  assert(hsheet.textContent.includes("السعر عند التواصل"), "hotel price line");
  assert(hsheet.querySelector(".detail-loc-btn"), "hotel location button");
  doc.querySelector("#detailBack").click(); await wait(200);

  // مخطط رحلات
  doc.querySelector("#tabPlan").click(); await wait(200);
  doc.querySelector("#planRegion").value = "القصيم";
  doc.querySelector("#planDays").value = "2";
  doc.querySelector("#planBuild").click(); await wait(300);
  const days = doc.querySelectorAll(".day-block").length;
  console.log("plan days:", days, "| plan text has hotel:", doc.querySelector("#planResult").textContent.includes("إقامة"));
  assert.strictEqual(days, 2, "plan days");
  doc.querySelector("#planSave").click(); await wait(200);
  assert(doc.querySelector("#savedPlans").textContent.includes("القصيم"), "plan saved");

  // وضع ليلي
  doc.querySelector("#themeBtn").click();
  assert(doc.documentElement.dataset.theme === "dark" || doc.documentElement.dataset.theme === "light", "theme toggle");

  // إصلاحا التحقق الحي: نقر مباشر على التبويبات والبحث + لا انزياح أفقي
  const cs = el => window.getComputedStyle(el);
  assert.strictEqual(cs(doc.documentElement).overflowX, "hidden", "html overflow-x hidden");
  assert.strictEqual(cs(doc.body).overflowX, "hidden", "body overflow-x hidden");
  assert.strictEqual(cs(doc.querySelector(".hero-shade")).pointerEvents, "none", "hero shade click-through");
  assert.strictEqual(cs(doc.querySelector(".hero-media")).pointerEvents, "none", "hero media click-through");
  assert(Number(cs(doc.querySelector(".main-tabs")).zIndex) > Number(cs(doc.querySelector(".hero")).zIndex || 0), "tabs above hero");
  doc.querySelector("#tabHotels").click(); await wait(300);
  assert.strictEqual(cards(), 32, "direct hotels tab click");
  input.focus();
  assert.strictEqual(doc.activeElement, input, "search input focusable/clickable");
  input.value = "Riyadh"; input.dispatchEvent(new window.Event("input", { bubbles: true })); await wait(450);
  assert(cards() >= 1, "search while on hotels tab");
  doc.querySelector("#searchClear").click(); await wait(250);
  doc.querySelector("#tabLandmarks").click(); await wait(300);
  assert.strictEqual(cards(), 84, "direct landmarks tab click back");
  assert(doc.documentElement.scrollWidth <= Math.max(doc.documentElement.clientWidth, 1) || cs(doc.body).overflowX === "hidden", "no horizontal shift");

  // v1.3.0: تبديل اللغات والاتجاه والبحث متعدد اللغات
  doc.querySelector("#tabLandmarks").click(); await wait(300);
  doc.querySelector("#langBtn").click(); await wait(200);
  assert(!doc.querySelector("#langMenu").classList.contains("hidden"), "lang menu open");
  assert.strictEqual(doc.querySelectorAll(".lang-item").length, 6, "six languages in menu");
  doc.querySelector('[data-lang="en"]').click(); await wait(400);
  assert.strictEqual(doc.documentElement.dir, "ltr", "EN dir ltr");
  assert.strictEqual(doc.documentElement.lang, "en", "EN lang attr");
  assert(doc.querySelector("#tabLandmarks").textContent.includes("Landmarks"), "EN tab");
  assert(doc.querySelector("#grid .card h3").textContent.match(/[A-Za-z]/), "EN card name " + doc.querySelector("#grid .card h3").textContent);
  assert.strictEqual(JSON.parse(window.localStorage.getItem("saudiTourism.lang")), "en", "lang saved");
  for (const q of ["AlUla", "Hegra", "Riyadh", "beach", "plage", "playa", "العلا"]) {
    input.value = q; input.dispatchEvent(new window.Event("input", { bubbles: true }));
    await wait(450);
    console.log("multilingual search", q, "cards:", cards());
    assert(cards() >= 1, "search " + q);
    doc.querySelector("#searchClear").click(); await wait(250);
  }
  doc.querySelector("#grid .card").click(); await wait(400);
  const enSheet = doc.querySelector("#detailSheet");
  assert(enSheet.textContent.includes("Location"), "EN detail location button");
  assert(enSheet.textContent.includes("Sources & photo credits"), "EN detail sources");
  assert(enSheet.textContent.includes("Detailed history is currently available in Arabic"), "EN long-content note");
  doc.querySelector("#detailBack").click(); await wait(200);
  for (const [code, dir] of [["fr","ltr"],["es","ltr"],["ur","rtl"],["zh","ltr"]]) {
    doc.querySelector("#langBtn").click(); await wait(150);
    doc.querySelector(`[data-lang="${code}"]`).click(); await wait(350);
    assert.strictEqual(doc.documentElement.dir, dir, code + " dir");
    assert.strictEqual(doc.documentElement.lang, code, code + " lang attr");
    assert(doc.querySelector("#tabHotels").textContent.trim().length > 1, code + " hotels tab");
    assert.strictEqual(cards(), 84, code + " cards still render");
    console.log("language", code, "tab:", doc.querySelector("#tabLandmarks").textContent.replace(/\s+/g," ").trim());
  }
  doc.querySelector("#langBtn").click(); await wait(150);
  doc.querySelector('[data-lang="ar"]').click(); await wait(350);
  assert.strictEqual(doc.documentElement.dir, "rtl", "back to Arabic rtl");
  assert(doc.querySelector("#tabLandmarks").textContent.includes("المعالم"), "Arabic tab restored");

  // لوحة الإدارة
  const admin = await JSDOM.fromURL("http://localhost:8765/admin.html", {
    resources: "usable", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w){ w.fetch = (u,o) => fetch(new URL(u, "http://localhost:8765/"), o); w.matchMedia = w.matchMedia || (() => ({ matches:false })); }
  });
  await wait(3000);
  const adoc = admin.window.document;
  console.log("admin tiles:", adoc.querySelector("#statTiles").textContent.replace(/\s+/g, " ").slice(0, 120));
  assert(adoc.querySelectorAll("#landmarkList .list-row").length === 84, "admin landmarks list");
  assert(adoc.querySelectorAll("#hotelList .list-row").length === 32, "admin hotels list");
  assert(adoc.querySelector('#landmarkForm [name="name"]'), "admin form");

  console.log("JS errors captured:", errors.length ? errors : "none");
  console.log("DOM TESTS PASSED");
  window.close(); admin.window.close();
  process.exit(0);
})().catch(e => { console.error("DOM TEST FAILED:", e.message); process.exit(1); });
