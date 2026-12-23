/* =====================================================================
   العروض وتنبيه الاشتراك عند العميل + تنبيه المدير بالتسجيلات الجديدة ورسائل الواتساب الجاهزة
   الأسعار ومدة العرض تُعدَّل من: لوحة المدير ← الأسعار والعرض (محفوظة في جدول app_settings)
   تاريخ نهاية العرض لكل عميل، والتمديد، محسوبان في قاعدة البيانات (دالة my_status في setup.sql)
   ===================================================================== */
(function () {
  'use strict';
  const T = (ar, en) => I18N.T(ar, en);
  const DAY = 864e5;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ممتلئ */ } } };
  let X = null; // أدوات من cloud.js: esc, modal, sb(), C, fmtDate, user(), status(), refresh()
  let skew = 0; // فرق ساعة الجهاز عن الخادم
  const now = () => Date.now() + skew;
  const init = (ctx) => { X = ctx; };

  /* ---------------- الأسعار ---------------- */
  const conf = (st) => (st && st.settings) || null;
  function plans(s) {
    return [
      { id: 'p6', days: 180, name: T('6 شهور', '6 months'), price: +s.p6, regular: +s.r6 },
      { id: 'p12', days: 365, name: T('سنة كاملة', 'Full year'), price: +s.p12, regular: +s.r12, best: true }
    ];
  }
  const cur = () => T('ريال', 'SAR');
  const num = (n) => Number(n || 0).toLocaleString('en-US');
  const off = (p) => Math.round((1 - p.price / p.regular) * 100);
  // offer: عرض سارٍ بعدّاد | member: مشترك يجدد بسعره | regular: السعر الأساسي
  function mode(o, s) {
    if (!s || !s.on) return 'regular';
    if (o.subscribed_at) return 'member';
    return o.offer_ends_at && new Date(o.offer_ends_at) > now() ? 'offer' : 'regular';
  }
  const priceFor = (p, m) => (m === 'regular' ? p.regular : p.price);

  /* ---------------- الشكل ---------------- */
  const css = document.createElement('style');
  css.textContent = `
.of-strip{display:flex;align-items:center;justify-content:center;gap:8px 16px;flex-wrap:wrap;background:#0b2e26;color:#fff;padding:9px 14px;font-size:13.5px;font-weight:600;border-bottom:2px solid #C9A227}
.of-strip.hot{background:#7a1420;border-color:#ffcf4d}
.of-strip .of-t{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap;justify-content:center}
.of-old{color:#e02424;text-decoration:line-through;text-decoration-thickness:2px;font-weight:700}
.of-strip .of-old{color:#ff8f8f}
.of-now{color:#ffd75e;font-size:17px;font-weight:800}
.of-cd{display:inline-flex;gap:5px;direction:ltr}
.of-cd span{display:flex;flex-direction:column;align-items:center;min-width:36px;background:rgba(255,255,255,.12);border-radius:7px;padding:3px 5px;line-height:1.15}
.of-cd b{font-size:15px;font-variant-numeric:tabular-nums}.of-cd small{font-size:10px;opacity:.85;font-weight:500}
.of-cta{background:#ffcf4d;color:#0b2e26;border:0;border-radius:9px;padding:9px 16px;font:inherit;font-weight:800;cursor:pointer}
.of-cta:hover{background:#ffe08a}
.of-hero{background:linear-gradient(120deg,#06261f,#127a5c);color:#fff;border-radius:14px;padding:18px 14px;text-align:center}
.of-hero.hot{background:linear-gradient(120deg,#5c0d17,#b3202f)}
.of-hero h4{font-size:19px;line-height:1.5;margin:0 0 4px}.of-hero p{font-size:13.5px;line-height:1.8;margin:0 0 10px;opacity:.95}
.of-hero .of-cd span{min-width:54px;padding:7px 6px}.of-hero .of-cd b{font-size:24px;color:#ffd75e}.of-hero .of-cd small{font-size:11px}
.of-plans{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0 8px}
.of-plan{position:relative;border:2px solid #e2e8f0;border-radius:14px;padding:18px 8px 12px;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:#2d3748;background:#fff}
.of-plan.best{border-color:#C9A227;background:#fffbef}
.of-plan i{position:absolute;top:-11px;font-style:normal;font-size:11.5px;font-weight:800;padding:2px 10px;border-radius:10px;background:#e02424;color:#fff;white-space:nowrap}
.of-plan .of-n{font-size:14px;font-weight:700}.of-plan .of-old{font-size:16px}
.of-plan .of-p{font-size:28px;font-weight:800;color:#0F6E56;line-height:1.2}.of-plan .of-p small{font-size:13px}
.of-plan em{font-style:normal;margin-top:7px;background:#25D366;color:#fff;border-radius:9px;padding:8px 10px;font-size:13px;font-weight:700;width:100%;text-align:center}
.of-fine{font-size:12px;color:#718096;line-height:1.8;text-align:center}
.of-card{border:1px solid #bfe3d6;background:#f3fbf8;border-radius:12px;padding:12px 14px;margin-bottom:12px}
.of-card h4{font-size:14.5px;color:#0b4f3f;margin-bottom:6px}
.of-new{display:flex;gap:8px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:9px 0;border-top:1px solid #d9eee6;font-size:13.5px;line-height:1.7}
.of-new small{color:#718096}
.of-ta{width:100%;min-height:230px;border:1.5px solid #e2e8f0;border-radius:10px;padding:11px 13px;font:inherit;font-size:14px;line-height:1.8;resize:vertical}
.of-form{display:grid;grid-template-columns:1fr 1fr;gap:10px}.of-form label{font-size:12.5px;color:#4a5568;font-weight:600;display:flex;flex-direction:column;gap:4px}
.of-toast{position:fixed;top:66px;inset-inline-start:14px;z-index:9500;max-width:340px;background:#fff;border:1px solid #bfe3d6;border-inline-start:5px solid #1D9E75;border-radius:12px;box-shadow:0 12px 34px rgba(0,0,0,.2);padding:12px 14px;font-size:13.5px;line-height:1.8}
@media(max-width:480px){.of-strip{padding:8px 8px;gap:7px 10px;font-size:12.5px}.of-hero .of-cd span{min-width:48px}.of-plan .of-p{font-size:24px}}
@media print{.of-strip,.of-toast{display:none!important}}`;
  document.head.appendChild(css);

  /* ---------------- العدّاد ---------------- */
  const cd = (end) => '<span class="of-cd" data-end="' + new Date(end).getTime() + '">' +
    [T('يوم', 'days'), T('ساعة', 'hrs'), T('دقيقة', 'min'), T('ثانية', 'sec')].map((x) => '<span><b>00</b><small>' + x + '</small></span>').join('') + '</span>';
  let timer = null, refreshing = false;
  function tick() {
    let ended = false;
    document.querySelectorAll('.of-cd').forEach((e) => {
      const d = Math.max(0, Math.floor((+e.dataset.end - now()) / 1000));
      if (now() > +e.dataset.end + 500) ended = true;
      const v = [Math.floor(d / 86400), Math.floor(d / 3600) % 24, Math.floor(d / 60) % 60, d % 60];
      e.querySelectorAll('b').forEach((b, i) => { const t = String(v[i]).padStart(2, '0'); if (b.textContent !== t) b.textContent = t; });
    });
    // وصل العدّاد للصفر: نسأل الخادم، فإما تمديد مسجّل أو السعر الأساسي
    if (ended && !refreshing) { refreshing = true; Promise.resolve(X.refresh()).catch(() => { }).finally(() => { setTimeout(() => { refreshing = false; }, 30000); }); }
  }
  function startTick() { tick(); if (!timer) timer = setInterval(tick, 1000); }

  /* ---------------- عند العميل ---------------- */
  function waLink(text) {
    const wa = String(X.C.PROVIDER_WHATSAPP || '').replace(/\D/g, '').replace(/^00/, '');
    return wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(text) : '';
  }
  function planCards(st) {
    const s = conf(st), m = mode(st, s), u = X.user();
    return '<div class="of-plans" translate="no">' + plans(s).map((p) => {
      const pr = priceFor(p, m);
      const link = waLink(T('السلام عليكم، أرغب في الاشتراك في ميزان: ' + p.name + ' بسعر ' + num(pr) + ' ريال', 'Hello, I would like to subscribe to Mizan: ' + p.name + ' for ' + num(pr) + ' SAR') + (u && u.email ? ' (' + u.email + ')' : ''));
      return '<a class="of-plan' + (p.best ? ' best' : '') + '" target="_blank" rel="noopener"' + (link ? ' href="' + X.esc(link) + '"' : '') + '>' +
        (m === 'offer' && p.regular > p.price ? '<i>' + T('خصم ', 'Save ') + off(p) + '%</i>' : '') +
        '<span class="of-n">' + p.name + '</span>' +
        (m === 'offer' && p.regular > p.price ? '<span class="of-old">' + num(p.regular) + ' ' + cur() + '</span>' : '') +
        '<span class="of-p">' + num(pr) + ' <small>' + cur() + '</small></span>' +
        (link ? '<em>' + T('اشترك بالواتساب', 'Subscribe on WhatsApp') + '</em>' : '') + '</a>';
    }).join('') + '</div>';
  }
  const fine = (st) => {
    const s = conf(st), P = plans(s);
    return '<p class="of-fine" translate="no">' + T('العرض سارٍ لحسابك حتى ' + X.fmtDate(st.offer_ends_at) + '. بعده السعر ' + num(P[0].regular) + ' ريال لـ 6 شهور و' + num(P[1].regular) + ' ريال للسنة.',
      'This offer is valid for your account until ' + X.fmtDate(st.offer_ends_at) + '. After that the price is ' + num(P[0].regular) + ' SAR for 6 months and ' + num(P[1].regular) + ' SAR for a year.') + '</p>';
  };
  const extendedNow = (st) => st.offer_extended_at && mode(st, conf(st)) === 'offer';
  function hero(st, kind) {
    const left = Math.ceil((new Date(st.expires_at) - now()) / DAY), name = (st.full_name || '').split(' ')[0];
    const h = {
      welcome: [T('أهلاً ' + name + '، عندك عرض ترحيبي', 'Welcome ' + name + ', you have a welcome offer'), T('جرّب البرنامج مجاناً حتى ' + X.fmtDate(st.expires_at) + '، واشترك بسعر العرض قبل ما يخلص الوقت.', 'Try the program free until ' + X.fmtDate(st.expires_at) + ', and subscribe at the offer price before time runs out.')],
      trial: [left <= 1 ? T('اليوم آخر يوم في تجربتك المجانية', 'Today is the last day of your free trial') : T('باقي ' + left + ' أيام على نهاية تجربتك المجانية', left + ' days left in your free trial'), T('سارع بالاشتراك والحق العرض، وكمّل شغلك بدون توقف.', 'Subscribe now, catch the offer, and keep working without interruption.')],
      ending: [T('عرضك قرّب يخلص', 'Your offer is about to end'), T('سارع بالاشتراك قبل ما يرجع السعر الأساسي.', 'Subscribe before the price goes back to normal.')],
      extended: [T('عشان خاطرك، مددنا لك العرض', 'We extended the offer for you'), T('انتهى عرضك الأول وما حبينا يفوتك. نفس السعر متاح لك حتى ' + X.fmtDate(st.offer_ends_at) + '.', 'Your first offer ended and we did not want you to miss it. The same price is yours until ' + X.fmtDate(st.offer_ends_at) + '.')],
      plain: [extendedNow(st) ? T('مددنا لك العرض', 'We extended your offer') : T('عرض خاص لحسابك', 'A special offer for your account'), T('العرض ينتهي خلال', 'The offer ends in')]
    }[kind];
    return '<div class="of-hero' + (kind === 'trial' || kind === 'ending' ? ' hot' : '') + '" translate="no"><h4>' + X.esc(h[0]) + '</h4><p>' + X.esc(h[1]) + '</p>' + (kind === 'plain' ? '' : '<p style="margin-bottom:4px">' + T('العرض ينتهي خلال', 'The offer ends in') + '</p>') + cd(st.offer_ends_at) + '</div>';
  }
  // يستعملها قفل الحساب وصفحة "حسابي". ترجع نصاً فارغاً إذا لم تُحدَّث قاعدة البيانات بعد
  function block(st) {
    if (!conf(st)) return '';
    const m = mode(st, conf(st));
    setTimeout(startTick, 0);
    return (m === 'offer' ? hero(st, 'plain') : '') + planCards(st) + (m === 'offer' ? fine(st) : '');
  }
  let shown = null;
  function popup(kind) {
    const st = X.status(); if (!conf(st) || mode(st, conf(st)) !== 'offer') return;
    shown = kind;
    X.modal('of-pop', '<span translate="no">' + T('عرض الاشتراك', 'Subscription offer') + '</span>', hero(st, kind) + planCards(st) + fine(st));
    startTick();
  }
  // يرجع true إذا ظهر الشريط (فلا داعي للتنبيه القديم أسفل الشاشة)
  function strip(st) {
    const old = document.getElementById('of-strip'); if (old) old.remove();
    const s = conf(st); if (!s || st.is_admin || mode(st, s) !== 'offer') return false;
    const y = plans(s)[1], left = Math.ceil((new Date(st.expires_at) - now()) / DAY), oLeft = (new Date(st.offer_ends_at) - now()) / DAY;
    const d = document.createElement('div');
    d.id = 'of-strip'; d.className = 'of-strip no-print' + (left <= 5 || oLeft <= 3 ? ' hot' : ''); d.setAttribute('translate', 'no');
    d.innerHTML = '<span class="of-t"><span>' + (left <= 5 ? (left <= 1 ? T('تجربتك تنتهي اليوم', 'Your trial ends today') : T('باقي ' + left + ' أيام من تجربتك', left + ' trial days left')) : extendedNow(st) ? T('مددنا لك العرض', 'Offer extended for you') : T('عرض خاص لك', 'Special offer for you')) + '</span>' +
      '<span>' + y.name + ' ' + (y.regular > y.price ? '<span class="of-old">' + num(y.regular) + '</span> ' : '') + '<span class="of-now">' + num(y.price) + '</span> ' + cur() + '</span></span>' +
      '<span class="of-t"><span>' + T('ينتهي العرض خلال', 'Offer ends in') + '</span>' + cd(st.offer_ends_at) + '</span><button class="of-cta">' + T('اشترك الآن', 'Subscribe now') + '</button>';
    d.querySelector('button').onclick = () => popup('plain');
    const nav = document.querySelector('.topnav');
    if (nav) nav.insertAdjacentElement('afterend', d); else document.body.prepend(d);
    startTick();
    return true;
  }
  // نافذة واحدة على الأكثر في كل فتح: التمديد مرة لكل تمديد، الترحيب مرة، والتذكير مرة في اليوم
  function autoPopup(st) {
    const s = conf(st); if (!s || st.is_admin || mode(st, s) !== 'offer' || Guide.on) return; // لا تظهر فوق دليل الاستخدام
    const id = X.user().id, k = 'cl_of_' + id, seen = JSON.parse(ls.get(k) || '{}'), today = new Date().toDateString();
    const left = Math.ceil((new Date(st.expires_at) - now()) / DAY), oLeft = (new Date(st.offer_ends_at) - now()) / DAY;
    let kind = '';
    if (st.offer_extended_at && seen.ext !== st.offer_extended_at) { kind = 'extended'; seen.ext = st.offer_extended_at; }
    else if (left <= 5 && seen.day !== today) kind = 'trial';
    else if (oLeft <= 3 && seen.day !== today) kind = 'ending';
    else if (!seen.hi) kind = 'welcome';
    if (!kind) return;
    seen.hi = 1; seen.day = today; ls.set(k, JSON.stringify(seen));
    setTimeout(() => popup(kind), 900);
  }
  function update(st) { if (st && st.now) skew = new Date(st.now) - Date.now(); }
  I18N.onChange(() => {
    if (!X || !X.live()) return;
    const st = X.status();
    coCount();
    if (document.getElementById('of-strip')) strip(st);
    if (document.getElementById('of-pop')) popup(shown);
    if (document.getElementById('cl-acc')) Cloud.account();
  });

  /* ---------------- رسائل الواتساب الجاهزة (المدير) ---------------- */
  const TK = 'inv2_msgtpl'; // تُحفظ مع بيانات المدير في السحابة
  const KINDS = { welcome: 'ترحيب', trial: 'قرب نهاية التجربة', ended: 'انتهت التجربة', offer: 'قرب نهاية العرض', extended: 'تمديد العرض', active: 'شكر بعد الاشتراك', renew: 'تذكير بالتجديد' };
  const DEF = {
    ar: {
      welcome: 'السلام عليكم {name} 👋\nأهلاً بك في برنامج ميزان للفواتير والحسابات.\n\nحسابك جاهز، وتجربتك المجانية سارية حتى {trial_end}.\nابدأ من "الشركات والقوالب": ضيف شعارك وبيانات شركتك، وبعدها اعمل أول فاتورة.\n\n🎁 أسعار الاشتراك:\n{prices}\n\nرابط البرنامج: {link}\nعندك أي استفسار أو سؤال؟ نحن في خدمتك 24 ساعة 🤝\nما تحتاج تكتب كتير، بس أرسل "ألو" 📞 ونحن معاك على طول.',
      trial: 'السلام عليكم {name}\nباقي {days} يوم على نهاية تجربتك المجانية في ميزان ({trial_end}).\n\nسارع بالاشتراك والحق العرض:\n{prices}\n\nللاشتراك رد على هذه الرسالة.',
      ended: 'السلام عليكم {name}\nانتهت مدة حسابك في ميزان بتاريخ {trial_end}، وبياناتك وفواتيرك محفوظة كما هي.\n\nفعّل حسابك وكمّل من حيث وقفت:\n{prices}\n\nللتفعيل رد على هذه الرسالة.',
      offer: 'السلام عليكم {name}\nعرضك في ميزان قرّب يخلص:\n{prices}\n\nللاشتراك رد على هذه الرسالة.',
      extended: 'السلام عليكم {name}\nعشان خاطرك مددنا لك العرض في ميزان:\n{prices}\n\nللاشتراك رد على هذه الرسالة.',
      active: 'السلام عليكم {name}\nتم تفعيل اشتراكك في ميزان حتى {trial_end}. شكراً لثقتك بنا 🌷\n\nرابط البرنامج: {link}\nأي مساعدة تحتاجها راسلني هنا.',
      renew: 'السلام عليكم {name}\nنذكّرك بأن اشتراكك في ميزان حتى {trial_end}.\n\nللتجديد:\n{prices}\n\nرد على هذه الرسالة ونجدده لك.'
    },
    en: {
      welcome: 'Hello {name} 👋\nWelcome to Mizan, your invoicing and accounting program.\n\nYour account is ready and your free trial runs until {trial_end}.\nStart from "Companies & templates": add your logo and company details, then create your first invoice.\n\n🎁 Subscription prices:\n{prices}\n\nOpen the program: {link}\nAny question? We are at your service 24 hours a day 🤝\nNo need to write much. Just send "Hello" 📞 and we are with you.',
      trial: 'Hello {name}\nYou have {days} day(s) left in your free Mizan trial ({trial_end}).\n\nSubscribe now and catch the offer:\n{prices}\n\nReply to this message to subscribe.',
      ended: 'Hello {name}\nYour Mizan account period ended on {trial_end}. Your data and invoices are safe.\n\nReactivate and continue where you stopped:\n{prices}\n\nReply to this message to activate.',
      offer: 'Hello {name}\nYour Mizan offer is about to end:\n{prices}\n\nReply to this message to subscribe.',
      extended: 'Hello {name}\nWe extended your Mizan offer:\n{prices}\n\nReply to this message to subscribe.',
      active: 'Hello {name}\nYour Mizan subscription is active until {trial_end}. Thank you for your trust 🌷\n\nOpen the program: {link}\nIf you need any help, message me here.',
      renew: 'Hello {name}\nA reminder that your Mizan subscription runs until {trial_end}.\n\nTo renew:\n{prices}\n\nReply to this message and we will renew it for you.'
    }
  };
  const ARAB = 'SA AE BH OM QA KW EG SD JO LB SY IQ PS YE LY TN DZ MA MR SO DJ KM X'.split(' ');
  const custom = () => { try { return JSON.parse(ls.get(TK) || '{}') || {}; } catch (e) { return {}; } };
  const tpl = (k, l) => { const c = custom()[l + '_' + k]; return c || DEF[l][k]; };
  const langOf = (a) => (ARAB.includes(String(a.country || 'SA').split('|')[0]) ? 'ar' : 'en');
  const settings = () => conf(X.status());
  const dLeft = (d) => Math.ceil((new Date(d) - now()) / DAY - 0.01);
  function pick(a) {
    const l = dLeft(a.expires_at);
    if (a.subscribed_at) return l > 5 ? 'active' : 'renew';
    if (l <= 0) return 'ended';
    if (!a.welcomed_at) return 'welcome';
    if (l <= 5) return 'trial';
    if (mode(a, settings()) === 'offer') return dLeft(a.offer_ends_at) <= 5 ? 'offer' : a.offer_extensions ? 'extended' : 'welcome';
    return 'welcome';
  }
  function fill(k, l, a) {
    const s = settings(), m = mode(a, s), en = l === 'en', C = en ? 'SAR' : 'ريال';
    const date = (d) => new Date(d).toLocaleDateString(en ? 'en-GB' : 'ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' });
    // ~نص~ يظهر مشطوباً في واتساب، و *نص* عريضاً
    const pr = [['p6', 'r6', en ? '6 months' : '6 شهور'], ['p12', 'r12', en ? 'Full year' : 'سنة كاملة']].map(([p, r, n]) => '▪️ ' + n + ': ' +
      (m === 'offer' && +s[r] > +s[p] ? '~' + num(s[r]) + '~ *' + num(s[p]) + ' ' + C + '*' : '*' + num(m === 'regular' ? s[r] : s[p]) + ' ' + C + '*')).join('\n') +
      (m === 'offer' ? '\n' + (en ? '⏳ Offer valid until ' : '⏳ العرض سارٍ حتى ') + date(a.offer_ends_at) : '');
    const V = { name: (a.full_name || '').trim(), company: a.company || '', days: Math.max(0, dLeft(a.expires_at)), trial_end: date(a.expires_at), offer_end: a.offer_ends_at ? date(a.offer_ends_at) : '', prices: pr, link: location.origin + location.pathname };
    return tpl(k, l).replace(/\{(\w+)\}/g, (z, n) => (n in V ? V[n] : z)).replace(/ +\n/g, '\n');
  }
  let comp = null;
  function compose(id, kind) {
    const a = X.accounts().find((x) => x.id === id); if (!a) return;
    if (!settings()) return alert('شغّل ملف update-v42-offers.sql في Supabase أولاً');
    comp = { a, kind: kind || pick(a), lang: langOf(a) };
    drawCompose();
  }
  const kindOk = (a, k) => {
    const m = mode(a, settings());
    return (k !== 'offer' && k !== 'extended') || (m === 'offer' && (k === 'offer' || a.offer_extensions > 0));
  };
  function drawCompose() {
    const { a, kind, lang } = comp, ph = GEO.phone(a.phone, a.country);
    X.modal('of-msg', '💬 رسالة واتساب', '<div class="cl-kv"><span>إلى</span><b><span translate="no" style="color:inherit">' + X.esc(a.full_name || a.email) + '</span> <span dir="ltr">+' + X.esc(ph) + '</span></b></div>' +
      '<div class="cl-row" style="justify-content:flex-start">' + Object.keys(KINDS).filter((k) => kindOk(a, k)).map((k) => '<button class="cl-chip' + (k === kind ? ' on' : '') + '" onclick="Offers.kind(\'' + k + '\')">' + KINDS[k] + '</button>').join('') + '</div>' +
      '<div class="cl-row" style="justify-content:flex-start"><button class="cl-chip' + (lang === 'ar' ? ' on' : '') + '" translate="no" onclick="Offers.mlang(\'ar\')">عربي</button><button class="cl-chip' + (lang === 'en' ? ' on' : '') + '" translate="no" onclick="Offers.mlang(\'en\')">English</button></div>' +
      '<textarea id="of-text" class="of-ta" dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '"></textarea>' +
      '<p class="cl-small">تقدر تعدّل الرسالة قبل الإرسال. الزر يفتح واتساب والرسالة مكتوبة، وأنت تضغط إرسال.</p>' +
      (a.last_msg_at ? '<p class="cl-small">آخر رسالة: <span>' + (KINDS[a.last_msg_kind] || '') + '</span> — ' + X.fmtDate(a.last_msg_at) + '</p>' : '') +
      '<div class="cl-row"><a id="of-send" class="cl-btn cl-wa" target="_blank" rel="noopener" onclick="Offers.sent()">فتح واتساب</a></div>');
    const t = document.getElementById('of-text'), b = document.getElementById('of-send');
    t.value = fill(kind, lang, a);
    const link = () => { b.href = 'https://wa.me/' + ph + '?text=' + encodeURIComponent(t.value); };
    t.oninput = link; link();
  }
  async function patch(id, p) {
    const { data, error } = await X.sb().from('profiles').update(p).eq('id', id).select().single();
    if (error) { alert(error.message); return null; }
    const a = X.accounts().find((x) => x.id === id); if (a) Object.assign(a, data);
    X.renderAdmin(); badge();
    return data;
  }
  function sent() {
    const { a, kind } = comp, t = new Date().toISOString(), p = { last_msg_kind: kind, last_msg_at: t };
    if (!a.welcomed_at) p.welcomed_at = t; // أول رسالة تُعتبر ترحيباً
    patch(a.id, p);
    setTimeout(() => { const m = document.getElementById('of-msg'); if (m) m.remove(); }, 300);
  }

  /* ---------------- لوحة المدير ---------------- */
  const isUnwelcomed = (a) => settings() && !a.is_admin && !a.welcomed_at;
  const offerSoon = (a) => settings() && !a.is_admin && !a.disabled && mode(a, settings()) === 'offer' && dLeft(a.offer_ends_at) <= 5;
  function adminTop() {
    if (!settings()) return '<div class="cl-alerts"><a>شغّل ملف update-v42-offers.sql في Supabase لتفعيل العروض ورسائل الترحيب</a></div>';
    const L = X.accounts().filter(isUnwelcomed);
    const note = 'Notification' in window && Notification.permission === 'default' ? '<button class="cl-btn cl-sm" onclick="Offers.notify()">🔔 تفعيل تنبيهات التسجيل</button>' : '';
    return '<div class="cl-row" style="justify-content:flex-start"><button class="cl-btn cl-sm cl-sec" onclick="Offers.prices()">🏷️ الأسعار والعرض</button><button class="cl-btn cl-sm cl-sec" onclick="Offers.templates()">✍️ نصوص الرسائل</button>' + note + '</div>' +
      '<div class="of-card"><h4>👋 عملاء جدد ينتظرون الترحيب <span class="cl-badge">' + L.length + '</span></h4>' +
      (L.length ? L.map((a) => '<div class="of-new"><div><b translate="no">' + X.esc(a.full_name || a.email) + '</b> <small translate="no">' + X.esc(a.company || '') + '</small><br><small>' + GEO.get(a.country).f + ' <span dir="ltr">+' + X.esc(GEO.phone(a.phone, a.country)) + '</span> · <bdi>' + X.fmtDate(a.created_at) + '</bdi></small></div>' +
        '<div class="cl-row"><button class="cl-btn cl-sm cl-wa" onclick="Offers.compose(\'' + a.id + '\',\'welcome\')">💬 إرسال الترحيب</button><button class="cl-btn cl-sm cl-sec" onclick="Offers.skip(\'' + a.id + '\')">تخطي</button></div></div>').join('')
        : '<p class="cl-small">رحّبت بكل العملاء. أي تسجيل جديد يظهر هنا.</p>') + '</div>';
  }
  function offerText(a) {
    const s = settings(); if (!s || a.is_admin) return '';
    if (a.subscribed_at) return 'مشترك' + (a.plan_price != null ? ' (' + num(a.plan_price) + ' ريال)' : '');
    const m = mode(a, s);
    if (m === 'offer') return (a.offer_extensions ? 'عرض ممدد' : 'عرض') + ' — ' + dLeft(a.offer_ends_at) + ' يوم';
    return s.on && a.offer_extensions < s.extensions ? 'العرض انتهى، ويتمدد عند دخوله' : 'السعر الأساسي';
  }
  // أزرار الاشتراك في صفحة تفاصيل الحساب
  function renewHtml(a) {
    const s = settings(); if (!s) return '';
    const m = mode(a, s);
    return '<p class="cl-small">تسجيل اشتراك مدفوع:</p><div class="cl-row">' + plans(s).map((p) => '<button class="cl-btn cl-sm" onclick="Offers.subscribe(\'' + p.id + '\')">✅ <span>' + p.name + '</span> — ' + num(priceFor(p, m)) + ' ريال</button>').join('') + '</div>' +
      '<p class="cl-small">العرض: <b>' + offerText(a) + '</b></p><div class="cl-row">' +
      (a.subscribed_at ? '<button class="cl-btn cl-sm cl-sec" onclick="Offers.unsub()">إلغاء علامة مشترك</button>' : '<button class="cl-btn cl-sm cl-sec" onclick="Offers.extend()">🎁 تمديد العرض له ' + (+s.extend_days) + ' يوم</button>') + '</div>' +
      '<p class="cl-small">تمديد مجاني بدون اشتراك:</p>';
  }
  function subscribe(pid) {
    const a = X.detail(), s = settings(), p = plans(s).find((x) => x.id === pid), price = priceFor(p, mode(a, s));
    if (!confirm('تسجيل اشتراك ' + (a.full_name || a.email) + ': ' + p.name + ' بسعر ' + num(price) + ' ريال؟')) return;
    const d = new Date(Math.max(now(), new Date(a.expires_at).getTime()) + p.days * DAY);
    X.updAcc({ expires_at: d.toISOString(), disabled: false, lock_reason: null, subscribed_at: new Date(now()).toISOString(), plan: pid, plan_price: price }, '✅ تم التجديد حتى ' + X.fmtDate(d));
  }
  function extend() {
    const a = X.detail(), s = settings(), base = Math.max(now(), new Date(a.offer_ends_at || 0).getTime());
    const d = new Date(base + s.extend_days * DAY);
    X.updAcc({ offer_ends_at: d.toISOString(), offer_extensions: (a.offer_extensions || 0) + 1, offer_extended_at: new Date(now()).toISOString() }, '🎁 تم تمديد العرض');
  }
  const FIELDS = [['p6', 'سعر العرض: 6 شهور'], ['r6', 'السعر الأساسي: 6 شهور'], ['p12', 'سعر العرض: سنة'], ['r12', 'السعر الأساسي: سنة'], ['days', 'مدة العرض لكل عميل جديد (يوم)'], ['extend_days', 'مدة التمديد (يوم)'], ['extensions', 'عدد مرات التمديد التلقائي'], ['max_companies', 'أقصى عدد شركات للحساب (0 = بدون حد)'], ['max_users', 'أقصى عدد موظفين للحساب غير المالك (0 = بدون حد)']];
  function prices() {
    const s = settings();
    X.modal('of-set', '🏷️ الأسعار والعرض', '<label class="cl-row" style="justify-content:flex-start;font-size:14px;font-weight:700"><input type="checkbox" id="of-on" style="width:auto"' + (s.on ? ' checked' : '') + '> العرض شغّال</label>' +
      '<div class="of-form">' + FIELDS.map(([k, t]) => '<label>' + t + '<input id="of-' + k + '" type="number" min="0" dir="ltr" value="' + (s[k] == null && k === 'max_users' ? 3 : +s[k]) + '"></label>').join('') + '</div>' +
      '<p class="cl-small">السعر الأساسي يظهر مشطوباً بالأحمر، ويصير هو السعر الفعلي للعميل بعد انتهاء عرضه وتمديداته. إذا أوقفت العرض يظهر السعر الأساسي للجميع. مدة العرض الجديدة تسري على من يسجّل بعد الحفظ.</p>' +
      '<div class="cl-row"><button class="cl-btn" onclick="Offers.savePrices()">💾 حفظ</button></div><div id="of-smsg" class="cl-msg"></div>');
  }
  async function savePrices() {
    const m = document.getElementById('of-smsg'), d = { on: document.getElementById('of-on').checked };
    const bad = (t) => { m.style.color = '#c53030'; m.textContent = t; };
    for (const [k] of FIELDS) { const v = document.getElementById('of-' + k).value; if (v === '' || !(+v >= 0) || +v > 100000) return bad('اكتب أرقاماً صحيحة في كل الخانات'); d[k] = /^[pr]/.test(k) ? +v : Math.round(+v); }
    if (!d.p6 || !d.p12 || d.days < 1 || d.extend_days < 1 || d.days > 365 || d.extend_days > 365) return bad('الأسعار والمدد يجب أن تكون أكبر من صفر، والمدة سنة على الأكثر');
    if (d.r6 < d.p6 || d.r12 < d.p12) return bad('السعر الأساسي لازم يكون أكبر من سعر العرض');
    const { data, error } = await X.sb().from('app_settings').update({ data: d }).eq('id', 1).select().single();
    if (error) return bad(error.message);
    X.status().settings = data.data; X.renderAdmin();
    m.style.color = '#0F6E56'; m.textContent = '✅ تم الحفظ';
  }
  let tk = 'welcome', tl = 'ar';
  function templates(k, l) {
    if (X.viewing()) return alert('ارجع لحسابك أولاً');
    tk = k || tk; tl = l || tl;
    X.modal('of-tpl', '✍️ نصوص الرسائل', '<div class="cl-row" style="justify-content:flex-start">' + Object.keys(KINDS).map((x) => '<button class="cl-chip' + (x === tk ? ' on' : '') + '" onclick="Offers.templates(\'' + x + '\')">' + KINDS[x] + '</button>').join('') + '</div>' +
      '<div class="cl-row" style="justify-content:flex-start"><button class="cl-chip' + (tl === 'ar' ? ' on' : '') + '" translate="no" onclick="Offers.templates(null,\'ar\')">عربي</button><button class="cl-chip' + (tl === 'en' ? ' on' : '') + '" translate="no" onclick="Offers.templates(null,\'en\')">English</button></div>' +
      '<textarea id="of-tt" class="of-ta" dir="' + (tl === 'ar' ? 'rtl' : 'ltr') + '"></textarea>' +
      '<p class="cl-small">الكلمات بين الأقواس تتعبّى تلقائياً: <span dir="ltr" translate="no">{name} {company} {days} {trial_end} {offer_end} {prices} {link}</span></p>' +
      '<div class="cl-row"><button class="cl-btn" onclick="Offers.saveTpl()">💾 حفظ</button><button class="cl-btn cl-sec" onclick="Offers.resetTpl()">رجوع للنص الأصلي</button></div><div id="of-tmsg" class="cl-msg"></div>');
    document.getElementById('of-tt').value = tpl(tk, tl);
  }
  function saveTpl(reset) {
    const c = custom(), v = document.getElementById('of-tt').value.trim();
    if (reset || !v || v === DEF[tl][tk]) delete c[tl + '_' + tk]; else c[tl + '_' + tk] = v;
    localStorage.setItem(TK, JSON.stringify(c)); // يمر على خطاف المزامنة فيُحفظ في السحابة
    templates();
    const m = document.getElementById('of-tmsg'); m.style.color = '#0F6E56'; m.textContent = '✅ تم الحفظ';
  }

  /* ---------------- حد عدد الشركات ---------------- */
  // المدير، ووضع التجربة، وقاعدة بيانات لم تُحدَّث: بدون حد
  function coLimit() { const st = X && X.status(); return !st || st.is_admin || X.viewing() ? 0 : +st.max_companies || 0; }
  async function coBlocked(fileCount) {
    if (!fileCount) { // ربما زاد المدير الحد للتو
      const before = coLimit(), st = await X.recheck().catch(() => null);
      if (st && (coLimit() === 0 || coLimit() > before)) { coCount(); if (!document.querySelector('#co-modal.open')) window.openCompanyForm(); return; }
    }
    const m = coLimit(), u = X.user();
    const link = waLink(T('السلام عليكم، أرغب في زيادة عدد الشركات في حسابي في ميزان', 'Hello, I would like to add more companies to my Mizan account') + (u && u.email ? ' (' + u.email + ')' : ''));
    X.modal('of-lim', '<span translate="no">' + T('عدد الشركات', 'Number of companies') + '</span>', '<div translate="no" style="text-align:center"><p class="cl-p">' +
      (fileCount ? T('النسخة فيها ' + fileCount + ' شركات، والحد في حسابك ' + m + '. لم يتغير شيء في بياناتك.', 'This backup has ' + fileCount + ' companies and your account limit is ' + m + '. Nothing in your data was changed.')
        : T('حسابك يشمل ' + m + ' شركات، ووصلت الحد. شركاتك وبياناتك الحالية باقية كما هي.', 'Your account includes ' + m + ' companies and you have reached the limit. Your current companies and data stay as they are.')) +
      '<br>' + T('تحتاج شركات أكثر؟ راسلنا ونزيدها لك.', 'Need more? Message us and we will raise it.') + '</p>' +
      (link ? '<div class="cl-row"><a class="cl-btn cl-wa" target="_blank" rel="noopener" href="' + X.esc(link) + '">' + T('اطلب زيادة بالواتساب', 'Ask on WhatsApp') + '</a></div>' : '') + '</div>');
  }
  function coCount(n) {
    const e = document.getElementById('co-count'); if (!e) return;
    if (n != null) e.dataset.n = n;
    const m = coLimit(); e.setAttribute('translate', 'no');
    e.textContent = m ? T(e.dataset.n + ' من ' + m + ' شركات', e.dataset.n + ' of ' + m + ' companies') : '';
  }
  const limitField = (a) => (settings() && !a.is_admin ? '<div class="cl-kv"><span>حد الشركات</span><input id="cl-e-max" type="number" min="0" dir="ltr" value="' + (a.max_companies == null ? '' : +a.max_companies) + '" placeholder="' + (+settings().max_companies || 0) + '"></div><p class="cl-small">فارغ = الحد العام، و0 = بدون حد. عنده الآن: <b>' + (+a.companies_count || 0) + '</b></p>' +
    ('max_users' in a ? '<div class="cl-kv"><span>حد الموظفين</span><input id="cl-e-users" type="number" min="0" dir="ltr" value="' + (a.max_users == null ? '' : +a.max_users) + '" placeholder="' + (settings().max_users == null ? 3 : +settings().max_users) + '"></div><p class="cl-small">عدد الموظفين عنده الآن: <b>' + (+a.users_count || 0) + '</b></p>' : '') : '');
  function limitPatch() {
    const e = document.getElementById('cl-e-max'); if (!e) return {};
    const n = (x) => (x.value === '' ? null : Math.max(0, Math.min(1000, Math.round(+x.value) || 0))), u = document.getElementById('cl-e-users');
    return { max_companies: n(e), ...(u ? { max_users: n(u) } : {}) };
  }

  /* ---------------- تنبيه المدير بالتسجيل الجديد ---------------- */
  function badge() {
    const n = X.accounts().filter((a) => isUnwelcomed(a) || X.needsCare(a)).length;
    const it = document.querySelector('.sidebar-item[onclick="Cloud.admin()"]');
    [it, document.getElementById('cl-acc-btn')].forEach((e) => {
      if (!e) return;
      const b = e.querySelector('.cl-badge'); if (b) b.remove();
      if (n) e.insertAdjacentHTML('beforeend', ' <span class="cl-badge" translate="no">' + n + '</span>');
    });
  }
  function toast(html) {
    const o = document.querySelector('.of-toast'); if (o) o.remove();
    const d = document.createElement('div'); d.className = 'of-toast'; d.setAttribute('role', 'status'); d.innerHTML = html;
    document.body.appendChild(d);
  }
  const openBtn = '<div class="cl-row" style="justify-content:flex-start"><button class="cl-btn cl-sm" onclick="this.closest(\'.of-toast\').remove();Cloud.admin()">فتح لوحة المدير</button><button class="cl-btn cl-sm cl-sec" onclick="this.closest(\'.of-toast\').remove()">لاحقاً</button></div>';
  async function sysNote(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'signup', renotify: true });
      else new Notification(title, { body, icon: 'icons/icon-192.png' });
    } catch (e) { console.warn('notify', e); }
  }
  let since = null, polling = false;
  async function poll() {
    if (polling || !since) return;
    polling = true;
    try {
      const { data } = await X.sb().from('profiles').select('id,full_name,email,company,created_at').gt('created_at', since).order('created_at', { ascending: true });
      if (data && data.length) {
        since = data[data.length - 1].created_at;
        const a = data[data.length - 1], who = (a.full_name || a.email) + (a.company ? ' — ' + a.company : '');
        toast('<b>🎉 عميل جديد سجّل</b><br><span translate="no">' + X.esc(who) + '</span>' + (data.length > 1 ? '<br><small>+' + (data.length - 1) + '</small>' : '') + openBtn);
        sysNote(T('عميل جديد سجّل في ميزان', 'New customer signed up'), who);
        await X.reload(); badge();
      }
    } catch (e) { /* نحاول في الدورة التالية */ }
    polling = false;
  }
  function watch() {
    const L = X.accounts(), n = L.filter(isUnwelcomed).length;
    since = L.length ? L.map((a) => a.created_at).sort((x, y) => new Date(x) - new Date(y)).pop() : new Date(now()).toISOString();
    badge();
    if (n) toast('<b>👋 عملاء جدد ينتظرون الترحيب</b> <span class="cl-badge">' + n + '</span>' + openBtn);
    setInterval(poll, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
  }
  async function notify() {
    const r = await Notification.requestPermission();
    X.renderAdmin();
    if (r === 'granted') sysNote(T('التنبيهات شغّالة', 'Notifications are on'), T('سيصلك تنبيه عند تسجيل أي عميل جديد', 'You will be notified when a new customer signs up'));
  }

  window.Offers = {
    init, update, block, strip, autoPopup, watch, badge, adminTop, offerText, renewHtml, isUnwelcomed, offerSoon, compose, sent, subscribe, extend, prices, savePrices, templates, notify, poll, coLimit, coBlocked, coCount, limitField, limitPatch,
    kind: (k) => { comp.kind = k; drawCompose(); }, mlang: (l) => { comp.lang = l; drawCompose(); },
    skip: (id) => patch(id, { welcomed_at: new Date().toISOString() }), saveTpl: () => saveTpl(false), resetTpl: () => saveTpl(true),
    unsub: () => X.updAcc({ subscribed_at: null, plan: null, plan_price: null })
  };
})();
