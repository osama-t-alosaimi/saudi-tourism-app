/* اختبار زر الرجوع: كل طبقة ترجع خطوة، والخروج فقط من الرئيسية */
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
  const depth = () => window.RahhalLayers.depth();
  const top = () => window.RahhalLayers.top();
  const detailOpen = () => !doc.querySelector("#detail").classList.contains("hidden");
  const authOpen = () => { const o = doc.querySelector("#authOverlay"); return !!o && !o.classList.contains("hidden"); };

  assert.strictEqual(depth(), 0, "home: no layers");
  assert.strictEqual(window.__rahhalBack(), false, "home back: exit allowed");

  // فتح معلم ثم رجوع الهاتف
  doc.querySelector("#grid .card").click(); await wait(400);
  assert(detailOpen(), "detail open");
  assert.strictEqual(top(), "detail"); assert.strictEqual(depth(), 1);
  assert.strictEqual(window.__rahhalBack(), true, "detail back handled"); await wait(400);
  assert(!detailOpen(), "detail closed by back");
  assert.strictEqual(depth(), 0, "back to home layer");

  // معلم داخل معلم (أقرب مكان) ثم رجوعان
  doc.querySelector("#grid .card").click(); await wait(400);
  const inner = doc.querySelector("#detail [data-open]");
  if (inner) {
    inner.click(); await wait(400);
    assert.strictEqual(depth(), 2, "nested detail depth");
    window.__rahhalBack(); await wait(400);
    assert(detailOpen(), "nested back returns to previous detail");
    assert.strictEqual(depth(), 1);
    window.__rahhalBack(); await wait(400);
    assert(!detailOpen(), "second back closes detail");
  } else {
    window.__rahhalBack(); await wait(400);
  }
  assert.strictEqual(depth(), 0);

  // فتح الدخول ثم رجوع
  doc.querySelector("#accountBtn").click(); await wait(400);
  assert(authOpen(), "auth open");
  assert.strictEqual(top(), "auth");
  assert.strictEqual(window.__rahhalBack(), true); await wait(400);
  assert(!authOpen(), "auth closed by back");
  assert.strictEqual(depth(), 0);

  // قائمة اللغة ثم رجوع
  doc.querySelector("#langBtn").click(); await wait(300);
  assert(!doc.querySelector("#langMenu").classList.contains("hidden"), "lang open");
  window.__rahhalBack(); await wait(400);
  assert(doc.querySelector("#langMenu").classList.contains("hidden"), "lang closed by back");

  // تبويب المخطط ثم رجوع للمعالم
  doc.querySelector("#tabPlan").click(); await wait(300);
  assert(!doc.querySelector("#planSection").classList.contains("hidden"), "plan open");
  window.__rahhalBack(); await wait(400);
  assert(doc.querySelector("#planSection").classList.contains("hidden"), "plan back to landmarks");

  // خريطة ثم رجوع للشبكة
  doc.querySelector("#viewMap").click(); await wait(300);
  assert(!doc.querySelector("#mapWrap").classList.contains("hidden"), "map open");
  window.__rahhalBack(); await wait(400);
  assert(doc.querySelector("#mapWrap").classList.contains("hidden"), "map back to grid");

  assert.strictEqual(depth(), 0, "home again: no layers");
  assert.strictEqual(window.__rahhalBack(), false, "home back: exit allowed again");
  assert.deepStrictEqual(errors, [], "no JS errors: " + errors.join("; "));
  console.log("back-test OK: detail/auth/lang/plan/map back-step, home exit");
  window.close();
})().catch(e => { console.error(e); process.exit(1); });
