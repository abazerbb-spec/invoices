/* =====================================================================
   القوائم الظاهرة (v52): كل مستخدم يختار القوائم التي يحتاجها، والباقي يختفي من القائمة الجانبية والرئيسية
   إخفاء فقط: البيانات والقيود تبقى كما هي. نحفظ المخفي (PREFS.off) لا الظاهر، فتظهر أي ميزة جديدة تلقائياً.
   صلاحية الموظف (team.js) فوق هذا الاختيار: ما يمنعه دوره لا يُعرض عليه هنا ولا يظهر له.
   ===================================================================== */
/* global PREFS, renderPrefs:writable, nav */
(function () {
  'use strict';
  const T = (a, e) => I18N.T(a, e), $ = (id) => document.getElementById(id);
  let pick = null, ty = '', next = null;
  // [الصفحة، الأيقونة، الاسم، الشرح]. الرئيسية والعملاء والشركات والضبط والنسخ الاحتياطي ثابتة ولا تُخفى
  const groups = () => [
    [T('المستندات', 'Documents'), [
      ['invoices', '🧾', T('الفواتير', 'Invoices'), T('فواتير البيع', 'Sales invoices')],
      ['quotations', '📄', T('عروض الأسعار', 'Quotations'), T('عرض سعر يتحول لفاتورة', 'Quotes that turn into invoices')],
      ['receipts', '💵', T('إيصالات الاستلام', 'Receipts'), T('إثبات الدفعات المستلمة', 'Proof of payments received')],
      ['deliveries', '📦', T('مذكرات التسليم', 'Delivery notes'), T('إثبات تسليم البضاعة', 'Proof of goods delivered')],
      ['contracts', '📝', T('العقود', 'Contracts'), T('عقود بتواريخ وتنبيهات', 'Contracts with dates and alerts')],
      ['claims', '📨', T('مطالبات مالية', 'Payment claims'), T('خطابات مطالبة بدفعات', 'Letters claiming payments')],
      ['faults', '📋', T('تقارير يومية وأعطال', 'Daily & fault reports'), T('تقارير الموقع والصيانة بالصور', 'Site and maintenance reports with photos')],
      ['support', '🤝', T('عروض أسعار مساندة', 'Supporting quotations'), T('عروض إضافية من شركات تانية', 'Extra quotes from other companies')],
      ['statement', '📊', T('كشف حساب عميل', 'Customer statement'), T('حركة العميل ورصيده', 'Customer activity and balance')],
      ['custom', '🎨', T('تخصيص الطباعة', 'Print settings'), T('شكل المستند المطبوع', 'How printed documents look')],
      ['ai', '🤖', T('المساعد الذكي', 'AI assistant'), T('يجهّز المستند من جدول', 'Builds a document from a table')]]],
    [T('الفلوس والمخزون', 'Money and stock'), [
      ['collect', '💰', T('التحصيل والديون', 'Collections and debts'), T('مين عليه فلوس وكم', 'Who owes you and how much')],
      ['profit', '📉', T('المصروفات والأرباح', 'Expenses and profit'), T('مصروفاتك وصافي ربحك', 'Your expenses and net profit')],
      ['inventory', '📦', T('المخزون', 'Inventory'), T('الأصناف والكميات', 'Items and quantities')],
      ['suppliers', '🏭', T('الموردون والمشتريات', 'Suppliers and purchases'), T('فواتير الشراء وما عليك', 'Purchase bills and what you owe')],
      ['banks', '🏦', T('البنوك والصناديق', 'Banks and cash'), T('أرصدة البنوك والكاش', 'Bank and cash balances')],
      ['reports', '📈', T('التقارير والضريبة', 'Reports and tax'), T('ملخص المبيعات والضريبة', 'Sales and tax summary')],
      ['import', '📥', T('استيراد من Excel', 'Import from Excel'), T('إدخال بياناتك مرة واحدة', 'Bring your data in at once')]]],
    [T('المحاسبة', 'Accounting'), [
      ['coa', '🌳', T('دليل الحسابات', 'Chart of accounts'), T('شجرة حسابات الشركة', 'Your list of accounts')],
      ['journal', '📒', T('القيود اليومية', 'Journal entries'), T('القيود والسندات', 'Entries and vouchers')],
      ['finance', '📑', T('القوائم المالية', 'Financial statements'), T('الدخل والميزانية', 'Income statement and balance sheet')],
      ['assets', '🏗', T('الأصول الثابتة', 'Fixed assets'), T('سيارات وأجهزة وإهلاكها', 'Vehicles, equipment and depreciation')],
      ['closing', '🔒', T('التسوية والإقفال', 'Reconcile and close'), T('مطابقة البنك وإقفال السنة', 'Bank matching and year closing')]]]
  ];
  const BASE = ['invoices', 'quotations', 'receipts', 'statement', 'custom', 'collect', 'profit', 'reports', 'import'];
  // نفس أنواع النشاط في guide.js
  const types = () => [
    ['trade', '🛒 ' + T('تجارة وبيع بضاعة', 'Trading'), [...BASE, 'deliveries', 'inventory', 'suppliers', 'banks']],
    ['serv', '🛠️ ' + T('خدمات وصيانة', 'Services'), [...BASE, 'deliveries', 'contracts', 'faults']],
    ['build', '🏗️ ' + T('مقاولات ومشاريع', 'Contracting'), [...BASE, 'deliveries', 'contracts', 'claims', 'faults', 'support', 'suppliers', 'banks', 'coa', 'finance']],
    ['big', '🏢 ' + T('شركة كبيرة', 'Large company'), null]
  ];
  // المستند الذي تفتحه أزرار "جديد" لكل صفحة
  const DOC = { invoices: 'invoice', quotations: 'quotation', receipts: 'receipt', deliveries: 'delivery', contracts: 'contract' };

  const allowed = () => groups().map((g) => [g[0], g[1].filter((x) => !Team.blocked(x[0]))]).filter((g) => g[1].length);
  const keys = () => allowed().flatMap((g) => g[1].map((x) => x[0]));
  // القيمة قد تكون من حساب عميل دخله الدعم، فلا نقبل إلا الأسماء المعروفة
  const off = () => { const v = typeof PREFS === 'undefined' ? null : PREFS.off, k = groups().flatMap((g) => g[1].map((x) => x[0])); return Array.isArray(v) ? k.filter((x) => v.includes(x)) : []; };
  function store(list) { PREFS.off = list; localStorage.setItem('inv2_prefs', JSON.stringify(PREFS)); apply(); }

  /* ---------- الإخفاء ---------- */
  function apply() {
    let st = $('mn-hide'); if (!st) { st = document.createElement('style'); st.id = 'mn-hide'; document.head.appendChild(st); }
    const S = [], D = '#page-dashboard ', o = off();
    o.forEach((p) => {
      S.push('.sidebar-item[onclick="nav(\'' + p + '\')"]', D + '[onclick*="nav(\'' + p + '\'"]:not([data-m])', D + '[data-m="' + p + '"]', D + '.mz-start:has([onclick*="nav(\'' + p + '\'"])');
      if (DOC[p]) S.push(D + '[onclick*="openNew(\'' + DOC[p] + '\'"]');
      if (p === 'claims') S.push('[onclick^="Claims.form("]');
    });
    st.textContent = (S.length ? S.join(',') + '{display:none!important}' + D + '.mz-big{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}' : '') +
      (o.includes('reports') ? D + '.mz-k[onclick*="nav(\'reports\'"]{pointer-events:none}' : '');
    // عنوان لا يبقى تحته شيء يختفي مع خطه
    let lab = null, any = false; const end = () => { if (!lab) return; const d = any ? '' : 'none', s = lab.previousElementSibling; lab.style.display = d; if (s && s.classList.contains('sidebar-sep')) s.style.display = d; };
    [...$('sidebar').children].forEach((e) => { if (e.classList.contains('sidebar-label')) { end(); lab = e; any = false; } else if (e.classList.contains('sidebar-item') && getComputedStyle(e).display !== 'none') any = true; });
    end();
  }

  /* ---------- شاشة الاختيار ---------- */
  const isOn = (k) => !(pick || off()).includes(k);
  const count = () => { const k = keys(), n = k.filter(isOn).length; return T('ظاهر ' + n + ' من ' + k.length, n + ' of ' + k.length + ' shown'); };
  const list = () => '<div class="mn-ty" role="group" aria-label="' + T('نوع النشاط', 'Business type') + '">' + types().map((t) => '<button type="button" aria-pressed="' + (ty === t[0]) + '" data-t="' + t[0] + '" onclick="Menus.type(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '<button type="button" data-t="all" aria-pressed="' + (ty === 'all') + '" onclick="Menus.type(\'all\')">' + T('أظهر الكل', 'Show all') + '</button></div>' +
    allowed().map((g) => '<div class="mn-g">' + g[0] + '</div><div class="mn-l">' + g[1].map((x) => '<label class="mn-o"><input type="checkbox" data-k="' + x[0] + '"' + (isOn(x[0]) ? ' checked' : '') + ' onchange="Menus.flip(\'' + x[0] + '\',this.checked)"><span class="i" aria-hidden="true">' + x[1] + '</span><span><b>' + x[2] + '</b><small>' + x[3] + '</small></span></label>').join('') + '</div>').join('');
  const note = () => T('الإخفاء ما بيمسح أي بيانات، وتقدر ترجّع أي قائمة في أي وقت.', 'Hiding never deletes any data, and you can bring a menu back any time.');
  function mark() {
    document.querySelectorAll('.mn-o input').forEach((e) => { e.checked = isOn(e.dataset.k); });
    document.querySelectorAll('.mn-ty button').forEach((e) => e.setAttribute('aria-pressed', String(e.dataset.t === ty)));
    document.querySelectorAll('.mn-n').forEach((e) => { e.textContent = count(); });
  }
  function put(l) { if (pick) pick = l; else store(l); mark(); }
  function flip(k, v) { ty = ''; put((pick || off()).filter((x) => x !== k).concat(v ? [] : [k])); }
  function type(t) { ty = t; const y = types().find((x) => x[0] === t), show = y && y[2]; put(show ? keys().filter((k) => !show.includes(k)) : []); }

  // بطاقة صفحة "الضبط": كل تغيير يُحفظ ويظهر فوراً
  function card() {
    const o = $('prefs-out'); if (!o) return;
    o.insertAdjacentHTML('beforeend', '<div class="card" id="mn-card" translate="no"><div class="mn-h"><b>🧩 ' + T('القوائم الظاهرة', 'Visible menus') + '</b><span class="mn-n">' + count() + '</span></div><p class="mn-p">' + T('شيل العلامة من أي قائمة ما محتاج ليها، وبتختفي من القائمة الجانبية والرئيسية. ', 'Untick any menu you do not need and it disappears from the side menu and home page. ') + note() + '</p>' + list() + '</div>');
  }
  function open() { nav('prefs'); const c = $('mn-card'); if (c) c.scrollIntoView({ block: 'start' }); }

  /* ---------- أول دخول لحساب جديد ---------- */
  function drawFirst() {
    let m = $('mn-first'); const top = m ? m.querySelector('.mn-s').scrollTop : 0;
    if (!m) { m = document.createElement('div'); m.id = 'mn-first'; m.className = 'cl-modal'; m.setAttribute('translate', 'no'); document.body.appendChild(m); }
    m.innerHTML = '<div class="cl-mbox cl-wide" role="dialog" aria-modal="true" aria-labelledby="mn-t" tabindex="-1"><div class="mn-s"><h3 id="mn-t">' + T('اختار القوائم البتحتاجها', 'Choose the menus you need') + '</h3><p class="mn-p">' + T('اختار نوع شغلك ونجهّزها ليك، أو علّم على القوائم بنفسك. ', 'Pick your type of business and we will set them up, or tick the menus yourself. ') + note() + '</p>' + list() + '</div><div class="mn-f"><span class="mn-n" aria-live="polite">' + count() + '</span><button class="cl-btn" id="mn-ok" onclick="Menus.done()">' + T('احفظ وابدأ', 'Save and start') + '</button></div></div>';
    m.querySelector('.mn-s').scrollTop = top; m.firstChild.focus({ preventScroll: true });
  }
  // يرجع true إذا فُتحت؛ وبعد الحفظ تُكمل after (الترحيب ثم العرض)
  function first(after) {
    const has = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]').length > 0; } catch (e) { return true; } }; // البرنامج يحمّل قوائمه بعدنا، فنقرأ من التخزين
    if (Array.isArray(PREFS.off) || has('inv2_co') || has('inv2_doc') || has('inv2_cu')) return false;
    pick = []; ty = ''; next = after; drawFirst(); return true;
  }
  function done() {
    const l = pick, t = ty; pick = null; ty = ''; $('mn-first').remove(); store(l);
    if (t && t !== 'all') Guide.kind(t);
    const f = next; next = null; if (f) f();
  }
  document.addEventListener('keydown', (e) => { // التنقل يبقى داخل النافذة
    const m = $('mn-first'); if (!m || e.key !== 'Tab') return;
    const b = [...m.querySelectorAll('button,input')], k = b.indexOf(document.activeElement);
    if (e.shiftKey ? k <= 0 : k === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); }
  });

  function start() {
    const css = document.createElement('style');
    css.textContent = '#mn-card{scroll-margin-top:70px}.mn-h,.mn-f{display:flex;justify-content:space-between;align-items:center;gap:12px}.mn-n{font-size:12.5px;font-weight:700;color:#0f6e56;white-space:nowrap}.mn-p{font-size:13px;color:#4a5568;line-height:1.8;margin:6px 0 12px}' +
      '.mn-ty{display:flex;flex-wrap:wrap;gap:8px}.mn-ty button{border:1px solid #cfe3db;background:#fff;color:#1a202c;border-radius:30px;padding:9px 15px;min-height:42px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.mn-ty button[aria-pressed=true]{background:#0f6e56;border-color:#0f6e56;color:#fff}' +
      '.mn-g{font-size:13px;font-weight:800;color:#0f6e56;margin:16px 0 8px}.mn-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:8px}.mn-o{display:flex;align-items:center;gap:9px;padding:9px 11px;min-height:52px;border:1px solid #cfe3db;background:#f4fbf8;border-radius:12px;cursor:pointer;margin:0;text-align:start}.mn-o:not(:has(:checked)){background:#fff;border-color:#e2e8f0}.mn-o:not(:has(:checked)) .i{filter:grayscale(1);opacity:.6}' +
      '.mn-o input,.cl-mbox .mn-o input{width:19px;height:19px;flex:none;margin:0;accent-color:#0f6e56}.mn-o .i{font-size:19px}.mn-o b{display:block;font-size:13.5px;color:#1a202c}.mn-o small{display:block;font-size:11.5px;color:#5b6b67;line-height:1.6}' +
      '#mn-first .cl-mbox{display:flex;flex-direction:column;max-height:92vh;max-height:92dvh;padding:0;overflow:hidden;outline:none}.mn-s{overflow-y:auto;padding:20px 20px 16px}.mn-s h3{font-size:20px;margin:0;color:#0b2e26}.mn-f{padding:12px 20px;border-top:1px solid #e2e8f0;background:#fff}.mn-f .cl-btn{width:auto;margin:0;padding-inline:28px}' +
      '.mn-ty button:focus-visible,.mn-o:has(:focus-visible){outline:3px solid #f5b942;outline-offset:2px}@media(max-width:640px){.mn-l{grid-template-columns:minmax(0,1fr)}.mn-s{padding:16px}.mn-f{padding:12px 16px}}@media print{#mn-first{display:none!important}}';
    document.head.appendChild(css);
    const at = document.querySelector('.sidebar-item[onclick="nav(\'prefs\')"]');
    if (at) at.insertAdjacentHTML('afterend', '<div class="sidebar-item" translate="no" onclick="Menus.open()"><span class="sidebar-ico">🧩</span> <span id="mn-nav"></span></div>');
    const words = () => { if ($('mn-nav')) $('mn-nav').textContent = T('إظهار وإخفاء القوائم', 'Show or hide menus'); };
    words(); I18N.onChange(() => { words(); if (pick) drawFirst(); });
    const r0 = renderPrefs; renderPrefs = function () { r0(); card(); };
    apply();
  }
  window.Menus = { start, first, done, flip, type, open, hidden: (pg) => off().includes(pg) };
})();
