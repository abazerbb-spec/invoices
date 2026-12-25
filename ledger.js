/* =====================================================================
   المحاسبة: دليل الحسابات، القيود اليومية، الموردون والمشتريات، البنوك والصناديق، القوائم المالية (v44)

   التخزين: كل قائمة في مفتاح مستقل كمصفوفة سجلات، ولكل سجل id ثابت وحقل co (اسم الشركة):
     inv2_glset إعدادات كل شركة · inv2_glacc الحسابات · inv2_glcc مراكز التكلفة · inv2_glje القيود (السطور داخل القيد)
     inv2_glsup الموردون · inv2_glbill فواتير الشراء · inv2_glpay سداد الموردين
     inv2_glfa الأصول الثابتة · inv2_glrcr القيود المتكررة · inv2_glrec التسويات البنكية
   الإهلاك والقيود المتكررة تُحسب أيضاً وقت العرض ولا تُخزَّن. قيد إقفال السنة يُخزَّن في inv2_glje بحقل close.
   القيود الناتجة من الفواتير والإيصالات وإشعارات الدائن والمصروفات والأرصدة السابقة لا تُخزَّن، بل تُحسب من
   المستند نفسه في autoEntries، فتبقى مطابقة له دائماً. إشارة المبلغ n في السطر: موجب = مدين، سالب = دائن.
   ===================================================================== */
(function () {
  'use strict';
  const T = (ar, en) => I18N.T(ar, en), $ = (id) => document.getElementById(id);
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = (x) => Math.round((x + Number.EPSILON) * 1000) / 1000, EPS = 0.005;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const norm = (s) => String(s || '').trim().toLowerCase();
  const M = (v) => { v = R(v); if (Math.abs(v) < EPS) v = 0; return '<bdi dir="ltr">' + (v < 0 ? '(' + fmtNum(-v) + ')' : fmtNum(v)) + '</bdi>'; };
  const M0 = (v) => (Math.abs(v) < EPS ? '—' : M(v));

  /* ---------- الدليل الافتراضي: [الكود، الأب، الاسم، الإنجليزي، الدور، النوع النقدي] ---------- */
  const CHART = [
    ['1', '', 'الأصول', 'Assets'], ['11', '1', 'الأصول المتداولة', 'Current assets'],
    ['111', '11', 'الصناديق والنقدية', 'Cash on hand', '', 'cash'], ['1111', '111', 'الصندوق الرئيسي', 'Main cash box', 'cash'], ['1112', '111', 'العهد والنثريات', 'Petty cash'],
    ['112', '11', 'البنوك', 'Banks', '', 'bank'], ['1121', '112', 'الحساب البنكي الرئيسي', 'Main bank account', 'bank'],
    ['113', '11', 'الذمم المدينة', 'Receivables'], ['1131', '113', 'العملاء', 'Customers', 'ar'], ['1132', '113', 'سلف الموظفين', 'Employee advances'], ['1133', '113', 'شيكات تحت التحصيل', 'Cheques under collection'], ['1139', '113', 'مخصص الديون المشكوك في تحصيلها', 'Allowance for doubtful debts'],
    ['114', '11', 'المخزون', 'Inventory'], ['1141', '114', 'مخزون البضاعة', 'Merchandise inventory', 'inv'],
    ['115', '11', 'أرصدة مدينة أخرى', 'Other current assets'], ['1151', '115', 'مصروفات مدفوعة مقدماً', 'Prepaid expenses'], ['1152', '115', 'ضريبة المشتريات (مدخلات)', 'Input tax on purchases', 'vatin'],
    ['12', '1', 'الأصول الثابتة', 'Fixed assets'], ['121', '12', 'الأراضي والمباني', 'Land and buildings'], ['122', '12', 'السيارات', 'Vehicles'], ['123', '12', 'الأثاث والتجهيزات', 'Furniture and fittings'], ['124', '12', 'الأجهزة والمعدات', 'Equipment'], ['129', '12', 'مجمع الإهلاك', 'Accumulated depreciation', 'adep'],
    ['2', '', 'الخصوم', 'Liabilities'], ['21', '2', 'الخصوم المتداولة', 'Current liabilities'],
    ['211', '21', 'الموردون', 'Suppliers', 'ap'], ['212', '21', 'ضريبة المبيعات (مخرجات)', 'Output tax on sales', 'vatout'], ['213', '21', 'رواتب مستحقة', 'Salaries payable'], ['214', '21', 'مصروفات مستحقة', 'Accrued expenses'], ['215', '21', 'دفعات مقدمة من العملاء', 'Customer advances'],
    ['22', '2', 'الخصوم طويلة الأجل', 'Long-term liabilities'], ['221', '22', 'قروض بنكية', 'Bank loans'], ['222', '22', 'مخصص نهاية الخدمة', 'End-of-service provision'],
    ['3', '', 'رأس المال وحقوق الملكية', 'Capital and equity'], ['31', '3', 'رأس المال', 'Capital', 'capital'], ['32', '3', 'مسحوبات وجاري الشركاء', 'Partners current account'], ['33', '3', 'الأرباح المبقاة', 'Retained earnings', 're'], ['34', '3', 'الاحتياطيات', 'Reserves'], ['39', '3', 'فروق الأرصدة الافتتاحية', 'Opening balance equity', 'open'],
    ['4', '', 'الإيرادات', 'Revenue'], ['41', '4', 'المبيعات', 'Sales', 'sales'], ['42', '4', 'مردودات المبيعات', 'Sales returns', 'sret'], ['43', '4', 'إيرادات الخدمات', 'Service revenue'], ['49', '4', 'إيرادات أخرى', 'Other income'], ['48', '4', 'أرباح وخسائر بيع الأصول', 'Gain or loss on asset sales', 'gain'],
    ['5', '', 'المصروفات', 'Expenses'], ['51', '5', 'تكلفة البضاعة المباعة', 'Cost of goods sold', 'cogs'],
    ['52', '5', 'المصروفات التشغيلية', 'Operating expenses'], ['5201', '52', 'رواتب وأجور', 'Salaries and wages'], ['5202', '52', 'إيجار', 'Rent'], ['5203', '52', 'كهرباء وماء', 'Electricity and water'], ['5204', '52', 'إنترنت واتصالات', 'Internet and phone'], ['5205', '52', 'مواصلات ووقود', 'Transport and fuel'], ['5206', '52', 'تسويق وإعلان', 'Marketing and ads'], ['5207', '52', 'صيانة', 'Maintenance'], ['5210', '52', 'ديون مشكوك في تحصيلها', 'Doubtful debts expense'],  ['5208', '52', 'رسوم حكومية', 'Government fees'], ['5209', '52', 'مستلزمات مكتبية', 'Office supplies'],
    ['55', '5', 'فروق جرد المخزون', 'Inventory count differences', 'invd'],
    ['53', '5', 'المصروفات المالية', 'Financial expenses'], ['5301', '53', 'عمولات ورسوم بنكية', 'Bank charges'],
    ['54', '5', 'الإهلاك', 'Depreciation'], ['5401', '54', 'مصروف الإهلاك', 'Depreciation expense', 'dep'],
    ['59', '5', 'مصروفات أخرى', 'Other expenses', 'expo']
  ];
  const ROOTS = { 1: 'a', 2: 'l', 3: 'q', 4: 'r', 5: 'x' };
  const TCOL = { a: '#185FA5', l: '#BA7517', q: '#6B46C1', r: '#0F6E56', x: '#C53030' };

  /* ---------- التخزين ---------- */
  const KEYS = { set: 'inv2_glset', acc: 'inv2_glacc', cc: 'inv2_glcc', je: 'inv2_glje', sup: 'inv2_glsup', bill: 'inv2_glbill', pay: 'inv2_glpay', fa: 'inv2_glfa', rcr: 'inv2_glrcr', rec: 'inv2_glrec' };
  const D = {};
  let ixC = {};
  function load() { for (const k in KEYS) { try { D[k] = JSON.parse(localStorage.getItem(KEYS[k]) || '[]'); } catch (e) { D[k] = []; } } clean(); }
  // المعرّفات تدخل في أزرار الصفحة، فلا نقبل فيها إلا حروفاً وأرقاماً
  function clean() { const ok = (x) => /^[\w-]+$/.test(String(x)); for (const k in KEYS) D[k] = (Array.isArray(D[k]) ? D[k] : []).filter((x) => x && ok(x.id) && (!x.lines || (Array.isArray(x.lines) && x.lines.every((l) => ok(l.a))))); ixC = {}; }
  function save(...ks) {
    ixC = {};
    try { ks.forEach((k) => localStorage.setItem(KEYS[k], JSON.stringify(D[k]))); } catch (e) { alert(T('تعذّر الحفظ: مساحة التخزين في المتصفح ممتلئة. خذ نسخة احتياطية وتواصل مع الدعم.', 'Could not save: browser storage is full. Take a backup and contact support.')); return false; }
    try { safeSoon(); } catch (e) { /* النسخ التلقائي غير متاح */ }
    return true;
  }
  const mine = (k, co) => D[k].filter((x) => x.co === co);
  const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  function setOf(co) {
    let s = D.set.find((x) => x.co === co);
    if (!s) { s = { id: 's' + hash(co), co, pay: {}, lock: '', fy: 1, names: [], open: { date: '', v: {} }, seq: {} }; while (D.set.some((x) => x.id === s.id)) s.id += '_'; D.set.push(s); }
    return s;
  }
  // حسابات أضيفت بعد حفظ الدليل: نعيّن الدور للحساب الأصلي إن وُجد، أو نضيف الحساب بمعرّف ثابت
  function ensure(A, co) {
    CHART.forEach(([code, p, name, en, role]) => {
      if (!role || A.some((a) => a.role === role)) return;
      const end = '-' + code, old = A.find((a) => a.id.endsWith(end) && !A.some((x) => x.p === a.id));
      if (old) { old.role = role; return; }
      const par = A.find((a) => a.id.endsWith('-' + p)) || A.find((a) => !a.p && a.t === ROOTS[code[0]]); let c = code; while (A.some((a) => a.code === c)) c += '9';
      let id = 'a' + hash(co) + '-r' + code; while (D.acc.some((x) => x.id === id)) id = 'a' + id;
      const o = { id, co, code: c, p: par ? par.id : '', name, en, role }; A.push(o); D.acc.push(o);
    });
  }
  // فهرس حسابات الشركة. ينشئ الدليل الافتراضي أول مرة بمعرّفات ثابتة حتى لا يتكرر من جهازين
  function ix(co) {
    if (ixC[co]) return ixC[co];
    let A = mine('acc', co);
    if (!A.length) {
      let pre = 'a' + hash(co) + '-'; while (D.acc.some((x) => x.id.startsWith(pre))) pre = 'a' + pre;
      A = CHART.map(([code, p, name, en, role, cash]) => { const o = { id: pre + code, co, code, p: p ? pre + p : '', name, en }; if (role) o.role = role; if (cash) o.cash = cash; if (!p) o.t = ROOTS[code]; return o; });
      D.acc.push(...A);
    }
    ensure(A, co);
    A.sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
    const by = {}, kids = {}, role = {};
    A.forEach((a) => { by[a.id] = a; (kids[a.p] = kids[a.p] || []).push(a); if (a.role) role[a.role] = a.id; });
    const root = (a) => { let n = 0; while (a.p && by[a.p] && n++ < 20) a = by[a.p]; return a; };
    const type = {}, cash = {}, depth = {};
    A.forEach((a) => { type[a.id] = root(a).t || 'a'; let x = a, d = 0, c = ''; while (x && d < 20) { c = c || x.cash || ''; x = by[x.p]; d++; } cash[a.id] = c; depth[a.id] = d; });
    const order = []; (function go(p) { (kids[p] || []).forEach((a) => { order.push(a); go(a.id); }); })('');
    return (ixC[co] = { by, kids, role, type, cash, depth, all: order, leaf: order.filter((a) => !kids[a.id]) });
  }
  const nm = (a) => (a ? (I18N.en && a.en) || a.name : '?');
  const lbl = (a) => (a ? a.code + ' · ' + nm(a) : '');
  const drSide = (t) => t === 'a' || t === 'x';

  /* ---------- الشركة الحالية ---------- */
  let cur = '';
  function co() { if (!companies.some((c) => c.nameAr === cur)) cur = companies.length ? companies[0].nameAr : ''; return cur; }
  const coName = (n) => { const c = companies.find((x) => x.nameAr === n); return (I18N.en && c && c.nameEn) || n; };
  // المستندات القديمة تبقى باسم الشركة وقت إصدارها؛ names تحفظ الأسماء السابقة
  function owns(c) { const old = setOf(c).names || []; return (n) => n === c || (old.includes(n) && !companies.some((x) => x.nameAr === n)); }

  /* ---------- القيود المحسوبة من المستندات ---------- */
  function cashAcc(I, S, method, picked) {
    if (picked && I.by[picked] && !I.kids[picked]) return picked;
    const k = /بنك|bank/i.test(method || '') ? 'bank' : /بطاق|card/i.test(method || '') ? 'card' : /شيك|cheque/i.test(method || '') ? 'cheque' : 'cash';
    const m = S.pay[k]; return m && I.by[m] && !I.kids[m] ? m : k === 'cash' ? I.role.cash : I.role.bank;
  }
  function expAcc(I, cat) { const n = norm(cat), a = I.leaf.find((x) => I.type[x.id] === 'x' && (norm(x.name) === n || norm(x.en) === n)); return a ? a.id : I.role.expo; }
  function autoEntries(c) {
    const I = ix(c), S = setOf(c), r = I.role, own = owns(c), out = [], first = companies[0] && companies[0].nameAr === c;
    documents.forEach((d) => {
      if (d.draft || !['invoice', 'receipt', 'credit'].includes(d.type) || !own(d.coName)) return;
      const g = R(+d.grand || 0), v = R(+d.vat || 0), p = (d.custName || '').trim(); if (!g) return;
      const e = { id: 'doc' + d.id, src: 'doc', ref: d.id, dt: d.type, date: d.date || '', no: d.num || '', lines: [] }, L = e.lines;
      if (d.type === 'receipt') {
        e.memo = T('تحصيل من ', 'Received from ') + p + (d.refInv ? ' · ' + d.refInv : '');
        L.push({ a: cashAcc(I, S, d.payMethod, d.payAcc), n: g }, { a: r.ar, n: -g, p });
      } else {
        const s = d.type === 'invoice' ? 1 : -1, cost = R(cogsOf(d));
        e.memo = (s > 0 ? T('فاتورة مبيعات: ', 'Sales invoice: ') : T('إشعار دائن: ', 'Credit note: ')) + p;
        L.push({ a: r.ar, n: s * g, p }, { a: s > 0 ? r.sales : r.sret, n: -s * R(g - v) });
        if (v) L.push({ a: r.vatout, n: -s * v });
        if (cost) L.push({ a: r.cogs, n: s * cost }, { a: r.inv, n: -s * cost });
      }
      out.push(e);
    });
    EXP.forEach((x) => {
      if (x.co ? !own(x.co) : !first) return; const n = R(+x.amt || 0), v = R(+x.vat || 0); if (!n) return;
      out.push({ id: 'exp' + x.id, src: 'exp', ref: x.id, date: x.date || '', no: T('مصروف', 'Expense'), memo: (x.cat || '') + (x.note ? ' · ' + x.note : ''), lines: [{ a: expAcc(I, x.cat), n: R(n - v) }, ...(v ? [{ a: r.vatin, n: v }] : []), { a: cashAcc(I, S, 'cash', x.acc), n: -n }] });
    });
    customers.forEach((x, i) => {
      const n = R(+x.ob || 0); if (!n || (x.obCo ? !own(x.obCo) : !first)) return;
      out.push({ id: 'cob' + i, src: 'cob', date: x.obDate || '2000-01-01', no: '—', memo: T('رصيد سابق للعميل: ', 'Previous customer balance: ') + x.name, open: 1, lines: [{ a: r.ar, n, p: (x.name || '').trim() }, { a: r.open, n: -n }] });
    });
    mine('sup', c).forEach((x) => {
      const n = R(+x.ob || 0); if (!n) return;
      out.push({ id: 'sob' + x.id, src: 'sob', ref: x.id, date: x.obDate || '2000-01-01', no: '—', memo: T('رصيد سابق للمورد: ', 'Previous supplier balance: ') + x.name, open: 1, lines: [{ a: r.open, n }, { a: r.ap, n: -n, p: x.id }] });
    });
    const supN = {}; mine('sup', c).forEach((x) => { supN[x.id] = x.name; });
    mine('bill', c).forEach((b) => {
      const s = b.ret ? -1 : 1, L = b.lines.map((l) => ({ a: l.a, n: s * l.net, m: l.desc, cc: l.cc }));
      if (b.vat) L.push({ a: r.vatin, n: s * b.vat }); L.push({ a: r.ap, n: -s * b.total, p: b.sup });
      out.push({ id: 'bil' + b.id, src: 'bill', ref: b.id, date: b.date, no: b.no, memo: (b.ret ? T('مرتجع مشتريات: ', 'Purchase return: ') : T('فاتورة شراء: ', 'Purchase bill: ')) + (supN[b.sup] || '') + (b.ref ? ' · ' + b.ref : ''), lines: L });
    });
    mine('pay', c).forEach((x) => out.push({ id: 'pay' + x.id, src: 'pay', ref: x.id, date: x.date, no: x.no, memo: T('سداد للمورد: ', 'Paid to supplier: ') + (supN[x.sup] || '') + (x.note ? ' · ' + x.note : ''), lines: [{ a: r.ap, n: x.amt, p: x.sup }, { a: x.acc, n: -x.amt }] }));
    mine('fa', c).forEach((x) => depPlan(x).forEach(([d, n], i) => { if (d <= today()) out.push({ id: 'dep' + x.id + '_' + d.slice(0, 7), src: 'dep', ref: x.id, date: d, no: T('إهلاك', 'Depreciation'), memo: T('إهلاك شهري: ', 'Monthly depreciation: ') + x.name + ' (' + (i + 1) + ')', lines: [{ a: r.dep, n, cc: x.cc || '' }, { a: r.adep, n: -n }] }); }));
    mine('rcr', c).forEach((x) => rcrDates(x).forEach((d, i) => { if (d <= today()) out.push({ id: 'rcr' + x.id + '_' + d.slice(0, 7), src: 'rcr', ref: x.id, date: d, no: T('متكرر', 'Recurring'), memo: x.memo + ' (' + (i + 1) + (x.count ? '/' + x.count : '') + ')', lines: x.lines }); }));
    const op = S.open || {}, ov = Object.entries(op.v || {}).filter(([a, n]) => n && I.by[a]);
    if (ov.length) { const L = ov.map(([a, n]) => ({ a, n })), d = R(L.reduce((x, l) => x + l.n, 0)); if (d) L.push({ a: r.open, n: -d }); out.push({ id: 'open', src: 'open', date: op.date || '2000-01-01', no: '—', memo: T('الأرصدة الافتتاحية', 'Opening balances'), open: 1, lines: L }); }
    return out;
  }
  const mEnd = (ym) => { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); };
  const mAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), k = y * 12 + m - 1 + n; return Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0'); };
  // خطة القسط الثابت: قسط في نهاية كل شهر من شهر البداية، والقسط الأخير يأخذ فرق التقريب. يتوقف قبل شهر البيع
  function depPlan(x) {
    const base = R(x.cost - (x.salv || 0) - (x.acc0 || 0)), n = Math.max(1, Math.round(x.months)), out = []; if (!(base > 0) || !x.from) return out;
    const q = r2d(base / n); let left = base;
    for (let i = 0; i < n && left > 0.0005; i++) { const ym = mAdd(x.from.slice(0, 7), i); if (x.sold && ym >= x.sold.date.slice(0, 7)) break; const v = i === n - 1 ? R(left) : Math.min(q, R(left)); left = R(left - v); out.push([mEnd(ym), v]); }
    return out;
  }
  const depTo = (x, d) => R((x.acc0 || 0) + depPlan(x).filter((p) => p[0] <= d).reduce((a, p) => a + p[1], 0));
  function rcrDates(x) { const out = [], day = +x.from.slice(8, 10), max = x.count || 600; for (let i = 0; i < max; i++) { const ym = mAdd(x.from.slice(0, 7), i * (x.every || 1)), e = mEnd(ym), d = ym + '-' + String(Math.min(day, +e.slice(8))).padStart(2, '0'); if (d > today() || (x.stop && d > x.stop)) break; out.push(d); } return out; }
  function entries(c, drafts) {
    return autoEntries(c).concat(mine('je', c).filter((j) => drafts || !j.draft).map((j) => ({ id: 'je' + j.id, src: 'je', ref: j.id, date: j.date, no: j.no, memo: j.memo, draft: j.draft, close: j.close, fa: j.fa, at: j.at, lines: j.lines })))
      .sort((a, b) => a.date.localeCompare(b.date) || (b.open || 0) - (a.open || 0));
  }
  // أرصدة الحسابات: o قبل الفترة، d/c حركة الفترة، n الرصيد الختامي
  function balances(c, f, t, cc, L) {
    const B = {}; (L || entries(c)).forEach((e) => { if (t && e.date > t) return; e.lines.forEach((l) => { if (cc && (l.cc || '') !== cc) return; const b = B[l.a] = B[l.a] || { o: 0, d: 0, c: 0, n: 0 }; if (f && e.date < f) b.o += l.n; else if (l.n > 0) b.d += l.n; else b.c -= l.n; b.n += l.n; }); });
    return B;
  }
  function roll(I, B) { const S = {}; I.all.forEach((a) => { const b = B[a.id]; if (!b) return; let x = a, k = 0; while (x && k++ < 20) { const s = S[x.id] = S[x.id] || { o: 0, d: 0, c: 0, n: 0 }; s.o += b.o; s.d += b.d; s.c += b.c; s.n += b.n; x = I.by[x.p]; } }); return S; }

  /* ---------- قفل الفترة ---------- */
  function locked(c, date, quiet) {
    if (!c || !D.set.some((s) => s.co === c && s.lock)) return false;
    const l = setOf(c).lock; if ((date || '') > l) return false;
    if (!quiet) alert(T('الفترة حتى ' + l + ' مقفلة محاسبياً. افتحها من دليل الحسابات ← الإعدادات لو لازم تعدّل فيها.', 'The period up to ' + l + ' is closed. Reopen it from Chart of accounts > Settings if you must change it.'));
    return true;
  }
  const bookOf = (n) => { if (companies.some((c) => c.nameAr === n)) return n; const s = D.set.find((x) => (x.names || []).includes(n)); return s ? s.co : n; };
  // تثبيت تكلفة الصنف داخل الفاتورة وقت البيع، حتى لا يغيّر تعديل سعر التكلفة أرباح فترات سابقة
  let keep = null; // تكلفة الفاتورة قبل تعديلها، حتى لا يعيد التعديل حسابها بالتكلفة الجديدة
  function stamp(list, zeroTo) {
    let n = 0;
    list.forEach((d) => {
      if (d.draft || !['invoice', 'credit'].includes(d.type)) return;
      const b = bookOf(d.coName), force = zeroTo && b === zeroTo.co && (d.date || '') <= zeroTo.date; if (!force && locked(b, d.date, true)) return;
      const src = d.type === 'credit' && d.refInv ? list.find((x) => x.type === 'invoice' && x.num === d.refInv && x.coName === d.coName) : null;
      (d.items || []).forEach((it) => {
        if (it.cost != null) return;
        const o = src && (src.items || []).find((x) => x.desc === it.desc && x.cost != null), s = o ? null : stock.find((x) => x.co === d.coName && x.name.trim() === (it.desc || '').trim());
        const kp = keep && keep.id === d.id ? (keep.items || []).find((x) => x.desc === it.desc && x.cost != null) : null;
        const v = kp ? kp.cost : o ? o.cost : s && +s.cost ? +s.cost : null; if (v != null) { it.cost = v; n++; } else if (force) { it.cost = 0; n++; }
      });
    });
    return n;
  }

  /* ---------- أدوات الواجهة ---------- */
  const PAGES = { coa: rCoa, journal: rJournal, suppliers: rSup, banks: rBanks, assets: rFa, closing: rCl, finance: rFin };
  const need = () => (companies.length ? '' : '<div class="card" style="text-align:center;padding:36px"><div style="font-size:40px">🏢</div><p style="margin:10px 0">' + T('أضف شركتك أولاً عشان تبدأ المحاسبة.', 'Add your company first to start accounting.') + '</p><button class="btn primary" onclick="nav(\'companies\')">' + T('إضافة شركة', 'Add company') + '</button></div>');
  const coBar = (right) => '<div class="gl-bar">' + (companies.length > 1 ? '<select class="gl-co" aria-label="' + T('الشركة', 'Company') + '" onchange="Ledger.co(this.value)">' + companies.map((c) => '<option value="' + E(c.nameAr) + '"' + (c.nameAr === co() ? ' selected' : '') + '>' + E(coName(c.nameAr)) + '</option>').join('') + '</select>' : '') + (right || '') + '</div>';
  const btn = (l, f, c) => '<button class="btn ' + (c || '') + '" onclick="' + f + '">' + l + '</button>';
  const tile = (l, v, c, s) => '<div class="mz-t" style="--c:' + c + '"><span>' + l + '</span><b>' + v + '</b><small>' + (s || E(I18N.en ? CUR_EN : CUR)) + '</small></div>';
  const fg = (l, h) => '<div class="fg"><label>' + l + '</label>' + h + '</div>';
  const inp = (id, v, a) => '<input id="' + id + '" value="' + E(v) + '" ' + (a || '') + '>';
  const opt = (v, l, s) => '<option value="' + E(v) + '"' + (v === s ? ' selected' : '') + '>' + E(l) + '</option>';
  function modal(title, body, wide) {
    let m = $('gl-modal'); if (!m) { m = document.createElement('div'); m.id = 'gl-modal'; m.className = 'overlay'; m.setAttribute('translate', 'no'); document.body.appendChild(m); }
    m.innerHTML = '<div class="modal" style="max-width:' + (wide || 560) + 'px"><div class="modal-head"><h2>' + title + '</h2><button class="close-btn" onclick="closeModal(\'gl-modal\')">✕</button></div>' + body + '</div>'; openModal('gl-modal');
  }
  const done = (t) => { closeModal('gl-modal'); const p = document.querySelector('.page.active'); if (p) nav(p.id.slice(5)); if (t) custToast('✅ ' + t); };
  const val = (id) => ($(id) || {}).value || '';
  const cashList = (I) => I.leaf.filter((a) => I.cash[a.id]);
  const cashSel = (id, s, I) => '<select id="' + id + '">' + cashList(I).map((a) => opt(a.id, lbl(a), s)).join('') + '</select>';
  const supSel = (id, s, c) => '<select id="' + id + '"><option value="">' + T('— اختر المورد —', '— Choose supplier —') + '</option>' + mine('sup', c).map((x) => opt(x.id, x.name, s)).join('') + '</select>';
  // اختيار حساب بالبحث: يقبل الكود أو الاسم
  const accList = (I, fil) => '<datalist id="gl-accs">' + I.leaf.filter(fil || (() => 1)).map((a) => '<option value="' + E(lbl(a)) + '">').join('') + '</datalist>';
  function findAcc(I, v) { v = norm(v); if (!v) return null; return I.leaf.find((a) => norm(lbl(a)) === v || norm(a.code) === v) || I.leaf.find((a) => norm(a.name) === v || norm(a.en) === v) || null; }
  function nextNo(S, k) { const n = (S.seq[k] || 0) + 1; S.seq[k] = n; return k + '-' + String(n).padStart(4, '0'); }
  const ccSel = (c, s, a) => { const L = mine('cc', c); return L.length ? '<select ' + a + '><option value="">' + T('بدون مركز', 'No center') + '</option>' + L.map((x) => opt(x.id, x.name, s)).join('') + '</select>' : ''; };
  const yearStart = (c, d) => { const m = setOf(c).fy || 1, y = +d.slice(0, 4), k = +d.slice(5, 7); return (k >= m ? y : y - 1) + '-' + String(m).padStart(2, '0') + '-01'; };
  const badDate = (d) => { if (/^\d{4}-\d\d-\d\d$/.test(d)) return false; alert(T('اختر التاريخ', 'Choose a date')); return true; };

  /* ---------- 1) دليل الحسابات ---------- */
  let shut = {}, coaQ = '';
  function rCoa() {
    const o = $('coa-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; }
    const c = co(), I = ix(c), S = roll(I, balances(c)), q = norm(coaQ);
    const vis = (a) => { if (q) return norm(a.code + ' ' + a.name + ' ' + (a.en || '')).includes(q); let p = I.by[a.p]; while (p) { if (shut[p.id]) return false; p = I.by[p.p]; } return true; };
    const hideTax = (a) => !VATR && (a.role === 'vatin' || a.role === 'vatout') && !S[a.id];
    o.innerHTML = coBar(btn('➕ ' + T('حساب جديد', 'New account'), 'Ledger.accForm()', 'primary') + btn('⚖️ ' + T('الأرصدة الافتتاحية', 'Opening balances'), 'Ledger.openForm()') + btn('📥 ' + T('استيراد دليل من Excel', 'Import chart from Excel'), "nav('import');imTab('ac')") + btn('⬇️ Excel', 'Ledger.coaX()') + btn('⚙️ ' + T('الإعدادات', 'Settings'), 'Ledger.setForm()')) +
      '<div class="card"><div class="gl-bar"><input id="coa-q" value="' + E(coaQ) + '" placeholder="🔍 ' + T('ابحث بالاسم أو الكود', 'Search by name or code') + '" oninput="Ledger.coaQ(this.value)" style="flex:1;min-width:180px">' + btn(T('فتح الكل', 'Expand all'), 'Ledger.fold(0)', 'sm') + btn(T('طي الكل', 'Collapse all'), 'Ledger.fold(1)', 'sm') + '</div>' +
      '<div class="gl-tree">' + I.all.filter((a) => vis(a) && !hideTax(a)).map((a) => {
        const k = I.kids[a.id], b = S[a.id], t = I.type[a.id], v = b ? (drSide(t) ? b.n : -b.n) : 0;
        return '<div class="gl-n d' + Math.min(I.depth[a.id], 6) + '" style="--c:' + TCOL[t] + ';--d:' + (q ? 0 : I.depth[a.id] - 1) + '">' + (k ? '<button class="gl-tg" aria-label="' + T('فتح أو طي', 'Expand or collapse') + '" onclick="Ledger.tg(\'' + a.id + '\')">' + (shut[a.id] && !q ? '＋' : '－') + '</button>' : '<i class="gl-tg"></i>') +
          '<code>' + E(a.code) + '</code><span class="gl-nm"' + (k ? '' : ' onclick="Ledger.gl(\'' + a.id + '\')"') + '>' + E(nm(a)) + '</span><b>' + M0(v) + '</b><span class="gl-ac">' +
          '<button title="' + T('حساب فرعي', 'Sub-account') + '" onclick="Ledger.accForm(\'\',\'' + a.id + '\')">＋</button><button title="' + T('تعديل', 'Edit') + '" onclick="Ledger.accForm(\'' + a.id + '\')">✎</button></span></div>';
      }).join('') + '</div></div>' +
      '<p class="gl-hint">' + T('الفواتير والإيصالات والمصروفات بتترحّل للحسابات دي تلقائياً. اضغط على اسم أي حساب عشان تشوف حركته.', 'Invoices, receipts and expenses post to these accounts automatically. Press an account name to see its activity.') + '</p>';
  }
  function used(c, id) { const S = setOf(c); return (S.open.v || {})[id] || Object.values(S.pay).includes(id) || mine('je', c).some((j) => j.lines.some((l) => l.a === id)) || entries(c).some((e) => e.lines.some((l) => l.a === id)) || documents.some((d) => d.payAcc === id) || EXP.some((x) => x.acc === id) || mine('fa', c).some((x) => x.a === id) || mine('rcr', c).some((x) => x.lines.some((l) => l.a === id)) || mine('rec', c).some((x) => x.acc === id); }
  function nextCode(I, p) { const K = (I.kids[p] || []).map((a) => a.code).filter((x) => /^\d+$/.test(x)); if (K.length) { const L = K.reduce((a, b) => (+b > +a ? b : a)), n = String(+L + 1); if (!I.all.some((a) => a.code === n)) return n; } const b = I.by[p].code; for (let i = 1; i < 1000; i++) { const n = b + String(i).padStart(K.length && K[0].length - b.length > 1 ? K[0].length - b.length : 1, '0'); if (!I.all.some((a) => a.code === n)) return n; } return ''; }
  function accForm(id, p) {
    const c = co(), I = ix(c), a = I.by[id], par = a ? a.p : p || I.all.find((x) => x.cash === 'bank').id, below = (x) => { while (x) { if (x.id === id) return true; x = I.by[x.p]; } return false; };
    if (!a && p && !I.kids[p] && (I.by[p].role || used(c, p))) return alert(T('الحساب ده عليه حركة أو يستخدمه البرنامج، فما بيقبل حسابات فرعية. أضف الحساب تحت الحساب الرئيسي فوقه.', 'This account has activity or is used by the program, so it cannot have sub-accounts. Add the new account under its parent.'));
    const parents = I.all.filter((x) => (I.kids[x.id] || x.id === par || (!x.role && !used(c, x.id))) && (!a || (!below(x) && I.type[x.id] === I.type[id])));
    modal(a ? '✎ ' + E(nm(a)) : '➕ ' + T('حساب جديد', 'New account'), (a && !a.p ? '' : fg(T('يتبع لحساب', 'Under account'), '<select id="ga-p" onchange="Ledger.accCode()">' + parents.map((x) => opt(x.id, '— '.repeat(I.depth[x.id] - 1) + lbl(x), par)).join('') + '</select>')) +
      '<div class="form-grid two" style="margin-top:10px">' + fg(T('كود الحساب', 'Account code'), inp('ga-c', a ? a.code : nextCode(I, par), 'dir="ltr" inputmode="numeric"')) + fg(T('اسم الحساب', 'Account name'), inp('ga-n', a ? a.name : '', 'placeholder="' + T('مثال: بنك الراجحي', 'Example: City Bank') + '"')) +
      fg(T('الاسم بالإنجليزي (اختياري)', 'English name (optional)'), inp('ga-e', a ? a.en || '' : '', 'dir="ltr"')) + fg(T('رقم الحساب البنكي / الآيبان (اختياري)', 'Bank account no. / IBAN (optional)'), inp('ga-i', a ? a.iban || '' : '', 'dir="ltr"')) + '</div>' +
      (a && a.role ? '<p class="gl-hint">' + T('الحساب ده يستخدمه البرنامج في الترحيل التلقائي. تقدر تغيّر اسمه وكوده، لكن ما بيتحذف.', 'The program posts to this account automatically. You can rename or renumber it, but not delete it.') + '</p>' : '') +
      '<div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), "Ledger.accSave('" + (id || '') + "')", 'primary') + (a && a.p && !a.role ? btn('🗑 ' + T('حذف', 'Delete'), "Ledger.accDel('" + id + "')", 'danger') : '') + '</div>');
  }
  function accSave(id) {
    const c = co(), I = ix(c), a = I.by[id], code = val('ga-c').trim(), name = val('ga-n').trim(), p = $('ga-p') ? val('ga-p') : '';
    if (!code || !name) return alert(T('اكتب الكود والاسم', 'Enter the code and name'));
    if (I.all.some((x) => x.code === code && x.id !== id)) return alert(T('الكود ده مستخدم في حساب تاني', 'Another account already uses this code'));
    const o = { code, name, en: val('ga-e').trim(), iban: val('ga-i').trim() }; if (p) o.p = p;
    if (a) Object.assign(a, o); else D.acc.push(Object.assign({ id: uid(), co: c }, o));
    if (save('acc', 'set')) done(T('تم حفظ الحساب', 'Account saved'));
  }
  function accDel(id) {
    const c = co(), I = ix(c); if (I.kids[id]) return alert(T('الحساب تحته حسابات فرعية. احذفها أولاً.', 'This account has sub-accounts. Delete them first.'));
    if (I.by[id].role || used(c, id)) return alert(T('ما ممكن حذف حساب عليه حركة.', 'An account with activity cannot be deleted.'));
    if (!confirm(T('حذف الحساب؟', 'Delete this account?'))) return; D.acc = D.acc.filter((x) => x.id !== id); if (save('acc')) done();
  }

  function openForm() {
    const c = co(), I = ix(c), S = setOf(c), v = S.open.v || {}, L = I.leaf.filter((a) => 'alq'.includes(I.type[a.id]) && !['ar', 'ap', 'open'].includes(a.role));
    const B = balances(c, '', '', '', autoEntries(c).filter((e) => e.src === 'cob' || e.src === 'sob')), ar = (B[I.role.ar] || { n: 0 }).n, ap = (B[I.role.ap] || { n: 0 }).n;
    const ro = (l, n, h) => '<tr><td><b>' + E(l) + '</b><br><small>' + h + '</small></td><td>' + M0(Math.max(n, 0)) + '</td><td>' + M0(Math.max(-n, 0)) + '</td></tr>';
    modal('⚖️ ' + T('الأرصدة الافتتاحية', 'Opening balances'), '<p class="gl-hint">' + T('اكتب أرصدتك يوم بدأت تستخدم البرنامج: الكاش، البنوك، المخزون، الأصول، القروض، ورأس المال.', 'Enter your balances on the day you started using the program: cash, banks, inventory, assets, loans and capital.') + '</p>' +
      '<div style="max-width:220px;margin-bottom:10px">' + fg(T('تاريخ البداية', 'Start date'), inp('go-d', S.open.date || today().slice(0, 4) + '-01-01', 'type="date"')) + '</div><div class="tbl-wrap" style="max-height:50vh;overflow:auto"><table class="lst gl-t"><thead><tr><th>' + T('الحساب', 'Account') + '</th><th>' + T('مدين', 'Debit') + '</th><th>' + T('دائن', 'Credit') + '</th></tr></thead><tbody>' +
      L.map((a) => { const n = v[a.id] || 0; return '<tr data-a="' + a.id + '"><td>' + E(lbl(a)) + (a.role === 'inv' ? ' <button class="btn sm" onclick="Ledger.openInv()">' + T('احسبه من المخزون', 'Work out from stock') + '</button>' : '') + '</td><td><input type="number" step="any" min="0" class="go-x" value="' + (n > 0 ? n : '') + '" oninput="Ledger.openSum()"></td><td><input type="number" step="any" min="0" class="go-y" value="' + (n < 0 ? -n : '') + '" oninput="Ledger.openSum()"></td></tr>'; }).join('') +
      ro(lbl(I.by[I.role.ar]), ar, T('من أرصدة العملاء السابقة', 'From previous customer balances')) + ro(lbl(I.by[I.role.ap]), ap, T('من أرصدة الموردين السابقة', 'From previous supplier balances')) + '</tbody></table></div><div id="go-s" class="gl-sum"></div><div class="btn-row">' + btn('💾 ' + T('حفظ الأرصدة', 'Save balances'), 'Ledger.openSave()', 'primary') + '</div>', 760);
    $('go-s').dataset.b = ar + ap; openSum();
  }
  const openRows = () => [...document.querySelectorAll('#gl-modal tr[data-a]')].map((tr) => [tr.dataset.a, R((+tr.querySelector('.go-x').value || 0) - (+tr.querySelector('.go-y').value || 0))]);
  function openSum() { const d = R(openRows().reduce((a, x) => a + x[1], 0) + +$('go-s').dataset.b); $('go-s').innerHTML = Math.abs(d) < EPS ? '✅ ' + T('الأرصدة متوازنة', 'Balanced') : '⚠️ ' + T('الفرق ', 'Difference ') + M(Math.abs(d)) + ' ' + T('بيتسجل في «فروق الأرصدة الافتتاحية». غالباً هو رأس المال.', 'will go to "Opening balance equity". It is usually your capital.'); }
  function openInv() { const c = co(), I = ix(c), tr = document.querySelector('#gl-modal tr[data-a="' + I.role.inv + '"]'), now = stock.filter((x) => x.co === c).reduce((a, x) => a + (+x.qty || 0) * (+x.cost || 0), 0), mv = (balances(c, '', '', '', entries(c).filter((e) => e.src !== 'open'))[I.role.inv] || { n: 0 }).n, n = R(now - mv); tr.querySelector('.go-x').value = n > 0 ? n : ''; tr.querySelector('.go-y').value = n < 0 ? -n : ''; openSum(); }
  function openSave() {
    const c = co(), S = setOf(c), d = val('go-d'); if (badDate(d) || locked(c, d) || (S.open.date && locked(c, S.open.date))) return;
    S.open = { date: d, v: Object.fromEntries(openRows().filter((x) => x[1])) }; if (save('acc', 'set')) done(T('تم حفظ الأرصدة الافتتاحية', 'Opening balances saved'));
  }
  function setForm() {
    const c = co(), I = ix(c), S = setOf(c), mth = MN.map((m, i) => '<option value="' + (i + 1) + '"' + ((S.fy || 1) === i + 1 ? ' selected' : '') + '>' + I18N.tr(m) + '</option>').join('');
    const pm = [['cash', T('النقد', 'Cash')], ['bank', T('التحويل البنكي', 'Bank transfer')], ['card', T('البطاقة', 'Card')], ['cheque', T('الشيك', 'Cheque')]];
    const all = I.leaf.filter((a) => I.type[a.id] === 'a' && (I.cash[a.id] || I.by[a.p] === I.by[I.by[I.role.ar].p]) && a.role !== 'ar');
    modal('⚙️ ' + T('إعدادات المحاسبة', 'Accounting settings'), '<div class="card-title">🔒 ' + T('قفل الفترة', 'Close period') + '</div><p class="gl-hint">' + T('بعد القفل ما بيتعدّل ولا بيتحذف أي قيد أو فاتورة أو مصروف بتاريخ قديم. اتركه فارغاً لفتح الكل.', 'Once closed, entries, invoices and expenses dated in the period cannot be changed or deleted. Leave empty to reopen everything.') + '</p><div class="form-grid two">' + fg(T('مقفل حتى تاريخ', 'Closed up to'), inp('gs-l', S.lock, 'type="date" max="' + today() + '"')) + fg(T('بداية السنة المالية', 'Financial year starts'), '<select id="gs-f">' + mth + '</select>') + '</div>' +
      '<hr class="gl-hr"><div class="card-title">💵 ' + T('أين يدخل التحصيل؟', 'Where do receipts go?') + '</div><div class="form-grid two">' + pm.map(([k, l]) => fg(l, '<select id="gs-' + k + '">' + all.map((a) => opt(a.id, lbl(a), cashAcc(I, S, k))).join('') + '</select>')).join('') + '</div>' +
      '<hr class="gl-hr"><div class="card-title">🎯 ' + T('مراكز التكلفة (فروع، مشاريع، أقسام)', 'Cost centers (branches, projects, departments)') + '</div><div>' + mine('cc', c).map((x) => '<span class="gl-chip">' + E(x.name) + ' <button aria-label="' + T('حذف', 'Delete') + '" onclick="Ledger.ccDel(\'' + x.id + '\')">✕</button></span>').join('') + '</div><div class="gl-bar" style="margin-top:8px"><input id="gs-cc" placeholder="' + T('مثال: فرع جدة', 'Example: North branch') + '" style="flex:1">' + btn('＋ ' + T('إضافة', 'Add'), 'Ledger.ccAdd()') + '</div>' +
      '<div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), 'Ledger.setSave()', 'primary') + '</div>', 620);
  }
  function setSave() {
    const c = co(), S = setOf(c), l = val('gs-l'); if (l > today()) return alert(T('ما ممكن تقفل تاريخاً لسه ما جا.', 'You cannot close a future date.'));
    if (l && l > (S.lock || '') && stamp(documents, { co: c, date: l })) sbSave('doc', documents);
    if ((+val('gs-f') || 1) !== (S.fy || 1) && mine('je', c).some((j) => j.close)) return alert(T('ما ممكن تغيّر بداية السنة المالية بعد إقفال سنة. افتح السنة المقفلة أولاً.', 'You cannot change the start of the financial year after closing one. Reopen the closed year first.'));
    const cy = mine('je', c).filter((j) => j.close).map((j) => j.date).sort().pop(); if (cy && l < cy) return alert(T('السنة المنتهية في ' + cy + ' مقفلة. افتحها من «التسوية والإقفال».', 'The year ended ' + cy + ' is closed. Reopen it from Reconcile & close.'));
    S.lock = l; S.fy = +val('gs-f') || 1; ['cash', 'bank', 'card', 'cheque'].forEach((k) => { S.pay[k] = val('gs-' + k); }); if (save('acc', 'set')) done(T('تم حفظ الإعدادات', 'Settings saved'));
  }
  function ccAdd() { const n = val('gs-cc').trim(), c = co(); if (!n) return; if (mine('cc', c).some((x) => norm(x.name) === norm(n))) return alert(T('المركز موجود', 'This center already exists')); D.cc.push({ id: uid(), co: c, name: n }); if (save('cc')) setForm(); }
  function ccDel(id) { if (D.je.some((j) => j.lines.some((l) => l.cc === id)) || D.bill.some((b) => b.lines.some((l) => l.cc === id)) || D.fa.some((x) => x.cc === id) || D.rcr.some((x) => x.lines.some((l) => l.cc === id))) return alert(T('المركز عليه حركة، ما بيتحذف.', 'This center has activity and cannot be deleted.')); D.cc = D.cc.filter((x) => x.id !== id); if (save('cc')) setForm(); }

  /* ---------- 2) القيود اليومية ---------- */
  const jf = { f: '', t: '', q: '', k: '', n: 60 };
  const srcName = (e) => ({ doc: { invoice: T('فاتورة', 'Invoice'), receipt: T('إيصال', 'Receipt'), credit: T('إشعار دائن', 'Credit note') }[e.dt], exp: T('مصروف', 'Expense'), bill: T('مشتريات', 'Purchase'), pay: T('سداد مورد', 'Supplier payment'), je: T('قيد يدوي', 'Manual'), open: T('افتتاحي', 'Opening'), dep: T('إهلاك', 'Depreciation'), rcr: T('متكرر', 'Recurring'), cob: T('افتتاحي', 'Opening'), sob: T('افتتاحي', 'Opening') }[e.src]);
  function jList() { const c = co(), q = norm(jf.q), I = ix(c); return entries(c, true).filter((e) => e.date >= jf.f && (!jf.t || e.date <= jf.t) && (!jf.k || (jf.k === 'je' ? e.src === 'je' : jf.k === 'dr' ? e.draft : e.src !== 'je')) && (!q || norm(e.no + ' ' + e.memo + ' ' + e.lines.map((l) => lbl(I.by[l.a]) + ' ' + (l.m || '')).join(' ')).includes(q))).reverse(); }
  function rJournal() {
    const o = $('journal-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; }
    if (!jf.t) { jf.f = yearStart(co(), today()); jf.t = today(); }
    o.innerHTML = coBar(btn('➕ ' + T('قيد يومية', 'Journal entry'), 'Ledger.jeForm()', 'primary') + btn('📥 ' + T('سند قبض', 'Receipt voucher'), "Ledger.vForm('rv')") + btn('📤 ' + T('سند صرف', 'Payment voucher'), "Ledger.vForm('pv')") + btn('🔁 ' + T('تحويل', 'Transfer'), "Ledger.vForm('tr')") + btn('⬇️ Excel', 'Ledger.jX()')) +
      '<div class="card"><div class="gl-bar"><input type="date" aria-label="' + T('من', 'From') + '" value="' + jf.f + '" onchange="Ledger.jf(\'f\',this.value)"><input type="date" aria-label="' + T('إلى', 'To') + '" value="' + jf.t + '" onchange="Ledger.jf(\'t\',this.value)"><select onchange="Ledger.jf(\'k\',this.value)">' + [['', T('كل القيود', 'All entries')], ['je', T('اليدوية', 'Manual')], ['au', T('التلقائية', 'Automatic')], ['dr', T('المسودات', 'Drafts')]].map((x) => opt(x[0], x[1], jf.k)).join('') + '</select><input value="' + E(jf.q) + '" placeholder="🔍 ' + T('رقم أو بيان أو حساب', 'Number, note or account') + '" oninput="Ledger.jf(\'q\',this.value)" style="flex:2;min-width:160px"></div><div id="je-list"></div></div>';
    jDraw();
  }
  function jDraw() {
    const L = jList(), I = ix(co()), el = $('je-list'), tot = L.filter((e) => !e.draft).reduce((a, e) => a + e.lines.reduce((x, l) => x + Math.max(l.n, 0), 0), 0);
    el.innerHTML = '<div class="gl-sum">' + L.length + ' ' + T('قيد', 'entries') + ' · ' + T('إجمالي الحركة ', 'Total movement ') + M(tot) + '</div>' + (L.slice(0, jf.n).map((e) => '<div class="gl-e' + (e.draft ? ' dr' : '') + '"><div class="gl-eh" onclick="Ledger.view(\'' + e.id + '\')"><span>' + E(e.date) + '</span><b>' + E(e.no) + '</b><span class="gl-k ' + (e.src === 'je' ? 'm' : '') + '">' + (e.draft ? T('مسودة', 'Draft') : srcName(e)) + '</span><span class="gl-mm">' + E(e.memo) + '</span></div>' + lines(I, e) + '</div>').join('') || '<p style="text-align:center;padding:24px;color:var(--text2)">' + T('ما في قيود في الفترة دي.', 'No entries in this period.') + '</p>') + (L.length > jf.n ? '<div style="text-align:center;margin-top:10px">' + btn(T('عرض المزيد', 'Show more'), 'Ledger.jf(\'n\',' + (jf.n + 100) + ')') + '</div>' : '');
  }
  const who = (c, I, l) => (!l.p ? '' : l.a === I.role.ap ? (D.sup.find((x) => x.id === l.p) || {}).name || '' : l.p);
  const ccN = (id) => (D.cc.find((x) => x.id === id) || {}).name || '';
  function lines(I, e) { return '<div class="gl-ls">' + e.lines.map((l) => { const x = [who(co(), I, l), l.m, ccN(l.cc)].filter(Boolean).join(' · '); return '<div class="' + (l.n < 0 ? 'cr' : '') + '"><span>' + E(lbl(I.by[l.a])) + (x ? ' <small>' + E(x) + '</small>' : '') + '</span><b>' + (l.n > 0 ? M(l.n) : '') + '</b><b>' + (l.n < 0 ? M(-l.n) : '') + '</b></div>'; }).join('') + '</div>'; }
  function view(id) {
    const c = co(), I = ix(c), e = entries(c, true).find((x) => x.id === id); if (!e) return;
    const A = { doc: () => btn('👁 ' + T('افتح المستند', 'Open document'), "closeModal('gl-modal');viewDoc(" + e.ref + ')', 'primary'), exp: () => btn('📉 ' + T('افتح المصروفات', 'Open expenses'), "closeModal('gl-modal');_pfM='" + e.date.slice(0, 7) + "';nav('profit')", 'primary'), bill: () => btn('✎ ' + T('افتح الفاتورة', 'Open bill'), "Ledger.billForm('" + e.ref + "')", 'primary') + btn('🗑', "Ledger.billDel('" + e.ref + "')", 'danger'), pay: () => btn('🗑 ' + T('حذف السداد', 'Delete payment'), "Ledger.payDel('" + e.ref + "')", 'danger'), open: () => btn('✎ ' + T('تعديل الأرصدة', 'Edit balances'), 'Ledger.openForm()', 'primary'), cob: () => '', sob: () => '', dep: () => btn('🏗 ' + T('افتح الأصل', 'Open asset'), "nav('assets');Ledger.faForm('" + e.ref + "')", 'primary'), rcr: () => btn('🔁 ' + T('القيود المتكررة', 'Recurring entries'), "closeModal('gl-modal');Ledger.cl('rcr')", 'primary'),
      je: () => e.close ? btn('🔒 ' + T('إقفال السنة', 'Year closing'), "closeModal('gl-modal');Ledger.cl('year')", 'primary') : e.fa ? btn('🏗 ' + T('افتح الأصل', 'Open asset'), "nav('assets');Ledger.faForm('" + e.fa + "')", 'primary') : btn('✎ ' + T('تعديل', 'Edit'), "Ledger.jeForm('" + e.ref + "')", 'primary') + (e.draft ? '' : btn('↩️ ' + T('عكس القيد', 'Reverse'), "Ledger.jeRev('" + e.ref + "')")) + btn('📋 ' + T('نسخ', 'Copy'), "Ledger.jeForm('" + e.ref + "',1)") + (e.draft ? '' : btn('🔁 ' + T('كرّره', 'Repeat'), "Ledger.rcrForm('','" + e.ref + "')")) + btn('🗑', "Ledger.jeDel('" + e.ref + "')", 'danger') }[e.src]();
    modal(E(e.no === '—' ? srcName(e) : e.no), '<p style="margin-bottom:8px">' + E(e.date) + ' · ' + E(e.memo) + '</p><div class="gl-e">' + lines(I, e) + '</div><div class="btn-row">' + A + btn('🖨 ' + T('طباعة السند', 'Print voucher'), "Ledger.jePrint('" + id + "')") + '</div>', 680);
  }
  let J = null;
  function jeForm(id, copy) {
    const c = co(), j = id && D.je.find((x) => x.id === id); if (j && !copy && locked(c, j.date)) return;
    J = j ? JSON.parse(JSON.stringify(j)) : { date: today(), memo: '', lines: [{ n: 0 }, { n: 0 }] }; if (copy) { delete J.id; delete J.no; delete J.draft; J.date = today(); }
    const I = ix(c); J.rows = J.lines.map((l) => ({ t: l.a ? lbl(I.by[l.a]) : '', d: l.n > 0 ? l.n : '', c: l.n < 0 ? -l.n : '', m: l.m || '', p: l.p || '', cc: l.cc || '' }));
    modal((J.id ? '✎ ' + E(J.no) : '➕ ' + T('قيد يومية', 'Journal entry')), accList(I, (a) => a.role !== 'ar') + '<div class="form-grid two">' + fg(T('التاريخ', 'Date'), inp('gj-d', J.date, 'type="date"')) + fg(T('البيان', 'Description'), inp('gj-m', J.memo, 'placeholder="' + T('مثال: إيداع رأس المال في البنك', 'Example: capital deposited in the bank') + '"')) + '</div><div id="gj-r" style="margin-top:12px"></div><div class="btn-row">' + btn('＋ ' + T('سطر', 'Line'), 'Ledger.jeAdd()', 'sm') + '</div><div id="gj-s" class="gl-sum"></div><div class="btn-row">' + btn('💾 ' + T('ترحيل القيد', 'Post entry'), 'Ledger.jeSave()', 'primary') + btn('📝 ' + T('حفظ كمسودة', 'Save as draft'), 'Ledger.jeSave(1)') + '</div>', 860);
    jeDraw();
  }
  function jeDraw() {
    const c = co(), I = ix(c), hasCC = mine('cc', c).length;
    $('gj-r').innerHTML = J.rows.map((r, i) => { const a = findAcc(I, r.t), ap = a && a.role === 'ap'; return '<div class="gl-r' + (hasCC ? ' cc' : '') + '"><input list="gl-accs" value="' + E(r.t) + '" placeholder="' + T('الحساب: اكتب الاسم أو الكود', 'Account: type a name or code') + '" onchange="Ledger.jeIn(' + i + ",'t',this.value,1)\">" + '<input type="number" step="any" min="0" value="' + r.d + '" placeholder="' + T('مدين', 'Debit') + '" oninput="Ledger.jeIn(' + i + ",'d',this.value)\">" + '<input type="number" step="any" min="0" value="' + r.c + '" placeholder="' + T('دائن', 'Credit') + '" oninput="Ledger.jeIn(' + i + ",'c',this.value)\">" + (ap ? '<select onchange="Ledger.jeIn(' + i + ",'p',this.value)\"><option value=\"\">" + T('— المورد —', '— Supplier —') + '</option>' + mine('sup', c).map((x) => opt(x.id, x.name, r.p)).join('') + '</select>' : '<input value="' + E(r.m) + '" placeholder="' + T('ملاحظة السطر', 'Line note') + '" oninput="Ledger.jeIn(' + i + ",'m',this.value)\">") + ccSel(c, r.cc, 'onchange="Ledger.jeIn(' + i + ",'cc',this.value)\"") + '<button class="del-btn" aria-label="' + T('حذف السطر', 'Delete line') + '" onclick="Ledger.jeCut(' + i + ')">✕</button></div>'; }).join('');
    jeSum();
  }
  function jeIn(i, k, v, re) { const r = J.rows[i]; const ap = k === 't' && (findAcc(ix(co()), r.t) || {}).role === 'ap'; r[k] = v; if (k === 'd' && +v) r.c = ''; if (k === 'c' && +v) r.d = ''; if (re) { const a = findAcc(ix(co()), v); if (!!(a && a.role === 'ap') !== ap) return jeDraw(); if (a) { r.t = lbl(a); $('gj-r').children[i].querySelector('input').value = r.t; } return; } /* لا نعيد الرسم إلا عند الحاجة حتى لا يضيع مكان المؤشر */ if ((k === 'd' || k === 'c') && +v) { const el = $('gj-r').children[i].querySelectorAll('input[type=number]')[k === 'd' ? 1 : 0]; el.value = ''; } jeSum(); }
  function jeSum() { const d = R(J.rows.reduce((a, r) => a + (+r.d || 0), 0)), c = R(J.rows.reduce((a, r) => a + (+r.c || 0), 0)), x = R(d - c); $('gj-s').innerHTML = T('مدين ', 'Debit ') + M(d) + ' · ' + T('دائن ', 'Credit ') + M(c) + ' · ' + (d && !x ? '✅ ' + T('متوازن', 'Balanced') : '⚠️ ' + T('الفرق ', 'Difference ') + M(Math.abs(x))); }
  function jeSave(draft) {
    const c = co(), I = ix(c), date = val('gj-d'), memo = val('gj-m').trim(), L = []; if (badDate(date) || locked(c, date)) return;
    for (const r of J.rows) {
      const n = R((+r.d || 0) - (+r.c || 0)); if (!r.t.trim() && !n) continue; const a = findAcc(I, r.t);
      if ((+r.d || 0) < 0 || (+r.c || 0) < 0) return alert(T('اكتب مبالغ موجبة فقط', 'Enter positive amounts only'));
      if (!a) return alert(T('الحساب غير موجود: ', 'Account not found: ') + (r.t || '؟') + '\n' + T('اختر من القائمة حساباً ما تحته حسابات فرعية.', 'Pick an account from the list that has no sub-accounts.'));
      if (a.role === 'ar') return alert(T('حساب العملاء بيتحرك من الفواتير والإيصالات وإشعارات الدائن فقط، عشان كشف حساب العميل يفضل مطابق.', 'The customers account moves only through invoices, receipts and credit notes, so customer statements stay correct.'));
      if (a.role === 'ap' && !r.p) return alert(T('اختر المورد في سطر حساب الموردين', 'Choose the supplier on the suppliers line'));
      if (!n && !draft) return alert(T('اكتب مبلغ السطر: ', 'Enter an amount for: ') + r.t);
      const l = { a: a.id, n }; if (r.m && a.role !== 'ap') l.m = r.m; if (a.role === 'ap') l.p = r.p; if (r.cc) l.cc = r.cc; L.push(l);
    }
    if (!draft) { if (L.length < 2) return alert(T('القيد يحتاج سطرين على الأقل', 'An entry needs at least two lines')); if (Math.abs(L.reduce((a, l) => a + l.n, 0)) >= 0.0005) return alert(T('القيد غير متوازن: لازم مجموع المدين يساوي الدائن.', 'The entry does not balance: total debit must equal total credit.')); }
    const S = setOf(c), o = { date, memo, lines: L, at: new Date().toISOString() }, old = J.id && D.je.find((x) => x.id === J.id);
    if (old) { Object.assign(old, o); if (draft) old.draft = true; else delete old.draft; } else { o.id = uid(); o.co = c; o.no = nextNo(S, 'JV'); if (draft) o.draft = true; D.je.push(o); }
    if (save('je', 'acc', 'set')) done(draft ? T('حُفظت المسودة', 'Draft saved') : T('تم ترحيل القيد', 'Entry posted'));
  }
  function jeDel(id) { const j = D.je.find((x) => x.id === id); if (locked(j.co, j.date) || !confirm(T('حذف القيد ' + j.no + '؟', 'Delete entry ' + j.no + '?'))) return; D.je = D.je.filter((x) => x.id !== id); if (save('je')) done(); }
  function jeRev(id) { const j = D.je.find((x) => x.id === id), c = j.co; if (locked(c, today()) || !confirm(T('إنشاء قيد عكسي بتاريخ اليوم؟', 'Create a reversing entry dated today?'))) return; D.je.push({ id: uid(), co: c, no: nextNo(setOf(c), 'JV'), date: today(), memo: T('عكس القيد ', 'Reversal of ') + j.no + (j.memo ? ' · ' + j.memo : ''), rev: j.id, at: new Date().toISOString(), lines: j.lines.map((l) => ({ ...l, n: -l.n })) }); if (save('je', 'acc', 'set')) done(T('تم إنشاء القيد العكسي', 'Reversing entry created')); }

  /* سندات القبض والصرف والتحويل: نماذج مبسطة تنتج قيداً */
  const PRE = { rv: [['capital', T2('رأس مال من المالك', 'Capital from the owner'), '31'], ['loan', T2('قرض بنكي', 'Bank loan'), '221'], ['other', T2('إيراد آخر', 'Other income'), '49']], pv: [['asset', T2('شراء أصل', 'Buy an asset'), '124'], ['draw', T2('مسحوبات المالك', 'Owner drawings'), '32'], ['adv', T2('سلفة موظف', 'Employee advance'), '1132'], ['fee', T2('رسوم بنكية', 'Bank charges'), '5301'], ['loan', T2('سداد قرض', 'Loan repayment'), '221']] };
  function T2(a, e) { return [a, e]; }
  const defAcc = (I, code) => I.leaf.find((a) => a.id.endsWith('-' + code)) || I.leaf.find((a) => a.code === code);
  function vForm(k, from) {
    const c = co(), I = ix(c), ttl = { rv: '📥 ' + T('سند قبض', 'Receipt voucher'), pv: '📤 ' + T('سند صرف', 'Payment voucher'), tr: '🔁 ' + T('تحويل بين الحسابات', 'Transfer between accounts') }[k];
    const banks = cashList(I), a1 = from || I.role.cash, a2 = (banks.find((a) => a.id !== a1) || {}).id;
    modal(ttl, accList(I, (a) => !I.cash[a.id] && !['ar', 'ap'].includes(a.role)) + (k === 'tr' ? '<div class="form-grid two">' + fg(T('من حساب', 'From'), cashSel('gv-a', a1, I)) + fg(T('إلى حساب', 'To'), cashSel('gv-b', a2, I)) + '</div>' : '<div class="gl-bar">' + PRE[k].map((p) => { const a = defAcc(I, p[2]); return a ? btn(T(p[1][0], p[1][1]), "document.getElementById('gv-x').value='" + E(lbl(a)).replace(/&#39;/g, "\\'") + "'", 'sm') : ''; }).join('') + '</div><div class="form-grid two">' + fg(k === 'rv' ? T('دخل في', 'Received into') : T('انصرف من', 'Paid from'), cashSel('gv-a', a1, I)) + fg(k === 'rv' ? T('مقابل حساب (مصدر المبلغ)', 'Against account (source)') : T('على حساب (سبب الصرف)', 'Against account (reason)'), '<input id="gv-x" list="gl-accs" placeholder="' + T('اكتب الاسم أو الكود', 'Type a name or code') + '">') + '</div>') +
      '<div class="form-grid two" style="margin-top:10px">' + fg(T('المبلغ', 'Amount'), inp('gv-n', '', 'type="number" step="any" min="0"')) + fg(T('التاريخ', 'Date'), inp('gv-d', today(), 'type="date"')) + '</div><div class="form-grid two" style="margin-top:10px">' + fg(T('البيان', 'Description'), inp('gv-m', '')) + (k !== 'tr' && mine('cc', c).length ? fg(T('مركز التكلفة', 'Cost center'), ccSel(c, '', 'id="gv-cc"')) : '') + '</div>' +
      '<p class="gl-hint">' + (k === 'rv' ? T('تحصيل من عميل؟ استخدم «إيصال استلام» عشان ينقص من حسابه.', 'Collecting from a customer? Use a receipt so it reduces their balance.') : k === 'pv' ? T('سداد لمورد؟ استخدم صفحة «الموردون والمشتريات».', 'Paying a supplier? Use the Suppliers & purchases page.') : '') + '</p><div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), "Ledger.vSave('" + k + "')", 'primary') + '</div>', 640);
  }
  function vSave(k) {
    const c = co(), I = ix(c), n = R(+val('gv-n')), d = val('gv-d'), a = val('gv-a'); if (badDate(d) || locked(c, d)) return; if (!(n > 0)) return alert(T('اكتب المبلغ', 'Enter the amount'));
    let b, memo = val('gv-m').trim(), cc = val('gv-cc');
    if (k === 'tr') { b = val('gv-b'); if (a === b) return alert(T('اختر حسابين مختلفين', 'Choose two different accounts')); memo = memo || T('تحويل من ', 'Transfer from ') + nm(I.by[a]) + T(' إلى ', ' to ') + nm(I.by[b]); } else { const x = findAcc(I, val('gv-x')); if (!x || ['ar', 'ap'].includes(x.role)) return alert(T('اختر الحساب من القائمة', 'Choose the account from the list')); b = x.id; memo = memo || nm(x); }
    const L = k === 'rv' ? [{ a, n }, { a: b, n: -n }] : k === 'pv' ? [{ a: b, n }, { a, n: -n }] : [{ a: b, n }, { a, n: -n }]; if (cc) L.find((l) => l.a === b).cc = cc;
    D.je.push({ id: uid(), co: c, no: nextNo(setOf(c), k.toUpperCase()), date: d, memo, at: new Date().toISOString(), lines: L }); if (save('je', 'acc', 'set')) done(T('تم حفظ السند', 'Voucher saved'));
  }

  /* ---------- 3) الموردون والمشتريات ---------- */
  let supTab = 'sup', supQ = '';
  function supBal(c) {
    const I = ix(c), B = {}; mine('sup', c).forEach((s) => { B[s.id] = { bal: 0, bills: [], paid: 0 }; });
    entries(c).forEach((e) => e.lines.forEach((l) => { if (l.a !== I.role.ap || !B[l.p]) return; const x = B[l.p]; x.bal -= l.n; if (l.n < 0) x.bills.push({ due: e.src === 'bill' ? (D.bill.find((b) => b.id === e.ref) || {}).due || e.date : e.date, n: -l.n }); else x.paid += l.n; }));
    Object.values(B).forEach((x) => { let p = x.paid; x.late = 0; x.bills.sort((a, b) => a.due.localeCompare(b.due)).forEach((b) => { const u = Math.min(p, b.n); p -= u; if (b.due < today()) x.late += b.n - u; }); });
    return B;
  }
  function rSup() {
    const o = $('suppliers-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; }
    const c = co(), S = mine('sup', c), B = supBal(c), tot = S.reduce((a, s) => a + Math.max(B[s.id].bal, 0), 0), late = S.reduce((a, s) => a + B[s.id].late, 0), ym = today().slice(0, 7), pm = mine('bill', c).filter((b) => b.date.startsWith(ym)).reduce((a, b) => a + (b.ret ? -1 : 1) * b.total, 0), q = norm(supQ);
    const tb = (k, l) => '<button class="' + (supTab === k ? 'on' : '') + '" onclick="Ledger.supTab(\'' + k + '\')">' + l + '</button>', th = (a) => '<thead><tr>' + a.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead>', nameOf = (id) => (S.find((x) => x.id === id) || {}).name || '';
    let body;
    if (supTab === 'sup') body = S.filter((s) => !q || norm(s.name + s.phone + s.vat).includes(q)).sort((a, b) => B[b.id].bal - B[a.id].bal).map((s) => { const x = B[s.id]; return '<div class="dbt" style="--c:' + (x.late > EPS ? '#E24B4A' : x.bal > EPS ? '#BA7517' : '#1D9E75') + '"><div><div class="n">' + E(s.name) + '</div><div class="m">' + (s.phone ? '<span dir="ltr">📱 ' + E(s.phone) + '</span>' : '') + (s.vat ? '<span>' + T('الرقم الضريبي ', 'Tax no. ') + E(s.vat) + '</span>' : '') + (x.late > EPS ? '<span class="age">' + T('مستحق الآن ', 'Due now ') + M(x.late) + '</span>' : '') + '</div></div><div class="a">' + M(x.bal) + '<small>' + (x.bal < -EPS ? T('ليك عنده', 'They owe you') : T('عليك له', 'You owe')) + '</small></div><div class="act">' + btn('🧾 ' + T('فاتورة شراء', 'Purchase bill'), "Ledger.billForm('','" + s.id + "')", 'sm primary') + btn('💸 ' + T('سداد', 'Pay'), "Ledger.payForm('" + s.id + "')", 'sm') + btn('📄 ' + T('كشف حساب', 'Statement'), "Ledger.supSt('" + s.id + "')", 'sm') + btn('✎', "Ledger.supForm('" + s.id + "')", 'sm') + '</div></div>'; }).join('') || '<div class="card" style="text-align:center;padding:30px"><div style="font-size:40px">🏭</div><b>' + T('ما في موردين', 'No suppliers') + '</b><p style="margin-top:6px;color:var(--text2)">' + T('أضف مورد، أو استوردهم كلهم من Excel.', 'Add a supplier, or import them all from Excel.') + '</p></div>';
    else if (supTab === 'bill') body = '<div class="card"><div class="tbl-wrap"><table class="lst">' + th([T('الرقم', 'No.'), T('التاريخ', 'Date'), T('المورد', 'Supplier'), T('مرجع المورد', 'Supplier ref.'), T('الاستحقاق', 'Due'), T('الإجمالي', 'Total'), '']) + '<tbody>' + (mine('bill', c).filter((b) => !q || norm(b.no + b.ref + nameOf(b.sup)).includes(q)).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no)).slice(0, 300).map((b) => '<tr><td><b>' + E(b.no) + '</b></td><td>' + E(b.date) + '</td><td>' + E(nameOf(b.sup)) + '</td><td>' + E(b.ref) + '</td><td>' + E(b.due) + '</td><td><b>' + M(b.ret ? -b.total : b.total) + '</b></td><td style="white-space:nowrap">' + btn('✎', "Ledger.billForm('" + b.id + "')", 'sm') + ' ' + btn('🗑', "Ledger.billDel('" + b.id + "')", 'sm danger') + '</td></tr>').join('') || '<tr><td colspan="7" style="text-align:center;padding:20px">' + T('ما في فواتير شراء', 'No purchase bills') + '</td></tr>') + '</tbody></table></div></div>';
    else body = '<div class="card"><div class="tbl-wrap"><table class="lst">' + th([T('الرقم', 'No.'), T('التاريخ', 'Date'), T('المورد', 'Supplier'), T('من حساب', 'From'), T('المبلغ', 'Amount'), '']) + '<tbody>' + (mine('pay', c).filter((x) => !q || norm(x.no + nameOf(x.sup)).includes(q)).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no)).slice(0, 300).map((x) => '<tr><td><b>' + E(x.no) + '</b></td><td>' + E(x.date) + '</td><td>' + E(nameOf(x.sup)) + '</td><td>' + E(nm(ix(c).by[x.acc])) + '</td><td><b>' + M(x.amt) + '</b></td><td style="white-space:nowrap">' + btn('🖨', "Ledger.jePrint('pay" + x.id + "')", 'sm') + ' ' + btn('🗑', "Ledger.payDel('" + x.id + "')", 'sm danger') + '</td></tr>').join('') || '<tr><td colspan="6" style="text-align:center;padding:20px">' + T('ما في سداد مسجل', 'No payments') + '</td></tr>') + '</tbody></table></div></div>';
    o.innerHTML = coBar(btn('➕ ' + T('مورد جديد', 'New supplier'), 'Ledger.supForm()', 'primary') + btn('🧾 ' + T('فاتورة شراء', 'Purchase bill'), 'Ledger.billForm()') + btn('↩️ ' + T('مرتجع', 'Return'), "Ledger.billForm('','',1)") + btn('💸 ' + T('سداد', 'Pay'), 'Ledger.payForm()') + btn('📥 Excel', "nav('import');imTab('sup')")) +
      '<div class="mz-tiles">' + tile(T('عليك للموردين', 'You owe suppliers'), M(tot), '#BA7517') + tile(T('مستحق الآن', 'Due now'), M(late), '#E24B4A') + tile(T('مشتريات الشهر', 'Purchases this month'), M(pm), '#185FA5') + tile(T('عدد الموردين', 'Suppliers'), S.length, '#0F6E56', '&nbsp;') + '</div><div class="gl-bar"><div class="mz-tabs" style="margin:0">' + tb('sup', T('الموردون', 'Suppliers')) + tb('bill', T('فواتير الشراء', 'Purchase bills')) + tb('pay', T('السداد', 'Payments')) + '</div><input id="sup-q" value="' + E(supQ) + '" placeholder="🔍 ' + T('بحث', 'Search') + '" oninput="Ledger.supQ(this.value)" style="flex:1;min-width:150px"></div>' + body;
  }
  function supForm(id) {
    const s = D.sup.find((x) => x.id === id) || {};
    modal(s.id ? '✎ ' + E(s.name) : '➕ ' + T('مورد جديد', 'New supplier'), '<div class="form-grid two">' + fg(T('اسم المورد', 'Supplier name'), inp('gp-n', s.name || '')) + fg(T('الجوال', 'Phone'), inp('gp-p', s.phone || '', 'dir="ltr"')) + fg(T('الرقم الضريبي', 'Tax number'), inp('gp-v', s.vat || '', 'dir="ltr"')) + fg(T('الإيميل', 'Email'), inp('gp-e', s.email || '', 'dir="ltr"')) + fg(T('العنوان', 'Address'), inp('gp-a', s.addr || '')) + fg(T('البنك / الآيبان', 'Bank / IBAN'), inp('gp-i', s.iban || '', 'dir="ltr"')) + fg(T('رصيد سابق عليك له', 'Previous balance you owe'), inp('gp-o', s.ob || '', 'type="number" step="any"')) + fg(T('تاريخ الرصيد', 'Balance date'), inp('gp-d', s.obDate || today().slice(0, 4) + '-01-01', 'type="date"')) + '</div><div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), "Ledger.supSave('" + (s.id || '') + "')", 'primary') + (s.id ? btn('🗑 ' + T('حذف', 'Delete'), "Ledger.supDel('" + s.id + "')", 'danger') : '') + '</div>', 620);
  }
  function supSave(id) {
    const c = co(), n = val('gp-n').trim(), s = D.sup.find((x) => x.id === id), o = { name: n, phone: val('gp-p').trim(), vat: val('gp-v').trim(), email: val('gp-e').trim(), addr: val('gp-a').trim(), iban: val('gp-i').trim(), ob: R(+val('gp-o') || 0), obDate: val('gp-d') };
    if (!n) return alert(T('اكتب اسم المورد', 'Enter the supplier name')); if (mine('sup', c).some((x) => x.id !== id && norm(x.name) === norm(n))) return alert(T('المورد موجود من قبل', 'This supplier already exists'));
    if ((o.ob || (s && s.ob)) && (!s || s.ob !== o.ob || s.obDate !== o.obDate) && (badDate(o.obDate) || locked(c, o.obDate) || (s && s.ob && locked(c, s.obDate)))) return;
    if (s) Object.assign(s, o); else D.sup.push(Object.assign({ id: uid(), co: c }, o)); if (save('sup', 'acc', 'set')) done(T('تم حفظ المورد', 'Supplier saved'));
  }
  function supDel(id) { const s = D.sup.find((x) => x.id === id); if (s.ob || D.bill.some((b) => b.sup === id) || D.pay.some((p) => p.sup === id) || D.je.concat(D.rcr).some((j) => j.lines.some((l) => l.p === id))) return alert(T('المورد عليه حركة، ما بيتحذف.', 'This supplier has activity and cannot be deleted.')); if (!confirm(T('حذف المورد؟', 'Delete this supplier?'))) return; D.sup = D.sup.filter((x) => x.id !== id); if (save('sup')) done(); }

  let P = null;
  function billForm(id, sup, ret) {
    const c = co(), I = ix(c), b = D.bill.find((x) => x.id === id); if (b && locked(c, b.date)) return; if (!mine('sup', c).length) { alert(T('أضف المورد أولاً', 'Add the supplier first')); return supForm(); }
    P = b ? JSON.parse(JSON.stringify(b)) : { sup: sup || '', ref: '', date: today(), due: today(), note: '', ret: !!ret, lines: [{ a: I.role.inv, desc: '', q: 1, p: '', v: VATR > 0 }] };
    P.lines.forEach((l) => { l.t = l.t || lbl(I.by[l.a]); }); const pd = b && D.pay.find((x) => x.bill === b.id);
    modal((P.ret ? '↩️ ' + T('مرتجع مشتريات', 'Purchase return') : '🧾 ' + T('فاتورة شراء', 'Purchase bill')) + (P.no ? ' ' + E(P.no) : ''), accList(I, (a) => !I.cash[a.id] && !['ar', 'ap', 'vatin', 'vatout', 'open', 're'].includes(a.role)) + '<datalist id="gl-items">' + stock.filter((s) => s.co === c).map((s) => '<option value="' + E(s.name) + '">').join('') + '</datalist>' +
      '<div class="form-grid two">' + fg(T('المورد', 'Supplier'), supSel('gb-s', P.sup, c)) + fg(T('رقم فاتورة المورد', 'Supplier invoice no.'), inp('gb-r', P.ref)) + fg(T('التاريخ', 'Date'), inp('gb-d', P.date, 'type="date"')) + fg(T('تاريخ الاستحقاق', 'Due date'), inp('gb-u', P.due, 'type="date"')) + '</div><div id="gb-l" style="margin-top:12px"></div><div class="btn-row">' + btn('＋ ' + T('سطر', 'Line'), 'Ledger.billAdd()', 'sm') + '</div><p class="gl-hint">' + T('لو السطر على «مخزون البضاعة»، الكمية والتكلفة بيتحدثوا في صفحة المخزون. اختر حساباً تاني للمصروفات والأصول.', 'Lines on "Merchandise inventory" update quantity and cost on the Inventory page. Choose another account for expenses and assets.') + '</p><div id="gb-t" class="gl-sum"></div>' +
      '<div class="form-grid two">' + (P.ret ? '' : fg(T('الدفع', 'Payment'), '<select id="gb-p"><option value="">' + T('آجل (على الحساب)', 'On credit') + '</option>' + cashList(I).map((a) => opt(a.id, T('مدفوعة من ', 'Paid from ') + nm(a), pd ? pd.acc : '')).join('') + '</select>')) + fg(T('ملاحظة', 'Note'), inp('gb-n', P.note)) + '</div><div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), 'Ledger.billSave()', 'primary') + '</div>', 900);
    billDraw();
  }
  function billDraw() {
    const c = co(); $('gb-l').innerHTML = P.lines.map((l, i) => '<div class="gl-r b' + (mine('cc', c).length ? ' cc' : '') + '"><input list="gl-accs" value="' + E(l.t) + '" aria-label="' + T('الحساب', 'Account') + '" onchange="Ledger.billIn(' + i + ",'t',this.value)\">" + '<input list="gl-items" value="' + E(l.desc) + '" placeholder="' + T('الصنف أو الوصف', 'Item or description') + '" oninput="Ledger.billIn(' + i + ",'desc',this.value)\">" + '<input type="number" step="any" min="0" value="' + l.q + '" placeholder="' + T('الكمية', 'Qty') + '" oninput="Ledger.billIn(' + i + ",'q',this.value)\">" + '<input type="number" step="any" min="0" value="' + l.p + '" placeholder="' + T('السعر قبل الضريبة', 'Price before tax') + '" oninput="Ledger.billIn(' + i + ",'p',this.value)\">" + (VATR ? '<label class="gl-cb"><input type="checkbox"' + (l.v ? ' checked' : '') + ' onchange="Ledger.billIn(' + i + ",'v',this.checked)\"> " + VATP + '%</label>' : '<span></span>') + ccSel(c, l.cc, 'onchange="Ledger.billIn(' + i + ",'cc',this.value)\"") + '<button class="del-btn" aria-label="' + T('حذف السطر', 'Delete line') + '" onclick="Ledger.billCut(' + i + ')">✕</button></div>').join(''); billSum();
  }
  const r2d = (x) => { const k = Math.pow(10, Math.max(DEC, 2)); return Math.round((x + Number.EPSILON) * k) / k; };
  function billCalc(rate) { let sub = 0, vat = 0; P.lines.forEach((l) => { l.net = r2d((+l.q || 0) * (+l.p || 0)); sub += l.net; if (l.v) vat += r2d(l.net * rate); }); return { sub: r2d(sub), vat: r2d(vat), total: r2d(sub + vat) }; }
  const pRate = () => (P.rate != null ? P.rate : VATR);
  function billSum() { const x = billCalc(pRate()); $('gb-t').innerHTML = T('قبل الضريبة ', 'Before tax ') + M(x.sub) + (VATR ? ' · ' + T('الضريبة ', 'Tax ') + M(x.vat) : '') + ' · <b>' + T('الإجمالي ', 'Total ') + M(x.total) + '</b>'; }
  // تحديث المخزون بمتوسط التكلفة المرجح. s = 1 إضافة، -1 إلغاء
  function stockMove(b, s) {
    const I = ix(b.co); let ch = 0; if (b.ret) s = -s;
    b.lines.forEach((l) => {
      const n = (l.desc || '').trim(), q = +l.q || 0; if (l.a !== I.role.inv || !n || !q) return; let x = stock.find((k) => k.co === b.co && k.name.trim() === n);
      if (!x) { x = { id: Sync.id(), co: b.co, name: n, qty: 0, min: 0, cost: 0, price: 0 }; stock.push(x); }
      const old = +x.qty || 0, nw = old + s * q; if (s > 0) x.cost = old > 0 ? (old * (+x.cost || 0) + q * l.p) / nw : +l.p; else if (nw > 0) { const k = (old * (+x.cost || 0) - q * l.p) / nw; if (k > 0) x.cost = k; }
      x.cost = Math.round(x.cost * 1e4) / 1e4; x.qty = Math.round(nw * 1e6) / 1e6; ch = 1;
    });
    if (ch) saveStock();
  }
  function billSave() {
    const c = co(), I = ix(c), S = setOf(c), sup = val('gb-s'), date = val('gb-d'), due = val('gb-u') || date; if (!sup) return alert(T('اختر المورد', 'Choose the supplier')); if (badDate(date) || locked(c, date)) return;
    const L = []; for (const l of P.lines) { if (!(+l.q * +l.p)) continue; if (+l.q < 0 || +l.p < 0) return alert(T('اكتب مبالغ موجبة فقط', 'Enter positive amounts only')); const a = findAcc(I, l.t); if (!a || ['ar', 'ap'].includes(a.role)) return alert(T('الحساب غير موجود: ', 'Account not found: ') + l.t); if (a.role === 'inv' && !(l.desc || '').trim()) return alert(T('اكتب اسم الصنف في سطر المخزون', 'Enter the item name on the inventory line')); L.push({ a: a.id, desc: (l.desc || '').trim(), q: +l.q, p: +l.p, v: !!l.v, cc: l.cc || '' }); }
    if (!L.length) return alert(T('أضف سطراً فيه كمية وسعر', 'Add a line with quantity and price')); P.lines = L; const rate = pRate(), t = billCalc(rate), ref = val('gb-r').trim();
    if (ref && mine('bill', c).some((b) => b.id !== P.id && b.sup === sup && b.ref === ref && !b.ret === !P.ret) && !confirm(T('رقم فاتورة المورد ده مسجل من قبل. نحفظ برضو؟', 'This supplier invoice number is already recorded. Save anyway?'))) { P.lines.forEach((l) => { l.t = lbl(I.by[l.a]); }); return; }
    const old = D.bill.find((x) => x.id === P.id), o = { sup, ref, date, due, note: val('gb-n').trim(), lines: P.lines, rate, sub: t.sub, vat: t.vat, total: t.total, at: new Date().toISOString() }; if (P.ret) o.ret = true;
    let b; if (old) { stockMove(old, -1); b = Object.assign(old, o); } else { b = Object.assign({ id: uid(), co: c, no: nextNo(S, P.ret ? 'PRT' : 'PUR') }, o); D.bill.push(b); } stockMove(b, 1);
    const acc = val('gb-p'), pd = D.pay.find((x) => x.bill === b.id); if (acc) { const v = { sup, acc, date, amt: t.total }; if (pd) Object.assign(pd, v); else D.pay.push(Object.assign({ id: uid(), co: c, no: nextNo(S, 'PAY'), bill: b.id, note: b.no }, v)); } else if (pd) D.pay = D.pay.filter((x) => x !== pd);
    if (save('bill', 'pay', 'acc', 'set')) done(T('تم حفظ الفاتورة ', 'Bill saved: ') + b.no);
  }
  function billDel(id) { const b = D.bill.find((x) => x.id === id); if (locked(b.co, b.date) || !confirm(T('حذف ' + b.no + '؟ الكميات والسداد المرتبط بيها بيرجعوا.', 'Delete ' + b.no + '? Its stock quantities and linked payment are reversed.'))) return; stockMove(b, -1); D.bill = D.bill.filter((x) => x !== b); D.pay = D.pay.filter((x) => x.bill !== id); if (save('bill', 'pay')) done(); }
  function payForm(sup) {
    const c = co(), I = ix(c), b = sup ? supBal(c)[sup].bal : 0; if (!mine('sup', c).length) { alert(T('أضف المورد أولاً', 'Add the supplier first')); return supForm(); }
    modal('💸 ' + T('سداد لمورد', 'Pay a supplier'), '<div class="form-grid two">' + fg(T('المورد', 'Supplier'), supSel('gy-s', sup, c)) + fg(T('من حساب', 'From account'), cashSel('gy-a', I.role.bank, I)) + fg(T('المبلغ', 'Amount'), inp('gy-n', b > 0 ? R(b) : '', 'type="number" step="any" min="0"')) + fg(T('التاريخ', 'Date'), inp('gy-d', today(), 'type="date"')) + '</div><div style="margin-top:10px">' + fg(T('ملاحظة', 'Note'), inp('gy-m', '')) + '</div><div class="btn-row">' + btn('💾 ' + T('حفظ السداد', 'Save payment'), 'Ledger.paySave()', 'primary') + '</div>');
  }
  function paySave() { const c = co(), sup = val('gy-s'), n = R(+val('gy-n')), d = val('gy-d'); if (!sup) return alert(T('اختر المورد', 'Choose the supplier')); if (!(n > 0)) return alert(T('اكتب المبلغ', 'Enter the amount')); if (badDate(d) || locked(c, d)) return; D.pay.push({ id: uid(), co: c, no: nextNo(setOf(c), 'PAY'), sup, acc: val('gy-a'), date: d, amt: n, note: val('gy-m').trim(), at: new Date().toISOString() }); if (save('pay', 'acc', 'set')) done(T('تم حفظ السداد', 'Payment saved')); }
  function payDel(id) { const x = D.pay.find((p) => p.id === id); if (locked(x.co, x.date) || !confirm(T('حذف السداد ' + x.no + '؟', 'Delete payment ' + x.no + '?'))) return; D.pay = D.pay.filter((p) => p !== x); if (save('pay')) done(); }

  /* ---------- 4) البنوك والصناديق ---------- */
  function rBanks() {
    const o = $('banks-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; }
    const c = co(), I = ix(c), B = balances(c), L = cashList(I), sum = (k) => L.filter((a) => I.cash[a.id] === k).reduce((x, a) => x + (B[a.id] || { n: 0 }).n, 0), grp = (k) => I.all.find((a) => a.cash === k).id;
    o.innerHTML = coBar(btn('🏦 ' + T('إضافة بنك', 'Add bank'), "Ledger.accForm('','" + grp('bank') + "')", 'primary') + btn('💵 ' + T('إضافة صندوق', 'Add cash box'), "Ledger.accForm('','" + grp('cash') + "')") + btn('📥 ' + T('سند قبض', 'Receipt voucher'), "Ledger.vForm('rv')") + btn('📤 ' + T('سند صرف', 'Payment voucher'), "Ledger.vForm('pv')") + btn('🔁 ' + T('تحويل', 'Transfer'), "Ledger.vForm('tr')")) +
      '<div class="mz-tiles">' + tile(T('في البنوك', 'In banks'), M(sum('bank')), '#185FA5') + tile(T('في الصناديق', 'In cash boxes'), M(sum('cash')), '#0F6E56') + tile(T('الإجمالي', 'Total'), M(sum('bank') + sum('cash')), '#C9A227') + '</div><div class="gl-cards">' + L.map((a) => { const n = (B[a.id] || { n: 0 }).n; return '<div class="card gl-bk"><div style="display:flex;justify-content:space-between"><b>' + (I.cash[a.id] === 'bank' ? '🏦 ' : '💵 ') + E(nm(a)) + '</b><code>' + E(a.code) + '</code></div>' + (a.iban ? '<small dir="ltr">' + E(a.iban) + '</small>' : '') + '<div class="gl-bn" style="color:' + (n < -EPS ? '#C53030' : 'inherit') + '">' + M(n) + '</div>' + (n < -EPS ? '<small style="color:#C53030">' + T('الرصيد بالسالب. غالباً ناقص الرصيد الافتتاحي أو رأس المال.', 'Below zero. The opening balance or capital is probably missing.') + '</small>' : '') + '<div class="btn-row">' + btn('📄 ' + T('الحركة', 'Activity'), "Ledger.gl('" + a.id + "')", 'sm') + btn('✎', "Ledger.accForm('" + a.id + "')", 'sm') + '</div></div>'; }).join('') + '</div><p class="gl-hint">' + T('الرصيد يشمل الإيصالات والمصروفات وسداد الموردين. الأرصدة اللي كانت عندك قبل البرنامج بتتسجل من ', 'Balances include receipts, expenses and supplier payments. Money you had before using the program goes in ') + '<a href="#" onclick="Ledger.openForm();return false">' + T('الأرصدة الافتتاحية', 'Opening balances') + '</a>.</p>';
  }

  /* ---------- 5) القوائم المالية ---------- */
  const fr = { ag: 'ar', cmp: false, k: 'is', f: '', t: '', acc: '', lv: 0, cc: '', sup: '' };
  const TABS = () => [['is', T('قائمة الدخل', 'Income statement')], ['bs', T('الميزانية العمومية', 'Balance sheet')], ['cf', T('التدفقات النقدية', 'Cash flow')], ['tb', T('ميزان المراجعة', 'Trial balance')], ['gl', T('دفتر الأستاذ', 'General ledger')], ...(VATR ? [['vat', T('ضريبة القيمة المضافة', 'VAT')]] : []), ['ag', T('أعمار الديون', 'Aging')], ['cc', T('مراكز التكلفة', 'Cost centers')]];
  // كل تقرير يرجع { title, sub, cols, rows:[{c:[..], b:عريض, l:مستوى, h:عنوان, id}] } والأرقام تبقى أرقاماً حتى يصدّرها Excel
  function report() {
    const c = co(), I = ix(c), { f, t } = fr, L = entries(c), x = { title: (TABS().find((y) => y[0] === fr.k) || [])[1], sub: fr.k === 'bs' ? T('في ', 'As of ') + t : T('من ', 'From ') + f + T(' إلى ', ' to ') + t, rows: [] }, row = (cells, o) => x.rows.push(Object.assign({ c: cells }, o)), amt = T('المبلغ', 'Amount'), acn = T('الحساب', 'Account');
    const leaf = (t0) => I.leaf.filter((a) => I.type[a.id] === t0);
    const net = (B) => -I.leaf.filter((a) => 'rx'.includes(I.type[a.id])).reduce((s, a) => s + (B[a.id] || { n: 0 }).n, 0);
    // المقارنة: نفس الفترة من السنة السابقة. كل مبلغ في قائمة الدخل والميزانية مصفوفة [الحالي، السابق]
    const back = (d) => { const y = +d.slice(0, 4) - 1, m = d.slice(5, 7); return y + '-' + m + '-' + (d.slice(8) === mEnd(d.slice(0, 7)).slice(8) ? mEnd(y + '-' + m).slice(8) : d.slice(8)); }, cmp = fr.cmp && (fr.k === 'is' || fr.k === 'bs');
    const P2 = cmp ? [[f, t], [back(f), back(t)]] : [[f, t]], vz = () => P2.map(() => 0), vadd = (a, b, k) => a.map((n, i) => R(n + (k || 1) * b[i])), big = (v) => v.some((n) => Math.abs(n) >= EPS), at = (Bs, id, sg) => Bs.map((B) => R(sg * (B[id] || { n: 0 }).n));
    const vcols = () => { x.cols = [acn, cmp ? (fr.k === 'bs' ? t : f + ' / ' + t) : amt, ...(cmp ? [fr.k === 'bs' ? back(t) : back(f) + ' / ' + back(t)] : [])]; }, blank = P2.map(() => '');
    if (fr.k === 'is') {
      const Bs = P2.map(([a, b]) => balances(c, '', b, fr.cc, L.filter((e) => e.date >= a && !e.close))); vcols(); if (fr.cc) x.sub += ' · ' + ccN(fr.cc);
      const sect = (ids, sg, title) => { let s = vz(); row([title, ...blank], { h: 1 }); ids.forEach((a) => { const v = at(Bs, a.id, sg); if (!big(v)) return; s = vadd(s, v); row([lbl(a), ...v], { l: 1, id: a.id }); }); return s; };
      const rv = sect(leaf('r'), -1, T('الإيرادات', 'Revenue')); row([T('صافي الإيرادات', 'Net revenue'), ...rv], { b: 1 }); const cg = sect(leaf('x').filter((a) => a.role === 'cogs' || a.role === 'invd'), 1, T('تكلفة المبيعات', 'Cost of sales')), gp = vadd(rv, cg, -1); row([T('مجمل الربح', 'Gross profit'), ...gp], { b: 1 });
      const ex = sect(leaf('x').filter((a) => a.role !== 'cogs' && a.role !== 'invd'), 1, T('المصروفات', 'Expenses')), np = vadd(gp, ex, -1); row([T('إجمالي المصروفات', 'Total expenses'), ...ex], { b: 1 }); row([np[0] >= 0 ? T('صافي الربح', 'Net profit') : T('صافي الخسارة', 'Net loss'), ...np], { b: 2 });
    } else if (fr.k === 'bs') {
      // قيد الإقفال المؤرخ في نفس يوم الميزانية يُستبعد، فيظهر ربح السنة منفصلاً
      const Ls = P2.map((p) => L.filter((e) => !(e.close && e.date === p[1]))), Bs = P2.map((p, i) => balances(c, '', p[1], '', Ls[i])), prev = P2.map((p, i) => { const ys = yearStart(c, p[1]); return R(net(balances(c, '', '', '', Ls[i].filter((e) => e.date < ys)))); }), now = Bs.map((B, i) => R(net(B) - prev[i])); vcols();
      const top = (t0, sg) => { let s = vz(); const go = (a) => (I.kids[a.id] || [a]).forEach((k) => { if (k !== a && I.kids[k.id]) { const n0 = x.rows.length; row([nm(k), ...blank], { h: 2 }); const z = s; go(k); if (x.rows.length === n0 + 1) x.rows.pop(); else row([T('إجمالي ', 'Total ') + nm(k), ...vadd(s, z, -1)], { b: 1 }); } else { const v = at(Bs, k.id, sg); if (big(v)) { s = vadd(s, v); row([lbl(k), ...v], { l: 1, id: k.id }); } } }); I.all.filter((a) => !a.p && I.type[a.id] === t0).forEach((a) => { row([nm(a), ...blank], { h: 1 }); go(a); }); return s; };
      const A = top('a', 1); row([T('إجمالي الأصول', 'Total assets'), ...A], { b: 2 }); const li = top('l', -1); row([T('إجمالي الخصوم', 'Total liabilities'), ...li], { b: 1 }); let q = top('q', -1);
      if (big(prev)) row([T('أرباح سنوات سابقة غير مقفلة', 'Profit of earlier years not yet closed'), ...prev], { l: 1 }); row([T('ربح السنة الحالية', 'Profit of the current year'), ...now], { l: 1 }); q = vadd(vadd(q, prev), now); row([T('إجمالي حقوق الملكية', 'Total equity'), ...q], { b: 1 }); const tl = vadd(li, q); row([T('إجمالي الخصوم وحقوق الملكية', 'Total liabilities and equity'), ...tl], { b: 2 }); x.ok = A.every((n, i) => Math.abs(n - tl[i]) < 0.02);
    } else if (fr.k === 'cf') {
      // الطريقة المباشرة: نقدية كل قيد تُنسب للحسابات المقابلة لها
      x.cols = [T('البند', 'Item'), amt]; const G = { o: {}, i: {}, n: {} }; let o = 0, ch = 0; const up = (id, end) => { let a = I.by[id]; while (a) { if (a.id.endsWith(end)) return true; a = I.by[a.p]; } return false; };
      const kind = (e, id) => (e.fa || I.role.adep === id || up(id, '-12') ? 'i' : I.type[id] === 'q' || up(id, '-22') ? 'n' : 'o');
      L.forEach((e) => { if (e.date > t) return; const n = e.lines.reduce((a, l) => a + (I.cash[l.a] ? l.n : 0), 0); if (e.date < f || e.open) { o += n; return; } if (Math.abs(n) < EPS) return; ch += n; e.lines.forEach((l) => { if (I.cash[l.a]) return; const g = G[kind(e, l.a)]; g[l.a] = (g[l.a] || 0) - l.n; }); });
      const word = (id, n) => (id === I.role.ar ? T('المحصّل من العملاء', 'Received from customers') : id === I.role.ap ? T('المدفوع للموردين', 'Paid to suppliers') : nm(I.by[id])); let tot = 0;
      row([T('النقدية أول المدة (صناديق وبنوك)', 'Opening cash (cash and banks)'), R(o)], { b: 1 }); [['o', T('الأنشطة التشغيلية', 'Operating activities')], ['i', T('الأنشطة الاستثمارية', 'Investing activities')], ['n', T('الأنشطة التمويلية', 'Financing activities')]].forEach(([k, ttl]) => { row([ttl, ''], { h: 1 }); let s = 0; Object.entries(G[k]).sort((a, b) => b[1] - a[1]).forEach(([id, n]) => { if (Math.abs(n) < EPS) return; s += n; row([word(id, n), R(n)], { l: 1, id }); }); tot += s; row([T('صافي ', 'Net ') + ttl, R(s)], { b: 1 }); });
      row([T('صافي التغير في النقدية', 'Net change in cash'), R(tot)], { b: 1 }); row([T('النقدية آخر المدة', 'Closing cash'), R(o + ch)], { b: 2 }); x.ok = Math.abs(tot - ch) < 0.02;
    } else if (fr.k === 'ag') {
      const ap = fr.ag === 'ap', role = ap ? I.role.ap : I.role.ar, W = {}, dl = (d) => Math.floor((new Date(t) - new Date(d)) / 864e5); x.title += ': ' + (ap ? T('الموردون', 'Suppliers') : T('العملاء', 'Customers')); x.sub = T('في ', 'As of ') + t; x.cols = [ap ? T('المورد', 'Supplier') : T('العميل', 'Customer'), T('لم يستحق', 'Not due'), '1–30', '31–60', '61–90', '+90', T('الإجمالي', 'Total')];
      const docs = {}; if (!ap) documents.forEach((d) => { docs[d.id] = d; }); const bills = {}; D.bill.forEach((b) => { bills[b.id] = b; });
      L.forEach((e) => { if (e.date > t) return; e.lines.forEach((l) => { if (l.a !== role) return; const w = W[l.p || ''] = W[l.p || ''] || { d: [], p: 0 }, n = ap ? -l.n : l.n; if (n > 0) w.d.push([(e.src === 'doc' ? (docs[e.ref] || {}).due : e.src === 'bill' ? (bills[e.ref] || {}).due : '') || e.date, n]); else w.p -= n; }); });
      const S = [0, 0, 0, 0, 0, 0]; Object.entries(W).map(([p, w]) => { const v = [0, 0, 0, 0, 0, 0]; let k = w.p; w.d.sort((a, b) => a[0].localeCompare(b[0])).forEach(([d, n]) => { const u = Math.min(k, n); k -= u; const z = dl(d); v[z <= 0 ? 0 : z <= 30 ? 1 : z <= 60 ? 2 : z <= 90 ? 3 : 4] += n - u; }); v[0] -= k; v[5] = v.slice(0, 5).reduce((a, b) => a + b, 0); return [ap ? (D.sup.find((q) => q.id === p) || {}).name || '—' : p || '—', v.map(R)]; }).filter((y) => y[1].some((n) => Math.abs(n) >= EPS)).sort((a, b) => b[1][5] - a[1][5]).forEach(([p, v]) => { v.forEach((n, i) => { S[i] += n; }); row([p, ...v]); }); row([T('الإجمالي', 'Total'), ...S.map(R)], { b: 2 });
    } else if (fr.k === 'tb') {
      if (L.some((e) => e.close && e.date === t)) x.sub += ' · ' + T('قبل قيد الإقفال', 'before the closing entry');
      const lv = +fr.lv, B = balances(c, f, t, '', L.filter((e) => !(e.close && e.date === t))), S = roll(I, B), T0 = [0, 0, 0, 0, 0, 0]; x.cols = [acn, T('افتتاحي مدين', 'Opening Dr'), T('افتتاحي دائن', 'Opening Cr'), T('حركة مدين', 'Movement Dr'), T('حركة دائن', 'Movement Cr'), T('ختامي مدين', 'Closing Dr'), T('ختامي دائن', 'Closing Cr')];
      I.all.filter((a) => (lv ? I.depth[a.id] === lv || (I.depth[a.id] < lv && !I.kids[a.id]) : !I.kids[a.id])).forEach((a) => { const b = S[a.id]; if (!b || (Math.abs(b.o) < EPS && b.d < EPS && b.c < EPS)) return; const v = [Math.max(b.o, 0), Math.max(-b.o, 0), b.d, b.c, Math.max(b.n, 0), Math.max(-b.n, 0)].map(R); v.forEach((n, i) => { T0[i] += n; }); row([lbl(a), ...v], { id: I.kids[a.id] ? '' : a.id }); });
      row([T('الإجمالي', 'Total'), ...T0.map(R)], { b: 2 }); x.ok = [0, 2, 4].every((i) => Math.abs(T0[i] - T0[i + 1]) < 0.02);
    } else if (fr.k === 'gl') {
      if (!I.by[fr.acc] || I.kids[fr.acc]) fr.acc = I.role.cash; const a = I.by[fr.acc]; x.title += ': ' + lbl(a); if (fr.sup) x.title += ' · ' + ((D.sup.find((s) => s.id === fr.sup) || {}).name || ''); x.cols = [T('التاريخ', 'Date'), T('الرقم', 'No.'), T('البيان', 'Description'), T('مدين', 'Debit'), T('دائن', 'Credit'), T('الرصيد', 'Balance')];
      let o = 0, b = 0, d = 0, k = 0; const M1 = []; L.forEach((e) => { if (e.date > t) return; e.lines.forEach((l) => { if (l.a !== a.id || (fr.sup && l.p !== fr.sup)) return; if (e.date < f) { o += l.n; return; } M1.push([e, l]); }); }); b = o; const sg = drSide(I.type[a.id]) ? 1 : -1; row(['', '', T('رصيد أول المدة', 'Opening balance'), '', '', R(sg * o)], { b: 1 });
      M1.forEach(([e, l]) => { b += l.n; if (l.n > 0) d += l.n; else k -= l.n; const w = who(c, I, l); row([e.date, e.no, e.memo + (w && !e.memo.includes(w) ? ' · ' + w : '') + (l.m && l.m !== e.memo ? ' · ' + l.m : ''), l.n > 0 ? l.n : '', l.n < 0 ? -l.n : '', R(sg * b)], { e: e.id }); }); row(['', '', T('رصيد آخر المدة', 'Closing balance'), R(d), R(k), R(sg * b)], { b: 2 });
    } else if (fr.k === 'vat') {
      const B = balances(c, '', t, '', L.filter((e) => e.date >= f && !e.open)), v = vatIn(c, f, t), out = -(B[I.role.vatout] || { n: 0 }).n, inn = (B[I.role.vatin] || { n: 0 }).n, base = -leaf('r').filter((a) => ['sales', 'sret'].includes(a.role)).reduce((s, a) => s + (B[a.id] || { n: 0 }).n, 0); x.cols = [T('البند', 'Item'), T('المبلغ قبل الضريبة', 'Amount before tax'), T('الضريبة', 'Tax')];
      row([T('المبيعات بعد المرتجعات', 'Sales net of returns'), R(base), R(out)]); row([T('المشتريات الخاضعة بعد المرتجعات', 'Taxable purchases net of returns'), v.base, R(inn)]); row([out - inn >= 0 ? T('الصافي المستحق عليك', 'Net tax to pay') : T('الصافي المسترد لك', 'Net tax refundable'), '', R(out - inn)], { b: 2 });
    } else {
      x.cols = [T('مركز التكلفة', 'Cost center'), T('الإيرادات', 'Revenue'), T('المصروفات', 'Expenses'), T('الصافي', 'Net')]; const G = {}; L.forEach((e) => { if (e.date < f || e.date > t || e.close) return; e.lines.forEach((l) => { const y = I.type[l.a]; if (y !== 'r' && y !== 'x') return; const g = G[l.cc || ''] = G[l.cc || ''] || { r: 0, x: 0 }; g[y] += y === 'r' ? -l.n : l.n; }); });
      let a = 0, b = 0; mine('cc', c).map((s) => [s.id, s.name]).concat([['', T('بدون مركز', 'No center')]]).forEach(([id, n]) => { const g = G[id] || { r: 0, x: 0 }; if (!id && !g.r && !g.x) return; a += g.r; b += g.x; row([n, R(g.r), R(g.x), R(g.r - g.x)]); }); row([T('الإجمالي', 'Total'), R(a), R(b), R(a - b)], { b: 2 });
    }
    return x;
  }
  function vatIn(c, f, t) { let base = 0, vat = 0; D.bill.forEach((b) => { if ((c && b.co !== c) || b.date < f || b.date > t) return; const s = b.ret ? -1 : 1; b.lines.forEach((l) => { if (l.v) base += s * r2d(l.q * l.p); }); vat += s * b.vat; }); D.je.forEach((j) => { if (j.draft || (c && j.co !== c) || j.date < f || j.date > t) return; const I = ix(j.co); j.lines.forEach((l) => { if (l.a === I.role.vatin) vat += l.n; }); }); EXP.forEach((x) => { const v = +x.vat || 0; if (!v || x.date < f || x.date > t || (c && !(x.co ? owns(c)(x.co) : (companies[0] || {}).nameAr === c))) return; vat += v; base += x.amt - v; }); return { base: R(base), vat: R(vat) }; }
  function repHtml(x, pr) {
    const num = (v) => (typeof v === 'number' ? (x.cols.length > 4 || fr.cmp ? M0(v) : M(v)) : E(v));
    return '<table class="gl-rep"><thead><tr>' + x.cols.map((h, i) => '<th class="' + (i && !(fr.k === 'gl' && i < 3) ? 'n' : '') + '">' + E(h) + '</th>').join('') + '</tr></thead><tbody>' + x.rows.map((r) => '<tr class="' + (r.h ? 'h' + r.h : r.b ? 'b' + r.b : '') + (!pr && (r.id || r.e) ? ' ck' : '') + '"' + (pr ? '' : r.e ? ' onclick="Ledger.view(\'' + r.e + '\')"' : r.id ? ' onclick="Ledger.gl(\'' + r.id + '\')"' : '') + '>' + r.c.map((v, i) => '<td class="' + (typeof v === 'number' ? 'n' : '') + '"' + (!i && r.l ? ' style="padding-inline-start:26px"' : '') + '>' + num(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  }
  function rFin() {
    const o = $('finance-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; } const c = co(), I = ix(c); if (!fr.t) { fr.f = yearStart(c, today()); fr.t = today(); }
    if (fr.k === 'gl' && (!I.by[fr.acc] || I.kids[fr.acc])) fr.acc = I.role.cash; const x = report(), F = (k, h) => '<label class="gl-f">' + h + '</label>';
    o.innerHTML = coBar('') + '<div class="mz-tabs">' + TABS().map((y) => '<button class="' + (y[0] === fr.k ? 'on' : '') + '" onclick="Ledger.fr(\'k\',\'' + y[0] + '\')">' + y[1] + '</button>').join('') + '</div><div class="card"><div class="gl-bar">' + (fr.k === 'bs' || fr.k === 'ag' ? '' : F('f', T('من', 'From') + ' <input type="date" value="' + fr.f + '" onchange="Ledger.fr(\'f\',this.value)">')) + F('t', (fr.k === 'bs' || fr.k === 'ag' ? T('في تاريخ', 'As of') : T('إلى', 'To')) + ' <input type="date" value="' + fr.t + '" onchange="Ledger.fr(\'t\',this.value)">') +
      (fr.k === 'is' || fr.k === 'bs' ? '<label class="gl-cb"><input type="checkbox"' + (fr.cmp ? ' checked' : '') + ' onchange="Ledger.fr(\'cmp\',this.checked)"> ' + T('مقارنة بالسنة السابقة', 'Compare with last year') + '</label>' : '') + (fr.k === 'ag' ? '<select onchange="Ledger.fr(\'ag\',this.value)">' + opt('ar', T('العملاء', 'Customers'), fr.ag) + opt('ap', T('الموردون', 'Suppliers'), fr.ag) + '</select>' : '') +
      (fr.k === 'tb' ? '<select onchange="Ledger.fr(\'lv\',this.value)">' + [['0', T('كل الحسابات', 'All accounts')], ['1', T('رئيسي فقط', 'Main only')], ['2', T('مستوى 2', 'Level 2')], ['3', T('مستوى 3', 'Level 3')]].map((y) => opt(y[0], y[1], String(fr.lv))).join('') + '</select>' : '') + (fr.k === 'gl' ? accList(I) + '<input list="gl-accs" value="' + E(lbl(I.by[fr.acc])) + '" onfocus="this.select()" onchange="Ledger.glPick(this)" style="flex:1;min-width:190px">' : '') + (fr.k === 'gl' && fr.acc === I.role.ap ? '<select onchange="Ledger.fr(\'sup\',this.value)"><option value="">' + T('كل الموردين', 'All suppliers') + '</option>' + mine('sup', c).map((s) => opt(s.id, s.name, fr.sup)).join('') + '</select>' : '') + (fr.k === 'is' && mine('cc', c).length ? '<select onchange="Ledger.fr(\'cc\',this.value)"><option value="">' + T('كل المراكز', 'All centers') + '</option>' + mine('cc', c).map((s) => opt(s.id, s.name, fr.cc)).join('') + '</select>' : '') +
      btn('🖨 ' + T('طباعة / PDF', 'Print / PDF'), 'Ledger.repPrint()') + btn('⬇️ Excel', 'Ledger.repX()') + '</div><h3 class="gl-h">' + E(x.title) + ' <small>' + E(x.sub) + '</small>' + (x.ok === undefined ? '' : '<span class="gl-ok ' + (x.ok ? '' : 'no') + '">' + (x.ok ? '✅ ' + T('متوازنة', 'Balanced') : '⚠️ ' + T('غير متوازنة', 'Not balanced')) + '</span>') + '</h3><div class="tbl-wrap">' + repHtml(x) + '</div></div>';
  }
  const PCSS = '*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:"Segoe UI",Tahoma,Arial;margin:0;padding:14px;color:#1a202c}@page{size:A4;margin:12mm}.gl-rep{width:100%;border-collapse:collapse;font-size:12px}.gl-rep th{background:#0F6E56;color:#fff;padding:7px;text-align:start}.gl-rep td{padding:6px 7px;border-bottom:1px solid #e2e8f0}.gl-rep .n{text-align:end;white-space:nowrap}.h1 td{font-weight:800;color:#0F6E56;font-size:13px}.h2 td{font-weight:700}.b1 td{font-weight:700;background:#f7fafc}.b2 td{font-weight:800;background:#E1F5EE;border-top:2px solid #0F6E56}tr{break-inside:avoid}.sg{display:flex;justify-content:space-between;margin-top:60px;font-size:12px}.sg div{border-top:1px solid #718096;padding-top:6px;width:28%;text-align:center}';
  function printDoc2(title, sub, html) {
    const w = window.open('', '_blank', 'width=900,height=700'); if (!w) return alert(T('اسمح بالنوافذ المنبثقة', 'Allow pop-up windows')); const k = companies.find((y) => y.nameAr === co()) || {}, logo = /^data:image\//.test(k.logoData || '') ? '<img src="' + E(k.logoData) + '" style="max-height:52px">' : '';
    w.document.write('<!DOCTYPE html><html lang="' + I18N.lang + '" dir="' + T('rtl', 'ltr') + '"><head><meta charset="UTF-8"><title>' + E(title) + '</title><style>' + PCSS + '</style></head><body><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0F6E56;padding-bottom:10px;margin-bottom:12px"><div style="display:flex;gap:10px;align-items:center">' + logo + '<div><b style="font-size:16px">' + E(coName(co())) + '</b>' + (k.nameAr ? '<div style="font-size:11px;line-height:1.7;color:#718096">' + Stamp.line(Stamp.coRows(Stamp.asDoc(k), I18N.en)) + '</div>' : '') + '</div></div><div style="text-align:end;flex:none;max-width:45%"><b style="font-size:16px;color:#0F6E56">' + E(title) + '</b><div style="font-size:11px;color:#718096">' + E(sub) + ' · ' + E(I18N.en ? CUR_EN : CUR) + '</div></div></div>' + html + Stamp.sheet(title, [[T('البيان', 'Details'), sub]], k) + '</body></html>'); w.document.close(); w.focus(); setTimeout(() => w.print(), 500);
  }
  function jePrint(id) { const c = co(), I = ix(c), e = entries(c, true).find((x) => x.id === id); if (!e) return; const s = R(e.lines.reduce((a, l) => a + Math.max(l.n, 0), 0)); printDoc2({ RV: T('سند قبض', 'Receipt voucher'), PV: T('سند صرف', 'Payment voucher'), PA: T('سند صرف', 'Payment voucher') }[String(e.no).slice(0, 2)] || T('قيد يومية', 'Journal entry'), e.no + ' · ' + e.date, '<p style="font-size:13px">' + E(e.memo) + '</p><table class="gl-rep"><thead><tr><th>' + T('الحساب', 'Account') + '</th><th>' + T('البيان', 'Note') + '</th><th class="n">' + T('مدين', 'Debit') + '</th><th class="n">' + T('دائن', 'Credit') + '</th></tr></thead><tbody>' + e.lines.map((l) => '<tr><td>' + E(lbl(I.by[l.a])) + '</td><td>' + E([who(c, I, l), l.m, ccN(l.cc)].filter(Boolean).join(' · ')) + '</td><td class="n">' + (l.n > 0 ? M(l.n) : '') + '</td><td class="n">' + (l.n < 0 ? M(-l.n) : '') + '</td></tr>').join('') + '<tr class="b2"><td colspan="2">' + T('الإجمالي', 'Total') + '</td><td class="n">' + M(s) + '</td><td class="n">' + M(s) + '</td></tr></tbody></table><div class="sg"><div>' + T('المحاسب', 'Accountant') + '</div><div>' + T('المراجع', 'Reviewer') + '</div><div>' + T('المدير', 'Manager') + '</div></div>'); }
  async function xlsx(name, rows) { try { await imXlsx(); } catch (e) { return alert(T('يلزم اتصال بالإنترنت', 'An internet connection is needed')); } const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new(); ws['!cols'] = rows[0].map((_, i) => ({ wch: i ? 18 : 34 })); wb.Workbook = { Views: [{ RTL: !I18N.en }] }; XLSX.utils.book_append_sheet(wb, ws, 'Sheet1'); XLSX.writeFile(wb, name.replace(/[\\/:*?"<>|]/g, '-') + '.xlsx'); }

  /* ---------- 6) الأصول الثابتة ---------- */
  function rFa() {
    const o = $('assets-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; }
    const c = co(), I = ix(c), L = mine('fa', c), on = L.filter((x) => !x.sold), t = today(), B = balances(c), cost = on.reduce((a, x) => a + x.cost, 0), dep = on.reduce((a, x) => a + depTo(x, t), 0), warn = [];
    [...new Set(on.map((x) => x.a))].forEach((a) => { const reg = on.filter((x) => x.a === a).reduce((s, x) => s + x.cost, 0), bk = (B[a] || { n: 0 }).n; if (Math.abs(reg - bk) > 0.02) warn.push(lbl(I.by[a]) + ': ' + T('السجل ', 'register ') + fmtNum(reg) + ' · ' + T('الحساب ', 'account ') + fmtNum(bk)); });
    const bd = -(B[I.role.adep] || { n: 0 }).n; if (Math.abs(bd - dep) > 0.02) warn.push(lbl(I.by[I.role.adep]) + ': ' + T('السجل ', 'register ') + fmtNum(dep) + ' · ' + T('الحساب ', 'account ') + fmtNum(bd));
    o.innerHTML = coBar(btn('➕ ' + T('أصل جديد', 'New asset'), 'Ledger.faForm()', 'primary')) + '<div class="mz-tiles">' + tile(T('تكلفة الأصول', 'Cost of assets'), M(cost), '#185FA5') + tile(T('الإهلاك المتراكم', 'Accumulated depreciation'), M(dep), '#BA7517') + tile(T('القيمة الدفترية', 'Book value'), M(cost - dep), '#0F6E56') + '</div>' +
      (warn.length ? '<div class="card gl-warn"><b>⚠️ ' + T('السجل ما مطابق للحسابات', 'The register does not match the accounts') + '</b><br>' + warn.map(E).join('<br>') + '<br><small>' + T('لو الأصل كان عندك قبل البرنامج، سجّل تكلفته وإهلاكه السابق في الأرصدة الافتتاحية.', 'If you owned the asset before using the program, enter its cost and earlier depreciation in Opening balances.') + '</small></div>' : '') +
      '<div class="card"><div class="tbl-wrap"><table class="lst"><thead><tr>' + [T('الأصل', 'Asset'), T('الحساب', 'Account'), T('الشراء', 'Bought'), T('التكلفة', 'Cost'), T('القسط الشهري', 'Monthly charge'), T('الإهلاك المتراكم', 'Accumulated'), T('القيمة الدفترية', 'Book value'), ''].map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + (L.map((x) => { const p = depPlan(x), d = x.sold ? depTo(x, x.sold.date) : depTo(x, t); return '<tr><td><b>' + E(x.name) + '</b>' + (x.sold ? '<br><small>' + T('تم بيعه ', 'Sold ') + E(x.sold.date) + '</small>' : '') + '</td><td>' + E(nm(I.by[x.a])) + '</td><td>' + E(x.date) + '</td><td>' + M(x.cost) + '</td><td>' + (p.length ? M(p[0][1]) : '—') + '</td><td>' + M(d) + '</td><td><b>' + (x.sold ? '—' : M(x.cost - d)) + '</b></td><td style="white-space:nowrap">' + btn('✎', "Ledger.faForm('" + x.id + "')", 'sm') + (x.sold ? '' : ' ' + btn(T('بيع / استبعاد', 'Sell / retire'), "Ledger.faSell('" + x.id + "')", 'sm')) + '</td></tr>'; }).join('') || '<tr><td colspan="8" style="text-align:center;padding:24px">' + T('ما في أصول مسجلة', 'No assets recorded') + '</td></tr>') + '</tbody></table></div></div>';
  }
  const faAccs = (I) => { const p = (I.by[I.role.adep] || {}).p; return I.leaf.filter((a) => I.type[a.id] === 'a' && a.role !== 'adep' && (() => { let y = a; while (y) { if (y.p === p) return true; y = I.by[y.p]; } return false; })()); };
  function faForm(id) {
    const c = co(), I = ix(c), x = D.fa.find((y) => y.id === id) || { name: '', date: today(), cost: '', salv: 0, months: 60, acc0: 0, from: today(), a: (defAcc(I, '124') || {}).id };
    modal('🏗 ' + (x.id ? E(x.name) : T('أصل جديد', 'New asset')), '<div class="form-grid two">' + fg(T('اسم الأصل', 'Asset name'), inp('fa-n', x.name, 'placeholder="' + T('مثال: سيارة توصيل', 'Example: delivery van') + '"')) + fg(T('نوع الأصل (الحساب)', 'Asset type (account)'), '<select id="fa-a">' + faAccs(I).map((a) => opt(a.id, lbl(a), x.a)).join('') + '</select>') + fg(T('تاريخ الشراء', 'Purchase date'), inp('fa-d', x.date, 'type="date"')) + fg(T('التكلفة قبل الضريبة', 'Cost before tax'), inp('fa-c', x.cost, 'type="number" step="any" min="0"')) + fg(T('الإهلاك يبدأ من', 'Depreciation starts'), inp('fa-f', x.from, 'type="date"')) + fg(T('المدة المتبقية بالشهور (0 = بدون إهلاك، زي الأرض)', 'Remaining life in months (0 = none, e.g. land)'), inp('fa-m', x.months, 'type="number" min="0" step="1"')) + fg(T('قيمة الخردة آخر العمر', 'Salvage value'), inp('fa-s', x.salv || '', 'type="number" step="any" min="0"')) + fg(T('إهلاك سابق قبل البرنامج', 'Depreciation before using the program'), inp('fa-0', x.acc0 || '', 'type="number" step="any" min="0"')) +
      (x.id ? '' : fg(T('تسجيل قيد الشراء', 'Purchase entry'), '<select id="fa-p"><option value="">' + T('مسجل من قبل (فاتورة أو رصيد افتتاحي)', 'Already recorded (bill or opening balance)') + '</option>' + cashList(I).map((a) => opt(a.id, T('ادفع من ', 'Pay from ') + nm(a))).join('') + '</select>')) + (mine('cc', c).length ? fg(T('مركز التكلفة', 'Cost center'), ccSel(c, x.cc, 'id="fa-cc"')) : '') + '</div>' + (x.sold ? '<p class="gl-hint">' + T('الأصل مباع بتاريخ ', 'Sold on ') + E(x.sold.date) + '. ' + T('للتعديل ألغِ البيع أولاً.', 'Undo the sale to change it.') + '</p>' : '') + '<div class="btn-row">' + (x.sold ? btn('↩️ ' + T('إلغاء البيع', 'Undo sale'), "Ledger.faUnsell('" + x.id + "')") : btn('💾 ' + T('حفظ', 'Save'), "Ledger.faSave('" + (x.id || '') + "')", 'primary') + (x.id ? btn('🗑 ' + T('حذف', 'Delete'), "Ledger.faDel('" + x.id + "')", 'danger') : '')) + '</div>', 680);
  }
  function faSave(id) {
    const c = co(), S = setOf(c), old = D.fa.find((y) => y.id === id), o = { name: val('fa-n').trim(), a: val('fa-a'), date: val('fa-d'), cost: R(+val('fa-c') || 0), from: val('fa-f'), months: Math.max(0, Math.round(+val('fa-m') || 0)), salv: R(+val('fa-s') || 0), acc0: R(+val('fa-0') || 0), cc: val('fa-cc') }, pay = val('fa-p');
    if (!o.name || !(o.cost > 0)) return alert(T('اكتب اسم الأصل وتكلفته', 'Enter the asset name and cost')); if (badDate(o.date) || badDate(o.from)) return; if (o.salv < 0 || o.acc0 < 0 || o.salv + o.acc0 > o.cost) return alert(T('الخردة والإهلاك السابق أكبر من التكلفة', 'Salvage plus earlier depreciation is more than the cost'));
    if (!o.months) o.from = ''; const money = (x) => [x.a, x.cost, x.from, x.months, x.salv, x.acc0, x.cc || ''].join('|'), end = (x) => (x.from ? mEnd(x.from.slice(0, 7)) : '9999');
    if ((!old || money(old) !== money(o)) && (locked(c, end(o)) || (old && locked(c, end(old))))) return; if (pay && locked(c, o.date)) return;
    if (old) Object.assign(old, o); else { const n = Object.assign({ id: uid(), co: c }, o); D.fa.push(n); if (pay) D.je.push({ id: uid(), co: c, no: nextNo(S, 'PV'), date: o.date, memo: T('شراء أصل: ', 'Asset purchase: ') + o.name, at: new Date().toISOString(), lines: [{ a: o.a, n: o.cost }, { a: pay, n: -o.cost }] }); }
    if (save('fa', 'je', 'acc', 'set')) done(T('تم حفظ الأصل', 'Asset saved'));
  }
  function faDel(id) { const x = D.fa.find((y) => y.id === id); if (depPlan(x).some((p) => p[0] <= today()) && locked(x.co, depPlan(x)[0][0])) return; if (!confirm(T('حذف الأصل من السجل؟ قيود إهلاكه بتتلغي، وقيد الشراء بيفضل.', 'Delete this asset from the register? Its depreciation entries are removed; the purchase entry stays.'))) return; D.fa = D.fa.filter((y) => y !== x); if (save('fa')) done(); }
  function faSell(id) { const x = D.fa.find((y) => y.id === id), I = ix(x.co); modal(T('بيع أو استبعاد: ', 'Sell or retire: ') + E(x.name), '<div class="form-grid two">' + fg(T('التاريخ', 'Date'), inp('fs-d', today(), 'type="date"')) + fg(T('ثمن البيع (0 = استبعاد بدون مقابل)', 'Sale price (0 = retired for nothing)'), inp('fs-n', '', 'type="number" step="any" min="0"')) + fg(T('دخل في', 'Received into'), cashSel('fs-a', I.role.bank, I)) + '</div><p class="gl-hint">' + T('البرنامج بيشيل التكلفة والإهلاك المتراكم ويسجل الربح أو الخسارة. شهر البيع ما بيتحسب ليه إهلاك. اكتب الثمن قبل الضريبة، ولو البيع خاضع للضريبة سجّلها بقيد.', 'The program removes the cost and accumulated depreciation and records the gain or loss. No depreciation is charged for the month of sale. Enter the price before tax; if the sale is taxable, record the tax with an entry.') + '</p><div class="btn-row">' + btn('💾 ' + T('تأكيد', 'Confirm'), "Ledger.faSold('" + id + "')", 'primary') + '</div>'); }
  function faSold(id) {
    const x = D.fa.find((y) => y.id === id), c = x.co, I = ix(c), d = val('fs-d'), n = R(+val('fs-n') || 0); if (badDate(d) || locked(c, d) || n < 0) return; if (d < x.date || d > today()) return alert(T('تاريخ البيع لازم يكون بعد الشراء وما بعد اليوم', 'The sale date must be after the purchase and not in the future'));
    const sold = { date: d, je: uid() }, dep = depTo({ ...x, sold }, d), L = [{ a: x.a, n: -x.cost }]; if (n) L.push({ a: val('fs-a'), n }); if (dep) L.push({ a: I.role.adep, n: dep }); const g = R(-L.reduce((a, l) => a + l.n, 0)); if (g) L.push({ a: I.role.gain, n: g });
    x.sold = sold; D.je.push({ id: sold.je, co: c, no: nextNo(setOf(c), 'JV'), date: d, memo: T('بيع أو استبعاد أصل: ', 'Asset sold or retired: ') + x.name, fa: x.id, at: new Date().toISOString(), lines: L }); if (save('fa', 'je', 'acc', 'set')) done(g ? (g < 0 ? T('تم البيع بربح ', 'Sold at a gain of ') : T('تم البيع بخسارة ', 'Sold at a loss of ')) + fmtNum(Math.abs(g)) : T('تم الحفظ', 'Saved'));
  }
  function faUnsell(id) { const x = D.fa.find((y) => y.id === id); if (locked(x.co, x.sold.date)) return; D.je = D.je.filter((j) => j.id !== x.sold.je); delete x.sold; if (save('fa', 'je')) done(); }

  /* ---------- 7) التسوية والإقفال ---------- */
  const cl = { k: 'bank', acc: '', date: '', bal: '', tick: {} };
  function rCl() {
    const o = $('closing-out'); if (!o) return; if (need()) { o.innerHTML = need(); return; } const c = co(), tb = [['bank', '🏦 ' + T('التسوية البنكية', 'Bank reconciliation')], ['rcr', '🔁 ' + T('القيود المتكررة', 'Recurring entries')], ['stock', '📦 ' + T('جرد المخزون', 'Stock count')], ['year', '🔒 ' + T('إقفال السنة', 'Year closing')]];
    o.innerHTML = coBar('') + '<div class="mz-tabs">' + tb.map((x) => '<button class="' + (x[0] === cl.k ? 'on' : '') + '" onclick="Ledger.cl(\'' + x[0] + '\')">' + x[1] + '</button>').join('') + '</div><div id="cl-body">' + { bank: clBank, rcr: clRcr, stock: clStock, year: clYear }[cl.k](c, ix(c)) + '</div>'; if (cl.k === 'bank') recSum();
  }
  // حركات البنك مجمّعة لكل قيد. المطابَق يُحفظ بمبلغه حتى نكتشف أي تعديل لاحق عليه
  function bankMoves(c, acc) { const L = []; entries(c).forEach((e) => { const n = R(e.lines.reduce((a, l) => a + (l.a === acc ? l.n : 0), 0)); if (n) L.push({ k: e.id, n, e }); }); return L; }
  function recState(c, acc) { const done = {}, R0 = mine('rec', c).filter((x) => x.acc === acc).sort((a, b) => a.date.localeCompare(b.date)); R0.forEach((x) => Object.assign(done, x.ids)); const mv = bankMoves(c, acc), by = {}; mv.forEach((m) => { by[m.k] = m.n; }); return { done, last: R0[R0.length - 1], all: R0, mv, base: R(Object.values(done).reduce((a, n) => a + n, 0)), bad: Object.keys(done).filter((k) => by[k] === undefined || Math.abs(by[k] - done[k]) > EPS) }; }
  function clBank(c, I) {
    if (!I.by[cl.acc] || I.by[cl.acc].co !== c) { cl.acc = I.role.bank; cl.tick = {}; } if (!cl.date) cl.date = today(); const s = recState(c, cl.acc), open = s.mv.filter((m) => !(m.k in s.done) && m.e.date <= cl.date);
    return '<div class="card"><p class="gl-hint">' + T('افتح كشف البنك، اكتب رصيده، وعلّم على الحركات الظاهرة فيه. لما الفرق يبقى صفر احفظ التسوية. الباقي بدون علامة هو شيكات وتحويلات ما وصلت البنك.', 'Open your bank statement, enter its balance and tick the movements shown on it. When the difference is zero, save. Whatever stays unticked has not reached the bank yet.') + '</p><div class="form-grid three">' + fg(T('الحساب', 'Account'), '<select onchange="Ledger.recSet(\'acc\',this.value)">' + cashList(I).map((a) => opt(a.id, lbl(a), cl.acc)).join('') + '</select>') + fg(T('تاريخ الكشف', 'Statement date'), '<input type="date" value="' + E(cl.date) + '" onchange="Ledger.recSet(\'date\',this.value)">') + fg(T('رصيد الكشف', 'Statement balance'), '<input type="number" step="any" id="rc-b" value="' + E(cl.bal) + '" oninput="Ledger.recBal(this.value)">') + '</div><div id="rc-s" class="gl-sum"></div>' +
      (s.bad.length ? '<div class="gl-warn card">⚠️ ' + s.bad.length + ' ' + T('حركة اتعدلت أو اتحذفت بعد ما اتطابقت. ألغِ آخر تسوية وأعدها.', 'movements were changed or deleted after being matched. Undo the last reconciliation and repeat it.') + '</div>' : '') +
      '<div class="tbl-wrap"><table class="gl-rep"><thead><tr><th><input type="checkbox" aria-label="' + T('الكل', 'All') + '" onchange="Ledger.recAll(this.checked)" style="width:auto"></th><th>' + T('التاريخ', 'Date') + '</th><th>' + T('الرقم', 'No.') + '</th><th>' + T('البيان', 'Description') + '</th><th class="n">' + T('المبلغ', 'Amount') + '</th></tr></thead><tbody>' + (open.map((m) => '<tr><td><input type="checkbox" class="rc-t" data-k="' + E(m.k) + '"' + (cl.tick[m.k] ? ' checked' : '') + ' onchange="Ledger.recTick(this)" style="width:auto"></td><td>' + E(m.e.date) + '</td><td>' + E(m.e.no) + '</td><td>' + E(m.e.memo) + '</td><td class="n">' + M(m.n) + '</td></tr>').join('') || '<tr><td colspan="5" style="text-align:center;padding:20px">' + T('كل الحركات مطابقة', 'Every movement is matched') + ' ✅</td></tr>') + '</tbody></table></div><div class="btn-row">' + btn('💾 ' + T('حفظ التسوية', 'Save reconciliation'), 'Ledger.recSave()', 'primary') + btn('🖨 ' + T('طباعة المذكرة', 'Print statement'), 'Ledger.recPrint()') + '</div></div>' +
      (s.all.length ? '<div class="card"><div class="card-title">' + T('تسويات سابقة', 'Earlier reconciliations') + '</div>' + s.all.slice().reverse().slice(0, 12).map((x, i) => '<div class="gl-li"><span>' + E(x.date) + '</span><b>' + M(x.bal) + '</b><span>' + Object.keys(x.ids).length + ' ' + T('حركة', 'movements') + '</span>' + (i ? '' : btn('↩️ ' + T('إلغاء', 'Undo'), "Ledger.recDel('" + x.id + "')", 'sm')) + '</div>').join('') + '</div>' : '');
  }
  function recCalc() { const c = co(), s = recState(c, cl.acc), mv = s.mv.filter((m) => m.e.date <= cl.date), open = mv.filter((m) => !(m.k in s.done)), t = open.filter((m) => cl.tick[m.k]), book = R(mv.reduce((a, m) => a + m.n, 0)), clr = R(s.base + t.reduce((a, m) => a + m.n, 0)); return { s, t, open, book, clr, diff: R((+cl.bal || 0) - clr) }; }
  function recSum() { const x = recCalc(), e = $('rc-s'); if (e) e.innerHTML = T('رصيد الدفاتر ', 'Book balance ') + M(x.book) + ' · ' + T('المطابق ', 'Matched ') + M(x.clr) + ' · <b>' + (cl.bal === '' ? T('اكتب رصيد الكشف', 'Enter the statement balance') : Math.abs(x.diff) < EPS ? '✅ ' + T('مطابق', 'Reconciled') : '⚠️ ' + T('الفرق ', 'Difference ') + M(x.diff)) + '</b>'; }
  function recSave() { const c = co(), x = recCalc(); if (cl.bal === '') return alert(T('اكتب رصيد الكشف', 'Enter the statement balance')); if (x.s.bad.length) return alert(T('في حركات اتعدلت بعد ما اتطابقت. ألغِ آخر تسوية أولاً.', 'Some matched movements were changed. Undo the last reconciliation first.')); if (x.s.last && cl.date < x.s.last.date) return alert(T('في تسوية أحدث من التاريخ ده', 'There is a reconciliation after this date')); if (Math.abs(x.diff) >= EPS) return alert(T('لسه في فرق ', 'There is still a difference of ') + fmtNum(x.diff) + '. ' + T('راجع العلامات، أو سجّل رسوم البنك الناقصة بسند صرف.', 'Check the ticks, or record missing bank charges with a payment voucher.')); D.rec.push({ id: uid(), co: c, acc: cl.acc, date: cl.date, bal: R(+cl.bal), ids: Object.fromEntries(x.t.map((m) => [m.k, m.n])), at: new Date().toISOString() }); cl.tick = {}; cl.bal = ''; if (save('rec', 'acc', 'set')) done(T('تم حفظ التسوية', 'Reconciliation saved')); }
  function recPrint() { const x = recCalc(), I = ix(co()), un = x.open.filter((m) => !cl.tick[m.k]), rw = (a, n, b) => '<tr class="' + (b ? 'b' + b : '') + '"><td>' + E(a) + '</td><td class="n">' + M(n) + '</td></tr>', dep = un.filter((m) => m.n > 0), out = un.filter((m) => m.n < 0), sum = (l) => R(l.reduce((a, m) => a + m.n, 0)), li = (l) => l.map((m) => rw(m.e.date + ' · ' + m.e.no + ' · ' + m.e.memo, m.n)).join(''); printDoc2(T('مذكرة تسوية البنك', 'Bank reconciliation statement'), lbl(I.by[cl.acc]) + ' · ' + cl.date, '<table class="gl-rep"><tbody>' + rw(T('الرصيد حسب كشف البنك', 'Balance per bank statement'), +cl.bal || 0, 1) + rw(T('يضاف: إيداعات ما ظهرت في الكشف', 'Add: deposits not on the statement'), sum(dep), 1) + li(dep) + rw(T('يخصم: مدفوعات ما صرفها البنك', 'Less: payments not yet cleared'), sum(out), 1) + li(out) + rw(T('الرصيد المعدل', 'Adjusted balance'), R((+cl.bal || 0) + sum(un)), 2) + rw(T('الرصيد حسب الدفاتر', 'Balance per books'), x.book, 2) + rw(T('الفرق', 'Difference'), x.diff, 1) + '</tbody></table>'); }

  function clRcr(c, I) {
    const L = mine('rcr', c); return '<div class="card"><p class="gl-hint">' + T('للقيود اللي بتتكرر: توزيع إيجار مدفوع مقدماً على شهوره، قسط قرض، أو استحقاق رواتب. سجّلها مرة، والبرنامج يرحّلها في موعدها.', 'For entries that repeat: spreading prepaid rent over its months, a loan instalment or accrued salaries. Set it once and the program posts it on time.') + '</p>' + btn('➕ ' + T('قيد متكرر', 'Recurring entry'), 'Ledger.rcrForm()', 'primary') + '<div style="margin-top:12px">' + (L.map((x) => { const n = rcrDates(x).length; return '<div class="gl-e"><div class="gl-eh" onclick="Ledger.rcrForm(\'' + x.id + '\')"><b>' + E(x.memo) + '</b><span class="gl-k">' + (x.stop ? T('موقوف', 'Stopped') : x.count && n >= x.count ? T('اكتمل', 'Finished') : T('شغّال', 'Active')) + '</span><span class="gl-mm">' + T('من ', 'From ') + E(x.from) + ' · ' + T('اترحّل ', 'posted ') + n + (x.count ? ' / ' + x.count : '') + '</span></div>' + lines(I, x) + '</div>'; }).join('') || '<p style="text-align:center;padding:20px;color:var(--text2)">' + T('ما في قيود متكررة', 'No recurring entries') + '</p>') + '</div></div>';
  }
  function rcrForm(id, je) {
    const c = co(), I = ix(c), x = D.rcr.find((y) => y.id === id), src = x || D.je.find((y) => y.id === je), L = src ? src.lines : [];
    const dr = L.find((l) => l.n > 0), cr = L.find((l) => l.n < 0), multi = L.length > 2;
    modal('🔁 ' + T('قيد متكرر', 'Recurring entry'), accList(I, (a) => !['ar', 'ap'].includes(a.role)) + '<div class="form-grid two">' + fg(T('البيان', 'Description'), inp('rr-m', src ? src.memo : '', 'placeholder="' + T('مثال: إيجار الشهر من المدفوع مقدماً', 'Example: monthly rent from prepaid') + '"')) + (multi ? '' : fg(T('المبلغ كل مرة', 'Amount each time'), inp('rr-n', dr ? dr.n : '', 'type="number" step="any" min="0"')) + fg(T('الحساب المدين', 'Debit account'), '<input id="rr-d" list="gl-accs" value="' + E(dr ? lbl(I.by[dr.a]) : '') + '">') + fg(T('الحساب الدائن', 'Credit account'), '<input id="rr-c" list="gl-accs" value="' + E(cr ? lbl(I.by[cr.a]) : '') + '">')) + fg(T('أول مرة بتاريخ', 'First date'), inp('rr-f', x ? x.from : mAdd(today().slice(0, 7), je ? 1 : 0) + '-01', 'type="date"')) + fg(T('يتكرر', 'Repeats'), '<select id="rr-e">' + [[1, T('كل شهر', 'Every month')], [3, T('كل 3 شهور', 'Every 3 months')], [12, T('كل سنة', 'Every year')]].map((y) => opt(y[0], y[1], x ? x.every : 1)).join('') + '</select>') + fg(T('عدد المرات (فارغ = مستمر)', 'Number of times (empty = ongoing)'), inp('rr-k', x && x.count ? x.count : '', 'type="number" min="1" step="1"')) + '</div>' + (multi ? '<div class="gl-e" style="margin-top:10px">' + lines(I, src) + '</div>' : '') + '<div class="btn-row">' + btn('💾 ' + T('حفظ', 'Save'), "Ledger.rcrSave('" + (id || '') + "','" + (je || '') + "')", 'primary') + (x && !x.stop ? btn('⏸ ' + T('إيقاف', 'Stop'), "Ledger.rcrStop('" + id + "')") : '') + (x ? btn('🗑 ' + T('حذف', 'Delete'), "Ledger.rcrDel('" + id + "')", 'danger') : '') + '</div>', 680);
  }
  function rcrSave(id, je) {
    const c = co(), I = ix(c), x = D.rcr.find((y) => y.id === id), src = x || D.je.find((y) => y.id === je), from = val('rr-f'), memo = val('rr-m').trim(); if (badDate(from)) return; if (locked(c, from) || (x && locked(c, x.from))) return; if (!memo) return alert(T('اكتب البيان', 'Enter a description')); let L;
    if ($('rr-n')) { const n = R(+val('rr-n')), a = findAcc(I, val('rr-d')), b = findAcc(I, val('rr-c')); if (!(n > 0)) return alert(T('اكتب المبلغ', 'Enter the amount')); if (!a || !b || a === b || [a, b].some((y) => ['ar', 'ap'].includes(y.role))) return alert(T('اختر الحسابين من القائمة', 'Choose both accounts from the list')); const o = src ? src.lines : [], keepL = (acc) => { const l = o.find((y) => y.a === acc.id) || {}; return { ...(l.cc ? { cc: l.cc } : {}), ...(l.m ? { m: l.m } : {}) }; }; L = [{ a: a.id, n, ...keepL(a) }, { a: b.id, n: -n, ...keepL(b) }]; } else L = JSON.parse(JSON.stringify(src.lines));
    const o = { memo, from, every: +val('rr-e') || 1, count: Math.max(0, Math.round(+val('rr-k') || 0)), lines: L }; if (x) { Object.assign(x, o); delete x.stop; } else D.rcr.push(Object.assign({ id: uid(), co: c }, o)); cl.k = 'rcr'; if (save('rcr', 'acc', 'set')) { closeModal('gl-modal'); nav('closing'); custToast('✅ ' + T('تم حفظ القيد المتكرر', 'Recurring entry saved')); }
  }
  function rcrStop(id) { const x = D.rcr.find((y) => y.id === id); x.stop = today(); if (save('rcr')) done(T('توقف. القيود السابقة باقية.', 'Stopped. Earlier entries stay.')); }
  function rcrDel(id) { const x = D.rcr.find((y) => y.id === id); if (rcrDates(x).length && (locked(x.co, x.from) || !confirm(T('الحذف بيلغي كل قيوده السابقة كمان. لو عايز توقفه بس، استخدم «إيقاف». نحذف؟', 'Deleting also removes its earlier entries. To only end it, use Stop. Delete?')))) return; D.rcr = D.rcr.filter((y) => y !== x); if (save('rcr')) done(); }

  const stockVal = (c) => R(stock.filter((x) => x.co === c).reduce((a, x) => a + (+x.qty || 0) * (+x.cost || 0), 0));
  function clStock(c, I) {
    const bk = R((balances(c)[I.role.inv] || { n: 0 }).n), sv = stockVal(c), d = R(sv - bk), has = Object.keys((setOf(c).open || {}).v || {}).includes(I.role.inv);
    return '<div class="card"><p class="gl-hint">' + T('عدّ بضاعتك، وصحّح الكميات في صفحة المخزون، وبعدها سجّل الفرق هنا عشان حساب المخزون يطابق الواقع.', 'Count your goods, correct the quantities on the Inventory page, then record the difference here so the account matches reality.') + '</p><div class="mz-tiles">' + tile(T('قيمة المخزون الفعلي', 'Value of actual stock'), M(sv), '#0F6E56') + tile(T('رصيد حساب المخزون', 'Inventory account balance'), M(bk), '#185FA5') + tile(T('الفرق', 'Difference'), M(d), Math.abs(d) < EPS ? '#0F6E56' : '#C53030', d < -EPS ? T('عجز', 'Shortage') : d > EPS ? T('زيادة', 'Surplus') : T('مطابق', 'Matched')) + '</div>' + (!has && Math.abs(d) >= EPS ? '<div class="card gl-warn">⚠️ ' + T('ما سجلت رصيد مخزون افتتاحي. لو البضاعة كانت عندك قبل البرنامج، سجّلها من الأرصدة الافتتاحية («احسبه من المخزون»)، عشان ما تظهر كربح.', 'You have no opening inventory balance. If you had these goods before using the program, enter them in Opening balances ("Work out from stock") so they do not show as profit.') + ' ' + btn('⚖️ ' + T('الأرصدة الافتتاحية', 'Opening balances'), 'Ledger.openForm()', 'sm') + '</div>' : '') + '<div class="btn-row">' + btn(T('فتح المخزون', 'Open inventory'), "nav('inventory')") + (Math.abs(d) >= EPS ? btn('💾 ' + T('سجّل فرق الجرد بتاريخ اليوم', 'Record the difference dated today'), 'Ledger.stockAdj()', 'primary') : '') + '</div></div>';
  }
  function stockAdj() { const c = co(), I = ix(c), d = R(stockVal(c) - R((balances(c)[I.role.inv] || { n: 0 }).n)); if (Math.abs(d) < EPS || locked(c, today()) || !confirm(T('تسجيل ' + (d < 0 ? 'عجز ' : 'زيادة ') + fmtNum(Math.abs(d)) + ' في فروق جرد المخزون؟', 'Record a ' + (d < 0 ? 'shortage' : 'surplus') + ' of ' + fmtNum(Math.abs(d)) + ' in inventory differences?'))) return; D.je.push({ id: uid(), co: c, no: nextNo(setOf(c), 'JV'), date: today(), memo: T('فرق جرد المخزون', 'Inventory count difference'), at: new Date().toISOString(), lines: [{ a: I.role.inv, n: d }, { a: I.role.invd, n: -d }] }); if (save('je', 'acc', 'set')) done(T('تم تسجيل الفرق', 'Difference recorded')); }

  // السنوات المنتهية من أول حركة: { s بداية، e نهاية، je قيد الإقفال، pl الربح }
  function years(c) {
    const I = ix(c), L = entries(c).filter((e) => e.lines.some((l) => 'rx'.includes(I.type[l.a]))), out = []; if (!L.length) return out; let s = yearStart(c, L[0].date);
    while (out.length < 60) { const e = mEnd(mAdd(s.slice(0, 7), 11)); if (e >= today()) break; const B = balances(c, '', '', '', L.filter((x) => x.date >= s && x.date <= e && !x.close)); out.push({ s, e, B, pl: R(-I.leaf.filter((a) => 'rx'.includes(I.type[a.id])).reduce((a, x) => a + (B[x.id] || { n: 0 }).n, 0)), je: D.je.find((j) => j.co === c && j.close && j.date === e) }); s = mAdd(s.slice(0, 7), 12) + '-01'; } return out;
  }
  function clYear(c) {
    const Y = years(c), firstOpen = Y.find((y) => !y.je), lastClosed = Y.filter((y) => y.je).pop(), ys = yearStart(c, today()), ye = mEnd(mAdd(ys.slice(0, 7), 11));
    return '<div class="card"><p class="gl-hint">' + T('بعد نهاية السنة وبعد مراجعة محاسبك: الإقفال يصفّر الإيرادات والمصروفات، يرحّل صافي الربح للأرباح المبقاة، ويقفل السنة من التعديل. تقدر تفتحها تاني لو احتجت.', 'After the year ends and your accountant has reviewed it: closing zeroes revenue and expenses, moves the net profit to retained earnings and locks the year. You can reopen it if needed.') + '</p>' + (Y.map((y) => '<div class="gl-li"><b dir="ltr">' + y.s + ' → ' + y.e + '</b><span>' + (y.pl >= 0 ? T('ربح ', 'Profit ') : T('خسارة ', 'Loss ')) + M(Math.abs(y.pl)) + '</span><span class="gl-k ' + (y.je ? '' : 'm') + '">' + (y.je ? T('مقفلة', 'Closed') : T('مفتوحة', 'Open')) + '</span>' + (y === firstOpen ? btn('🔒 ' + T('إقفال', 'Close'), "Ledger.yearClose('" + y.e + "')", 'sm primary') : '') + (y === lastClosed ? btn('↩️ ' + T('فتح السنة', 'Reopen'), "Ledger.yearOpen('" + y.e + "')", 'sm') : '') + '</div>').join('') || '<p style="padding:10px 0">' + T('ما في سنة منتهية جاهزة للإقفال.', 'No finished year is ready to close.') + '</p>') + '<p class="gl-hint">' + T('السنة الحالية بتنتهي في ', 'The current year ends on ') + ye + '.</p></div>';
  }
  function yearClose(e) {
    const c = co(), I = ix(c), S = setOf(c), Y = years(c), y = Y.find((x) => x.e === e); if (!y || y.je || Y.find((x) => !x.je) !== y) return; const w = [], dr = mine('je', c).filter((j) => j.draft && j.date <= e).length, dd = documents.filter((d) => d.draft && owns(c)(d.coName) && d.type === 'invoice' && (d.date || '') <= e).length, B = balances(c, '', e), neg = cashList(I).filter((a) => (B[a.id] || { n: 0 }).n < -EPS), op = (B[I.role.open] || { n: 0 }).n;
    if (dr + dd) w.push(T('مسودات ما اترحّلت: ', 'Unposted drafts: ') + (dr + dd)); if (neg.length) w.push(T('رصيد بالسالب: ', 'Negative balance: ') + neg.map(nm).join('، ')); if (Math.abs(op) >= EPS) w.push(T('فروق أرصدة افتتاحية ما اتوزعت: ', 'Undistributed opening balance equity: ') + fmtNum(Math.abs(op)));
    if (!confirm(T('إقفال السنة المنتهية في ' + e + '؟', 'Close the year ended ' + e + '?') + '\n' + (y.pl >= 0 ? T('صافي الربح: ', 'Net profit: ') : T('صافي الخسارة: ', 'Net loss: ')) + fmtNum(Math.abs(y.pl)) + (w.length ? '\n\n⚠️ ' + T('راجع أولاً:', 'Check first:') + '\n- ' + w.join('\n- ') : ''))) return;
    if (stamp(documents, { co: c, date: e })) sbSave('doc', documents); const y2 = years(c).find((x) => x.e === e), L = I.leaf.filter((a) => 'rx'.includes(I.type[a.id])).map((a) => ({ a: a.id, n: R(-(y2.B[a.id] || { n: 0 }).n) })).filter((l) => l.n), t = R(L.reduce((a, l) => a + l.n, 0)); if (t) L.push({ a: I.role.re, n: -t });
    D.je.push({ id: uid(), co: c, no: nextNo(S, 'CL'), date: e, memo: T('قيد إقفال السنة المنتهية في ', 'Closing entry for the year ended ') + e, close: 1, lk: S.lock || '', at: new Date().toISOString(), lines: L }); if (e > (S.lock || '')) S.lock = e; if (save('je', 'acc', 'set')) done(T('تم إقفال السنة', 'Year closed'));
  }
  function yearOpen(e) { const c = co(), S = setOf(c), j = D.je.find((x) => x.co === c && x.close && x.date === e); if (!j || !confirm(T('فتح السنة المنتهية في ' + e + '؟ قيد الإقفال بيتحذف والتعديل بيرجع ممكن.', 'Reopen the year ended ' + e + '? The closing entry is removed and changes become possible.'))) return; D.je = D.je.filter((x) => x !== j); S.lock = j.lk || ''; if (save('je', 'set')) done(); }

  /* ---------- الاستيراد من Excel (يستدعيه imApply) ---------- */
  function impSup(L, c) { let nw = 0, up = 0; L.forEach((r) => { let s = mine('sup', c).find((x) => norm(x.name) === norm(r.name)); if (!s) { s = { id: uid(), co: c, name: r.name, phone: '', vat: '', email: '', addr: '', ob: 0, obDate: '' }; D.sup.push(s); nw++; } else up++; ['phone', 'vat', 'addr', 'email'].forEach((k) => { if (r[k] && !s[k]) s[k] = String(r[k]).trim(); }); const d = r.obDate || s.obDate || today(); if (r.ob && !locked(c, d, true)) { s.ob = R(r.ob); s.obDate = d; } }); save('sup', 'acc', 'set'); return [nw, up]; }
  function impAcc(L, c) {
    let nw = 0, up = 0; const bad = [], S = setOf(c), kind = (s) => { s = norm(s); return /صول|asset/.test(s) ? 'a' : /خصوم|لتزام|liab/.test(s) ? 'l' : /ملكي|رأس|راس|equity|capital/.test(s) ? 'q' : /يراد|reven|income/.test(s) ? 'r' : /مصروف|تكلف|expen|cost/.test(s) ? 'x' : ''; }, code = (v) => String(v == null ? '' : v).trim();
    L.slice().sort((a, b) => code(a.code).length - code(b.code).length || code(a.code).localeCompare(code(b.code), 'en')).forEach((r) => {
      const k = code(r.code), I = ix(c); if (!k) { bad.push(r.name); return; } let a = I.all.find((x) => x.code === k);
      if (a) { if (norm(a.name) !== norm(r.name)) { if (a.role || !a.p) { bad.push(k + ' ' + r.name); return; } a.name = r.name; a.en = ''; } up++; }
      else {
        let p = I.all.find((x) => x.code === code(r.parent)) || I.all.filter((x) => k.startsWith(x.code)).sort((x, y) => y.code.length - x.code.length)[0], t = kind(r.type); if (t && p && I.type[p.id] !== t) p = null; if (!p && t) p = I.all.find((x) => !x.p && I.type[x.id] === t); if (!p) { bad.push(k + ' ' + r.name); return; }
        if (!I.kids[p.id] && (p.role || used(c, p.id))) p = I.by[p.p]; a = { id: uid(), co: c, code: k, name: r.name, en: '', p: p.id }; D.acc.push(a); nw++; ixC = {};
      }
      if (r.ob) { const J2 = ix(c), t = J2.type[a.id], d = S.open.date || today().slice(0, 4) + '-01-01'; if ('alq'.includes(t) && !['ar', 'ap', 'open'].includes(a.role) && !locked(c, d, true)) { S.open.date = d; S.open.v = S.open.v || {}; S.open.v[a.id] = R(t === 'a' ? r.ob : -r.ob); } else bad.push(k + ' ' + r.name + T(' (الرصيد)', ' (balance)')); }
    });
    const I = ix(c); Object.keys(S.open.v || {}).forEach((id) => { if (I.kids[id]) delete S.open.v[id]; }); // أرصدة المجموعات تأتي من فروعها
    save('acc', 'set'); if (bad.length) alert(T('صفوف ما اتستوردت (كود ناقص، أو مستخدم لحساب أساسي، أو نوع غير معروف):\n', 'Rows not imported (missing code, code of a core account, or unknown type):\n') + bad.slice(0, 15).join('\n') + (bad.length > 15 ? '\n…' + (bad.length - 15) : '')); return [nw, up];
  }

  /* ---------- الربط مع باقي البرنامج ---------- */
  // حركة الأرباح والخسائر من القيود اليدوية وفواتير الشراء لكل الشركات، حتى يتطابق «صافي الربح» مع قائمة الدخل
  function pl(k) { const x = { sales: 0, cogs: 0, exp: 0 }; const add = (c, a, n) => { const I = ix(c), t = I.type[a]; if (t === 'r') x.sales -= n; else if (t === 'x') { if (a === I.role.cogs) x.cogs += n; else x.exp += n; } }; D.je.forEach((j) => { if (!j.draft && !j.close && j.date.startsWith(k)) j.lines.forEach((l) => add(j.co, l.a, l.n)); }); D.fa.forEach((a) => depPlan(a).forEach((p) => { if (p[0] <= today() && p[0].startsWith(k)) x.exp += p[1]; })); D.rcr.forEach((q) => rcrDates(q).forEach((d) => { if (d.startsWith(k)) q.lines.forEach((l) => add(q.co, l.a, l.n)); })); D.bill.forEach((b) => { if (b.date.startsWith(k)) b.lines.forEach((l) => add(b.co, l.a, (b.ret ? -1 : 1) * l.net)); }); return x; }
  function fillPay(sel) { const e = $('f-pay-acc'); if (!e) return; const c = companies[+$('f-company').value || 0]; if (!c) return; const I = ix(c.nameAr), v = sel !== undefined ? sel : e.value; e.innerHTML = '<option value="">' + T('تلقائي حسب طريقة الدفع', 'Automatic, by payment method') + '</option>' + cashList(I).map((a) => opt(a.id, lbl(a), v)).join(''); }
  function expFields() { const I = ix(companies.length ? co() : ''); return companies.length ? (companies.length > 1 ? fg(T('الشركة', 'Company'), '<select id="ex-co" onchange="Ledger.exCo(this.value)">' + companies.map((c) => opt(c.nameAr, coName(c.nameAr), co())).join('') + '</select>') : '') + fg(T('مدفوع من', 'Paid from'), cashSel('ex-acc', I.role.cash, I)) + (VATR ? '<label class="gl-cb" style="align-self:end;padding:10px 0"><input type="checkbox" id="ex-vat"> ' + T('المبلغ شامل ضريبة ' + VATP + '% (عندك فاتورة ضريبية)', 'Amount includes ' + VATP + '% tax (you have a tax invoice)') + '</label>' : '') : ''; }
  function expCats() { return companies.length ? ix(co()).leaf.filter((a) => ix(co()).type[a.id] === 'x' && a.role !== 'cogs').map(nm) : []; }
  const data = () => { const o = {}; for (const k in KEYS) o[k] = D[k]; return o; };
  function restore(o) { for (const k in KEYS) D[k] = o && o[k]; clean(); save(...Object.keys(KEYS)); }

  function init() {
    load();
    const css = document.createElement('style'); css.textContent = `
.gl-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.gl-bar input,.gl-bar select{width:auto}.gl-co{font-weight:700;max-width:260px}
.gl-hint{font-size:12.5px;color:var(--text2);line-height:1.8;margin:6px 0}.gl-hr{border:0;border-top:1px solid var(--border);margin:16px 0}
.gl-sum{background:#f4faf7;border:1px solid #cfe8dc;border-radius:10px;padding:9px 12px;font-size:13px;margin:10px 0}
.gl-n{display:grid;grid-template-columns:28px minmax(44px,auto) 1fr auto 72px;gap:8px;align-items:center;padding:7px 6px;border-bottom:1px solid #f0f4f8;margin-inline-start:calc(var(--d)*20px);font-size:13.5px}
.gl-n code,.gl-bk code{font-size:12px;color:var(--c,#718096);background:#f7fafc;border-radius:6px;padding:2px 7px;direction:ltr}.gl-n.d1{font-weight:800;font-size:15px;color:var(--c);background:#f8fafc;border-radius:10px;margin-top:8px}.gl-n.d2{font-weight:700}
.gl-n b{white-space:nowrap}.gl-tg{width:28px;height:28px;border:0;background:none;cursor:pointer;color:var(--c);font-size:14px;font-family:inherit}.gl-nm{cursor:pointer}
.gl-ac{display:flex;gap:4px;justify-content:flex-end}.gl-ac button{width:32px;height:30px;border:1px solid var(--border);background:#fff;border-radius:8px;cursor:pointer;color:var(--text2);font-family:inherit}.gl-ac button:hover{background:var(--green-light)}
.gl-e{border:1px solid var(--border);border-radius:12px;margin-bottom:9px;overflow:hidden}.gl-e.dr{border-style:dashed;opacity:.8}.gl-eh{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#f8fafc;padding:8px 12px;font-size:13px;cursor:pointer}.gl-mm{flex:1;min-width:140px;color:var(--text2)}
.gl-k{font-size:11px;border-radius:12px;padding:2px 9px;background:#E6F1FB;color:#0C447C;font-weight:700}.gl-k.m{background:#F3E8FF;color:#6b21a8}
.gl-ls>div{display:grid;grid-template-columns:1fr 100px 100px;gap:8px;padding:6px 12px;font-size:13px;border-top:1px solid #f0f4f8}.gl-ls b{text-align:end}.gl-ls .cr>span{padding-inline-start:22px}.gl-ls small{color:var(--text2)}
.gl-r{display:grid;grid-template-columns:2fr 1fr 1fr 1.4fr 30px;gap:6px;margin-bottom:7px;align-items:center}.gl-r.cc{grid-template-columns:2fr 1fr 1fr 1.3fr 1.1fr 30px}.gl-r.b{grid-template-columns:1.6fr 1.6fr .8fr 1fr 62px 30px}.gl-r.b.cc{grid-template-columns:1.5fr 1.5fr .7fr 1fr 62px 1fr 30px}.gl-cb{display:flex;gap:4px;align-items:center;font-size:12px}.gl-cb input{width:auto}
.gl-chip{display:inline-block;background:var(--green-light);color:var(--green-dark);border-radius:20px;padding:4px 12px;margin:3px;font-size:13px}.gl-chip button{border:0;background:none;cursor:pointer;color:var(--red)}
.gl-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}.gl-bk{margin:0}.gl-bn{font-size:22px;font-weight:900;margin-top:8px}
.gl-h{font-size:16px;margin:6px 0 10px}.gl-h small{color:var(--text2);font-weight:500;font-size:12px}.gl-ok{font-size:12px;color:var(--green-dark);margin-inline-start:10px}.gl-ok.no{color:var(--red)}.gl-f{display:flex;align-items:center;gap:6px}
.gl-rep{width:100%;border-collapse:collapse;font-size:13px}.gl-rep th{background:#f8fafc;padding:9px;text-align:start;font-size:12px;color:var(--text2);white-space:nowrap;border-bottom:1px solid var(--border)}.gl-rep td{padding:8px 9px;border-bottom:1px solid #f0f4f8}.gl-rep .n{text-align:end;white-space:nowrap}.gl-rep .ck{cursor:pointer}.gl-rep .ck:hover td{background:#f4faf7}.gl-rep .h1 td{font-weight:800;color:var(--green-dark);font-size:14px;padding-top:16px}.gl-rep .h2 td{font-weight:700}.gl-rep .b1 td{font-weight:700;background:#f8fafc}.gl-rep .b2 td{font-weight:900;background:var(--green-light);border-top:2px solid var(--green)}
.gl-warn{background:#FFF8E6;border-color:#F0C36D;color:#6b4a00;font-size:13px;line-height:1.8}.gl-li{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-bottom:1px solid var(--border);font-size:13.5px}
.gl-t input{padding:6px 8px}html[dir=ltr] table.lst th{text-align:left}
@media(max-width:640px){.gl-r,.gl-r.cc,.gl-r.b,.gl-r.b.cc{grid-template-columns:1fr 1fr;border:1px solid var(--border);border-radius:12px;padding:9px}.gl-r>:first-child{grid-column:1/-1}.gl-n{grid-template-columns:22px auto 1fr auto 60px;gap:5px;font-size:12.5px;margin-inline-start:calc(var(--d)*7px)}.gl-n.d1{font-size:14px}.gl-tg{width:22px}.gl-ac button{width:28px}.gl-ls>div{grid-template-columns:1fr 78px 78px;font-size:12px;padding:6px 8px}.gl-bar>.btn{flex:1 1 auto;justify-content:center}}`; document.head.appendChild(css);
    const items = [['coa', '🌳', 'دليل الحسابات', 'شجرة حسابات الشركة: الأصول، الخصوم، رأس المال، الإيرادات، والمصروفات.'], ['journal', '📒', 'القيود اليومية', 'كل حركة مالية بقيدها المزدوج. الفواتير والإيصالات والمصروفات بتترحّل تلقائياً.'], ['suppliers', '🏭', 'الموردون والمشتريات', 'سجّل مورديك وفواتير الشراء والسداد، واعرف عليك كم ولمن.'], ['banks', '🏦', 'البنوك والصناديق', 'رصيد كل بنك وصندوق، والقبض والصرف والتحويل بينها.'], ['assets', '🏗', 'الأصول الثابتة', 'سجل أصولك، وإهلاكها الشهري يتحسب ويتسجل تلقائياً.'], ['finance', '📑', 'القوائم المالية', 'قائمة الدخل والميزانية العمومية وميزان المراجعة ودفتر الأستاذ.'], ['closing', '🔒', 'التسوية والإقفال', 'مطابقة البنك، القيود المتكررة، جرد المخزون، وإقفال السنة المالية.']];
    const at = [...document.querySelectorAll('.sidebar-item')].find((x) => /nav\('import'\)/.test(x.getAttribute('onclick') || ''));
    if (at) at.insertAdjacentHTML('afterend', '<div class="sidebar-sep"></div><div class="sidebar-label">المحاسبة</div>' + items.map((x) => '<div class="sidebar-item" onclick="nav(\'' + x[0] + '\')"><span class="sidebar-ico">' + x[1] + '</span> ' + x[2] + '</div>').join(''));
    document.querySelector('.content').insertAdjacentHTML('beforeend', items.map((x) => '<div class="page" id="page-' + x[0] + '"><div class="page-header"><h2>' + x[1] + ' ' + x[2] + '</h2><p>' + x[3] + '</p></div><div id="' + x[0] + '-out" translate="no"></div></div>').join(''));
    const n0 = nav; nav = function (pg) { n0(pg); if (PAGES[pg]) PAGES[pg](); };
    const s0 = sbSave; sbSave = async function (t, d) { if (t === 'doc') try { stamp(d); } catch (e) { console.warn('stamp', e); } return s0(t, d); };
    const isPost = (d) => d && !d.draft && ['invoice', 'receipt', 'credit'].includes(d.type), lk = (d) => isPost(d) && locked(bookOf(d.coName), d.date);
    const v0 = saveDocument; saveDocument = function () { const old = editDocId && documents.find((d) => d.id === editDocId), c = companies[+$('f-company').value || 0]; if (lk(old) || (c && !window.__draft && ['invoice', 'receipt', 'credit'].includes($('f-type').value) && locked(c.nameAr, $('f-date').value))) { window.__draft = false; return; } keep = old || null; try { return v0(); } finally { keep = null; } };
    const d0 = delDoc; delDoc = function (id) { if (lk(documents.find((d) => d.id === id))) return; return d0(id); };
    const a0 = approveDraft; approveDraft = function (id) { const d = documents.find((x) => x.id === id); if (d && lk({ ...d, draft: false })) return; return a0(id); };
    const p0 = pfMonth; pfMonth = function (k) { const m = p0(k), x = pl(k); m.extra = x; m.sales = r2(m.sales + x.sales); m.cogs = r2(m.cogs + x.cogs); m.exp = r2(m.exp + x.exp); m.net = r2(m.sales - m.cogs - m.exp); return m; };
    const o0 = onCompanyChange; onCompanyChange = function () { const r = o0(); fillPay(); return r; };
    const c0 = saveCompany; saveCompany = function () { const old = editCoId != null && companies[editCoId] ? companies[editCoId].nameAr : null, i = editCoId; const r = c0(); const nw = old && companies[i] ? companies[i].nameAr : null; if (nw && nw !== old && !companies.some((c) => c.nameAr === old)) renamed(old, nw); return r; };
  }
  function renamed(a, b) { for (const k in KEYS) if (k !== 'set') D[k].forEach((x) => { if (x.co === a) x.co = b; }); D.set = D.set.filter((x) => x.co !== b || !D.set.some((y) => y.co === a)); const s = setOf(a); s.co = b; s.names = [...new Set([...(s.names || []), a])]; EXP.forEach((x) => { if (x.co === a) x.co = b; }); saveExp(); let st = 0; stock.forEach((x) => { if (x.co === a) { x.co = b; st = 1; } }); if (st) saveStock(); save(...Object.keys(KEYS)); if (cur === a) cur = b; }

  /* بيانات نموذجية لوضع التجربة بدون تسجيل */
  function demo(c, day, put) {
    const h = hash(c), id = (x) => 'a' + h + '-' + x, set = { id: 's' + h, co: c, pay: {}, lock: '', fy: 1, names: [], open: { date: day(90), v: { [id('1111')]: 25000, [id('1121')]: 45000, [id('1141')]: 68000, [id('123')]: 15000, [id('31')]: -153000 } }, seq: { JV: 1, PUR: 1, PAY: 1 } };
    put(KEYS.set, JSON.stringify([set])); put(KEYS.sup, JSON.stringify([{ id: 'ds1', co: c, name: 'شركة التوريدات الحديثة', phone: '0556667788', vat: '', email: '', addr: '', ob: 0, obDate: '' }]));
    put(KEYS.bill, JSON.stringify([{ id: 'db1', co: c, no: 'PUR-0001', sup: 'ds1', ref: '7781', date: day(20), due: day(5), note: '', rate: window.VATR || 0, lines: [{ a: id('1141'), desc: 'شاشة Samsung 27"', q: 10, p: 850, v: !!window.VATR, net: 8500, cc: '' }], sub: 8500, vat: R(8500 * (window.VATR || 0)), total: R(8500 * (1 + (window.VATR || 0))) }]));
    put(KEYS.fa, JSON.stringify([{ id: 'df1', co: c, name: 'أثاث وتجهيز المعرض', a: id('123'), date: day(90), cost: 15000, salv: 0, months: 60, acc0: 0, from: day(60), cc: '' }]));
    put(KEYS.pay, JSON.stringify([{ id: 'dp1', co: c, no: 'PAY-0001', sup: 'ds1', acc: id('1121'), date: day(10), amt: 5000, note: '' }])); put(KEYS.je, JSON.stringify([{ id: 'dj1', co: c, no: 'JV-0001', date: day(8), memo: '', at: '', lines: [{ a: id('1121'), n: 6000 }, { a: id('1111'), n: -6000 }] }]));
  }

  window.Ledger = {
    init, demo, data, restore, fresh: () => { ixC = {}; }, impSup, impAcc, vatIn, fillPay, expFields, expCats, locked, entries, balances, ix, KEYS,
    lockedExp: (x) => locked(x.co ? bookOf(x.co) : (companies[0] || {}).nameAr, x.date),
    co: (v) => { cur = v; fr.acc = fr.cc = fr.sup = ''; jf.n = 60; const p = document.querySelector('.page.active'); if (p) nav(p.id.slice(5)); }, exCo: (v) => { cur = v; const e = $('ex-acc'); if (e) e.outerHTML = cashSel('ex-acc', ix(v).role.cash, ix(v)); },
    coaQ: (v) => { coaQ = v; rCoa(); const e = $('coa-q'); e.focus(); e.setSelectionRange(v.length, v.length); }, tg: (id) => { shut[id] = !shut[id]; rCoa(); }, fold: (n) => { shut = {}; if (n) ix(co()).all.forEach((a) => { shut[a.id] = true; }); rCoa(); }, coaX: () => { const c = co(), I = ix(c), S = roll(I, balances(c)); xlsx(T('دليل الحسابات', 'Chart of accounts') + ' - ' + c, [[T('الاسم', 'Name'), T('الكود', 'Code'), T('الحساب الأب', 'Parent code'), T('الصافي', 'Net')], ...I.all.map((a) => [nm(a), a.code, (I.by[a.p] || {}).code || '', S[a.id] ? R(drSide(I.type[a.id]) ? S[a.id].n : -S[a.id].n) : 0])]); },
    accForm, accSave, accDel, accCode: () => { $('ga-c').value = nextCode(ix(co()), val('ga-p')); }, openForm, openSum, openInv, openSave, setForm, setSave, ccAdd, ccDel,
    jf: (k, v) => { jf[k] = v; jDraw(); }, jX: () => { const I = ix(co()), rows = [[T('البيان', 'Description'), T('التاريخ', 'Date'), T('رقم القيد', 'Entry no.'), T('الكود', 'Code'), T('الحساب', 'Account'), T('الطرف', 'Party'), T('مدين', 'Debit'), T('دائن', 'Credit')]]; jList().filter((e) => !e.draft).reverse().forEach((e) => e.lines.forEach((l) => rows.push([e.memo + (l.m ? ' · ' + l.m : ''), e.date, e.no, I.by[l.a].code, nm(I.by[l.a]), who(co(), I, l), l.n > 0 ? l.n : '', l.n < 0 ? -l.n : '']))); xlsx(T('القيود اليومية', 'Journal') + ' - ' + co(), rows); },
    view, jeForm, jeIn, jeSave, jeDel, jeRev, jePrint, jeAdd: () => { J.rows.push({ t: '', d: '', c: '', m: '', p: '', cc: '' }); jeDraw(); }, jeCut: (i) => { J.rows.splice(i, 1); if (!J.rows.length) J.rows.push({ t: '', d: '', c: '', m: '', p: '', cc: '' }); jeDraw(); }, vForm, vSave,
    supTab: (k) => { supTab = k; rSup(); }, supQ: (v) => { supQ = v; rSup(); const e = $('sup-q'); e.focus(); e.setSelectionRange(v.length, v.length); }, supForm, supSave, supDel, supSt: (id) => { fr.k = 'gl'; fr.acc = ix(co()).role.ap; fr.sup = id; nav('finance'); },
    billForm, billIn: (i, k, v) => { P.lines[i][k] = v; if (k !== 't' && k !== 'desc') billSum(); }, billAdd: () => { const l = P.lines[P.lines.length - 1]; P.lines.push({ t: l ? l.t : '', desc: '', q: 1, p: '', v: VATR > 0 }); billDraw(); }, billCut: (i) => { P.lines.splice(i, 1); billDraw(); }, billSave, billDel, payForm, paySave, payDel,
    faForm, faSave, faDel, faSell, faSold, faUnsell, cl: (k) => { cl.k = k; nav('closing'); }, recSet: (k, v) => { cl[k] = v; if (k === 'acc') { cl.tick = {}; cl.bal = ''; } rCl(); }, recBal: (v) => { cl.bal = v; recSum(); }, recTick: (e) => { cl.tick[e.dataset.k] = e.checked; recSum(); }, recAll: (v) => { document.querySelectorAll('.rc-t').forEach((e) => { e.checked = v; cl.tick[e.dataset.k] = v; }); recSum(); }, recSave, recPrint, recDel: (id) => { if (!confirm(T('إلغاء التسوية دي؟', 'Undo this reconciliation?'))) return; D.rec = D.rec.filter((x) => x.id !== id); if (save('rec')) done(); }, rcrForm, rcrSave, rcrStop, rcrDel, stockAdj, yearClose, yearOpen,
    gl: (id) => { if (fr.acc !== id) fr.sup = ''; fr.k = 'gl'; fr.acc = id; nav('finance'); }, glPick: (e) => { const a = findAcc(ix(co()), e.value); if (!a) { alert(T('اختر الحساب من القائمة', 'Choose the account from the list')); return; } fr.acc = a.id; fr.sup = ''; rFin(); }, fr: (k, v) => { fr[k] = v; if (k === 'k') fr.sup = ''; rFin(); },
    repPrint: () => { const x = report(); printDoc2(x.title, x.sub, repHtml(x, 1)); }, repX: () => { const x = report(); xlsx(x.title + ' - ' + co(), [x.cols, ...x.rows.map((r) => r.c)]); }
  };
})();
