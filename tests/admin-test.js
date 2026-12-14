/* اختبار لوحة الإدارة: بيانات، إضافة/تعديل/حذف، تصدير/استيراد، رجوع خطوة */
const { JSDOM } = require("jsdom");
const assert = require("assert");
(async () => {
  const errors = [];
  let exported = null;
  const dom = await JSDOM.fromURL("http://localhost:8766/admin.html", {
    resources: "usable", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = (u, o) => fetch(new URL(u, "http://localhost:8766/"), o);
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.confirm = () => true;
      window.AdminBridge = { saveJson: (name, text) => { exported = { name, text }; } };
      window.addEventListener("error", e => errors.push(String(e.message)));
    }
  });
  const { window } = dom; const doc = window.document;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(2500);

  // البيانات المضمّنة حُمّلت والقوائم ممتلئة
  const tiles = doc.querySelector("#statTiles").textContent;
  assert(tiles.includes("84"), "84 landmarks tile: " + tiles);
  assert(tiles.includes("32"), "32 hotels tile");
  assert(doc.querySelectorAll("#landmarkList .list-row").length >= 80, "landmark rows");
  assert(doc.querySelectorAll("#hotelList .list-row").length >= 30, "hotel rows");
  // داخل التطبيق تختفي أزرار الويب
  assert(!doc.querySelector("#installAdmin"), "install button hidden in app");
  assert(!doc.querySelector("#openVisitor"), "visitor link hidden in app");

  // إضافة معلم
  const lf = doc.querySelector("#landmarkForm");
  lf.querySelector('[name="name"]').value = "معلم اختبار";
  lf.querySelector('[name="city"]').value = "الرياض";
  lf.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(300);
  assert(doc.querySelector("#landmarkList").textContent.includes("معلم اختبار"), "landmark added");
  assert(doc.querySelector("#statTiles").textContent.includes("85"), "count 85 after add");

  // تعديله عبر زر تعديل ثم الحفظ
  const editBtn = [...doc.querySelectorAll("[data-edit]")]
    .find(b => b.closest(".list-row").textContent.includes("معلم اختبار"));
  editBtn.click(); await wait(200);
  assert.strictEqual(lf.querySelector('[name="name"]').value, "معلم اختبار", "edit fills form");
  lf.querySelector('[name="name"]').value = "معلم اختبار معدّل";
  lf.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(300);
  assert(doc.querySelector("#landmarkList").textContent.includes("معلم اختبار معدّل"), "landmark edited");

  // إضافة فندق
  const hf = doc.querySelector("#hotelForm");
  hf.querySelector('[name="name"]').value = "فندق اختبار";
  hf.querySelector('[name="city"]').value = "جدة";
  hf.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(300);
  assert(doc.querySelector("#hotelList").textContent.includes("فندق اختبار"), "hotel added");

  // حذف المعلم الاختباري
  const delBtn = [...doc.querySelectorAll("[data-del]")]
    .find(b => b.closest(".list-row").textContent.includes("معلم اختبار معدّل"));
  delBtn.click(); await wait(300);
  assert(!doc.querySelector("#landmarkList").textContent.includes("معلم اختبار"), "landmark deleted");

  // تصدير عبر جسر التطبيق
  doc.querySelector("#exportBtn").click(); await wait(200);
  assert(exported && exported.name === "places.json", "export via bridge");
  const parsed = JSON.parse(exported.text);
  assert.strictEqual(parsed.landmarks.length, 84, "export landmarks count");
  assert.strictEqual(parsed.hotels.length, 33, "export hotels count incl. test hotel");

  // استيراد ملف صالح
  const importInput = doc.querySelector("#importFile");
  const file = new window.File([exported.text], "places.json", { type: "application/json" });
  Object.defineProperty(importInput, "files", { value: [file], configurable: true });
  importInput.dispatchEvent(new window.Event("change", { bubbles: true }));
  await wait(500);
  assert(doc.querySelector("#hotelList").textContent.includes("فندق اختبار"), "import applied");

  // زر الرجوع: فتح قسم ثم رجوع يغلقه، ثم رجوع أخير يسمح بالخروج
  const sections = doc.querySelectorAll("details");
  sections[3].open = true;
  sections[3].dispatchEvent(new window.Event("toggle"));
  await wait(100);
  assert.strictEqual(window.__adminBack(), true, "back closes section");
  assert.strictEqual(sections[3].open, false, "section closed by back");

  assert.deepStrictEqual(errors, [], "no JS errors: " + errors.join(" | "));
  console.log("admin-test: PASS (data, add/edit/delete, export bridge, import, back)");
  window.close();
})().catch(e => { console.error("admin-test FAIL:", e.message); process.exit(1); });
