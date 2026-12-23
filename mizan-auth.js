/* =========================================================
   ميزان — واجهة الدخول المتحركة
   window.MizanAuth.render(cardHtml) يرسم الصفحة داخل #cl-screen
   ========================================================= */
(function () {
  'use strict';
  const CFG = window.APP_CONFIG || {};
  const BR = { ar: CFG.APP_NAME || CFG.BRAND_NAME || 'ميزان', en: CFG.BRAND_NAME_EN || 'MIZAN', tag: CFG.BRAND_TAGLINE || 'حساباتك بدقة، أينما كنت' };

  const I = {
    mail: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    org: '<path d="M4 20V6l8-3v17M12 9h8v11M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1 0 8z"/>',
    sync: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12A8 8 0 0 1 18 6.7"/><path d="M18 3v4h-4M6 21v-4h4"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-4 3 3 5-6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6M9 11h6"/>',
    sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
    db: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1.2 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>',
    send: '<path d="m4 12 16-8-6 16-2.5-6.5z"/><path d="m11.5 13.5 3-3"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    trend: '<path d="m4 16 5-5 4 4 7-8"/><path d="M15 7h5v5"/>'
  };
  const ic = (n, cls) => '<svg class="mz-i ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + I[n] + '</svg>';

  const LOGO = '<svg class="mz-logo" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="mzlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19c48f"/><stop offset="1" stop-color="#05604a"/></linearGradient></defs>' +
    '<rect x="2" y="2" width="60" height="60" rx="17" fill="url(#mzlg)"/>' +
    '<g stroke="#fff" stroke-width="3.2" stroke-linecap="round" fill="none"><path class="mz-pole" d="M32 16v31M22 49h20"/>' +
    '<g class="mz-beam"><path d="M15 22h34"/><path d="M15 22 9 35h12zM49 22l-6 13h12z" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M8.5 35a6.5 4 0 0 0 13 0zM42.5 35a6.5 4 0 0 0 13 0z" fill="#f5b942" stroke="none"/></g></g>' +
    '<circle cx="32" cy="15" r="3.4" fill="#f5b942"/></svg>';

  const SLIDES = [
    { h: 'ابدأ <em>اليوم</em>', p: 'دفاترك وحساباتك كلها في مكان واحد، مرتّبة ودقيقة.' },
    { h: 'تحكّم <em>كامل</em> في كل أعمالك', p: 'فواتير، عروض أسعار، سندات، مخزون وتقارير بضغطة زر.' },
    { h: 'محاسبة <em>كاملة</em> للشركات الكبيرة', p: 'شجرة حسابات، قيود تلقائية، موردون، بنوك، أصول، وقوائم مالية جاهزة لمحاسبك.' },
    { h: 'أرسل واستقبل وأدِر <em>من جوالك</em>', p: 'أرسل الفاتورة واتساب، وتابع الدفعات والتنبيهات لحظة بلحظة.' },
    { h: 'من <em>أي مكان</em> في العالم', p: 'بياناتك محفوظة في السحابة، وتعمل معك أينما كنت.' },
    { h: 'لا تبدأ من الصفر، <em>أكمل من حيث توقفت</em>', p: 'ننقل بياناتك من الدفاتر اليدوية وملفات Excel وبرنامجك السابق إلى منصتنا.' }
  ];
  const SLIDES_EN = [
    { h: 'Start <em>today</em>', p: 'All your books and accounts in one place, organized and accurate.' },
    { h: '<em>Full control</em> of your business', p: 'Invoices, quotations, receipts, inventory and reports at the press of a button.' },
    { h: '<em>Full accounting</em> for larger companies', p: 'Chart of accounts, automatic entries, suppliers, banks, assets and financial statements ready for your accountant.' },
    { h: 'Send, receive and manage <em>from your phone</em>', p: 'Send invoices on WhatsApp and follow payments and alerts moment by moment.' },
    { h: 'From <em>anywhere</em> in the world', p: 'Your data is safe in the cloud and works with you wherever you are.' },
    { h: 'Don\'t start from zero, <em>continue where you left off</em>', p: 'We move your data from paper ledgers, Excel files and your previous program.' }
  ];
  const L10N = window.I18N || { en: false, tr: (x) => x, onChange: () => {} };
  const slide = (i) => (L10N.en ? SLIDES_EN : SLIDES)[i];
  const MODULES = ['الفواتير الضريبية', 'عروض الأسعار', 'سندات القبض', 'كشوف الحساب', 'شجرة الحسابات', 'القيود اليومية', 'الموردون والمشتريات', 'البنوك والصناديق', 'الأصول الثابتة', 'القوائم المالية', 'التسوية البنكية', 'المخزون', 'العملاء', 'العقود', 'التوصيل', 'التقارير', 'النسخ الاحتياطي', 'المساعد الذكي'];
  const DUR = 5200;

  const row = (a, b, d) => '<div class="mz-row" style="animation-delay:' + d + 's"><span>' + a + '</span><b>' + b + '</b></div>';
  const notif = (icon, cls, t, s, d) => '<div class="mz-nt" style="animation-delay:' + d + 's"><span class="mz-nt-i ' + cls + '">' + ic(icon) + '</span><div><b>' + t + '</b><small>' + s + '</small></div></div>';

  const SCENES = [
    // 1 دفتر
    '<div class="mz-book"><div class="mz-pg mz-l"><h4>' + ic('chart') + 'ملخص الشهر</h4>' +
      '<div class="mz-bars">' + [38, 62, 48, 80, 66, 94].map((h, i) => '<span style="--h:' + h + '%;animation-delay:' + (i * .12) + 's"></span>').join('') + '</div>' +
      '<div class="mz-tot"><span>صافي الربح</span><span data-to="48250">0</span></div></div>' +
      '<div class="mz-pg mz-r"><h4>' + ic('book') + 'دفتر اليومية</h4>' +
      row('مبيعات نقدية', '12,400', .2) + row('فاتورة عميل', '8,750', .4) + row('مشتريات بضاعة', '3,200-', .6) + row('عرض سعر', '15,000', .8) + row('تحصيل دفعة', '6,300', 1) +
      '</div><div class="mz-flip"></div></div>',
    // 2 فاتورة
    '<div class="mz-inv"><div class="mz-inv-h"><div><b>فاتورة ضريبية</b><small>INV-1048</small></div>' + LOGO + '</div>' +
      row('لابتوب Dell × 2', '9,800', .3) + row('طابعة HP × 1', '1,450', .55) + row('ضمان سنة', '600', .8) + row('الضريبة 15%', '1,777', 1.05) +
      '<div class="mz-tot"><span>الإجمالي</span><span data-to="13627">0</span></div>' +
      '<div class="mz-inv-f"><small>صادرة من جوالك في ثوانٍ</small><i class="mz-qr"></i></div><div class="mz-stamp">مدفوعة</div></div>',
    // 3 المحاسبة: الفاتورة تتحول إلى قيد ثم قوائم مالية
    '<div class="mz-inv" style="transform:none"><div class="mz-inv-h"><div><b>القيود اليومية</b><small>من فاتورة واحدة</small></div>' + ic('book') + '</div>' +
      row('العملاء', '11,500', .3) + row('المبيعات', '10,000-', .6) + row('الضريبة 15%', '1,500-', .9) +
      '<div class="mz-tot"><span>كل قيد متوازن</span>' + ic('check') + '</div>' + row('قائمة الدخل', '✓', 1.3) + row('الميزانية العمومية', '✓', 1.6) + row('الإهلاك التلقائي', '✓', 1.9) + '</div>',
    // 4 جوال
    '<div class="mz-ring"></div><div class="mz-ring" style="animation-delay:.9s"></div><div class="mz-ring" style="animation-delay:1.8s"></div>' +
      '<div class="mz-orb" style="--x:-210px;--y:-110px">' + ic('send') + '</div><div class="mz-orb" style="--x:210px;--y:-70px;animation-delay:1.1s">' + ic('coin') + '</div><div class="mz-orb" style="--x:-170px;--y:140px;animation-delay:2.2s">' + ic('box') + '</div>' +
      '<div class="mz-phone"><div class="mz-scr"><i class="mz-notch"></i><div class="mz-bal"><small>الرصيد المتاح</small><b data-to="92480">0</b></div>' +
      notif('coin', 'g', 'تم استلام دفعة', '5,000 من شركة النيل', .5) + notif('send', 'b', 'أُرسلت الفاتورة', 'عبر واتساب للعميل', 1.2) +
      notif('box', 'o', 'تنبيه مخزون', 'طابعة HP: متبقٍ 3', 1.9) + notif('check', 'g', 'عرض سعر مقبول', '15,000 — مؤسسة الفجر', 2.6) + '</div></div>',
    // 5 العالم
    '<div class="mz-map"><svg viewBox="0 0 600 251" id="mz-map"></svg></div>',
    // 6 نقل البيانات
    '<div class="mz-mig"><div class="mz-dst">' + LOGO + '<b class="mz-bn">' + BR.ar + '</b><div class="mz-prog"><i></i></div><small>جاري نقل بياناتك القديمة…</small>' +
      '<div class="mz-ok">' + ic('check') + '1,284 فاتورة · 312 عميل · 540 صنف</div></div><div class="mz-pipe"></div><div class="mz-src">' +
      [['book', 'دفاتر يدوية'], ['sheet', 'ملفات Excel'], ['db', 'برنامجك السابق'], ['camera', 'فواتير مصوّرة']].map((s, i) => '<div style="animation-delay:' + (i * .22) + 's">' + ic(s[0]) + s[1] + '</div>').join('') + '</div></div>'
  ];

  const CSS = `
#cl-screen.mz{display:block;padding:0;background:#04261f;overflow:auto;font-family:'Cairo','Segoe UI',Tahoma,sans-serif;color:#0b2b26}
#cl-screen.mz *{box-sizing:border-box}
.mz-wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(380px,480px);min-height:100vh}
.mz-i{width:18px;height:18px;flex:none}
/* showcase */
.mz-show{position:relative;overflow:hidden;color:#fff;padding:40px 52px 0;display:flex;flex-direction:column;background:#04261f;isolation:isolate}
.mz-aur{position:absolute;border-radius:50%;filter:blur(70px);opacity:.75;z-index:-1;animation:mzAur 18s ease-in-out infinite alternate}
.mz-aur.a{width:620px;height:620px;background:#0d9473;top:-200px;right:-120px}
.mz-aur.b{width:520px;height:520px;background:#065f46;bottom:-180px;left:-140px;animation-duration:22s}
.mz-aur.c{width:340px;height:340px;background:#b7791f;opacity:.28;top:40%;left:35%;animation-duration:26s}
@keyframes mzAur{0%{transform:translate(0,0) scale(1)}50%{transform:translate(-60px,40px) scale(1.12)}100%{transform:translate(40px,-30px) scale(.95)}}
.mz-grid{position:absolute;inset:0;z-index:-1;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse at 50% 45%,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at 50% 45%,#000 25%,transparent 75%)}
.mz-glyph{position:absolute;bottom:-40px;color:rgba(255,255,255,.07);font-weight:800;z-index:-1;animation:mzRise linear infinite;font-family:'Segoe UI',sans-serif}
@keyframes mzRise{to{transform:translateY(-115vh) rotate(20deg)}}
.mz-brand{display:flex;align-items:center;gap:12px}
.mz-brand .mz-logo{width:50px;height:50px;filter:drop-shadow(0 8px 18px rgba(0,0,0,.35))}
.mz-brand b{display:block;font-size:28px;font-weight:800;line-height:1.1}
.mz-brand small{font-size:12px;letter-spacing:3px;opacity:.7;font-weight:700}
.mz-stage{flex:1;position:relative;min-height:380px;transform:translate(calc(var(--mx,0)*-14px),calc(var(--my,0)*-10px));transition:transform .4s ease-out}
.mz-sc{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.9) translateY(24px);filter:blur(6px);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.8,.2,1),filter .9s;pointer-events:none}
.mz-sc.on{opacity:1;transform:none;filter:none}
.mz-chip{position:absolute;z-index:3;display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:14px;font-size:13px;font-weight:700;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 30px rgba(0,0,0,.2);animation:mzFloat 7s ease-in-out infinite;transform:translate(calc(var(--mx,0)*22px),calc(var(--my,0)*16px))}
.mz-chip .mz-i{color:#f5b942}
@keyframes mzFloat{0%,100%{translate:0 0}50%{translate:0 -14px}}
.mz-cap{min-height:128px;position:relative}
.mz-cap h1{font-size:clamp(28px,3.2vw,44px);font-weight:800;line-height:1.25;margin:0;transition:opacity .45s,transform .45s}
.mz-cap h1 em{font-style:normal;background:linear-gradient(90deg,#f5b942,#ffd98a);-webkit-background-clip:text;background-clip:text;color:transparent}
.mz-cap p{font-size:17px;opacity:.82;margin:6px 0 0;max-width:560px;transition:opacity .45s .08s,transform .45s .08s}
.mz-cap.out h1,.mz-cap.out p{opacity:0;transform:translateY(14px)}
.mz-dots{display:flex;gap:8px;margin:18px 0 22px}
.mz-dots button{width:34px;height:5px;border:0;padding:0;border-radius:5px;background:rgba(255,255,255,.22);overflow:hidden;cursor:pointer}
.mz-dots button i{display:block;height:100%;width:0;background:#f5b942}
.mz-dots button.on i{animation:mzFill var(--d) linear forwards}
.mz-dots button.done i{width:100%}
@keyframes mzFill{to{width:100%}}
.mz-mods{margin:0 -52px;border-top:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.18);overflow:hidden;white-space:nowrap;padding:12px 0;direction:ltr}
.mz-mods div{display:inline-block;animation:mzMarq 38s linear infinite}
.mz-mods span{display:inline-flex;align-items:center;gap:10px;margin:0 18px;font-size:13px;font-weight:700;opacity:.75;direction:rtl}
.mz-mods span::before{content:"";width:6px;height:6px;border-radius:50%;background:#f5b942}
@keyframes mzMarq{to{transform:translateX(-50%)}}
/* shared scene bits */
.mz-row{display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px dashed #e3e3e3;opacity:0;transform:translateX(12px)}
.mz-sc.on .mz-row{animation:mzIn .5s forwards}
@keyframes mzIn{to{opacity:1;transform:none}}
.mz-row b{color:#065f46}
.mz-tot{margin-top:12px;background:#e8f6f1;border-radius:9px;padding:9px 10px;font-weight:800;color:#065f46;display:flex;justify-content:space-between;font-size:13.5px}
.mz-book{width:460px;height:300px;position:relative;perspective:1400px;transform:rotateX(8deg)}
.mz-pg{position:absolute;top:0;width:50%;height:100%;padding:22px 18px;color:#333;box-shadow:0 34px 70px rgba(0,0,0,.45)}
.mz-pg h4{display:flex;align-items:center;gap:6px;font-size:13px;color:#0f766e;border-bottom:2px solid #10b981;padding-bottom:6px;margin:0 0 10px}
.mz-pg h4 .mz-i{width:15px;height:15px}
.mz-r{right:0;border-radius:4px 14px 14px 4px;background:linear-gradient(90deg,#e9e3d1,#fffdf6 14%)}
.mz-l{left:0;border-radius:14px 4px 4px 14px;background:linear-gradient(270deg,#e9e3d1,#fffdf6 14%)}
.mz-bars{height:84px;display:flex;align-items:flex-end;gap:7px;margin-top:8px}
.mz-bars span{flex:1;height:0;border-radius:5px 5px 0 0;background:linear-gradient(#34d399,#0f766e)}
.mz-sc.on .mz-bars span{animation:mzGrow 1s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes mzGrow{to{height:var(--h)}}
.mz-flip{position:absolute;left:0;top:0;width:50%;height:100%;background:#fffdf6;border-radius:14px 4px 4px 14px;transform-origin:right center;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.mz-flip{opacity:0}
.mz-sc.on .mz-flip{animation:mzFlip 1.5s .15s ease-in-out both}
@keyframes mzFlip{0%{opacity:1;transform:rotateY(0)}70%{opacity:1}100%{transform:rotateY(-180deg);opacity:0}}
.mz-inv{width:340px;background:#fff;color:#333;border-radius:18px;padding:22px;position:relative;box-shadow:0 34px 80px rgba(0,0,0,.5);transform:rotate(-2deg)}
.mz-inv-h{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #10b981;padding-bottom:10px;margin-bottom:8px}
.mz-inv-h b{display:block;color:#065f46;font-size:18px}.mz-inv-h small{color:#888;font-size:12px}
.mz-inv-h .mz-logo{width:40px;height:40px}
.mz-inv-f{display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-size:11px;color:#888}
.mz-qr{width:46px;height:46px;border-radius:4px;background:repeating-conic-gradient(#111 0 25%,#fff 0 50%) 0 0/11px 11px}
.mz-stamp{position:absolute;left:70px;bottom:26px;border:3px solid #e11d48;color:#e11d48;font-weight:800;padding:0 16px;border-radius:9px;font-size:22px;opacity:0;transform:rotate(-14deg) scale(3)}
.mz-sc.on .mz-stamp{animation:mzStamp .45s 1.8s cubic-bezier(.3,1.6,.5,1) forwards}
@keyframes mzStamp{to{opacity:.9;transform:rotate(-14deg) scale(1)}}
.mz-phone{width:224px;height:440px;background:#0b1220;border-radius:38px;padding:11px;position:relative;z-index:2;box-shadow:0 44px 90px rgba(0,0,0,.55),inset 0 0 0 2px #334155}
.mz-scr{height:100%;border-radius:28px;overflow:hidden;position:relative;color:#333;padding:36px 11px 11px;background:linear-gradient(180deg,#ecfdf5,#fff)}
.mz-notch{position:absolute;top:8px;left:50%;transform:translateX(-50%);width:80px;height:20px;border-radius:20px;background:#0b1220}
.mz-bal{border-radius:16px;padding:12px;color:#fff;background:linear-gradient(135deg,#065f46,#10b981)}
.mz-bal small{font-size:11px;opacity:.85}.mz-bal b{display:block;font-size:24px}
.mz-nt{display:flex;gap:8px;align-items:center;margin-top:9px;padding:9px;border-radius:12px;background:#fff;box-shadow:0 6px 18px rgba(0,0,0,.1);font-size:11px;opacity:0;transform:translateY(-18px)}
.mz-sc.on .mz-nt{animation:mzIn .55s forwards}
.mz-nt b{display:block;font-size:11.5px}.mz-nt small{color:#666}
.mz-nt-i{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none}
.mz-nt-i .mz-i{width:16px;height:16px}
.mz-nt-i.g{background:#d1fae5;color:#047857}.mz-nt-i.b{background:#dbeafe;color:#1d4ed8}.mz-nt-i.o{background:#fef3c7;color:#b45309}
.mz-ring{position:absolute;width:230px;height:230px;border-radius:50%;border:2px solid rgba(245,185,66,.7);opacity:0}
.mz-sc.on .mz-ring{animation:mzRing 2.7s infinite}
@keyframes mzRing{0%{transform:scale(.6);opacity:.8}100%{transform:scale(2.2);opacity:0}}
.mz-orb{position:absolute;width:48px;height:48px;border-radius:14px;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(8px);opacity:0}
.mz-sc.on .mz-orb{animation:mzOrb 3.3s infinite}
@keyframes mzOrb{0%{opacity:0;transform:translate(0,0) scale(.5)}20%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1.05)}}
.mz-globe{width:350px;height:350px}.mz-globe svg{width:100%;height:100%;overflow:visible}
.mz-globe text{fill:#fff;font-size:12.5px;font-weight:700;font-family:inherit}
.mz-spin{animation:mzSpin 34s linear infinite;transform-origin:170px 170px}
@keyframes mzSpin{to{transform:rotate(360deg)}}
.mz-arc{fill:none;stroke:#fff;stroke-width:2;stroke-dasharray:6 7;opacity:.85;animation:mzDash 1.4s linear infinite}
@keyframes mzDash{to{stroke-dashoffset:-26}}
.mz-ping{fill:none;stroke:#f5b942;stroke-width:2;transform-box:fill-box;transform-origin:center;animation:mzPing 2s infinite}
@keyframes mzPing{0%{transform:scale(.5);opacity:1}100%{transform:scale(3.2);opacity:0}}
.mz-mig{display:flex;align-items:center;gap:26px}
.mz-dst{width:210px;background:#fff;color:#333;border-radius:20px;padding:18px;text-align:center;box-shadow:0 34px 70px rgba(0,0,0,.5)}
.mz-dst .mz-logo{width:54px;height:54px}.mz-dst>b{display:block;color:#065f46;font-size:18px}
.mz-prog{height:9px;background:#e6efec;border-radius:9px;margin:12px 0 6px;overflow:hidden}
.mz-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#0f766e,#34d399)}
.mz-sc.on .mz-prog i{animation:mzFill 2.6s .4s forwards}
.mz-dst small{font-size:11px;color:#5b6b67}
.mz-ok{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:8px;font-size:12px;font-weight:800;color:#065f46;opacity:0}
.mz-ok .mz-i{width:15px;height:15px;color:#10b981}
.mz-sc.on .mz-ok{animation:mzIn .4s 3s forwards}
.mz-pipe{width:130px;height:9px;border-radius:9px;background:rgba(255,255,255,.15);overflow:hidden;position:relative}
.mz-pipe::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,#f5b942 0 14px,transparent 14px 28px);animation:mzFlow .9s linear infinite}
@keyframes mzFlow{from{background-position:0 0}to{background-position:-28px 0}}
.mz-src{display:flex;flex-direction:column;gap:12px}
.mz-src div{display:flex;align-items:center;gap:8px;background:#fff;color:#1f2937;border-radius:12px;padding:10px 14px;font-size:13px;font-weight:700;box-shadow:0 12px 26px rgba(0,0,0,.3);opacity:0;transform:translateX(-18px)}
.mz-src .mz-i{color:#0f766e}
.mz-sc.on .mz-src div{animation:mzIn .5s forwards}
/* world map */
.mz-map{width:min(780px,100%);position:relative}
.mz-map svg{width:100%;height:auto;overflow:visible;display:block;direction:ltr}
.mz-land{fill:none;stroke:rgba(255,255,255,.28);stroke-width:2.6;stroke-linecap:round}
.mz-hub{fill:#f5b942}
.mz-hub-r{fill:none;stroke:#f5b942;stroke-width:1.2;transform-box:fill-box;transform-origin:center;animation:mzPing 2.6s infinite}
.mz-trail{fill:none;stroke:#f5b942;stroke-opacity:.75;stroke-width:1.4;stroke-linecap:round}
.mz-pk{fill:#fff;filter:drop-shadow(0 0 4px #f5b942)}
.mz-call{transition:opacity .35s,transform .35s cubic-bezier(.3,1.5,.5,1);transform-box:fill-box;transform-origin:center bottom}
.mz-call rect{fill:rgba(4,38,31,.82);stroke:rgba(245,185,66,.7);stroke-width:.8}
.mz-call text{fill:#fff;font-size:11px;font-weight:700;font-family:Cairo,sans-serif}
.mz-call text.s{fill:#f5b942;font-size:9px}
.mz-call .lm{color:#f5b942}
/* card side */
.mz-side{background:#f6f9f8;display:flex;align-items:center;justify-content:center;padding:40px 36px;position:relative}
.mz-side::before{content:"";position:absolute;inset:0;background:radial-gradient(500px 300px at 50% 0%,rgba(16,185,129,.09),transparent 70%);pointer-events:none}
.mz-card{width:100%;max-width:390px;position:relative;display:flex;flex-direction:column;gap:12px;text-align:right;animation:mzCard .9s cubic-bezier(.2,.8,.2,1) both}
@keyframes mzCard{from{opacity:0;transform:translateY(28px)}}
.mz-card .mz-logo{width:56px;height:56px;filter:drop-shadow(0 10px 18px rgba(6,95,70,.25))}
.mz-card h2{font-size:27px;font-weight:800;color:#064e3b;margin:4px 0 0;line-height:1.3}
.mz-sub{color:#5b6b67;font-size:14.5px;margin:-6px 0 8px}
.mz-card .cl-tabs{background:#e6efec;border-radius:13px;padding:4px;margin:0 0 4px}
.mz-card .cl-tabs button{font-family:inherit;font-size:15px;padding:10px;border-radius:10px;transition:.25s}
.mz-card .cl-tabs button.on{color:#064e3b;box-shadow:0 3px 10px rgba(0,0,0,.08)}
.mz-f{position:relative}
.mz-f>.mz-i{position:absolute;right:14px;top:50%;transform:translateY(-50%);color:#7c8f8a;pointer-events:none}
.mz-card input,.mz-card .cl-sel{width:100%;font-family:inherit;font-size:16px;padding:13px 44px 13px 14px;border:1.5px solid #d5e2de;border-radius:13px;background:#fff;color:#0b2b26;outline:none;transition:border-color .2s,box-shadow .2s;direction:rtl;text-align:right}
.mz-card .cl-sel{padding-right:14px}
.mz-card input:focus,.mz-card .cl-sel:focus{border-color:#10b981;box-shadow:0 0 0 4px rgba(16,185,129,.15)}
.mz-card input[type=email]{direction:ltr;text-align:right}
.mz-eye{position:absolute;left:8px;top:50%;transform:translateY(-50%);border:0;background:none;color:#7c8f8a;cursor:pointer;width:36px;height:36px;display:grid;place-items:center;border-radius:8px}
.mz-eye:hover{background:#eef4f2;color:#065f46}
.mz-card .cl-btn{position:relative;overflow:hidden;width:100%;font-family:inherit;font-size:16.5px;font-weight:800;padding:14px;border-radius:13px;background:linear-gradient(135deg,#0f766e,#10b981);box-shadow:0 12px 26px rgba(16,185,129,.35);transition:transform .15s,box-shadow .15s}
.mz-card .cl-btn:hover{transform:translateY(-2px);box-shadow:0 16px 30px rgba(16,185,129,.42);background:linear-gradient(135deg,#0f766e,#10b981)}
.mz-card .cl-btn::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-20deg);animation:mzShine 3.8s infinite}
@keyframes mzShine{0%,60%{left:-60%}100%{left:130%}}
.mz-card .cl-link{text-align:center;color:#0f766e;font-weight:700;font-size:13.5px}
.mz-card .cl-note{display:flex;gap:8px;align-items:center;justify-content:center;background:#fff7e6;color:#92600a;border:1px solid #f8deaa;border-radius:12px;padding:10px;font-size:13.5px;font-weight:700}
.mz-card .cl-p{margin:0}
.mz-card .cl-msg{text-align:center}
.mz-trust{display:flex;justify-content:center;flex-wrap:wrap;gap:6px 16px;margin-top:8px;font-size:12.5px;color:#5f716c}
.mz-trust span{display:inline-flex;align-items:center;gap:5px}.mz-trust .mz-i{width:15px;height:15px;color:#10b981}
.mz-demo{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;font-family:inherit;font-size:15px;font-weight:800;color:#065f46;background:#fff;border:1.5px solid #10b981;border-radius:13px;padding:12px;cursor:pointer;transition:background .2s}
.mz-demo:hover{background:#ecfdf5}
.mz-inst{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;font-family:inherit;font-size:14px;font-weight:700;color:#fff;background:#0b2b26;border:0;border-radius:13px;padding:11px;cursor:pointer}
.mz-inst:hover{background:#064e3b}
.mz-inst-tip{font-size:13px;color:#334;background:#fff;border:1px solid #d5e2de;border-radius:12px;padding:10px;line-height:1.8;text-align:center}
.mz-move{display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#ecfdf5,#e6f4ef);border:1px solid #c7eadb;border-radius:13px;padding:11px 13px;font-size:13px;color:#065f46;font-weight:700;line-height:1.6}
.mz-move .mz-i{width:22px;height:22px;color:#0f766e}
/* English */
.cl-lang{align-self:flex-end;font-family:inherit;font-size:13.5px;font-weight:700;color:#065f46;background:#fff;border:1.5px solid #c7eadb;border-radius:30px;padding:7px 16px;cursor:pointer}
.mz-card .cl-lang{position:absolute;top:4px;inset-inline-end:0}
.mz-card [hidden]{display:none}
[dir=ltr] .mz-card{text-align:left}
[dir=ltr] .mz-card input,[dir=ltr] .mz-card .cl-sel,[dir=ltr] .mz-card input[type=email]{direction:ltr;text-align:left;padding:13px 14px 13px 44px}
[dir=ltr] .mz-card .cl-sel,[dir=ltr] .mz-card .cl-cty-x input{padding-left:14px}
[dir=ltr] .mz-f>.mz-i{right:auto;left:14px}[dir=ltr] .mz-eye{left:auto;right:8px}
/* intro */
.mz-intro{position:fixed;inset:0;z-index:5;background:radial-gradient(circle at 50% 45%,#0b5d49,#03201a 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff;animation:mzIntroOut .8s 2.5s cubic-bezier(.7,0,.3,1) forwards}
.mz-intro .mz-logo{width:120px;height:120px;filter:drop-shadow(0 20px 40px rgba(0,0,0,.45));animation:mzPop .8s cubic-bezier(.3,1.5,.5,1) both}
.mz-intro .mz-beam{transform-origin:32px 22px;animation:mzBal 1.6s .5s ease-in-out both}
@keyframes mzBal{0%{transform:rotate(-16deg)}35%{transform:rotate(11deg)}60%{transform:rotate(-5deg)}80%{transform:rotate(2deg)}100%{transform:rotate(0)}}
@keyframes mzPop{from{transform:scale(.3) rotate(-20deg);opacity:0}}
.mz-intro b{font-size:46px;font-weight:800;letter-spacing:1px;animation:mzUp .7s .9s both}
.mz-intro small{font-size:16px;opacity:.8;animation:mzUp .7s 1.2s both}
.mz-intro i{display:block;width:160px;height:3px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;animation:mzUp .5s 1.3s both}
.mz-intro i::after{content:"";display:block;height:100%;width:0;background:#f5b942;animation:mzFill 1.1s 1.4s ease-out forwards}
@keyframes mzUp{from{opacity:0;transform:translateY(16px)}}
@keyframes mzIntroOut{to{clip-path:circle(0% at 50% 50%);visibility:hidden}}
.mz-intro{clip-path:circle(150% at 50% 50%)}
.mz-intro+.mz-wrap .mz-card{animation-delay:2.7s}
@media (max-width:960px){
 .mz-wrap{grid-template-columns:minmax(0,1fr)}
 .mz-show{padding:22px 20px 0}
 .mz-brand .mz-logo{width:42px;height:42px}.mz-brand b{font-size:23px}
 .mz-stage{min-height:250px;margin:-14px 0}
 .mz-sc>*{scale:.7}
 .mz-sc>.mz-map{scale:1}
 .mz-chip{display:none}
 .mz-cap{min-height:118px}.mz-cap p{font-size:14.5px}
 .mz-dots{margin:12px 0 16px}
 .mz-mods{margin:0 -20px}
 .mz-side{padding:30px 20px 40px}
}
@media (prefers-reduced-motion:reduce){#cl-screen.mz *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition:none!important}.mz-intro{display:none}}
`;


  /* ---------- خريطة العالم: رسائل تطير بين الدول ---------- */
  const DOTS = '0:000102030405060708090b0c10111213141516202122232425262728292a2b2c2d2e515258595b5c5d5e5f606162636465666768696a6b6c6d6e6f70717273797a7b7c|1:000405060708090a0c0e1214161718191a202122232425262728292a2b2c2d2e424344454658595b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f|2:000102030405060708090a0b0c0d0e0f1012131618191a1b212223242526272829|3:000102030405060708090a0b0c0d0e0f1011121718191a1c2122232425262f303132|4:000102030405060708090a0b0c0d0e0f12191b222324253d3e3f4041434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f|5:000102030405060708090a0b0c0d0e161718192324253c3d3e3f40434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f|6:000102030405060708090a0b0c0d0e161718191b1c3c3d3e3f404445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f70717273747576777879|7:000102030405060708090a0b0c0d0e0f101718191a1b1c373d3f40434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f7071727374757677|8:000102030405060708090a0b0c0d0e0f1011121315161718191a1b1c1d1e3536383d4142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f7071727374757677|9:000102030405060708090a0b0c0d0e0f10111213161718191a1b1c1d1e1f353738393b3c3d3e3f404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f70717273747576777879|10:0102030405060708090a0b0c0d0e0f101112131415161718191a1f3a3b3c3d3e3f404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f7071727374757677787a|11:02030405060708090a0b0c0d0e0f101112131415161718191a1b1e1f2038393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767778|12:0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d393a3b3c3d3e40414243444546484a4b4c4d4e5152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f7071727374757677|13:0102030405060708090a0b0c0d0e0f10111213141516171835363738393a3b3e3f41424344454b4c4d4e5152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767a|14:0102030405060708090a0b0c0d0e0f101112131415161735363738393d3f404243444548494c4d4e4f52535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f7071727379|15:0102030405060708090a0b0c0d0e0f10111213141516353637384345464748494a4b4c4d4e4f52535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e707279|16:02030405060708090a0b0c0d0e0f1011121314151636373b3c3d43464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f70737778|17:02030405060708090a0b0c0d0e0f101112131415363738393a3b3c3d4a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f757677|18:0405060708090a0b0c0d0e0f101112131435363738393a3b3c3d3e3f43494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f|19:060708090a0b0c0d0e0f10121335363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f70|20:050708090a0b0c143435363738393a3b3c3d3e3f4041424344454647494a4b4c4d4e5152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f|21:0608090a0b0c14333435363738393a3b3c3d3e3f4041424344454647484a4b4c4d4e4f50535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f|22:090a0b0c32333435363738393a3b3c3d3e3f4041424344454647484b4c4d4e4f5051525358595a5b5c5d5e5f606162636465666768696a6b6c6d6e70|23:090a0b0c1132333435363738393a3b3c3d3e3f404142434445464748494b4c4d4e4f50515253595a5b5c5d5e5f60636465666768696b|24:0a0b0c0d1011181932333435363738393a3b3c3d3e3f404142434445464748494c4d4e4f505152535a5b5c5d5e5f64656667686b|25:0c0d0e0f1032333435363738393a3b3c3d3e3f404142434445464748494a4d4e4f50515b5c5d5e64656667686970|26:0f1011123132333435363738393a3b3c3d3e3f404142434445464748494a4b4d4e4f5b5c5d666768696a70|27:1232333435363738393a3b3c3d3e3f404142434445464748494a4b4c5b5c5d6668696a|28:121718191a1c1d333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f5c5d696f71|29:14161718191a1b1c1d333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f5c667172|30:161718191a1b1c1d1e35363738393b3c3d3e3f404142434445464748494a4b4c4d4e4f676e|31:161718191a1b1c1d1e1f20213e3f404142434445464748494a4b4c4d4e65676d6e|32:15161718191a1b1c1d1e1f2021223e3f404142434445464748494a4b4c4d6667686b6c6d6e73|33:15161718191a1b1c1d1e1f2021223d3e3f404142434445464748494a4b4c676b6c6d6e7375|34:15161718191a1b1c1d1e1f2021222324253e3f404142434445464748494a4b67686b6c6d6f7075777879|35:1415161718191a1b1c1d1e1f2021222324252627283f404142434445464748494a78797a7b7e|36:15161718191a1b1c1d1e1f202122232425262728293f404142434445464748494a6a6b6c78797a7b|37:161718191a1b1c1d1e1f2021222324252627283f404142434445464748494a7c|38:161718191a1b1c1d1e1f2021222324252627404142434445464748494a4b|39:1718191a1b1c1d1e1f20212223242526273f404142434445464748494a4b4f7475767a|40:18191a1b1c1d1e1f20212223242526273f404142434445464748494a4b4e4f7273747576777a|41:191a1b1c1d1e1f202122232425263f404142434445464748494d4e4f7172737475767778797a7b|42:191a1b1c1d1e1f202122232425263f4041424344454647484d4e6f707172737475767778797a7b7c|43:191a1b1c1d1e1f2021222324254041424344454647484d4e6d6e6f707172737475767778797a7b7c7d|44:191a1b1c1d1e1f202122234041424344454647484d4e6d6e6f707172737475767778797a7b7c7d7e|45:191a1b1c1d1e1f20212240414243444546476d6e6f707172737475767778797a7b7c7d7e|46:191a1b1c1d1e1f202122414243444546476e6f707172737475767778797a7b7c7d7e|47:191a1b1c1d1e1f202142434445466e6f707172737475767778797a7b7c7d7e|48:191a1b1c1d1e1f204243446e6f70717778797a7b7c7d|49:18191a1b1c1d1e797a7b7c7d|50:18191a1b1c1d1e797a7b7c|51:18191a1b1c|52:18191a1b7b7c|53:1718191a1b';
  const P = (lon, lat) => [(lon + 125) / 280 * 600, (72 - lat) / 117 * 251];
  const LM = {
    kingdom: '<path d="M10 38 14 4l2 7 2-7 4 34z"/><path d="M14.6 9h2.8"/>',
    burj: '<path d="M16 1v8M14.5 9h3l1 9h1.5l1 10h1l1 10H9l1-10h1l1-10h1.5z"/>',
    egg: '<path d="M9 38C7 22 11 8 21 5c2 11 3 22 2 33z"/>',
    giza: '<path d="M2 38 12 21l10 17M14 38l8-12 8 12"/>',
    kuwait: '<path d="M14 38V3M22 38V14"/><circle cx="14" cy="14" r="5"/><circle cx="14" cy="23" r="3"/><circle cx="22" cy="20" r="3"/>',
    bigben: '<path d="M12 38V13h8v25M12 13l4-10 4 10"/><circle cx="16" cy="18" r="2.4"/>',
    liberty: '<path d="M12 38h10M13 38l1-6h6l1 6M14 32l1-12q2-4 4 0l1 12M19 17l2-12"/><circle cx="17" cy="15" r="2"/><path d="M21 5l-1-2 2 0z"/>',
    mosque: '<path d="M8 32q8-16 16 0zM6 38h20v-6H6zM4 38V12l1-3 1 3v26M26 38V12l1-3 1 3v26"/>',
    petronas: '<path d="M11 38V10l2-6 2 6v28M19 38V10l2-6 2 6v28M15 20h4"/>',
    eiffel: '<path d="M9 38q5-14 7-35 2 21 7 35M12 28h8M13.5 20h5"/>',
    opera: '<path d="M3 34h26M5 34q3-12 8-12-2 6-2 12M12 34q3-14 9-14-3 7-3 14M19 34q3-10 8-10-2 5-2 10"/>',
    tokyo: '<path d="M10 38 16 3l6 35M12 26h8M13.5 16h5"/>',
    pin: '<path d="M16 38s-9-11-9-19a9 9 0 0 1 18 0c0 8-9 19-9 19z"/><circle cx="16" cy="19" r="3"/>'
  };
  const CITIES = [
    ['الرياض|Riyadh', 46.7, 24.7, 'kingdom'], ['دبي|Dubai', 55.3, 25.2, 'burj'], ['الخرطوم|Khartoum', 32.5, 15.6, 'egg'], ['القاهرة|Cairo', 31.2, 30, 'giza'],
    ['الكويت|Kuwait', 48, 29.4, 'kuwait'], ['لندن|London', -0.1, 51.5, 'bigben'], ['نيويورك|New York', -74, 40.7, 'liberty'], ['إسطنبول|Istanbul', 29, 41, 'mosque'],
    ['كوالالمبور|Kuala Lumpur', 101.7, 3.1, 'petronas'], ['باريس|Paris', 2.35, 48.9, 'eiffel'], ['سيدني|Sydney', 151.2, -33.9, 'opera'], ['طوكيو|Tokyo', 139.7, 35.7, 'tokyo'],
    ['جدة|Jeddah', 39.2, 21.5, 'pin'], ['الدوحة|Doha', 51.5, 25.3, 'pin'], ['مسقط|Muscat', 58.4, 23.6, 'pin'], ['عمّان|Amman', 35.9, 31.9, 'pin'], ['الدار البيضاء|Casablanca', -7.6, 33.6, 'pin'],
    ['لاغوس|Lagos', 3.4, 6.5, 'pin'], ['نيروبي|Nairobi', 36.8, -1.3, 'pin'], ['جوهانسبرغ|Johannesburg', 28, -26.2, 'pin'], ['مومباي|Mumbai', 72.9, 19.1, 'pin'], ['بكين|Beijing', 116.4, 39.9, 'pin'],
    ['موسكو|Moscow', 37.6, 55.8, 'pin'], ['برلين|Berlin', 13.4, 52.5, 'pin'], ['تورونتو|Toronto', -79.4, 43.7, 'pin'], ['ساو باولو|São Paulo', -46.6, -23.5, 'pin'], ['لوس أنجلوس|Los Angeles', -118.2, 34, 'pin']
  ];
  const MSGS = ['فاتورة مُرسلة', 'دفعة مستلمة', 'عرض سعر', 'سند قبض', 'تقرير يومي', 'طلب توريد'];
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  function drawMap(svg) {
    let d = '';
    DOTS.split('|').forEach((r) => { const [y, cs] = r.split(':'); for (let i = 0; i < cs.length; i += 2) d += 'M' + (parseInt(cs.substr(i, 2), 16) * 4.7143).toFixed(1) + ' ' + (y * 4.7197).toFixed(1) + 'h0'; });
    svg.innerHTML = '<defs><linearGradient id="mztr" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f5b942" stop-opacity="0"/><stop offset="1" stop-color="#f5b942"/></linearGradient></defs>';
    mk('path', { d, class: 'mz-land' }, svg);
    const gl = mk('g', {}, svg), gh = mk('g', {}, svg), gc = mk('g', {}, svg);
    CITIES.forEach((c, i) => {
      const [x, y] = P(c[1], c[2]);
      mk('circle', { cx: x, cy: y, r: c[3] === 'pin' ? 1.8 : 2.4, class: 'mz-hub' }, gh);
      if (c[3] !== 'pin') mk('circle', { cx: x, cy: y, r: 2.4, class: 'mz-hub-r', style: 'animation-delay:-' + (i * .37).toFixed(2) + 's' }, gh);
    });
    svg._lines = gl; svg._calls = gc;
  }

  function callout(svg, c, label) {
    const [x, y] = P(c[1], c[2]);
    const w = Math.max(84, Math.max(c[0].length, label.length + 2) * 6 + 40), h = 40;
    const left = Math.min(Math.max(x - w / 2, 2), 598 - w), top = Math.max(y - h - 10, 2);
    [...svg._calls.children].forEach((o) => { o.style.opacity = 0; setTimeout(() => o.remove(), 350); });
    const g = mk('g', { class: 'mz-call', style: 'opacity:0;transform:scale(.6)' }, svg._calls);
    mk('rect', { x: left, y: top, width: w, height: h, rx: 7 }, g);
    const lm = mk('svg', { x: left + w - 28, y: top + 4, width: 24, height: 32, viewBox: '0 0 32 40', class: 'lm', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    lm.innerHTML = LM[c[3]];
    const t1 = mk('text', { x: left + w - 32, y: top + 17, 'text-anchor': 'end' }, g); t1.textContent = c[0];
    const t2 = mk('text', { x: left + w - 32, y: top + 31, 'text-anchor': 'end', class: 's' }, g); t2.textContent = '✓ ' + label;
    requestAnimationFrame(() => { g.style.opacity = 1; g.style.transform = 'none'; });
    setTimeout(() => { g.style.opacity = 0; setTimeout(() => g.remove(), 400); }, 1900);
  }

  function fly(svg) {
    const a = CITIES[Math.random() * CITIES.length | 0];
    let b = CITIES[Math.random() * 12 | 0];
    if (a === b) b = CITIES[(CITIES.indexOf(a) + 3) % 12];
    const [x1, y1] = P(a[1], a[2]), [x2, y2] = P(b[1], b[2]);
    const dist = Math.hypot(x2 - x1, y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.min(90, dist * .35);
    const path = mk('path', { d: 'M' + x1 + ' ' + y1 + 'Q' + mx + ' ' + my + ' ' + x2 + ' ' + y2, class: 'mz-trail' }, svg._lines);
    const len = path.getTotalLength();
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    const pk = mk('circle', { r: 2.6, class: 'mz-pk' }, svg._lines);
    const dur = 900 + dist * 4, t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const pt = path.getPointAtLength(len * e);
      pk.setAttribute('cx', pt.x); pk.setAttribute('cy', pt.y);
      path.style.strokeDashoffset = len * (1 - e);
      if (k < 1) return requestAnimationFrame(step);
      pk.remove();
      const r = mk('circle', { cx: x2, cy: y2, r: 3, class: 'mz-hub-r', style: 'animation-iteration-count:1;stroke-width:2' }, svg._lines);
      callout(svg, [b[0].split('|')[L10N.en ? 1 : 0], b[1], b[2], b[3]], L10N.tr(MSGS[Math.random() * MSGS.length | 0]));
      path.style.transition = 'opacity 1.2s'; path.style.opacity = 0;
      setTimeout(() => { path.remove(); r.remove(); }, 1300);
    })(t0);
  }
  let netTimer = 0;
  function startNet() {
    clearInterval(netTimer);
    const svg = root && root.querySelector('#mz-map');
    if (!svg) return;
    drawMap(svg);
    netTimer = setInterval(() => {
      if (!root || !document.body.contains(root)) return clearInterval(netTimer);
      if (svg.closest('.mz-sc').classList.contains('on') && !document.hidden) fly(svg);
    }, 650);
  }

  /* ---------- تثبيت التطبيق على الجوال ---------- */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; showInstall(); });
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function showInstall() {
    const card = document.getElementById('mz-card');
    if (!card || isStandalone() || card.querySelector('.mz-inst') || (!installEvt && !isIOS())) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mz-inst';
    b.innerHTML = ic('phone') + 'ثبّت ' + BR.ar + ' على جوالك كتطبيق';
    b.addEventListener('click', async () => {
      if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r && r.outcome === 'accepted') b.remove(); installEvt = null; return; }
      const t = card.querySelector('.mz-inst-tip');
      if (t) return t.remove();
      b.insertAdjacentHTML('afterend', '<div class="mz-inst-tip">في Safari اضغط زر المشاركة <b>⎋</b> ثم اختر <b>إضافة إلى الشاشة الرئيسية</b>.</div>');
    });
    const trust = card.querySelector('.mz-trust');
    if (trust) trust.before(b); else card.appendChild(b);
  }

  let timer = 0, cur = -1, root = null;
  L10N.onChange(() => { if (root && cur >= 0) setTimeout(() => go(cur, true)); });

  function injectCss() {
    if (document.getElementById('mz-css')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap';
    document.head.appendChild(l);
    const s = document.createElement('style');
    s.id = 'mz-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function count(el) {
    el.querySelectorAll('[data-to]').forEach((n) => {
      const to = +n.dataset.to, t0 = performance.now();
      (function f(t) {
        const k = Math.min(1, (t - t0) / 1400);
        n.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US');
        if (k < 1) requestAnimationFrame(f);
      })(t0);
    });
  }

  function go(i, manual) {
    if (!root || !document.body.contains(root)) { clearTimeout(timer); return; }
    cur = i;
    const scenes = root.querySelectorAll('.mz-sc'), dots = root.querySelectorAll('.mz-dots button'), cap = root.querySelector('.mz-cap');
    scenes.forEach((s, j) => { s.classList.remove('on'); if (j === i) { void s.offsetWidth; s.classList.add('on'); count(s); } });
    const d = manual ? DUR + 2500 : DUR;
    dots.forEach((b, j) => { b.classList.remove('on'); b.classList.toggle('done', j < i); b.style.setProperty('--d', d + 'ms'); if (j === i) { void b.offsetWidth; b.classList.add('on'); } });
    cap.classList.add('out');
    setTimeout(() => { cap.querySelector('h1').innerHTML = slide(i).h; cap.querySelector('p').textContent = slide(i).p; cap.classList.remove('out'); }, 380);
    clearTimeout(timer);
    timer = setTimeout(() => go((cur + 1) % SCENES.length), d);
  }

  function build(el) {
    let introSeen = false;
    try { introSeen = sessionStorage.getItem('mz-intro') === '1'; sessionStorage.setItem('mz-intro', '1'); } catch (e) { /* ignore */ }
    const glyphs = ['٪', '$', '+', '=', '∑', '١٢٣', '0.00', '﷼', '%', '×', '٤٥٠', '÷'];
    const g = glyphs.map((c, k) => '<span class="mz-glyph" style="right:' + ((k * 8.3 + 3) % 96) + '%;font-size:' + (16 + (k * 7) % 22) + 'px;animation-duration:' + (14 + (k * 5) % 13) + 's;animation-delay:-' + (k * 2.1) + 's">' + c + '</span>').join('');
    const mods = MODULES.map((m) => '<span>' + m + '</span>').join('');
    el.innerHTML =
      (introSeen ? '' : '<div class="mz-intro">' + LOGO + '<b class="mz-bn">' + BR.ar + '</b><small class="mz-tg">' + BR.tag + '</small><i></i></div>') +
      '<div class="mz-wrap"><section class="mz-show"><i class="mz-aur a"></i><i class="mz-aur b"></i><i class="mz-aur c"></i><i class="mz-grid"></i>' + g +
      '<div class="mz-brand">' + LOGO + '<div><b class="mz-bn">' + BR.ar + '</b><small class="mz-be">' + BR.en + '</small></div></div>' +
      '<div class="mz-stage">' +
      '<div class="mz-chip" style="top:4%;right:4%">' + ic('trend') + 'مبيعات اليوم +24%</div>' +
      '<div class="mz-chip" style="top:16%;left:1%;animation-delay:-3s">' + ic('shield') + 'بياناتك محمية في السحابة</div>' +
      '<div class="mz-chip" style="bottom:8%;left:5%;animation-delay:-5s">' + ic('check') + 'فاتورة #1048 مدفوعة</div>' +
      SCENES.map((s) => '<div class="mz-sc">' + s + '</div>').join('') + '</div>' +
      '<div class="mz-cap"><h1></h1><p></p><div class="mz-dots">' + SLIDES.map((_, k) => '<button type="button" aria-label="الشريحة ' + (k + 1) + '"><i></i></button>').join('') + '</div></div>' +
      '<div class="mz-mods"><div>' + mods + mods + '</div></div>' +
      '</section><section class="mz-side"><div class="mz-card" id="mz-card"></div></section></div>';
    root = el;
    root.querySelectorAll('.mz-dots button').forEach((b, k) => b.addEventListener('click', () => go(k, true)));
    const show = root.querySelector('.mz-show');
    show.addEventListener('pointermove', (e) => {
      const r = show.getBoundingClientRect();
      show.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
      show.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
    });
    const intro = root.querySelector('.mz-intro');
    if (intro) intro.addEventListener('animationend', (e) => { if (e.animationName === 'mzIntroOut') intro.remove(); });
    startNet();
    setTimeout(() => go(0), introSeen ? 0 : 2600);
  }

  function render(cardHtml) {
    injectCss();
    let el = document.getElementById('cl-screen');
    if (!el) { el = document.createElement('div'); el.id = 'cl-screen'; document.body.appendChild(el); }
    if (!el.classList.contains('mz') || !el.querySelector('#mz-card')) { el.className = 'mz'; build(el); }
    el.style.display = 'block';
    document.title = L10N.tr(BR.ar) + ' — ' + L10N.tr(BR.tag);
    const card = el.querySelector('#mz-card');
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    card.innerHTML = cardHtml;
    card.querySelectorAll('.mz-eye').forEach((b) => b.addEventListener('click', () => {
      const inp = b.parentNode.querySelector('input');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    }));
    showInstall();
    return el;
  }

  function reset(el) { clearTimeout(timer); clearInterval(netTimer); root = null; if (el) el.className = ''; }

  window.MizanAuth = { render, reset, ic, LOGO, BR };
})();
