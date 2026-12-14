"use strict";
/* رحّال السعودية — إعدادات الخدمات الخارجية (ملف واحد فقط).
   تسجيل الدخول الاختياري عبر Supabase Auth: يُفعَّل تلقائياً بمجرد لصق القيمتين
   أدناه من مشروع Supabase المستقل «rahhal-saudi» (انظر docs/تسجيل-الدخول.md).
   ما دامت القيم فارغة يعمل التطبيق كاملاً دون دخول، وتظهر رسالة «يُفعّل قريباً».
   - SUPABASE_URL: من Project Settings ← API ← Project URL
     مثال: "https://abcdefghijkl.supabase.co"
   - SUPABASE_ANON_KEY: من الصفحة نفسها ← anon / publishable key.
     هذا المفتاح مصمم للنشر في الواجهة وليس سراً، لكن لا تلصق أبداً
     مفتاح service_role هنا أو في أي ملف واجهة.
   - AUTH_REDIRECT_URL: اتركها فارغة ليستخدم التطبيق عنوان الصفحة الحالي
     (GitHub Pages الآن، و saudi.rahhalapps.com بعد شراء الدومين).
     املأها فقط إن أردت فرض عنوان عودة ثابت، ويجب أن يكون مضافاً أيضاً
     في Supabase ← Authentication ← URL Configuration ← Redirect URLs. */
window.RAHHAL_CONFIG = {
  SUPABASE_URL: "https://oovloitemzpxwoodobqa.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_yxX6mo3kgKhQ6lZ5WWqeNQ_8LSq-f7M",
  AUTH_REDIRECT_URL: ""
};
