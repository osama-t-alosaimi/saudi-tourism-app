/* اختبار منطق تسجيل الدخول (js/auth.js) دون مشروع Supabase حقيقي:
   - دون إعداد: غير مفعّل، ولا أي طلب شبكة، ولا ادعاء نجاح.
   - بإعداد وهمي + fetch محاكى: إرسال رمز، تأكيد، حفظ جلسة، تجديد، خروج، رابط دخول.
   ملاحظة صادقة: هذا لا يرسل رمزاً ولا يختبر دخولاً حياً؛ الاختبار الحي بعد النشر. */
const fs = require("fs"), vm = require("vm"), assert = require("assert");
const read = f => fs.readFileSync(__dirname + "/../" + f, "utf8");

const calls = [];
let fetchImpl = async () => { throw new Error("fetch must not be called"); };
const storage = {};
const sandbox = {
  console, URLSearchParams,
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  localStorage: {
    getItem: k => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: k => { delete storage[k]; }
  },
  location: { origin: "https://osama-t-alosaimi.github.io", pathname: "/saudi-tourism-app/", hash: "" },
  history: { replaceState() {} },
  fetch: (u, o) => { calls.push({ u, o }); return fetchImpl(u, o); }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(read("js/i18n.js") + "\n" + read("js/config.js") + "\n" +
  "var t=(k,v)=>{let s=STRINGS.ar[k]??k; if(v) for(const x in v) s=s.split('{'+x+'}').join(v[x]); return s;};\n" +
  read("js/auth.js") + "\n;globalThis.__x={STRINGS,LANGS};", sandbox);

const auth = sandbox.RahhalAuth;
const { STRINGS, LANGS } = sandbox.__x;
const jsonRes = (data, ok = true, status = 200) => ({ ok, status, json: async () => data });

(async () => {
  /* مفاتيح الدخول موجودة بست لغات */
  const keys = Object.keys(STRINGS.ar).filter(k => k.startsWith("auth"));
  assert(keys.length >= 25, "auth keys ar: " + keys.length);
  for (const l of LANGS) for (const k of keys)
    assert(STRINGS[l.code][k], `missing ${k} in ${l.code}`);
  console.log("auth i18n keys:", keys.length, "x", LANGS.length, "langs OK");

  /* الإعداد الحقيقي مفعّل في v1.5.3 (مشروع rahhal-saudi، مفتاح publishable) */
  assert.strictEqual(auth.isConfigured(), true, "rahhal-saudi config present");
  assert(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(sandbox.RAHHAL_CONFIG.SUPABASE_URL));
  assert(sandbox.RAHHAL_CONFIG.SUPABASE_ANON_KEY.startsWith("sb_publishable_"), "publishable key only");
  console.log("configured: rahhal-saudi publishable config OK");

  /* دون إعداد: صادق ولا شبكة */
  sandbox.RAHHAL_CONFIG.SUPABASE_URL = ""; sandbox.RAHHAL_CONFIG.SUPABASE_ANON_KEY = "";
  assert.strictEqual(auth.isConfigured(), false, "empty config = not configured");
  await assert.rejects(() => auth.sendOtp("a@b.com"), /not-configured/);
  await assert.rejects(() => auth.verifyOtp("a@b.com", "123456"), /not-configured/);
  assert.strictEqual(calls.length, 0, "no network without config");
  assert.strictEqual(auth.user(), null);
  console.log("unconfigured: no network, no fake success OK");

  /* تحقق البريد واسم العرض وتحليل رابط الدخول */
  assert(auth.validEmail("osama.t.alosaimi@gmail.com") && !auth.validEmail("nope") && !auth.validEmail("a@b"));
  assert.strictEqual(auth.displayName({ email: "osama@x.com", user_metadata: { full_name: "أسامة" } }), "أسامة");
  assert.strictEqual(auth.displayName({ email: "osama@x.com", user_metadata: {} }), "osama");
  assert.strictEqual(auth.parseHashSession("#/place/العلا"), null, "place hash untouched");
  const parsed = auth.parseHashSession("#access_token=AT&refresh_token=RT&expires_in=3600&type=magiclink");
  assert.strictEqual(parsed.access_token, "AT"); assert.strictEqual(parsed.refresh_token, "RT");
  console.log("email/displayName/hash parsing OK");

  /* إعداد وهمي + fetch محاكى */
  sandbox.RAHHAL_CONFIG.SUPABASE_URL = "https://rahhaltest.supabase.co";
  sandbox.RAHHAL_CONFIG.SUPABASE_ANON_KEY = "anon-test-key-0123456789abcdef";
  assert.strictEqual(auth.isConfigured(), true);

  fetchImpl = async () => jsonRes({});
  await auth.sendOtp(" Osama@Example.com ", "أسامة");
  let c = calls[calls.length - 1];
  assert(c.u.startsWith("https://rahhaltest.supabase.co/auth/v1/otp?redirect_to="), c.u);
  assert(decodeURIComponent(c.u).includes("https://osama-t-alosaimi.github.io/saudi-tourism-app/"), "redirect_to current page");
  let body = JSON.parse(c.o.body);
  assert.strictEqual(body.email, "osama@example.com");
  assert.strictEqual(body.create_user, true);
  assert.strictEqual(body.data.full_name, "أسامة");
  assert.strictEqual(c.o.headers.apikey, sandbox.RAHHAL_CONFIG.SUPABASE_ANON_KEY);
  await assert.rejects(() => auth.sendOtp("bad"), /invalid-email/);
  console.log("sendOtp request shape OK");

  await assert.rejects(() => auth.verifyOtp("osama@example.com", "12"), /invalid-code/);
  fetchImpl = async () => jsonRes({
    access_token: "AT1", refresh_token: "RT1", expires_in: 3600,
    user: { id: "u1", email: "osama@example.com", user_metadata: { full_name: "أسامة" } }
  });
  const s = await auth.verifyOtp("osama@example.com", "123 456");
  c = calls[calls.length - 1];
  assert(c.u.endsWith("/auth/v1/verify"), c.u);
  body = JSON.parse(c.o.body);
  assert.deepStrictEqual(body, { type: "email", email: "osama@example.com", token: "123456" });
  assert.strictEqual(auth.user().email, "osama@example.com");
  assert.strictEqual(auth.accessToken(), "AT1");
  assert(JSON.parse(storage["saudiTourism.authSession"]).refresh_token === "RT1", "session persisted");
  assert(s.expires_at > Date.now(), "expiry set");
  console.log("verifyOtp + session persistence OK");

  /* خطأ من الخادم يظهر ولا ينشئ جلسة وهمية */
  fetchImpl = async () => jsonRes({ msg: "Token has expired or is invalid" }, false, 403);
  await assert.rejects(() => auth.verifyOtp("osama@example.com", "000000"), /expired or is invalid/);
  assert.strictEqual(auth.accessToken(), "AT1", "previous session intact after failed verify");

  /* تجديد الجلسة */
  fetchImpl = async () => jsonRes({ access_token: "AT2", refresh_token: "RT2", expires_in: 3600, user: s.user });
  await auth.refreshSession();
  c = calls[calls.length - 1];
  assert(c.u.endsWith("/auth/v1/token?grant_type=refresh_token"), c.u);
  assert.strictEqual(JSON.parse(c.o.body).refresh_token, "RT1");
  assert.strictEqual(auth.accessToken(), "AT2");
  console.log("refresh OK");

  /* الخروج: حذف محلي + طلب logout بالرمز */
  fetchImpl = async () => jsonRes({});
  await auth.signOut();
  c = calls[calls.length - 1];
  assert(c.u.endsWith("/auth/v1/logout"), c.u);
  assert.strictEqual(c.o.headers.Authorization, "Bearer AT2");
  assert.strictEqual(auth.user(), null);
  assert(!("saudiTourism.authSession" in storage), "session cleared");
  console.log("signOut OK");

  console.log("AUTH TESTS PASSED");
})().catch(e => { console.error(e); process.exit(1); });
