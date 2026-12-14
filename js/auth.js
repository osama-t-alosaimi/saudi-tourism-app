"use strict";
/* رحّال السعودية — تسجيل دخول اختياري حقيقي عبر Supabase Auth (REST مباشر، دون مكتبات).
   التصفح حر دائماً؛ الدخول لا يحجب أي محتوى. يُفعَّل فقط عند ملء js/config.js
   بقيم مشروع rahhal-saudi المستقل، وقبلها تظهر رسالة صادقة «يُفعّل قريباً».
   الطريقة: رمز/رابط عبر البريد (OTP / Magic Link) دون كلمة مرور.
   الجلسة تُحفظ محلياً وتُجدَّد تلقائياً قبل انتهائها. */
(function () {
  const cfg = () => (typeof window !== "undefined" && window.RAHHAL_CONFIG) || {};
  const baseUrl = () => String(cfg().SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = () => String(cfg().SUPABASE_ANON_KEY || "").trim();
  const isConfigured = () => /^https:\/\/.+\.supabase\.co$/.test(baseUrl()) && anonKey().length > 20;
  const SESSION_KEY = "saudiTourism.authSession";
  const tr = (key, vars) => (typeof t === "function" ? t(key, vars) : key);
  const escA = s => String(s ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || "").trim());

  let session = null;          /* {access_token, refresh_token, expires_at, user} */
  let refreshTimer = null;
  let pendingEmail = "";
  let resendUntil = 0;
  let resendTimer = null;
  const listeners = [];

  function loadSession() {
    try { const raw = localStorage.getItem(SESSION_KEY); session = raw ? JSON.parse(raw) : null; }
    catch { session = null; }
    if (session && (!session.access_token || !session.refresh_token)) session = null;
    return session;
  }
  function saveSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
    scheduleRefresh();
    listeners.forEach(fn => { try { fn(session); } catch {} });
    paintAccountBtn();
  }
  function normalizeSession(data) {
    if (!data || !data.access_token) return null;
    const expiresAt = data.expires_at
      ? Number(data.expires_at) * 1000
      : Date.now() + Number(data.expires_in || 3600) * 1000;
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || (session && session.refresh_token) || "",
      expires_at: expiresAt,
      user: data.user || (session && session.user) || null
    };
  }
  const displayName = user => {
    if (!user) return "";
    const meta = user.user_metadata || {};
    return meta.full_name || meta.name || String(user.email || "").split("@")[0] || "";
  };
  const currentUser = () => (session && session.user) || null;

  async function api(path, opts = {}) {
    const headers = Object.assign(
      { "apikey": anonKey(), "Content-Type": "application/json" },
      opts.headers || {}
    );
    const res = await fetch(baseUrl() + "/auth/v1" + path, {
      method: opts.method || "POST",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || ("HTTP " + res.status);
      const err = new Error(msg); err.status = res.status; throw err;
    }
    return data;
  }

  const redirectTo = () =>
    String(cfg().AUTH_REDIRECT_URL || "").trim() ||
    (typeof location !== "undefined" ? location.origin + location.pathname : "");

  /* إرسال رمز/رابط الدخول إلى البريد. الاسم اختياري ويُحفظ في user_metadata عند أول دخول. */
  async function sendOtp(email, name) {
    if (!isConfigured()) throw new Error("not-configured");
    email = String(email || "").trim().toLowerCase();
    if (!validEmail(email)) throw new Error("invalid-email");
    const body = { email, create_user: true };
    if (name && String(name).trim()) body.data = { full_name: String(name).trim() };
    await api("/otp?redirect_to=" + encodeURIComponent(redirectTo()), { body });
    pendingEmail = email;
    resendUntil = Date.now() + 60000;
    return email;
  }

  /* تأكيد الرمز المكوّن من 6 أرقام الواصل بالبريد. */
  async function verifyOtp(email, token) {
    if (!isConfigured()) throw new Error("not-configured");
    token = String(token || "").replace(/\D/g, "");
    if (token.length < 6) throw new Error("invalid-code");
    const data = await api("/verify", {
      body: { type: "email", email: String(email || pendingEmail).trim().toLowerCase(), token }
    });
    const s = normalizeSession(data);
    if (!s) throw new Error("no-session");
    saveSession(s);
    return s;
  }

  async function refreshSession() {
    if (!isConfigured() || !session || !session.refresh_token) return null;
    const data = await api("/token?grant_type=refresh_token", { body: { refresh_token: session.refresh_token } });
    const s = normalizeSession(data);
    if (!s) throw new Error("no-session");
    saveSession(s);
    return s;
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    if (!session || !isConfigured()) return;
    const delay = Math.max(5000, session.expires_at - Date.now() - 60000);
    refreshTimer = setTimeout(() => {
      refreshSession().catch(() => { saveSession(null); notify(tr("authExpired")); });
    }, Math.min(delay, 2147483647));
  }

  async function signOut() {
    const token = session && session.access_token;
    saveSession(null);
    if (isConfigured() && token) {
      try {
        await api("/logout", { headers: { "Authorization": "Bearer " + token } });
      } catch { /* الجلسة المحلية حُذفت على أي حال */ }
    }
  }

  /* عودة رابط الدخول (Magic Link): الرموز تأتي في جزء # من الرابط.
     لا نمسّ روابط الأماكن الداخلية (#/place/...) إطلاقاً. */
  function parseHashSession(hash) {
    const h = String(hash || "");
    if (!h.includes("access_token=")) return null;
    const p = new URLSearchParams(h.replace(/^#/, ""));
    if (!p.get("access_token")) return null;
    return {
      access_token: p.get("access_token"),
      refresh_token: p.get("refresh_token") || "",
      expires_in: Number(p.get("expires_in") || 3600),
      type: p.get("type") || ""
    };
  }
  async function consumeHashSession() {
    if (typeof location === "undefined") return false;
    const parsed = parseHashSession(location.hash);
    if (!parsed) return false;
    history.replaceState(null, "", location.pathname + location.search);
    if (!isConfigured()) return false;
    saveSession(normalizeSession(parsed));
    try {
      const user = await api("/user", {
        method: "GET",
        headers: { "Authorization": "Bearer " + parsed.access_token }
      });
      if (user && session) { session.user = user; saveSession(session); }
    } catch {}
    notify(tr("authWelcome", { name: displayName(currentUser()) }));
    return true;
  }

  function notify(msg) { if (typeof toast === "function") toast(msg); }

  /* ---------- الواجهة ---------- */
  const USER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5"/></svg>';
  let overlay = null;
  let view = "email"; /* email | code | account */

  function paintAccountBtn() {
    if (typeof document === "undefined") return;
    const btn = document.getElementById("accountBtn");
    if (!btn) return;
    const user = currentUser();
    const label = btn.querySelector(".account-label");
    if (label) label.textContent = user ? displayName(user) : tr("authSignIn");
    btn.classList.toggle("signed-in", !!user);
    btn.setAttribute("aria-label", user ? tr("authAccount") + ": " + displayName(user) : tr("authSignIn"));
    btn.title = user ? displayName(user) : tr("authSignIn");
  }

  function sheetHTML() {
    const user = currentUser();
    const head = `<div class="auth-head"><span class="auth-ic" aria-hidden="true">${USER_ICON}</span>
      <h2>${escA(user ? tr("authAccount") : tr("authTitle"))}</h2>
      <button class="auth-close" id="authClose" type="button" aria-label="${escA(tr("close"))}">×</button></div>`;
    if (user) {
      const name = displayName(user);
      return head + `<div class="auth-account">
        <span class="auth-avatar" aria-hidden="true">${escA((name || "?").trim().charAt(0).toUpperCase())}</span>
        <div class="auth-who"><strong>${escA(name)}</strong><span dir="ltr">${escA(user.email || "")}</span></div></div>
        <p class="auth-note">${escA(tr("authSignedInNote"))}</p>
        <button class="btn ghost auth-wide" id="authSignOut" type="button">${escA(tr("authSignOut"))}</button>`;
    }
    if (!isConfigured()) {
      return head + `<p class="auth-soon">${escA(tr("authComingSoon"))}</p>
        <p class="auth-note">${escA(tr("authComingSoonText"))}</p>
        <button class="btn gold auth-wide" id="authClose2" type="button">${escA(tr("close"))}</button>`;
    }
    if (view === "code") {
      return head + `<p class="auth-note">${escA(tr("authCodeSent", { email: pendingEmail }))}</p>
        <label class="auth-field"><span>${escA(tr("authCode"))}</span>
          <input id="authCode" type="text" inputmode="numeric" autocomplete="one-time-code"
            maxlength="8" placeholder="${escA(tr("authCodePh"))}" dir="ltr"></label>
        <p class="auth-error hidden" id="authError" role="alert"></p>
        <button class="btn gold auth-wide" id="authVerify" type="button">${escA(tr("authVerify"))}</button>
        <div class="auth-links">
          <button class="auth-link" id="authResend" type="button">${escA(tr("authResend"))}</button>
          <button class="auth-link" id="authChangeEmail" type="button">${escA(tr("authChangeEmail"))}</button>
        </div>
        <p class="auth-note">${escA(tr("authOrLink"))}</p>`;
    }
    return head + `<p class="auth-note">${escA(tr("authIntro"))}</p>
      <label class="auth-field"><span>${escA(tr("authName"))}</span>
        <input id="authName" type="text" autocomplete="name" maxlength="60" placeholder="${escA(tr("authNamePh"))}"></label>
      <label class="auth-field"><span>${escA(tr("authEmail"))}</span>
        <input id="authEmail" type="email" autocomplete="email" inputmode="email" placeholder="${escA(tr("authEmailPh"))}" dir="ltr"></label>
      <p class="auth-error hidden" id="authError" role="alert"></p>
      <button class="btn gold auth-wide" id="authSend" type="button">${escA(tr("authSendCode"))}</button>
      <p class="auth-note auth-privacy">${escA(tr("authPrivacyNote"))}</p>`;
  }

  function renderSheet() {
    if (!overlay) return;
    overlay.querySelector(".auth-sheet").innerHTML = sheetHTML();
    wireSheet();
  }
  function showError(msg) {
    const el = overlay && overlay.querySelector("#authError");
    if (el) { el.textContent = msg; el.classList.remove("hidden"); }
  }
  function setBusy(id, busy, busyKey, idleKey) {
    const b = overlay && overlay.querySelector("#" + id);
    if (b) { b.disabled = busy; b.textContent = tr(busy ? busyKey : idleKey); }
  }
  function paintResend() {
    const b = overlay && overlay.querySelector("#authResend");
    if (!b) return;
    const left = Math.ceil((resendUntil - Date.now()) / 1000);
    b.disabled = left > 0;
    b.textContent = left > 0 ? tr("authResendIn", { s: left }) : tr("authResend");
  }

  function wireSheet() {
    const q = s => overlay.querySelector(s);
    const close = () => closeAuth();
    if (q("#authClose")) q("#authClose").onclick = close;
    if (q("#authClose2")) q("#authClose2").onclick = close;
    if (q("#authSignOut")) q("#authSignOut").onclick = async () => {
      setBusy("authSignOut", true, "authSigningOut", "authSignOut");
      await signOut();
      view = "email"; renderSheet(); notify(tr("authSignedOut"));
    };
    if (q("#authSend")) {
      const submit = async () => {
        const email = q("#authEmail").value;
        if (!validEmail(email)) { showError(tr("authInvalidEmail")); return; }
        setBusy("authSend", true, "authSending", "authSendCode");
        try {
          await sendOtp(email, q("#authName").value);
          view = "code"; renderSheet(); paintResend();
          clearInterval(resendTimer);
          resendTimer = setInterval(paintResend, 1000);
          const code = q("#authCode"); if (code) code.focus();
        } catch (e) {
          setBusy("authSend", false, "authSending", "authSendCode");
          showError(tr("authError") + (e && e.message && e.message !== "invalid-email" ? " (" + e.message + ")" : ""));
        }
      };
      q("#authSend").onclick = submit;
      q("#authEmail").addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
    }
    if (q("#authVerify")) {
      const submit = async () => {
        setBusy("authVerify", true, "authVerifying", "authVerify");
        try {
          await verifyOtp(pendingEmail, q("#authCode").value);
          view = "account"; renderSheet();
          notify(tr("authWelcome", { name: displayName(currentUser()) }));
        } catch (e) {
          setBusy("authVerify", false, "authVerifying", "authVerify");
          showError(e && e.message === "invalid-code" ? tr("authInvalidCode") : tr("authError"));
        }
      };
      q("#authVerify").onclick = submit;
      q("#authCode").addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
      paintResend();
    }
    if (q("#authResend")) q("#authResend").onclick = async () => {
      try { await sendOtp(pendingEmail); paintResend(); notify(tr("authCodeSent", { email: pendingEmail })); }
      catch { showError(tr("authError")); }
    };
    if (q("#authChangeEmail")) q("#authChangeEmail").onclick = () => { view = "email"; renderSheet(); };
  }

  function openAuth() {
    if (!overlay) buildOverlay();
    if (!overlay.classList.contains("hidden")) return;
    view = currentUser() ? "account" : (view === "code" && pendingEmail ? "code" : "email");
    renderSheet();
    overlay.classList.remove("hidden");
    document.body.classList.add("auth-open");
    /* طبقة رجوع: زر الهاتف يغلق الدخول ويرجع خطوة لا يخرج من التطبيق */
    if (typeof window !== "undefined" && window.RahhalLayers) window.RahhalLayers.push("auth", hideAuth);
    const first = overlay.querySelector("input") || overlay.querySelector("button");
    if (first) first.focus();
  }
  function hideAuth() {
    if (!overlay) return;
    overlay.classList.add("hidden");
    document.body.classList.remove("auth-open");
    clearInterval(resendTimer);
  }
  function closeAuth() {
    if (!overlay || overlay.classList.contains("hidden")) return;
    if (typeof window !== "undefined" && window.RahhalLayers && window.RahhalLayers.requestClose("auth")) return;
    hideAuth();
  }
  function buildOverlay() {
    overlay = document.createElement("div");
    overlay.className = "auth-overlay hidden";
    overlay.id = "authOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = '<div class="auth-sheet"></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener("click", e => { if (e.target === overlay) closeAuth(); });
  }

  async function initAuth() {
    loadSession();
    const btn = document.getElementById("accountBtn");
    if (btn) {
      const ic = btn.querySelector(".account-ic");
      if (ic) ic.innerHTML = USER_ICON;
      btn.onclick = openAuth;
    }
    paintAccountBtn();
    /* إعادة رسم نصوص الدخول عند تغيير لغة الواجهة */
    if (typeof MutationObserver === "function") {
      new MutationObserver(() => {
        paintAccountBtn();
        if (overlay && !overlay.classList.contains("hidden")) renderSheet();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
    if (!isConfigured()) return; /* دون إعداد: لا شبكة ولا ادعاء، والتصفح لا يتأثر */
    await consumeHashSession();
    if (session && session.expires_at - Date.now() < 60000) {
      try { await refreshSession(); }
      catch { saveSession(null); }
    } else {
      scheduleRefresh();
    }
    paintAccountBtn();
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAuth);
    else initAuth();
  }

  /* واجهة عامة صغيرة لبقية التطبيق والاختبارات */
  const apiPublic = {
    isConfigured, validEmail, displayName, parseHashSession,
    sendOtp, verifyOtp, refreshSession, signOut, openAuth, closeAuth,
    user: currentUser,
    accessToken: () => (session && session.access_token) || null,
    onChange: fn => listeners.push(fn)
  };
  if (typeof window !== "undefined") window.RahhalAuth = apiPublic;
  if (typeof module !== "undefined" && module.exports) module.exports = apiPublic;
})();
