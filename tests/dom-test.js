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
  assert.strictEqual(cards(), 52, "52 landmark cards");
  assert(doc.querySelector("#countHotels").textContent === "32", "hotel count");
  assert(doc.querySelectorAll(".region-pill").length === 14, "region pills");
  assert(doc.querySelector("#heroPlace").textContent.length > 3, "hero place");

  // اختيار منطقة القصيم
  [...doc.querySelectorAll(".region-pill")].find(b => b.dataset.region === "القصيم").click();
  await wait(300);
  assert.strictEqual(cards(), 5, "Qassim cards " + cards());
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
  assert.strictEqual(cards(), 52, "after clear");

  // فلتر ساحل
  [...doc.querySelectorAll(".chip")].find(b => b.dataset.cat === "ساحل").click();
  await wait(300);
  console.log("coast cards:", cards());
  assert(cards() >= 3 && cards() < 52, "coast filter");
  [...doc.querySelectorAll(".chip")].find(b => b.dataset.cat === "").click(); await wait(300);

  // خريطة
  doc.querySelector("#viewMap").click(); await wait(300);
  const pins = doc.querySelectorAll(".map-pin").length;
  console.log("map pins:", pins);
  assert.strictEqual(pins, 52, "map pins");
  doc.querySelector("#viewGrid").click(); await wait(200);

  // تفاصيل معلم + مفضلة + تقييم + تعليق
  doc.querySelector("#grid .card").click(); await wait(400);
  assert(!doc.querySelector("#detail").classList.contains("hidden"), "detail open");
  assert(doc.querySelector("#detailSheet").textContent.includes("المصادر"), "sources in detail");
  doc.querySelector("#dFav").click(); await wait(200);
  doc.querySelector('[data-rate="5"]').click(); await wait(200);
  doc.querySelector("#commentText").value = "تجربة رائعة";
  doc.querySelector("#commentForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(200);
  assert(doc.querySelector("#commentList").textContent.includes("تجربة رائعة"), "comment saved");
  doc.querySelector("#detailClose").click(); await wait(200);

  // فنادق
  doc.querySelector("#tabHotels").click(); await wait(400);
  assert.strictEqual(cards(), 32, "hotel cards");
  assert(doc.querySelector("#grid").textContent.includes("السعر عند التواصل"), "no invented prices");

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

  // لوحة الإدارة
  const admin = await JSDOM.fromURL("http://localhost:8765/admin.html", {
    resources: "usable", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w){ w.fetch = (u,o) => fetch(new URL(u, "http://localhost:8765/"), o); w.matchMedia = w.matchMedia || (() => ({ matches:false })); }
  });
  await wait(3000);
  const adoc = admin.window.document;
  console.log("admin tiles:", adoc.querySelector("#statTiles").textContent.replace(/\s+/g, " ").slice(0, 120));
  assert(adoc.querySelectorAll("#landmarkList .list-row").length === 52, "admin landmarks list");
  assert(adoc.querySelectorAll("#hotelList .list-row").length === 32, "admin hotels list");
  assert(adoc.querySelector('#landmarkForm [name="name"]'), "admin form");

  console.log("JS errors captured:", errors.length ? errors : "none");
  console.log("DOM TESTS PASSED");
  window.close(); admin.window.close();
  process.exit(0);
})().catch(e => { console.error("DOM TEST FAILED:", e.message); process.exit(1); });
