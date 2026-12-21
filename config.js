/* =========================================================
   إعدادات البرنامج — عدّل القيم بين علامات التنصيص فقط
   ========================================================= */
window.APP_CONFIG = {
  // اسم البرنامج كما يظهر في صفحة الدخول
  APP_NAME: "ميزان",
  BRAND_NAME_EN: "MIZAN",
  BRAND_TAGLINE: "حساباتك بدقة، أينما كنت",

  // من Supabase → Project Settings → API
  SUPABASE_URL: "https://ndulanyprtkpxaidunfu.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable__baj7-r1LCYMCok8M5pqRw_US_aclSB",

  // تظهر للمستخدم عند انتهاء الفترة التجريبية أو الاشتراك
  PROVIDER_NAME: "مزود الخدمة",
  PROVIDER_PHONE: "",        // مثال: "+966500000000"
  PROVIDER_WHATSAPP: "249912800035", // رقم واتساب بمفتاح الدولة بدون + أو 00
  PROVIDER_EMAIL: "",

  // باقات التجديد التي تظهر في رسالة القفل وفي "حسابي"
  PLANS: [
    { name: "6 شهور", price: "300 ريال" },
    { name: "سنة كاملة", price: "400 ريال", best: true }
  ],

  TRIAL_DAYS: 15             // للعرض فقط؛ المدة الفعلية تُضبط في setup.sql
};
