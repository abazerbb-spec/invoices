/* =====================================================================
   الطبقة السحابية: تسجيل الدخول بالإيميل + حفظ البيانات في Supabase
   + الفترة التجريبية وقفل الحساب + لوحة المدير
   ===================================================================== */
(function () {
  'use strict';
  const C = window.APP_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isAppKey = (k) => typeof k === 'string' && k.indexOf('inv2_') === 0;
  const S = Storage.prototype;
  const rawSet = S.setItem, rawRemove = S.removeItem, rawGet = S.getItem;
  let MEM = null; // عند فتح حساب عميل: بياناته هنا فقط، وبيانات المدير على الجهاز لا تُلمس
  const inMem = (k) => MEM && isAppKey(k);
  const lsGet = (k) => (inMem(k) ? (MEM.has(k) ? MEM.get(k) : null) : Sync.disk.get(k));
  const lsSet = (k, v) => { if (inMem(k)) MEM.set(k, String(v)); else Sync.disk.set(k, v); };
  const lsDel = (k) => { if (inMem(k)) MEM.delete(k); else Sync.disk.del(k); };

  let sb = null, user = null, status = null, viewMode = null, appStarted = false;
  const support = () => !!(viewMode && viewMode.edit); // المدير داخل حساب عميل، والتعديل يُحفظ عند العميل
  const member = () => !!(status && status.role && status.role !== 'owner'); // موظف داخل حساب غيره

  /* ---------------- الدول: العملة ونسبة الضريبة وشكل الفاتورة ---------------- */
  // القائمة نفسها في countries.js
  const ctry = (c) => GEO.get(c);
  function applyCountry(code) {
    const c = ctry(code), W = window;
    W.COUNTRY = code || 'SA'; W.VATR = c.vat / 100; W.VATP = c.vat; W.CUR = c.cur; W.CUR_EN = c.curEn; W.DEC = c.dec; W.DIAL = c.dial || '';
    W.HAS_QR = !!c.qr; W.TAX_PORTAL = c.portal || 'الجهة الضريبية';
    W.INV_LABEL = c.vat > 0 ? 'فاتورة ضريبية' : 'فاتورة'; W.INV_LABEL_EN = c.vat > 0 ? 'Tax Invoice' : 'Invoice';
    W.QR_NOTE = c.qr ? 'هذا الرمز مشفر وفقاً لمتطلبات هيئة الزكاة والضريبة والجمارك' : '';
    W.QR_NOTE_EN = c.qr ? 'This QR is encoded as per ZATCA e-invoice requirements' : '';
  }
  function fillStatic() {
    document.querySelectorAll('.cur').forEach((e) => { e.textContent = window.CUR; });
    document.querySelectorAll('.vatp').forEach((e) => { e.textContent = window.VATP; });
  }
  function guessCountry() {
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
    return { 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Africa/Cairo': 'EG', 'Africa/Khartoum': 'SD' }[tz] || '';
  }
  const dirty = new Set(JSON.parse(lsGet('cloud_dirty') || '[]'));
  let pushTimer = null, pushing = false;

  /* ---------------- واجهات مساعدة ---------------- */
  function screen(html) {
    let el = $('cl-screen');
    if (!el) { el = document.createElement('div'); el.id = 'cl-screen'; document.body.appendChild(el); }
    if (window.MizanAuth) MizanAuth.reset(el);
    el.innerHTML = '<div class="cl-card">' + html + '</div>';
    el.style.display = 'flex';
    return el;
  }
  function hideScreen() { const el = $('cl-screen'); if (el) el.style.display = 'none'; }
  function msg(id, text, color) { const e = $(id); if (e) { e.textContent = text || ''; e.style.color = color || '#c53030'; } }
  function fmtDate(d) { if (!d) return '—'; const x = new Date(d); return x.toLocaleDateString(I18N.T('ar-EG-u-nu-latn', 'en-GB'), { year: 'numeric', month: 'short', day: 'numeric' }); }
  function daysLeft(d) { return Math.ceil((new Date(d) - Date.now()) / 864e5); }
  function plansHtml() {
    const P = C.PLANS || [];
    if (!P.length) return '';
    return '<div class="cl-plans">' + P.map((p) => '<div class="cl-plan' + (p.best ? ' best' : '') + '">' + (p.best ? '<i>الأوفر ⭐</i>' : '') + '<span>' + esc(p.name) + '</span><b>' + esc(p.price) + '</b></div>').join('') + '</div>';
  }
  function contactHtml() {
    const p = [];
    const wa = String(C.PROVIDER_WHATSAPP || '').replace(/\D/g, '').replace(/^00/, '');
    const txt = encodeURIComponent('السلام عليكم، أرغب في تفعيل/تجديد حسابي في نظام الفواتير' + (user && user.email ? ' (' + user.email + ')' : ''));
    if (wa) p.push('<a class="cl-btn cl-wa" target="_blank" href="https://wa.me/' + esc(wa) + '?text=' + txt + '">💬 تواصل واتساب <span dir="ltr">+' + esc(wa) + '</span></a>');
    if (C.PROVIDER_PHONE) p.push('<a class="cl-btn cl-sec" href="tel:' + esc(C.PROVIDER_PHONE) + '">📞 ' + esc(C.PROVIDER_PHONE) + '</a>');
    if (C.PROVIDER_EMAIL) p.push('<a class="cl-btn cl-sec" href="mailto:' + esc(C.PROVIDER_EMAIL) + '">✉️ ' + esc(C.PROVIDER_EMAIL) + '</a>');
    return p.length ? '<div class="cl-row">' + p.join('') + '</div>' : '';
  }
  function authErr(e) {
    const m = (e && (e.message || e.error_description)) || String(e);
    if (/Invalid login/i.test(m)) return 'الإيميل أو كلمة المرور غير صحيحة';
    if (/Email not confirmed/i.test(m)) return 'لم يتم تأكيد الإيميل بعد. افتح رسالة التأكيد في بريدك ثم سجّل الدخول';
    if (/already registered|already exists/i.test(m)) return 'هذا الإيميل مسجّل من قبل. سجّل الدخول بدلاً من ذلك';
    if (/at least 6|Password should/i.test(m)) return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
    if (/rate limit|security purposes/i.test(m)) return 'محاولات كثيرة، انتظر قليلاً ثم حاول مرة أخرى';
    if (/PHONE_TAKEN|Database error saving new user/i.test(m)) return 'رقم الجوال هذا مسجّل في حساب آخر. سجّل الدخول بحسابك، أو تواصل مع مزود الخدمة';
    if (/PHONE_REQUIRED/i.test(m)) return 'رقم الجوال مطلوب';
    if (/fetch|network/i.test(m)) return 'تعذّر الاتصال بالخادم. تأكد من الإنترنت';
    return m;
  }

  /* ---------------- بصمة الجهاز (لمنع تكرار الفترة التجريبية) ---------------- */
  function deviceId() {
    const ck = (document.cookie.match(/(?:^|; )cl_dev=([^;]+)/) || [])[1];
    let id = lsGet('cl_dev') || ck;
    if (!id) id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    lsSet('cl_dev', id);
    document.cookie = 'cl_dev=' + id + '; max-age=315360000; path=/; SameSite=Lax';
    return id;
  }
  async function deviceFp() {
    try {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = 220; c.height = 40; x.textBaseline = 'top'; x.font = '16px Arial'; x.fillStyle = '#f60'; x.fillRect(0, 0, 100, 20);
      x.fillStyle = '#069'; x.fillText('فواتير ZATCA 😀', 2, 2);
      const parts = [navigator.userAgent, navigator.language, screen.width + 'x' + screen.height + 'x' + screen.colorDepth, devicePixelRatio,
        Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.hardwareConcurrency, navigator.platform, c.toDataURL()].join('|');
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts));
      return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { return ''; }
  }

  /* ---------------- شاشات الدخول ---------------- */
  function showAuth(tab, note) {
    tab = authTab = tab || 'login';
    if (!window.MizanAuth) return showAuthPlain(tab, note);
    const M = window.MizanAuth, ic = M.ic, B = M.BR;
    const f = (icon, input, eye) => '<div class="mz-f">' + ic(icon) + input + (eye ? '<button type="button" class="mz-eye" aria-label="إظهار كلمة المرور">' + ic('eye') + '</button>' : '') + '</div>';
    const tabs = '<div class="cl-tabs"><button class="' + (tab === 'login' ? 'on' : '') + '" onclick="Cloud.auth(\'login\')">تسجيل الدخول</button><button class="' + (tab === 'signup' ? 'on' : '') + '" onclick="Cloud.auth(\'signup\')">حساب جديد</button></div>';
    const head = { login: ['مرحباً بك في ' + esc(B.ar), 'سجّل دخولك وتابع أعمالك من أي مكان'], signup: ['ابدأ مع ' + esc(B.ar), 'أنشئ حسابك في أقل من دقيقة'], forgot: ['استعادة كلمة المرور', 'اكتب إيميلك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة'], newpass: ['كلمة مرور جديدة', 'اكتب كلمة المرور الجديدة لحسابك'], invite: Team.inviteHead() }[tab] || ['', ''];
    let body = '';
    if (tab === 'login') body =
      f('mail', '<input id="cl-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email">') +
      f('lock', '<input id="cl-pass" type="password" placeholder="كلمة المرور" autocomplete="current-password" onkeydown="if(event.key===\'Enter\')Cloud.login()">', true) +
      '<button class="cl-btn" onclick="Cloud.login()">دخول</button>' +
      '<a class="cl-link" onclick="Cloud.auth(\'forgot\')">نسيت كلمة المرور؟</a>';
    else if (tab === 'signup') body =
      '<div class="cl-note">' + ic('check') + 'فترة تجريبية مجانية ' + (C.TRIAL_DAYS || 15) + ' يوماً تبدأ من التسجيل</div>' +
      GEO.fields('cl-country', guessCountry()) +
      f('user', '<input id="cl-name" placeholder="الاسم الكامل" autocomplete="name">') +
      f('org', '<input id="cl-company" placeholder="اسم الشركة / المؤسسة" autocomplete="organization">') +
      f('phone', '<input id="cl-phone" type="tel" placeholder="رقم الجوال / واتساب (مطلوب)" autocomplete="tel">') +
      f('mail', '<input id="cl-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email">') +
      f('lock', '<input id="cl-pass" type="password" placeholder="كلمة المرور (6 أحرف على الأقل)" autocomplete="new-password">', true) +
      '<button class="cl-btn" onclick="Cloud.signup()">إنشاء الحساب</button>';
    else if (tab === 'forgot') body =
      f('mail', '<input id="cl-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email">') +
      '<button class="cl-btn" onclick="Cloud.forgot()">إرسال الرابط</button>' +
      '<a class="cl-link" onclick="Cloud.auth(\'login\')">رجوع لتسجيل الدخول</a>';
    else if (tab === 'newpass') body =
      f('lock', '<input id="cl-pass" type="password" placeholder="كلمة المرور الجديدة" autocomplete="new-password">', true) +
      '<button class="cl-btn" onclick="Cloud.setPass()">حفظ</button>';
    else if (tab === 'invite') body = Team.inviteBody(f);
    const extra = (tab === 'login' || tab === 'signup')
      ? '<button class="mz-demo" onclick="Cloud.demo()">' + ic('eye') + 'جرّب البرنامج الآن بدون تسجيل</button>' +
        '<button class="mz-demo" onclick="Guide.open()">' + ic('book') + 'شوف كل إمكانيات البرنامج</button>' +
        '<div class="mz-move">' + ic('sync') + '<span>عندك بيانات قديمة في دفاتر أو Excel أو برنامج سابق؟ ننقلها لك وتبدأ من حيث توقفت.</span></div>' +
        '<div class="mz-trust"><span>' + ic('shield') + 'اتصال آمن</span><span>' + ic('cloud') + 'نسخ احتياطي تلقائي</span><span>' + ic('phone') + 'يعمل على الجوال</span></div>'
      : '';
    M.render(langBtn() + M.LOGO + '<h2>' + head[0] + '</h2><p class="mz-sub">' + head[1] + '</p>' + (tab === 'login' || tab === 'signup' ? tabs : '') + body +
      '<div id="cl-msg" class="cl-msg"></div>' + extra);
    if (note) msg('cl-msg', note, '#0F6E56');
  }

  /* ---------------- وضع التجربة بدون تسجيل ---------------- */
  // أسماء البيانات النموذجية بالإنجليزية عند اختيار الواجهة الإنجليزية
  const DEMO_EN = { 'أثاث وتجهيز المعرض': 'Showroom furniture', 'شركة التوريدات الحديثة': 'Modern Supplies Co.', 'مؤسسة النخبة للتجارة': 'Al Nukhba Trading', 'شارع الملك فهد، الرياض': 'Main Street, City Center', 'شكراً لتعاملكم معنا': 'Thank you for your business', 'شركة النيل للمقاولات': 'Nile Contracting Co.', 'مؤسسة الفجر': 'Al Fajr Est.', 'مكتب الريان للخدمات': 'Al Rayan Services', 'متجر الأمانة': 'Amana Store', 'شركة الواحة الحديثة': 'Modern Oasis Co.', 'الرياض': 'City Center', 'لابتوب Dell Latitude': 'Dell Latitude laptop', 'طابعة HP LaserJet': 'HP LaserJet printer', 'شاشة Samsung 27"': 'Samsung 27" monitor', 'راوتر TP-Link': 'TP-Link router', 'كاميرا مراقبة': 'Security camera', 'تركيب وبرمجة شبكة': 'Network installation', 'عقد صيانة شهري': 'Monthly maintenance', 'حبر طابعة': 'Printer ink', 'تحويل بنكي': 'Bank transfer', 'إيجار المحل': 'Shop rent', 'إعلانات سناب': 'Snapchat ads' };
  function demoData() {
    demoDataAr();
    if (!I18N.en) return;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!isAppKey(k)) continue;
      let v = lsGet(k);
      Object.keys(DEMO_EN).forEach((a) => { v = v.split(JSON.stringify(a)).join(JSON.stringify(DEMO_EN[a])); });
      lsSet(k, v);
    }
  }
  function demoDataAr() {
    const V = window.VATR || 0, r2 = (x) => Math.round(x * 100) / 100, cur = window.CUR || '';
    const d0 = new Date(), day = (n) => { const d = new Date(d0); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const co = { nameAr: 'مؤسسة النخبة للتجارة', nameEn: 'Al Nukhba Trading', vat: V ? '310123456700003' : '', cr: '1010987654', addr: 'شارع الملك فهد، الرياض', phone: '0500000000', email: 'info@example.com', website: '', footer: 'شكراً لتعاملكم معنا', template: 1, palette: 1, logoData: '', sigData: '' };
    const cu = [['شركة النيل للمقاولات', '0551112233'], ['مؤسسة الفجر', '0552223344'], ['مكتب الريان للخدمات', '0553334455'], ['متجر الأمانة', '0554445566'], ['شركة الواحة الحديثة', '0555556677']]
      .map((c) => ({ name: c[0], vat: '', phone: c[1], email: '', addr: 'الرياض', notes: '' }));
    const P = [['لابتوب Dell Latitude', 4900], ['طابعة HP LaserJet', 1450], ['شاشة Samsung 27"', 1100], ['راوتر TP-Link', 320], ['كاميرا مراقبة', 450], ['تركيب وبرمجة شبكة', 1800], ['عقد صيانة شهري', 900], ['حبر طابعة', 280]];
    const seq = { invoice: 1000, quotation: 500, receipt: 300 };
    const docs = [];
    const mk = (type, n, ci, lines, extra) => {
      const hasV = type !== 'receipt' && V > 0;
      const items = lines.map(([pi, q]) => { const up = P[pi][1], g = r2(q * up), vt = hasV ? r2(g * V) : 0; return { desc: P[pi][0], qty: q, up, gross: g, disc: 0, taxable: g, vat: vt, total: r2(g + vt) }; });
      const sub = r2(items.reduce((a, b) => a + b.gross, 0)), vat = r2(items.reduce((a, b) => a + b.vat, 0));
      const pre = { invoice: 'INV', quotation: 'QUO', receipt: 'RCP' }[type];
      const c = cu[ci];
      docs.push(Object.assign({ id: Date.now() - n * 86400000 - docs.length, type, num: pre + '-' + (++seq[type]), palette: 1, date: day(n), due: day(n - 15), custName: c.name, custVat: '', custAddr: c.addr, custPhone: c.phone, notes: '', items, sub, disc: 0, taxBase: sub, vat, grand: r2(sub + vat), template: 1, coName: co.nameAr, coNameEn: co.nameEn, coVat: co.vat, coCr: co.cr, coAddr: co.addr, coPhone: co.phone, coEmail: co.email, coLogoData: '', coSigData: '', coFooter: co.footer }, extra || {}));
    };
    mk('invoice', 1, 0, [[0, 2], [1, 1]]); mk('receipt', 1, 0, [[0, 1]], { payMethod: 'تحويل بنكي', refInv: 'INV-1001', payNotes: '' });
    mk('quotation', 2, 1, [[5, 1], [3, 4], [4, 6]], { qstatus: 'pending' }); mk('invoice', 4, 2, [[6, 1]]); mk('invoice', 6, 3, [[7, 10], [1, 1]]);
    mk('quotation', 9, 4, [[2, 5], [0, 3]], { qstatus: 'accepted' }); mk('invoice', 12, 4, [[2, 5], [0, 3]]); mk('invoice', 18, 1, [[5, 1], [3, 2]]);
    mk('invoice', 27, 0, [[4, 8]]); mk('invoice', 35, 2, [[6, 1], [7, 4]]); mk('invoice', 44, 3, [[1, 2]]); mk('invoice', 58, 1, [[0, 1], [2, 1]]);
    docs.sort((a, b) => b.id - a.id);
    const stock = [['لابتوب Dell Latitude', 7, 3, 4100, 4900], ['طابعة HP LaserJet', 3, 4, 1150, 1450], ['شاشة Samsung 27"', 12, 4, 850, 1100], ['راوتر TP-Link', 25, 5, 210, 320], ['كاميرا مراقبة', 2, 5, 330, 450], ['حبر طابعة', 40, 10, 170, 280]]
      .map((x, i) => ({ id: Date.now() + i, co: co.nameAr, name: x[0], qty: x[1], min: x[2], cost: x[3], price: x[4] }));
    lsSet('inv2_co', JSON.stringify([co])); lsSet('inv2_cu', JSON.stringify(cu)); lsSet('inv2_doc', JSON.stringify(docs));
    lsSet('inv2_stock', JSON.stringify(stock)); lsSet('inv2_seeded', '1'); lsSet('inv2_custsync', '1');
    cu[3].ob = 3500; cu[3].obDate = day(70); cu[3].obCo = co.nameAr; lsSet('inv2_cu', JSON.stringify(cu));
    const ex = [], cm = d0.getDate() - 1, EX0 = [['إيجار', 2500, 'إيجار المحل'], ['رواتب وأجور', 3000, ''], ['كهرباء وماء', 450, ''], ['مواصلات ووقود', 300, ''], ['تسويق وإعلان', 500, 'إعلانات سناب']], EX1 = [['إيجار', 1200, 'إيجار المحل'], ['كهرباء وماء', 350, '']];
    [[EX0, 0], [EX1, cm + 3], [EX1, cm + 34]].forEach(([L, o]) => L.forEach((e, i) => ex.push({ id: Date.now() - o * 1000 - i, date: day(Math.min(o + i, o ? o + i : cm)), cat: e[0], amt: e[1], note: e[2] })));
    lsSet('inv2_exp', JSON.stringify(ex));
    if (window.Ledger) Ledger.demo(co.nameAr, day, lsSet);
  }
  function startDemo() {
    if (lsGet('cloud_uid') && lsGet('cloud_uid') !== 'demo' && (dirty.size || !Sync.idle())) return msg('cl-msg', 'عندك تعديلات لم تُرفع بعد. سجّل دخولك أولاً ليتم حفظها.');
    viewMode = { demo: true, email: 'demo' };
    user = { id: 'demo', email: 'demo' };
    status = { active: true, is_admin: false, full_name: 'زائر', expires_at: new Date(Date.now() + 864e6).toISOString(), country: guessCountry() || 'SA' };
    window.__cloudUid = 'view';
    applyCountry(status.country);
    clearLocalApp(); demoData(); lsSet('cloud_uid', 'demo');
    hideScreen(); startApp();
  }
  function exitDemo(tab) {
    clearLocalApp(); lsDel('cloud_uid');
    try { sessionStorage.setItem('mz-tab', tab || 'signup'); } catch (e) { }
    location.reload();
  }
  function showAuthPlain(tab, note) {
    const tabs = '<div class="cl-tabs"><button class="' + (tab === 'login' ? 'on' : '') + '" onclick="Cloud.auth(\'login\')">تسجيل الدخول</button><button class="' + (tab === 'signup' ? 'on' : '') + '" onclick="Cloud.auth(\'signup\')">حساب جديد</button></div>';
    let body = '';
    if (tab === 'login') body =
      '<input id="cl-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email">' +
      '<input id="cl-pass" type="password" placeholder="كلمة المرور" autocomplete="current-password" onkeydown="if(event.key===\'Enter\')Cloud.login()">' +
      '<button class="cl-btn" onclick="Cloud.login()">دخول</button>' +
      '<a class="cl-link" onclick="Cloud.auth(\'forgot\')">نسيت كلمة المرور؟</a>';
    else if (tab === 'signup') body =
      '<div class="cl-note">🎁 فترة تجريبية مجانية ' + (C.TRIAL_DAYS || 15) + ' يوم تبدأ من التسجيل</div>' +
      GEO.fields('cl-country', guessCountry()) +
      '<input id="cl-name" placeholder="الاسم الكامل">' +
      '<input id="cl-company" placeholder="اسم الشركة / المؤسسة">' +
      '<input id="cl-phone" type="tel" placeholder="رقم الجوال / واتساب (مطلوب)">' +
      '<input id="cl-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email">' +
      '<input id="cl-pass" type="password" placeholder="كلمة المرور (6 أحرف على الأقل)" autocomplete="new-password">' +
      '<button class="cl-btn" onclick="Cloud.signup()">إنشاء الحساب</button>';
    else if (tab === 'forgot') body =
      '<p class="cl-p">اكتب إيميلك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p>' +
      '<input id="cl-email" type="email" placeholder="البريد الإلكتروني">' +
      '<button class="cl-btn" onclick="Cloud.forgot()">إرسال الرابط</button>' +
      '<a class="cl-link" onclick="Cloud.auth(\'login\')">رجوع لتسجيل الدخول</a>';
    else if (tab === 'newpass') body =
      '<p class="cl-p">اكتب كلمة المرور الجديدة.</p>' +
      '<input id="cl-pass" type="password" placeholder="كلمة المرور الجديدة" autocomplete="new-password">' +
      '<button class="cl-btn" onclick="Cloud.setPass()">حفظ</button>';
    screen(langBtn() + '<div class="cl-logo">📋</div><h2>نظام المستندات التجارية</h2>' + (tab === 'login' || tab === 'signup' ? tabs : '') + body +
      '<div id="cl-msg" class="cl-msg"></div>');
    if (note) msg('cl-msg', note, '#0F6E56');
  }

  // زر اللغة في صفحة الدخول، ويبقى ما كتبه المستخدم في الحقول عند التبديل
  let authTab = 'login';
  const langBtn = () => '<button type="button" class="lang-sw cl-lang" translate="no" onclick="I18N.toggle()">' + (I18N.en ? 'عربي' : 'English') + '</button>';
  I18N.onChange(() => {
    if ($('cl-admin') && accounts.length) renderAdmin();
    const el = $('cl-screen');
    if (!el || el.style.display === 'none' || !el.querySelector('.cl-lang')) return;
    const v = {};
    el.querySelectorAll('input[id],select[id]').forEach((e) => { v[e.id] = e.value; });
    showAuth(authTab);
    if (v['cl-country']) { $('cl-country').value = v['cl-country']; GEO.change('cl-country'); }
    Object.keys(v).forEach((k) => { if ($(k)) $(k).value = v[k]; });
  });

  async function login() {
    const email = $('cl-email').value.trim(), password = $('cl-pass').value;
    if (!email || !password) return msg('cl-msg', 'اكتب الإيميل وكلمة المرور');
    msg('cl-msg', 'جاري الدخول...', '#4a5568');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return msg('cl-msg', authErr(error));
    boot(data.session);
  }
  async function signup() {
    const g = (id) => $(id).value.trim();
    const email = g('cl-email'), password = $('cl-pass').value;
    if (!g('cl-name') || !g('cl-phone') || !email || !password) return msg('cl-msg', 'الاسم والجوال والإيميل وكلمة المرور مطلوبة');
    const cty = GEO.read('cl-country');
    if (cty.error) return msg('cl-msg', cty.error);
    // أرقام بعض الدول أقصر من 9 خانات، فنضيف مفتاح الدولة حتى تقبلها قاعدة البيانات
    const typed = g('cl-phone'), phone = typed.replace(/\D/g, '').replace(/^0+/, '').length < 9 ? '+' + GEO.phone(typed, cty.value) : typed;
    const dev = deviceId(), fp = await deviceFp();
    msg('cl-msg', 'جاري التحقق...', '#4a5568');
    const chk = await sb.rpc('check_signup', { p_phone: phone, p_device: dev });
    if (!chk.error && chk.data) {
      if (!chk.data.phone_ok) return msg('cl-msg', 'اكتب رقم جوال صحيح (9 أرقام على الأقل)');
      if (chk.data.phone_taken) return msg('cl-msg', authErr('PHONE_TAKEN'));
      if (chk.data.device_used && !confirm('هذا الجهاز استُخدم لفترة تجريبية في حساب سابق، لذلك الحساب الجديد لن يحصل على فترة تجريبية ويحتاج تفعيلاً من مزود الخدمة. متابعة؟')) return msg('cl-msg', '');
    }
    msg('cl-msg', 'جاري إنشاء الحساب...', '#4a5568');
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { full_name: g('cl-name'), phone, company: g('cl-company'), device_id: dev, device_fp: fp, country: cty.value }, emailRedirectTo: location.origin + location.pathname }
    });
    if (error) return msg('cl-msg', authErr(error));
    if (data.session) return boot(data.session);
    if (data.user && data.user.identities && data.user.identities.length === 0) return msg('cl-msg', 'هذا الإيميل مسجّل من قبل. سجّل الدخول بدلاً من ذلك');
    showAuth('login', '✅ تم إنشاء الحساب. أرسلنا رسالة تأكيد إلى ' + email + ' — افتحها ثم سجّل الدخول هنا.');
  }
  async function forgot() {
    const email = $('cl-email').value.trim();
    if (!email) return msg('cl-msg', 'اكتب الإيميل');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) return msg('cl-msg', authErr(error));
    msg('cl-msg', '✅ إذا كان الإيميل مسجّلاً ستصلك رسالة خلال دقائق.', '#0F6E56');
  }
  async function setPass() {
    const password = $('cl-pass').value;
    const { error } = await sb.auth.updateUser({ password });
    if (error) return msg('cl-msg', authErr(error));
    history.replaceState(null, '', location.pathname);
    location.reload();
  }
  async function logout() {
    await flush();
    if (support() && !leaveOk()) return;
    MEM = null;
    try { await sb.auth.signOut(); } catch (e) { }
    sessionStorage.removeItem('cloud_view');
    if (!dirty.size && Sync.idle()) { clearLocalApp(); lsDel('cloud_uid'); } // لا تبقى بيانات الحساب على هذا الجهاز بعد الخروج
    location.reload();
  }

  /* ---------------- حالة الاشتراك والقفل ---------------- */
  async function fetchStatus() {
    for (let i = 0; i < 4; i++) {
      const { data, error } = await sb.rpc('my_status');
      if (!error && data && data.ok) { Offers.update(data); return data; }
      await new Promise((r) => setTimeout(r, 800));
    }
    throw new Error('تعذّر قراءة بيانات الحساب. تأكد أن ملف setup.sql تم تشغيله في Supabase.');
  }
  function showLocked(st) {
    if (st.role && st.role !== 'owner') {
      screen('<div translate="no"><div class="cl-logo">🔒</div><h2>' + I18N.T('الحساب مقفل', 'Account locked') + '</h2><p class="cl-p">' + (st.disabled ? I18N.T('صاحب الحساب أوقف دخولك.', 'The account owner has turned off your access.') : I18N.T('اشتراك الشركة انتهى.', 'The company subscription has ended.')) + '<br>' + I18N.T('تواصل مع صاحب الحساب', 'Please contact the account owner') + (st.org_name ? ': <b>' + esc(st.org_name) + '</b>' : '') + '.</p>' +
        '<div class="cl-row"><button class="cl-btn" onclick="location.reload()">' + I18N.T('تحقق مرة أخرى', 'Check again') + '</button><button class="cl-btn cl-sec" onclick="Cloud.logout()">' + I18N.T('خروج', 'Sign out') + '</button></div></div>');
      return;
    }
    const why = st.disabled ? 'تم إيقاف هذا الحساب.' : st.lock_reason === 'device' ? 'هذا الجهاز استُخدم لفترة تجريبية في حساب سابق، لذلك يحتاج الحساب تفعيلاً.' :
      'انتهت ' + ((st.settings ? !st.subscribed_at : daysSinceCreate(st) <= (C.TRIAL_DAYS || 15) + 1) ? 'الفترة التجريبية' : 'مدة الاشتراك') + ' بتاريخ ' + fmtDate(st.expires_at) + '.';
    screen('<div class="cl-logo">🔒</div><h2>الحساب مقفل</h2>' +
      '<p class="cl-p"><b>' + why + '</b><br>يرجى التواصل عبر واتساب مع ' + esc(C.PROVIDER_NAME || 'مزود الخدمة') + ' لإعادة التفعيل.<br>بياناتك وفواتيرك محفوظة ولن تُحذف.</p>' +
      (Offers.block(st) || plansHtml()) + contactHtml() +
      '<p class="cl-small">الحساب: ' + esc(st.email || (user && user.email)) + '</p>' +
      '<div class="cl-row"><button class="cl-btn" onclick="location.reload()">🔄 تحقق مرة أخرى</button><button class="cl-btn cl-sec" onclick="Cloud.logout()">خروج</button></div>');
  }
  function daysSinceCreate(st) { return user && user.created_at ? (Date.now() - new Date(user.created_at)) / 864e5 : 0; }

  /* ---------------- مزامنة البيانات ---------------- */
  function saveDirty() { lsSet('cloud_dirty', JSON.stringify([...dirty])); }
  function setSync(t) { const e = $('sync-status'); if (e) { e.textContent = t; e.style.opacity = '1'; } }
  function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(push, 1200); }

  async function push() {
    if (viewMode || !user || pushing || !dirty.size) return;
    pushing = true;
    const snap = {};
    [...dirty].forEach((k) => { snap[k] = lsGet(k); });
    setSync('⏳ جاري الحفظ في السحابة...');
    try {
      const now = new Date().toISOString(), up = [], del = [];
      Object.keys(snap).forEach((k) => { if (snap[k] == null) del.push(k); else up.push({ user_id: user.id, key: k, value: snap[k], updated_at: now }); });
      if (up.length) { const { error } = await sb.from('user_data').upsert(up); if (error) throw error; }
      if (del.length) { const { error } = await sb.from('user_data').delete().eq('user_id', user.id).in('key', del); if (error) throw error; }
      Object.keys(snap).forEach((k) => { if (lsGet(k) === snap[k]) dirty.delete(k); });
      saveDirty();
      setSync('☁️ تم الحفظ ' + new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }));
    } catch (e) {
      console.warn('cloud push', e);
      pushing = false;
      if (/row-level security|42501|permission/i.test((e && (e.message || e.code)) || '')) {
        const st = await fetchStatus().catch(() => null);
        if (st && !st.active) { status = st; showLocked(st); return; }
      }
      setSync('⚠️ لم يُحفظ في السحابة — ستتم إعادة المحاولة');
      clearTimeout(pushTimer); pushTimer = setTimeout(push, 15000);
      return;
    }
    pushing = false;
    if (dirty.size) schedulePush();
  }
  async function flush() { clearTimeout(pushTimer); if (dirty.size) await push(); await Sync.flush(); }

  function installHooks() {
    S.getItem = function (k) { return this === localStorage && isAppKey(k) ? lsGet(k) : rawGet.call(this, k); };
    S.setItem = function (k, v) {
      if (MEM && this === localStorage && isAppKey(k)) {
        lsSet(k, v);
        if (!support() && navigator.userActivation && navigator.userActivation.isActive) toast('👁️ ' + I18N.T('ده عرض فقط، والتعديل ما بيتحفظ. اضغط "عدّل في حسابه" تحت، وبعدها عدّل.', 'This is view only, so changes are not saved. Press "Edit their account" below first.'));
        if (support()) { if (Sync.shared(k)) Sync.changed(k); else savePref(k); }
        return;
      }
      if (this !== localStorage || !isAppKey(k)) return rawSet.call(this, k, v);
      Sync.disk.set(k, v);
      {
        if (viewMode) return;
        if (Sync.shared(k)) return Sync.changed(k); // سجل بسجل
        dirty.add(k); saveDirty(); schedulePush();
      }
    };
    S.removeItem = function (k) {
      if (MEM && this === localStorage && isAppKey(k)) { lsDel(k); if (support() && Sync.shared(k)) Sync.changed(k); return; }
      if (this === localStorage && isAppKey(k)) Sync.disk.del(k); else rawRemove.call(this, k);
      if (this === localStorage && isAppKey(k) && !viewMode) { if (Sync.shared(k)) return Sync.changed(k); dirty.add(k); saveDirty(); schedulePush(); }
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', () => { flush(); });
    window.addEventListener('online', () => { schedulePush(); Sync.poke(); });
  }

  /* ---------------- دخول الدعم لحساب العميل ---------------- */
  // نص كتبه العميل يُفتح داخل جلسة المدير: نمنع أن يحمل كود HTML (نفس org_clean في قاعدة البيانات)
  function clean(v) {
    if (typeof v === 'string') return /^data:image\/[\w.+-]+;base64,[\w+/=]*$/.test(v) ? v : v.replace(/</g, '‹').replace(/\b(on[a-z]{3,}\s*)=/gi, '$1＝');
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k.replace(/[<>"'=]/g, '')] = clean(v[k]); }); return o; }
    return v;
  }
  function cleanText(t) { if (t == null) return ''; try { return JSON.stringify(clean(JSON.parse(t))); } catch (e) { return clean(String(t)); } }
  // صفحة "الضبط" محفوظة عند العميل كمستخدم، لا كسجلات
  let prefQ = Promise.resolve(); const prefBad = new Set();
  function savePref(k) {
    if (k !== 'inv2_prefs') return;
    prefQ = prefQ.then(async () => {
      const { error } = await sb.rpc('support_pref', { p_org: viewMode.id, p_key: k, p_value: lsGet(k) });
      if (error) { console.warn('support_pref', error); prefBad.add(k); toast('⚠️ ' + I18N.T('الضبط ما اتحفظ عند العميل. تأكد من الإنترنت وجرّب تاني.', 'Settings were not saved to the customer account. Check your connection and try again.')); } else { prefBad.delete(k); setSync('☁️ ' + I18N.T('تم حفظ الضبط', 'Settings saved')); }
    }).catch((e) => { console.warn('support_pref', e); prefBad.add(k); });
  }
  const leaveOk = () => (Sync.idle() && !prefBad.size) || confirm(I18N.T('في تعديل لسه ما اتحفظ في حساب العميل. تطلع برضو؟', 'Some changes are not saved to the customer account yet. Leave anyway?'));

  // كل بيانات حساب بالشكل القديم (مفتاح وقيمة)، للمدير فقط
  async function pullData(uid) {
    const { data, error } = await sb.rpc('admin_org_rows', { p_org: uid });
    if (error) throw error;
    return data || [];
  }
  // إعدادات شخصية لكل مستخدم: الترحيب، الضبط، موعد آخر نسخة احتياطية، نصوص الرسائل
  async function pullMine() {
    const { data, error } = await sb.from('user_data').select('key,value').eq('user_id', user.id);
    if (error) throw error;
    return (data || []).filter((r) => !Sync.shared(r.key));
  }
  function clearLocalApp() {
    const ks = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (isAppKey(k)) ks.push(k); }
    ks.forEach(lsDel);
  }

  /* ---------------- تشغيل البرنامج بعد الدخول ---------------- */
  async function boot(session) {
    user = session.user;
    screen('<div class="cl-spin"></div><p class="cl-p">جاري تحميل حسابك...</p>');
    try {
      status = await fetchStatus();
      if (!status.active) return showLocked(status);

      window.__cloudUid = user.id;
      const view = status.is_admin ? JSON.parse(sessionStorage.getItem('cloud_view') || 'null') : null;
      if (view) {
        viewMode = view; window.__cloudUid = 'view-' + view.id; applyCountry(view.country);
        MEM = new Map();
        if (support()) {
          await Sync.load({ dirty: [], pushOld: async () => {}, clear: () => {} });
          const { data, error } = await sb.from('user_data').select('key,value').eq('user_id', view.id).eq('key', 'inv2_prefs');
          if (error) throw error;
          (data || []).forEach((r) => lsSet(r.key, cleanText(r.value)));
        } else (await pullData(view.id)).forEach((r) => lsSet(r.key, cleanText(r.value)));
      } else {
        const sameUser = lsGet('cloud_uid') === user.id, localKeys = [];
        for (let i = 0; sameUser && i < localStorage.length; i++) { const k = localStorage.key(i); if (isAppKey(k)) localKeys.push(k); }
        if (!sameUser) { dirty.clear(); saveDirty(); }
        const old = [...dirty].filter(Sync.shared); // باقي من صفحة أقدم من v45
        await Sync.load({
          dirty: old,
          pushOld: async () => { // حساب لم يُنقل بعد: نرفع ما على الجهاز بالطريقة القديمة ثم يُنقل كله مرة واحدة
            if (localKeys.length && !(await pullMine()).length) { const { count } = await sb.from('user_data').select('key', { count: 'exact', head: true }).eq('user_id', user.id); if (!count) localKeys.forEach((k) => dirty.add(k)); }
            if (dirty.size) { await push(); if ([...dirty].some(Sync.shared)) throw new Error(I18N.T('تعذّر رفع تعديلات محفوظة على هذا الجهاز. تأكد من الإنترنت ثم أعد المحاولة.', 'Could not upload changes saved on this device. Check your connection and try again.')); }
          },
          clear: () => {
            old.forEach((k) => dirty.delete(k)); saveDirty();
            for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (isAppKey(k) && Sync.shared(k)) lsDel(k); }
          }
        });
        if (dirty.size) await push();
        const mine = await pullMine();
        if (!sameUser || mine.length) for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (isAppKey(k) && !Sync.shared(k) && !dirty.has(k)) lsDel(k); }
        mine.forEach((r) => { if (!dirty.has(r.key)) lsSet(r.key, r.value); });
        lsSet('cloud_uid', user.id);
      }
      if (!viewMode) applyCountry(status.country);
      hideScreen();
      startApp();
    } catch (e) {
      console.error(e);
      screen('<div class="cl-logo">⚠️</div><h2>حدث خطأ</h2><p class="cl-p">' + esc(e.message || e) + '</p><div class="cl-row"><button class="cl-btn" onclick="location.reload()">إعادة المحاولة</button>' + (viewMode ? '<button class="cl-btn cl-sec" onclick="Cloud.exitView()">رجوع لحسابي</button>' : '') + '<button class="cl-btn cl-sec" onclick="Cloud.logout()">خروج</button></div>');
    }
  }

  function startApp() {
    if (appStarted) return;
    appStarted = true;
    installHooks();
    const src = $('app-main');
    const s = document.createElement('script');
    s.textContent = src.textContent;
    document.body.appendChild(s);
    if (MEM) safeSnap = async () => {}; // لا نسخ من بيانات العميل على جهاز المدير
    if (!viewMode || support()) Sync.start();
    Team.start();
    fillStatic();
    if (!window.VATR) document.querySelectorAll('.sidebar-item').forEach((e) => { e.innerHTML = e.innerHTML.replace('الفواتير الضريبية', 'الفواتير').replace('Tax invoices', 'Invoices'); });
    decorate();
    Menus.start();
    if (dirty.size) schedulePush();
    if (status.is_admin && !viewMode) adminBadge();
    if (!(viewMode && viewMode.demo)) setInterval(async () => {
      const st = await fetchStatus().catch(() => null);
      if (st && !st.active) { await flush(); status = st; showLocked(st); }
      else if (st && !viewMode) { status = st; if (!member()) Offers.strip(st); }
    }, 10 * 60 * 1000);
    if (!viewMode && !status.is_admin && !member()) {
      const hello = () => { if (!Guide.auto()) Offers.autoPopup(status); };
      if (!Menus.first(hello)) hello(); // حساب جديد: يختار قوائمه أولاً
    }
  }

  /* global safeSnap:writable */
  function decorate() {
    // شريط علوي: الحساب
    const nav = document.querySelector('.topnav');
    if (nav && !$('cl-acc-btn')) {
      const b = document.createElement('button');
      b.id = 'cl-acc-btn'; b.className = 'cl-top-btn'; b.onclick = (viewMode && viewMode.demo) ? () => exitDemo('signup') : showAccount;
      b.textContent = (viewMode && viewMode.demo) ? '✨ أنشئ حسابك' : '👤 ' + (status.full_name || user.email).split(' ')[0];
      nav.appendChild(b);
    }
    // القائمة الجانبية
    const side = $('sidebar');
    if (side) {
      const old = [...side.querySelectorAll('.sidebar-item')].find((x) => /nav\('settings'\)/.test(x.getAttribute('onclick') || ''));
      const html = '<div class="sidebar-item" onclick="Guide.open()"><span class="sidebar-ico">📖</span> دليل الاستخدام</div><div class="sidebar-item" onclick="Cloud.account()"><span class="sidebar-ico">👤</span> حسابي والاشتراك</div>' +
        (status.is_admin ? '<div class="sidebar-item" onclick="Cloud.admin()" style="color:#6b21a8;font-weight:700"><span class="sidebar-ico">🛡️</span> لوحة المدير</div>' : '');
      if (old) old.outerHTML = html; else side.insertAdjacentHTML('beforeend', html);
    }
    // تنبيه قرب انتهاء الفترة
    const left = daysLeft(status.expires_at);
    const offered = !viewMode && !member() && Offers.strip(status);
    if (!member() && !status.is_admin && !viewMode && !offered && left <= 5) banner('⏳ متبقي ' + left + ' يوم على انتهاء ' + ((status.settings ? !status.subscribed_at : daysSinceCreate() <= (C.TRIAL_DAYS || 15)) ? 'الفترة التجريبية' : 'الاشتراك') + '. تواصل مع ' + esc(C.PROVIDER_NAME || 'مزود الخدمة') + ' للتجديد.', '#FFF8E6', '#8a5a00');
    if (viewMode && viewMode.demo) banner('أنت في وضع التجربة ببيانات نموذجية، وأي تعديل هنا لن يُحفظ. <button class="cl-btn cl-sm" onclick="Cloud.exitDemo(\'signup\')">أنشئ حسابك مجاناً</button> <button class="cl-btn cl-sm cl-sec" onclick="Cloud.exitDemo(\'login\')">تسجيل الدخول</button>', '#fff7e6', '#7a4b00');
    else if (support()) banner('<span translate="no">🛠️ ' + I18N.T('إنت داخل حساب <b>' + esc(viewMode.name || viewMode.email) + '</b> كدعم فني. أي تعديل بيتحفظ في حسابه طوالي.', 'You are inside <b>' + esc(viewMode.name || viewMode.email) + '</b> as support. Every change is saved to their account.') + ' <button class="cl-btn cl-sm" onclick="Cloud.exitView()">' + I18N.T('خلصت، رجوع لحسابي', 'Done, back to my account') + '</button></span>', '#FDE8E8', '#9b1c1c');
    else if (viewMode) banner('👁️ تشاهد حساب <b>' + esc(viewMode.email) + '</b> للعرض فقط — أي تعديل هنا لن يُحفظ. ' + (viewMode.admin ? '' : '<button class="cl-btn cl-sm" translate="no" onclick="Cloud._toEdit()">🛠️ ' + I18N.T('عدّل في حسابه', 'Edit their account') + '</button> ') + '<button class="cl-btn cl-sm" onclick="Cloud.exitView()">رجوع لحسابي</button>', '#F3E8FF', '#6b21a8');
    const ind = $('sb-indicator'); if (ind) ind.style.display = 'none';
  }
  function banner(html, bg, color) {
    const d = document.createElement('div');
    d.className = 'cl-banner'; d.style.background = bg; d.style.color = color; d.innerHTML = html;
    document.body.appendChild(d); document.body.style.paddingBottom = '56px';
  }

  function showAccount() {
    const left = daysLeft(status.expires_at);
    modal('cl-acc', '👤 حسابي', '<div class="cl-kv"><span>الاسم</span><b>' + esc(status.full_name || '—') + '</b></div>' +
      '<div class="cl-kv"><span>الإيميل</span><b>' + esc(user.email) + '</b></div>' +
      (member() ? '<div class="cl-kv" translate="no"><span>' + I18N.T('الشركة', 'Company') + '</span><b>' + esc(status.org_name || '') + '</b></div><div class="cl-kv" translate="no"><span>' + I18N.T('صلاحيتك', 'Your role') + '</span><b>' + Team.roleName(status.role) + '</b></div>' : '') +
      '<div class="cl-kv"><span>الدولة</span><b>' + GEO.label(status.country) + '</b></div>' +
      '<p class="cl-small" style="text-align:right">' + esc(ctry(status.country).note) + '</p>' +
      '<div class="cl-kv"><span>الحالة</span><b>' + (status.is_admin ? '🛡️ مدير' : '✅ فعّال') + '</b></div>' +
      (status.is_admin || member() ? '' : '<div class="cl-kv"><span>صالح حتى</span><b>' + fmtDate(status.expires_at) + ' (' + left + ' يوم)</b></div>') +
      '<div class="cl-kv"><span>الحفظ</span><b>☁️ كل بياناتك تُحفظ تلقائياً في السحابة</b></div>' +
      (status.is_admin || member() ? '' : '<p class="cl-p" style="margin-top:12px">باقات التجديد:</p>' + (Offers.block(status) || plansHtml()) + contactHtml()) +
      '<div class="cl-row" style="margin-top:14px"><button class="cl-btn cl-sec" translate="no" onclick="Cloud.myPass()">🔑 ' + I18N.T('تغيير كلمة المرور', 'Change password') + '</button><button class="cl-btn cl-sec" onclick="Cloud.logout()">🚪 تسجيل الخروج</button></div>');
  }
  function modal(id, title, body, wide) {
    let m = $(id);
    if (!m) { m = document.createElement('div'); m.id = id; m.className = 'cl-modal'; document.body.appendChild(m); }
    m.innerHTML = '<div class="cl-mbox' + (wide ? ' cl-wide' : '') + '"><div class="cl-mhead"><h3>' + title + '</h3><button onclick="this.closest(\'.cl-modal\').remove()">✕</button></div><div class="cl-mbody">' + body + '</div></div>';
    return m;
  }

  /* ---------------- لوحة المدير ---------------- */
  let accounts = [], aFilter = 'all', aSearch = '';
  const intlPhone = (a) => GEO.phone(a.phone, a.country);
  const isSoon = (a) => !a.is_admin && !a.disabled && daysLeft(a.expires_at) > 0 && daysLeft(a.expires_at) <= 5;
  const isNew = (a) => (Date.now() - new Date(a.created_at)) / 864e5 <= 7;
  const needsCare = (a) => isSoon(a) || (!a.is_admin && daysLeft(a.expires_at) <= 0 && daysLeft(a.expires_at) > -3);
  // تذكير بسيط يُستعمل فقط إذا لم تُحدَّث قاعدة البيانات إلى v42
  function remindLink(a) {
    const ph = intlPhone(a); if (!ph) return '';
    const l = daysLeft(a.expires_at), P = (C.PLANS || []).map((p) => p.name + ': ' + p.price).join(' | ');
    const t = 'السلام عليكم ' + (a.full_name || '') + '\n' + (l > 0 ? 'نود تذكيركم بأن اشتراككم في نظام الفواتير ينتهي بتاريخ ' + fmtDate(a.expires_at) + ' (بعد ' + l + ' يوم).' : 'انتهى اشتراككم في نظام الفواتير بتاريخ ' + fmtDate(a.expires_at) + '، وبياناتكم محفوظة.') + '\nللتجديد: ' + P;
    return 'https://wa.me/' + ph + '?text=' + encodeURIComponent(t);
  }
  async function adminBadge() {
    const { data } = await sb.rpc('admin_accounts');
    if (!data) return;
    accounts = data;
    Offers.watch();
  }
  async function openAdmin() {
    modal('cl-admin', '🛡️ لوحة المدير — كل الحسابات', '<div class="cl-spin"></div>', true);
    const { data, error } = await sb.rpc('admin_accounts');
    if (error) { $('cl-admin').querySelector('.cl-mbody').innerHTML = '<p class="cl-p">' + esc(error.message) + '</p>'; return; }
    accounts = data || [];
    renderAdmin();
  }
  function alerts(cnt) {
    const exp3 = accounts.filter((a) => !a.is_admin && !a.disabled && daysLeft(a.expires_at) <= 0 && daysLeft(a.expires_at) > -3).length;
    const L = [];
    if (cnt.soon) L.push('<a onclick="Cloud._f(\'soon\')">⏳ ' + cnt.soon + ' حساب ينتهي خلال 5 أيام — ذكّرهم بالواتساب</a>');
    if (cnt.offer) L.push('<a onclick="Cloud._f(\'offer\')">🏷️ ' + cnt.offer + ' عميل ينتهي عرضه خلال 5 أيام</a>');
    if (exp3) L.push('<a onclick="Cloud._f(\'expired\')">🔒 ' + exp3 + ' حساب انتهى خلال آخر 3 أيام</a>');
    if (cnt.new) L.push('<a onclick="Cloud._f(\'new\')">🆕 ' + cnt.new + ' تسجيل جديد هذا الأسبوع</a>');
    if (cnt.dup) L.push('<a onclick="Cloud._f(\'dup\')">⚠️ ' + cnt.dup + ' حساب من أجهزة مكررة</a>');
    return L.length ? '<div class="cl-alerts">' + L.join('') + '</div>' : '';
  }
  function accState(a) {
    if (a.is_admin) return ['admin', '🛡️ مدير', '#6b21a8'];
    if (a.disabled) return ['disabled', '⛔ موقوف', '#718096'];
    const l = daysLeft(a.expires_at);
    if (l <= 0) return ['expired', '🔒 منتهي', '#c53030'];
    const trial = 'subscribed_at' in a ? !a.subscribed_at : (new Date(a.expires_at) - new Date(a.created_at)) / 864e5 <= (C.TRIAL_DAYS || 15) + 0.5;
    return ['active', (trial ? '🎁 تجريبي' : '✅ فعّال') + ' — ' + l + ' يوم', l <= 3 ? '#b7791f' : '#0F6E56'];
  }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function renderAdmin() {
    const box = $('cl-admin'); if (!box) return;
    const cnt = { all: accounts.length, active: 0, expired: 0, disabled: 0, dup: accounts.filter((a) => a.same_device).length, offer: accounts.filter(Offers.offerSoon).length, soon: accounts.filter(isSoon).length, new: accounts.filter(isNew).length };
    accounts.forEach((a) => { const s = accState(a)[0]; if (s === 'active' || s === 'admin') cnt.active++; else cnt[s]++; });
    const q = aSearch.toLowerCase();
    const list = accounts.filter((a) => {
      const s = accState(a)[0];
      if (aFilter === 'dup') { if (!a.same_device) return false; }
      else if (aFilter === 'soon') { if (!isSoon(a)) return false; }
      else if (aFilter === 'offer') { if (!Offers.offerSoon(a)) return false; }
      else if (aFilter === 'new') { if (!isNew(a)) return false; }
      else if (aFilter === 'active' && !(s === 'active' || s === 'admin')) return false;
      else if (aFilter !== 'all' && aFilter !== 'active' && s !== aFilter) return false;
      return !q || [a.email, a.full_name, a.phone, a.company].join(' ').toLowerCase().includes(q);
    });
    const totInv = accounts.reduce((s, a) => s + (a.invoices_count || 0), 0);
    const f = (k, t) => '<button class="cl-chip' + (aFilter === k ? ' on' : '') + '" onclick="Cloud._f(\'' + k + '\')">' + t + ' (' + cnt[k] + ')</button>';
    box.querySelector('.cl-mbody').innerHTML =
      Offers.adminTop() + alerts(cnt) +
      '<div class="cl-stats"><div><b>' + cnt.all + '</b><span>حساب</span></div><div><b style="color:#0F6E56">' + cnt.active + '</b><span>فعّال</span></div><div><b style="color:#c53030">' + cnt.expired + '</b><span>منتهي</span></div><div><b>' + totInv + '</b><span>فاتورة</span></div></div>' +
      '<div class="cl-row" style="justify-content:space-between"><div class="cl-row">' + f('all', 'الكل') + f('active', 'فعّال') + f('expired', 'منتهي') + f('soon', '⏳ ينتهي قريباً') + f('new', '🆕 جديد') + f('disabled', 'موقوف') + f('dup', '⚠️ مكرر؟') + '</div>' +
      '<input id="cl-asearch" placeholder="🔍 بحث بالاسم أو الإيميل أو الجوال" value="' + esc(aSearch) + '" oninput="Cloud._s(this.value)" style="max-width:280px"></div>' +
      '<div class="cl-tablewrap"><table class="cl-table"><thead><tr><th>الحساب</th><th>الدولة</th><th>الجوال / الشركة</th><th>التسجيل</th><th>الحالة</th><th>صالح حتى</th><th>المستندات</th><th>الفواتير</th><th>آخر دخول</th><th></th></tr></thead><tbody>' +
      (list.map((a) => {
        const st = accState(a);
        return '<tr><td><b>' + esc(a.full_name || '—') + '</b>' + (a.same_device ? ' <span class="cl-dup" title="نفس الجهاز مسجّل في حسابات أخرى">⚠️ مكرر؟ (' + a.same_device + ')</span>' : '') + '<br><small>' + esc(a.email) + '</small></td><td>' + ctry(a.country).f + ' ' + ctry(a.country).n + '</td><td>' + esc(a.phone || '—') + '<br><small>' + esc(a.company || '') + '</small></td>' +
          '<td>' + fmtDate(a.created_at) + '</td><td><span style="color:' + st[2] + ';font-weight:700">' + st[1] + '</span><br><small>' + Offers.offerText(a) + '</small></td><td>' + (a.is_admin ? '—' : fmtDate(a.expires_at)) + '</td>' +
          '<td>' + a.docs_count + '</td><td>' + a.invoices_count + '<br><small>' + money(a.invoices_total) + '</small></td><td>' + fmtDate(a.last_seen) + '</td>' +
          '<td style="white-space:nowrap"><button class="cl-btn cl-sm" onclick="Cloud._d(\'' + a.id + '\')">تفاصيل وتجديد</button>' + (a.is_admin ? '' : ' <button class="cl-btn cl-sm cl-sec" translate="no" onclick="Cloud._in(\'' + a.id + '\')">🛠️ ' + I18N.T('ادخل وعدّل', 'Open and edit') + '</button>') + (a.is_admin || !remindLink(a) ? '' : status.settings ? ' <button class="cl-btn cl-sm cl-wa" title="رسالة واتساب" onclick="Offers.compose(\'' + a.id + '\')">💬</button>' : ' <a class="cl-btn cl-sm cl-wa" target="_blank" title="تذكير بالواتساب" href="' + esc(remindLink(a)) + '">💬</a>') + '</td></tr>';
      }).join('') || '<tr><td colspan="10" style="text-align:center;padding:20px;color:#718096">لا توجد حسابات</td></tr>') +
      '</tbody></table></div>';
    const s = $('cl-asearch'); if (s && aSearch) { s.focus(); s.setSelectionRange(aSearch.length, aSearch.length); }
  }

  const TYPES = { invoice: 'فاتورة ضريبية', quotation: 'عرض سعر', receipt: 'إيصال استلام', delivery: 'مذكرة تسليم', contract: 'عقد', claim: 'مطالبة مالية', fault: 'تقرير أعطال', credit: 'إشعار دائن' };
  let detail = null;
  async function openDetail(id) {
    const a = accounts.find((x) => x.id === id); if (!a) return;
    detail = { a, rows: null, tab: 'docs' };
    renderDetail();
    try { detail.rows = await pullData(id); } catch (e) { detail.rows = []; detail.err = e.message; }
    renderDetail();
  }
  function parsed(key) { try { const r = (detail.rows || []).find((x) => x.key === key); return r ? JSON.parse(r.value) : []; } catch (e) { return []; } }
  function renderDetail() {
    const a = detail.a, st = accState(a);
    const docs = parsed('inv2_doc'), cus = parsed('inv2_cu'), cos = parsed('inv2_co');
    const tabs = [['docs', '🧾 المستندات (' + docs.length + ')'], ['cust', '👥 العملاء (' + cus.length + ')'], ['co', '🏢 الشركات (' + cos.length + ')']];
    let content = '';
    if (!detail.rows) content = '<div class="cl-spin"></div>';
    else if (detail.tab === 'docs') content = '<table class="cl-table"><thead><tr><th>الرقم</th><th>النوع</th><th>التاريخ</th><th>العميل</th><th>الشركة</th><th>الإجمالي</th></tr></thead><tbody>' +
      (docs.map((d) => '<tr><td>' + esc(d.num || (d.draft ? 'مسودة' : '')) + '</td><td>' + esc(d.daily ? 'تقرير يومي' : TYPES[d.type] || d.type || '') + '</td><td>' + esc(d.date || '') + '</td><td>' + esc(d.custName || '') + '</td><td>' + esc(d.coName || '') + '</td><td>' + esc(d.grand != null ? money(String(d.grand).replace(/[^0-9.\-]/g, '')) + ' ' + ctry(a.country).curEn : '') + '</td></tr>').join('') || '<tr><td colspan="6" style="text-align:center;color:#718096">لا توجد مستندات</td></tr>') + '</tbody></table>';
    else if (detail.tab === 'cust') content = '<table class="cl-table"><thead><tr><th>العميل</th><th>الرقم الضريبي</th><th>الجوال</th><th>العنوان</th></tr></thead><tbody>' +
      (cus.map((c) => '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.vat || '') + '</td><td>' + esc(c.phone || '') + '</td><td>' + esc(c.addr || '') + '</td></tr>').join('') || '<tr><td colspan="4" style="text-align:center;color:#718096">لا يوجد عملاء</td></tr>') + '</tbody></table>';
    else content = '<table class="cl-table"><thead><tr><th>الشركة</th><th>الرقم الضريبي</th><th>السجل التجاري</th><th>الجوال</th></tr></thead><tbody>' +
      (cos.map((c) => '<tr><td>' + esc(c.nameAr || c.name || '') + '<br><small>' + esc(c.nameEn || '') + '</small></td><td>' + esc(c.vat || '') + '</td><td>' + esc(c.cr || '') + '</td><td>' + esc(c.phone || '') + '</td></tr>').join('') || '<tr><td colspan="4" style="text-align:center;color:#718096">لا توجد شركات</td></tr>') + '</tbody></table>';

    const renew = a.is_admin ? '' :
      '<div class="cl-box"><h4>🔁 تجديد الاشتراك</h4><p class="cl-small">الحالة: <b style="color:' + st[2] + '">' + st[1] + '</b> — صالح حتى ' + fmtDate(a.expires_at) + '<br>التجديد يُضاف من تاريخ الانتهاء، أو من اليوم إذا كان منتهياً.</p>' +
      Offers.renewHtml(a) + '<div class="cl-row">' + (status.settings ? [7, 15, 30, 90] : [15, 30, 90, 180, 365]).map((n) => '<button class="cl-btn cl-sm" onclick="Cloud._r(' + n + ')">+' + n + ' يوم</button>').join('') + '</div>' +
      '<div class="cl-row"><label class="cl-small">أو حدّد تاريخاً:</label><input type="date" id="cl-exp" value="' + new Date(a.expires_at).toISOString().slice(0, 10) + '" style="max-width:170px"><button class="cl-btn cl-sm cl-sec" onclick="Cloud._rd()">حفظ التاريخ</button>' +
      '<button class="cl-btn cl-sm ' + (a.disabled ? '' : 'cl-danger') + '" onclick="Cloud._dis(' + (!a.disabled) + ')">' + (a.disabled ? '✅ إعادة تفعيل' : '⛔ إيقاف الحساب') + '</button>' +
      (daysLeft(a.expires_at) > 0 ? '<button class="cl-btn cl-sm cl-danger" onclick="Cloud._lock()">🔒 قفل الآن</button>' : '') + '</div>' +
      '<div class="cl-row">' + (!remindLink(a) ? '' : status.settings ? '<button class="cl-btn cl-sm cl-wa" onclick="Offers.compose(\'' + a.id + '\')">💬 رسالة واتساب</button>' : '<a class="cl-btn cl-sm cl-wa" target="_blank" href="' + esc(remindLink(a)) + '">💬 تذكير العميل بالواتساب</a>') +
      '<button class="cl-btn cl-sm cl-danger" onclick="Cloud._del()">🗑️ حذف الحساب نهائياً</button></div></div>';

    modal('cl-detail', '📁 ' + esc(a.full_name || a.email),
      '<div class="cl-grid2"><div class="cl-box"><h4>بيانات الحساب</h4>' +
      '<div class="cl-kv"><span>الإيميل</span><b>' + esc(a.email) + '</b></div>' +
      '<div class="cl-kv"><span>الاسم</span><input id="cl-e-name" value="' + esc(a.full_name || '') + '"></div>' +
      '<div class="cl-kv"><span>الجوال</span><input id="cl-e-phone" value="' + esc(a.phone || '') + '"></div>' +
      '<div class="cl-kv"><span>الشركة</span><input id="cl-e-company" value="' + esc(a.company || '') + '"></div>' +
      '<div class="cl-kv"><span>الدولة</span><div style="flex:1">' + GEO.fields('cl-e-country', a.country || 'SA') + '</div></div>' +
      '<div class="cl-kv"><span>ملاحظات</span><input id="cl-e-notes" value="' + esc(a.admin_notes || '') + '" placeholder="مثال: دفع 3 أشهر"></div>' + Offers.limitField(a) +
      (a.same_device ? '<div class="cl-kv"><span>تنبيه</span><b style="color:#b7791f">⚠️ نفس الجهاز سجّل ' + a.same_device + ' حساب آخر' + (a.lock_reason === 'device' ? ' — لم يحصل على فترة تجريبية' : '') + '</b></div>' : '') +
      '<div class="cl-kv"><span>التسجيل</span><b>' + fmtDate(a.created_at) + '</b></div><div class="cl-kv"><span>آخر دخول</span><b>' + fmtDate(a.last_seen) + '</b></div>' +
      '<div class="cl-row"><button class="cl-btn cl-sm" onclick="Cloud._save()">💾 حفظ البيانات</button>' +
      (a.is_admin ? '' : '<button class="cl-btn cl-sm" translate="no" onclick="Cloud._view(1)">🛠️ ' + I18N.T('ادخل حسابه وعدّل', 'Open and edit their account') + '</button>') +
      '<button class="cl-btn cl-sm cl-sec" translate="no" onclick="Cloud._view()">👁️ ' + I18N.T('عرض فقط', 'View only') + '</button>' +
      (a.is_admin ? '' : '<button class="cl-btn cl-sm cl-sec" translate="no" onclick="Cloud._pw()">🔑 ' + I18N.T('كلمة مرور جديدة', 'New password') + '</button>') +
      '<button class="cl-btn cl-sm cl-sec" onclick="Cloud._bk()">⬇️ نسخة احتياطية</button></div></div>' + renew + '</div>' +
      '<div class="cl-row" style="margin-top:12px">' + tabs.map((t) => '<button class="cl-chip' + (detail.tab === t[0] ? ' on' : '') + '" onclick="Cloud._t(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="cl-tablewrap">' + content + '</div><div id="cl-dmsg" class="cl-msg"></div>', true);
  }
  async function updAcc(patch, note) {
    const { data, error } = await sb.from('profiles').update(patch).eq('id', detail.a.id).select().single();
    if (error) { msg('cl-dmsg', error.message); return; }
    Object.assign(detail.a, data);
    const i = accounts.findIndex((x) => x.id === data.id); if (i >= 0) Object.assign(accounts[i], data);
    renderDetail(); renderAdmin(); msg('cl-dmsg', note || '✅ تم الحفظ', '#0F6E56');
  }
  function renewDays(n) {
    const base = Math.max(Date.now(), new Date(detail.a.expires_at).getTime());
    const d = new Date(base + n * 864e5);
    updAcc({ expires_at: d.toISOString(), disabled: false, lock_reason: null }, '✅ تم التجديد حتى ' + fmtDate(d));
  }
  function renewDate() {
    const v = $('cl-exp').value; if (!v) return;
    const d = new Date(v + 'T23:59:59');
    updAcc({ expires_at: d.toISOString(), lock_reason: d > new Date() ? null : detail.a.lock_reason }, '✅ صالح حتى ' + fmtDate(d));
  }
  function backup() {
    const P = (k, f) => { try { const r = (detail.rows || []).find((x) => x.key === k); return r ? JSON.parse(r.value) : f; } catch (e) { return f; } };
    const data = { version: '4.0', date: new Date().toISOString(), companies: P('inv2_co', []), customers: P('inv2_cu', []), documents: P('inv2_doc', []), seq: P('inv2_seq', {}), sup: P('inv2_support', []), stock: P('inv2_stock', []), custom: P('inv2_custom', {}), exp: P('inv2_exp', []), gl: Object.fromEntries(Object.entries(Ledger.KEYS).map(([k, v]) => [k, P(v, [])])) };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'نسخة-' + (detail.a.email || 'account') + '-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function viewAccount(edit) {
    const a = detail.a;
    if (support()) { await flush(); await prefQ; if (!leaveOk()) return; } else await flush();
    sessionStorage.setItem('cloud_view', JSON.stringify({ id: a.id, email: a.email, name: a.full_name || a.company || '', country: a.country, admin: a.is_admin, edit: !!edit && !a.is_admin }));
    location.reload();
  }
  function toEdit() { sessionStorage.setItem('cloud_view', JSON.stringify({ ...viewMode, edit: true })); location.reload(); }
  async function exitView() {
    if (support() && appStarted) { await flush(); await prefQ; if (!leaveOk()) return; }
    sessionStorage.removeItem('cloud_view'); location.reload();
  }
  // كلمة المرور الحالية مشفّرة ولا يقدر أحد يقرأها، فالمدير يضع كلمة جديدة ويرسلها للعميل
  function newPass() {
    const ab = 'abcdefghjkmnpqrstuvwxyz23456789', p = [...crypto.getRandomValues(new Uint32Array(10))].map((n) => ab[n % ab.length]).join(''), a = detail.a, T = I18N.T;
    modal('cl-pw', '<span translate="no">🔑 ' + T('كلمة مرور جديدة', 'New password') + '</span>', '<div translate="no"><p class="cl-p">' + T('كلمة مرور العميل الحالية مشفّرة وما بتظهر لأي زول. هنا بتعمل ليه كلمة جديدة، والقديمة بتوقف طوالي.', 'The current password is encrypted and nobody can see it. Set a new one here; the old one stops working right away.') + '</p>' +
      '<div class="cl-kv"><span>' + T('الحساب', 'Account') + '</span><b dir="ltr">' + esc(a.email) + '</b></div><div class="cl-kv"><span>' + T('الكلمة الجديدة', 'New password') + '</span><input id="cl-npw" dir="ltr" autocomplete="off" maxlength="60" value="' + p + '"></div>' +
      '<div class="cl-row" id="cl-pwb"><button class="cl-btn" onclick="Cloud._pws()">' + T('غيّر كلمة المرور', 'Change password') + '</button></div><div id="cl-pwm" class="cl-msg"></div></div>');
  }
  async function newPassSave() {
    const a = detail.a, T = I18N.T, i = $('cl-npw'), p = i.value.trim(), b = $('cl-pwb').querySelector('button');
    if (p.length < 8) return msg('cl-pwm', T('كلمة المرور 8 أحرف على الأقل', 'Use at least 8 characters'));
    if (!confirm(T('تغيير كلمة مرور ' + a.email + '؟ القديمة حتوقف.', 'Change the password for ' + a.email + '? The old one will stop working.'))) return;
    b.disabled = true;
    const { error } = await sb.rpc('admin_set_password', { p_user: a.id, p_pass: p });
    if (error) { b.disabled = false; return msg('cl-pwm', /BAD_PASSWORD/.test(error.message) ? T('كلمة المرور 8 أحرف على الأقل، وما تكون طويلة شديد', 'Use at least 8 characters, and not too long') : authErr(error)); }
    if (!$('cl-pwb')) return;
    i.value = p; i.readOnly = true;
    const t = T('السلام عليكم ' + (a.full_name || '') + '\nدي بيانات دخولك الجديدة في ميزان:\nالإيميل: ' + a.email + '\nكلمة المرور: ' + p + '\nالرابط: ', 'Hello ' + (a.full_name || '') + ',\nYour new Mizan sign-in details:\nEmail: ' + a.email + '\nPassword: ' + p + '\nLink: ') + location.origin + location.pathname + T('\nبعد ما تدخل، غيّرها من "حسابي والاشتراك".', '\nAfter signing in, change it from "My account".');
    $('cl-pwb').innerHTML = (intlPhone(a) ? '<a class="cl-btn cl-wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(intlPhone(a)) + '?text=' + encodeURIComponent(t) + '">💬 ' + T('أرسلها للعميل واتساب', 'Send on WhatsApp') + '</a>' : '') + '<button class="cl-btn cl-sec" onclick="navigator.clipboard.writeText(document.getElementById(\'cl-npw\').value).then(()=>{this.textContent=\'✅\'})">📋 ' + T('نسخ', 'Copy') + '</button>';
    msg('cl-pwm', '✅ ' + T('تم التغيير. الكلمة دي ما حتظهر تاني بعد ما تقفل.', 'Changed. It will not be shown again after you close this.'), '#0F6E56');
  }
  // المستخدم يغيّر كلمة مروره بنفسه
  function myPass() {
    const T = I18N.T;
    modal('cl-pw', '<span translate="no">🔑 ' + T('تغيير كلمة المرور', 'Change password') + '</span>', '<div translate="no"><div class="cl-kv"><span>' + T('الكلمة الجديدة', 'New password') + '</span><input id="cl-npw" type="password" dir="ltr" autocomplete="new-password"></div><div class="cl-row"><button class="cl-btn" onclick="Cloud._mps()">' + T('حفظ', 'Save') + '</button></div><div id="cl-pwm" class="cl-msg"></div></div>');
  }
  async function myPassSave() {
    const p = $('cl-npw').value; if (p.length < 6) return msg('cl-pwm', authErr('at least 6'));
    const { error } = await sb.auth.updateUser({ password: p });
    if (error) return msg('cl-pwm', authErr(error));
    msg('cl-pwm', '✅ ' + I18N.T('تم تغيير كلمة المرور', 'Password changed'), '#0F6E56');
  }

  const toast = (t) => { try { custToast(t); const e = $('cu-toast'); clearTimeout(e._h); e._h = setTimeout(() => { e.style.display = 'none'; }, 7000); } catch (e) { console.warn(t); } };
  Sync.init({
    sb: () => sb, user: () => user, viewing: () => !!viewMode && !support(), esc, modal, sync: setSync, toast,
    mem: () => MEM, clean, org: () => (support() ? viewMode.id : null), uid: () => (support() ? 'support:' + viewMode.id : user.id),
    recheck: async () => { const st = await fetchStatus().catch(() => null); if (st && !st.active) { status = st; showLocked(st); return true; } return false; }
  });
  Team.init({ sb: () => sb, C, esc, modal, fmtDate, msg, status: () => status, viewing: () => viewMode, showAuth, authErr, boot, toast });
  Guide.init({ esc, status: () => status, viewing: () => !!viewMode });
  Offers.init({
    C, esc, modal, fmtDate, updAcc, renderAdmin, needsCare, sb: () => sb, user: () => user, status: () => status, live: () => !!status, viewing: () => !!viewMode,
    accounts: () => accounts, detail: () => detail.a,
    refresh: async () => {
      const st = await fetchStatus(); status = st;
      if (!st.active) return showLocked(st);
      const p = $('of-pop'); if (p) p.remove();
      if (!viewMode) { Offers.strip(st); Offers.autoPopup(st); }
    },
    recheck: async () => { status = await fetchStatus(); return status; },
    reload: async () => { const { data } = await sb.rpc('admin_accounts'); if (data) { accounts = data; renderAdmin(); } }
  });

  /* ---------------- البداية ---------------- */
  window.Cloud = {
    auth: showAuth, demo: startDemo, exitDemo, login, signup, forgot, setPass, logout, account: showAccount, admin: openAdmin, exitView, myPass, _mps: myPassSave, _toEdit: toEdit, _in: (id) => { detail = { a: accounts.find((x) => x.id === id) }; viewAccount(1); }, _update: update, _pw: newPass, _pws: newPassSave,
    _f: (k) => { aFilter = k; renderAdmin(); }, _s: (v) => { aSearch = v; renderAdmin(); }, _d: openDetail,
    _t: (t) => { detail.tab = t; renderDetail(); }, _r: renewDays, _rd: renewDate, _bk: backup, _view: viewAccount,
    _dis: (v) => updAcc({ disabled: v }, v ? '⛔ تم إيقاف الحساب' : '✅ تمت إعادة التفعيل'),
    _del: async () => {
      const a = detail.a;
      if (!confirm('حذف حساب ' + a.email + ' نهائياً مع كل فواتيره وبياناته؟ لا يمكن التراجع.')) return;
      if (prompt('للتأكيد اكتب إيميل الحساب:') !== a.email) return msg('cl-dmsg', 'لم يتم الحذف: الإيميل غير مطابق');
      const { error } = await sb.rpc('admin_delete_user', { uid: a.id });
      if (error) return msg('cl-dmsg', error.message);
      accounts = accounts.filter((x) => x.id !== a.id);
      const m = $('cl-detail'); if (m) m.remove();
      renderAdmin();
    },
    _lock: () => { if (confirm('قفل هذا الحساب الآن؟')) updAcc({ expires_at: new Date().toISOString() }, '🔒 تم قفل الحساب'); },
    _save: () => {
      const cty = GEO.read('cl-e-country');
      if (cty.error) return msg('cl-dmsg', cty.error);
      updAcc({ full_name: $('cl-e-name').value.trim(), phone: $('cl-e-phone').value.trim(), company: $('cl-e-company').value.trim(), admin_notes: $('cl-e-notes').value.trim(), country: cty.value, ...Offers.limitPatch() });
    }
  };

  // صفحة مفتوحة من قبل التحديث: نسأل عن الجديد، ونعرض زر التحديث بدل ما تفضل على القديمة
  async function update() { await flush(); if (support()) { await prefQ; if (!leaveOk()) return; } location.reload(); }
  function watchUpdates() {
    const sw = navigator.serviceWorker; if (!sw) return;
    let had = !!sw.controller, last = Date.now();
    sw.addEventListener('controllerchange', () => {
      if (!had) { had = true; return; } // أول زيارة
      if ($('cl-upd')) return;
      const d = document.createElement('div'); d.id = 'cl-upd'; d.setAttribute('translate', 'no');
      d.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:100000;background:#0b3d2e;color:#fff;border-radius:12px;padding:10px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3);font-size:14px;max-width:94vw';
      d.innerHTML = '<span>✨ ' + I18N.T('في نسخة جديدة من ميزان', 'A new version of Mizan is ready') + '</span><button class="cl-btn cl-sm" onclick="Cloud._update()">' + I18N.T('حدّث', 'Update') + '</button><button class="cl-btn cl-sm cl-sec" onclick="this.parentNode.remove()">' + I18N.T('بعدين', 'Later') + '</button>';
      document.body.appendChild(d);
    });
    const ask = () => { if (document.visibilityState !== 'visible' || Date.now() - last < 5 * 60 * 1000) return; last = Date.now(); sw.getRegistration().then((r) => r && r.update()).catch(() => {}); };
    setInterval(ask, 60 * 1000); document.addEventListener('visibilitychange', ask);
  }

  async function start() {
    watchUpdates();
    if (!C.SUPABASE_URL || /YOUR-/.test(C.SUPABASE_URL + C.SUPABASE_ANON_KEY)) {
      screen('<div class="cl-logo">⚙️</div><h2>البرنامج يحتاج إعداد</h2><p class="cl-p">افتح ملف <b>config.js</b> وضع رابط Supabase والمفتاح (anon key). التفاصيل في ملف README.</p>');
      return;
    }
    if (!window.supabase || !window.supabase.createClient) {
      screen('<div class="cl-logo">⚠️</div><h2>تعذّر التحميل</h2><p class="cl-p">تأكد من اتصال الإنترنت ثم أعد فتح الصفحة.</p><button class="cl-btn" onclick="location.reload()">إعادة المحاولة</button>');
      return;
    }
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    const isRecovery = /type=recovery/.test(location.hash);
    sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') showAuth('newpass'); });
    const { data } = await sb.auth.getSession();
    if (isRecovery) return showAuth('newpass');
    if (await Team.invited(data.session)) return;
    let tab0 = 'login';
    try { tab0 = sessionStorage.getItem('mz-tab') || 'login'; sessionStorage.removeItem('mz-tab'); } catch (e) { }
    if (lsGet('cloud_uid') === 'demo') { clearLocalApp(); lsDel('cloud_uid'); }
    if (data.session) boot(data.session); else showAuth(tab0);
  }
  window.Cloud._start = start;
})();
