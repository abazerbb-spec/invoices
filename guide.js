/* =====================================================================
   ترحيب ودليل استخدام خطوة بخطوة لأول دخول. يفتح مرة واحدة للحساب الجديد الفارغ،
   ويُفتح في أي وقت من القائمة: "دليل الاستخدام".
   كل خطوة تفتح الصفحة الحقيقية وتضيء الزر المقصود. لإضافة خطوة أضف سطراً في steps.
   ===================================================================== */
(function () {
  'use strict';
  const T = (ar, en) => I18N.T(ar, en);
  const KEY = 'inv2_guide'; // يُحفظ في السحابة مع بيانات الحساب، فلا يتكرر على جهاز آخر
  let X = null, i = -1, live = false;
  const css = document.createElement('style');
  css.textContent = `
#gd{position:fixed;inset:0;z-index:9200}
#gd .gd-dim{position:absolute;inset:0;background:rgba(6,30,24,.62)}
#gd .gd-ring{position:fixed;border-radius:14px;border:3px solid #ffcf4d;box-shadow:0 0 0 9999px rgba(6,30,24,.62);transition:all .25s;pointer-events:none}
#gd .gd-card{position:fixed;left:50%;transform:translateX(-50%);bottom:24px;width:min(480px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.35);padding:18px;outline:none}
#gd .gd-card.top{bottom:auto;top:12px}#gd .gd-card.mid{bottom:auto;top:50%;transform:translate(-50%,-50%)}
#gd .gd-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
#gd .gd-n{font-size:12.5px;color:#718096;font-weight:600}
#gd .gd-x{background:#f0f2f5;border:0;border-radius:8px;min-width:36px;height:36px;padding:0 10px;font:inherit;font-size:13px;cursor:pointer}
#gd h3{font-size:18px;color:#0b4f3f;line-height:1.5;margin:0 0 4px}
#gd p{font-size:14.5px;line-height:1.9;color:#2d3748;margin:0}
#gd .gd-hero{background:linear-gradient(120deg,#06261f,#127a5c);border-radius:14px;padding:22px 16px;text-align:center;margin-bottom:12px}
#gd .gd-hero h3{color:#fff;font-size:21px}#gd .gd-hero p{color:#e8f5f0}
#gd .gd-bar{height:5px;background:#e8eef0;border-radius:4px;margin:14px 0 12px;overflow:hidden}#gd .gd-bar b{display:block;height:100%;background:#1D9E75;border-radius:4px;transition:width .25s}
#gd .gd-f{display:flex;gap:8px;justify-content:space-between}#gd .gd-f .cl-btn{flex:1;min-height:44px}
@media(prefers-reduced-motion:reduce){#gd *{transition:none!important}}
@media print{#gd{display:none!important}}`;
  document.head.appendChild(css);

  const first = () => ((X.status() || {}).full_name || '').trim().split(' ')[0];
  function steps() {
    return [
      { hero: 1, h: T('أهلاً ' + first() + '، نوّرت ميزان 👋', 'Welcome to Mizan' + (first() ? ', ' + first() : '') + ' 👋'), p: T('خلينا نوريك البرنامج في دقيقتين، وبعدها تقدر تطلّع أول فاتورة.', 'Let us show you around in two minutes, then you can issue your first invoice.'),
        more: T('عندك أي سؤال؟ نحن في خدمتك 24 ساعة. أرسل "ألو" على الواتساب ونحن معاك.', 'Any question? We are at your service 24 hours a day. Just send "Hello" on WhatsApp.') },
      { pg: 'companies', at: '#page-companies .btn.primary', h: T('ابدأ ببيانات شركتك', 'Start with your company'), p: T('اضغط "إضافة شركة"، اكتب الاسم والرقم الضريبي، وارفع الشعار، واختر تصميم الفاتورة. البيانات دي بتظهر في كل مستند.', 'Press "Add company", enter the name and tax number, upload your logo and choose an invoice design. These details appear on every document.') },
      { pg: 'customers', at: '#page-customers .btn.primary', h: T('أضف عملاءك', 'Add your customers'), p: T('سجّل العميل مرة واحدة، وبعدها تختاره من القائمة. وعندك ملف Excel؟ استورد الكل من صفحة "استيراد من Excel".', 'Save a customer once, then pick them from the list. Have an Excel file? Bring everyone in from the "Import from Excel" page.') },
      { pg: 'invoices', at: '#page-invoices .btn.primary', h: T('اعمل أول فاتورة', 'Create your first invoice'), p: T('اختر الشركة والعميل، وأضف الأصناف. الإجمالي والضريبة بيتحسبوا براهم. بعد الحفظ اطبعها أو نزّلها PDF أو أرسلها.', 'Choose the company and customer, then add items. Totals and tax are calculated for you. After saving, print it, download a PDF or send it.') },
      { pg: 'quotations', at: '#page-quotations .btn.primary', h: T('عروض الأسعار', 'Quotations'), p: T('جهّز عرض السعر بنفس الطريقة. ولما العميل يوافق، حوّله لفاتورة بدون ما تكتبه من جديد.', 'Prepare a quotation the same way. When the customer agrees, turn it into an invoice without typing it again.') },
      { pg: 'collect', at: '#page-collect .page-header', h: T('تابع فلوسك عند العملاء', 'Follow up on what you are owed'), p: T('هنا تشوف مين عليه كم ومن متى، وترسل له تذكير بالواتساب.', 'See who owes you, how much and since when, and send them a WhatsApp reminder.') },
      { pg: 'profit', at: '#page-profit .page-header', h: T('المصروفات والأرباح', 'Expenses and profit'), p: T('سجّل مصروفاتك، والبرنامج يوريك صافي ربحك كل شهر.', 'Record your expenses and the program shows your net profit each month.') },
      { pg: 'coa', at: '#page-coa .page-header', h: T('المحاسبة الكاملة', 'Full accounting'), p: T('دليل حسابات جاهز، وقيود يومية تتسجل براها من الفواتير والمصروفات. ومن نفس القائمة: الموردين والبنوك والقوائم المالية.', 'A ready chart of accounts, with journal entries created for you from invoices and expenses. The same menu has suppliers, banks and financial statements.') },
      { pg: 'inventory', at: '#page-inventory .btn.primary', h: T('المخزون', 'Inventory'), p: T('أضف أصنافك بالكمية وسعر التكلفة. كل فاتورة بنفس اسم الصنف تنقص من المخزون.', 'Add your items with quantity and cost price. Each invoice using the same item name reduces the stock.') },
      { pg: 'reports', at: '#page-reports .page-header', h: T('التقارير والضريبة', 'Reports and tax'), p: T('ملخص المبيعات والضريبة لأي فترة، جاهز للطباعة.', 'A sales and tax summary for any period, ready to print.') },
      { hero: 1, h: T('جاهز تبدأ 🎉', 'You are ready 🎉'), p: T('أضف بيانات شركتك الآن، وبعدها اعمل أول فاتورة. كل شغلك بيتحفظ تلقائياً.', 'Add your company details now, then create your first invoice. Your work is saved automatically.'),
        more: T('تقدر تفتح الشرح ده في أي وقت من القائمة: "دليل الاستخدام".', 'You can open this guide any time from the menu: "User guide".') }
    ];
  }
  const el = () => document.getElementById('gd');
  function draw() {
    const S = steps(), s = S[i], last = i === S.length - 1;
    let g = el();
    if (!g) { g = document.createElement('div'); g.id = 'gd'; g.setAttribute('translate', 'no'); g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); document.body.appendChild(g); }
    if (s.pg) { try { window.nav(s.pg); } catch (e) { console.warn('guide', e); } window.scrollTo(0, 0); }
    g.innerHTML = '<div class="gd-dim"></div><div class="gd-ring" hidden></div><div class="gd-card" tabindex="-1" aria-labelledby="gd-t">' +
      '<div class="gd-h"><span class="gd-n">' + (i ? T('خطوة ' + i + ' من ' + (S.length - 1), 'Step ' + i + ' of ' + (S.length - 1)) : '') + '</span><button class="gd-x" onclick="Guide.close()">✕ ' + T('إغلاق', 'Close') + '</button></div>' +
      (s.hero ? '<div class="gd-hero"><h3 id="gd-t">' + X.esc(s.h) + '</h3><p>' + X.esc(s.p) + '</p></div><p style="text-align:center">' + X.esc(s.more) + '</p>' : '<h3 id="gd-t">' + X.esc(s.h) + '</h3><p>' + X.esc(s.p) + '</p>') +
      '<div class="gd-bar"><b style="width:' + Math.round(i / (S.length - 1) * 100) + '%"></b></div>' +
      '<div class="gd-f">' + (i ? '<button class="cl-btn cl-sec" onclick="Guide.go(-1)">' + T('السابق', 'Previous') + '</button>' : '<button class="cl-btn cl-sec" onclick="Guide.close()">' + T('تخطي', 'Skip') + '</button>') +
      '<button class="cl-btn" id="gd-next" onclick="Guide.go(1)">' + (last ? T('أضف شركتي', 'Add my company') : i ? T('التالي', 'Next') : T('ابدأ الشرح', 'Start the guide')) + '</button></div></div>';
    place();
    [200, 450].forEach((ms) => setTimeout(() => live && place(), ms)); // حركة ظهور الصفحة تزيح الزر قليلاً
    const n = document.getElementById('gd-next'); if (n) n.focus({ preventScroll: true });
  }
  function place() {
    const g = el(); if (!g) return;
    const s = steps()[i], card = g.querySelector('.gd-card'), ring = g.querySelector('.gd-ring'), dim = g.querySelector('.gd-dim');
    const t = s.at && document.querySelector(s.at), r = t && t.getBoundingClientRect();
    if (!r || !r.width) { ring.hidden = true; dim.style.background = ''; card.className = 'gd-card mid'; return; }
    ring.hidden = false; dim.style.background = 'none';
    Object.assign(ring.style, { left: r.left - 7 + 'px', top: r.top - 7 + 'px', width: r.width + 14 + 'px', height: r.height + 14 + 'px' });
    card.className = 'gd-card';
    if (r.bottom + 16 > card.getBoundingClientRect().top) card.className = 'gd-card top';
  }
  function open() {
    const sb = document.getElementById('sidebar'), ov = document.getElementById('sb-overlay');
    if (sb) sb.classList.remove('open'); if (ov) ov.classList.remove('open');
    i = 0; live = true; draw();
  }
  function close(page) {
    const g = el(); if (g) g.remove();
    if (!live) return;
    live = false;
    if (!X.viewing()) localStorage.setItem(KEY, '1');
    window.nav(page || 'dashboard');
  }
  function go(d) { const n = i + d; if (n >= steps().length) return close('companies'); if (n >= 0) { i = n; draw(); } }
  // حساب جديد فارغ لم يرَ الدليل. يرجع true إذا فُتح (فلا تظهر معه نافذة العرض)
  function auto() {
    const has = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]').length > 0; } catch (e) { return true; } };
    if (localStorage.getItem(KEY) || has('inv2_doc') || has('inv2_co')) return false;
    setTimeout(open, 500);
    return true;
  }
  document.addEventListener('keydown', (e) => {
    if (!live) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go((e.key === 'ArrowLeft') === (document.documentElement.dir === 'rtl') ? 1 : -1);
    else if (e.key === 'Tab') { // التنقل يبقى داخل النافذة
      const b = [...el().querySelectorAll('button')], k = b.indexOf(document.activeElement);
      e.preventDefault(); b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  });
  addEventListener('resize', () => live && place());
  I18N.onChange(() => { if (live) setTimeout(draw, 0); });
  window.Guide = { init: (ctx) => { X = ctx; }, open, close: () => close(), go, auto, get on() { return live; } };
})();
