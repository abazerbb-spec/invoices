/* =====================================================================
   1) شاشة الترحيب التفاعلية: كل إمكانيات البرنامج، واختيار نوع النشاط، وتجربة حية، وخطوات البداية.
      تفتح مرة واحدة لكل حساب، ومن القائمة "دليل الاستخدام"، ومن صفحة الدخول قبل التسجيل.
      لإضافة ميزة أضف سطراً في features (لا تضف إلا ميزة موجودة فعلاً).
   2) الشرح خطوة بخطوة: كل خطوة تفتح الصفحة الحقيقية وتضيء الزر المقصود. لإضافة خطوة أضف سطراً في steps.
   ===================================================================== */
(function () {
  'use strict';
  const T = (ar, en) => I18N.T(ar, en);
  const KEY = 'inv2_guide'; // يُحفظ في السحابة مع بيانات الحساب، فلا يتكرر على جهاز آخر
  const SEEN = 'w3'; // نغيّره عند إضافة إمكانيات كبيرة ليظهر الترحيب مرة واحدة للحسابات القديمة
  let X = null, i = -1, live = false, hub = false;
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
#gw{position:fixed;inset:0;z-index:100000;background:rgba(6,30,24,.7);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}
#gw *{box-sizing:border-box}#gw button{font:inherit;cursor:pointer}
#gw .gw-b{background:#f6f9f8;width:min(1040px,100%);max-height:100%;overflow:auto;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.4);outline:none;color:#1f2d3a}
#gw .gw-hero{position:relative;background:#06352a;color:#fff;padding:30px 28px 26px;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:28px;align-items:center}
#gw .gw-x{position:absolute;top:12px;inset-inline-end:12px;background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:10px;min-height:40px;padding:0 12px;font-size:13px}
#gw h2{font-size:27px;line-height:1.45;margin:0 0 8px;color:#fff;font-weight:800}
#gw .gw-hero p{font-size:15px;line-height:1.9;margin:0;color:#d6ebe4}
#gw .gw-go{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
#gw .gw-p{border:0;border-radius:11px;min-height:44px;padding:0 18px;font-weight:700;font-size:14.5px;background:#f5b942;color:#2b1d00}
#gw .gw-p.s{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.45)}
#gw .gw-try{background:#fff;color:#1f2d3a;border-radius:14px;padding:14px 16px;margin-top:22px}
#gw .gw-try label{display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:700;font-size:13.5px;color:#0b4f3f}
#gw .gw-try input{width:120px;min-height:42px;border:1.5px solid #b9d6cc;border-radius:9px;padding:0 10px;font:inherit;font-size:16px;font-weight:700;text-align:center;direction:ltr;background:#fff;color:#1f2d3a}
#gw .gw-try dl{display:grid;grid-template-columns:1fr auto;gap:5px 12px;margin:10px 0 0;font-size:13px}#gw .gw-try dd{margin:0;font-weight:700;direction:ltr;font-variant-numeric:tabular-nums}
#gw .gw-try dt.h{grid-column:1/-1;font-weight:700;color:#0f6e56;border-top:1px solid #e3ece9;padding-top:7px;margin-top:3px}
#gw .gw-m{padding:22px 28px 26px}
#gw h3{font-size:17px;margin:0 0 10px;color:#0b4f3f;font-weight:800}
#gw .gw-ty,#gw .gw-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px}
#gw .gw-ty button,#gw .gw-tabs button{border:1.5px solid #cfe0da;background:#fff;color:#1f2d3a;border-radius:11px;min-height:44px;padding:0 15px;font-size:14px;font-weight:600}
#gw .gw-ty button[aria-pressed=true]{background:#0f6e56;border-color:#0f6e56;color:#fff}
#gw .gw-tabs{margin-bottom:12px}#gw .gw-tabs button[aria-pressed=true]{border-color:#0f6e56;color:#0f6e56;background:#e1f5ee}
#gw .gw-why{font-size:14px;line-height:1.9;margin:0 0 12px;color:#3d4d5a}
#gw .gw-fs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
#gw .gw-f{background:#fff;border:1px solid #dbe7e3;border-radius:13px}
#gw .gw-f>button{display:flex;align-items:center;gap:11px;width:100%;min-height:58px;padding:10px 14px;background:none;border:0;text-align:start;color:inherit}
#gw .gw-f b{display:block;font-size:14.5px}#gw .gw-f small{display:block;font-size:12.5px;color:#5b6b67;line-height:1.6}
#gw .gw-f .ch{margin-inline-start:auto;color:#0f6e56;font-size:18px;font-weight:700}
#gw .gw-d{padding:0 14px 14px}#gw .gw-d ul{margin:0 0 12px;padding-inline-start:20px;font-size:13.5px;line-height:2}
#gw .gw-d button{background:#0f6e56;color:#fff;border:0;border-radius:9px;min-height:42px;padding:0 16px;font-weight:700;font-size:13.5px}
#gw .gw-st{margin-top:24px;background:#fff;border:1px solid #dbe7e3;border-radius:14px;padding:16px}
#gw .gw-st progress{appearance:none;-webkit-appearance:none;border:0;width:100%;height:8px;border-radius:5px;overflow:hidden;background:#e1ebe7;margin-bottom:8px}#gw progress::-webkit-progress-bar{background:#e1ebe7}#gw progress::-webkit-progress-value{background:#1D9E75}#gw progress::-moz-progress-bar{background:#1D9E75}
#gw .gw-st button{display:flex;width:100%;gap:10px;align-items:center;min-height:44px;background:none;border:0;border-top:1px solid #edf2f0;text-align:start;font-size:14px;color:inherit}#gw .gw-st .ok{color:#5b6b67}#gw .gw-st i{font-style:normal;margin-inline-start:auto;color:#0f6e56;font-weight:700}
#gw .gw-ft{margin:18px 0 0;font-size:13.5px;line-height:1.9;color:#5b6b67;text-align:center}
#gw .gw-b:focus-visible{outline:none}#gw button:focus-visible,#gw input:focus-visible{outline:3px solid #f5b942;outline-offset:2px}
@media(max-width:760px){#gw{padding:0}#gw .gw-b{border-radius:0;height:100%}#gw .gw-hero{grid-template-columns:minmax(0,1fr);padding:58px 16px 20px;gap:16px}#gw .gw-try{margin-top:0}#gw h2{font-size:22px}#gw .gw-m{padding:18px 16px 24px}#gw .gw-fs{grid-template-columns:minmax(0,1fr)}#gw .gw-tabs{flex-wrap:nowrap;overflow-x:auto;margin-inline:-16px;padding:2px 16px 8px}#gw .gw-tabs button{flex:none}}
@media(prefers-reduced-motion:reduce){#gd *{transition:none!important}}
@media print{#gd,#gw{display:none!important}}`;
  document.head.appendChild(css);

  const first = () => ((X.status() || {}).full_name || '').trim().split(' ')[0];

  /* ---------- 1) شاشة الترحيب ---------- */
  // المجموعة: [المفتاح، الأيقونة، الاسم]
  const can = (pg) => !inApp() || (!Menus.hidden(pg) && (X.viewing() || !window.Team || !Team.blocked(pg))); // الموظف يشوف صفحاته فقط، وما أخفاه المستخدم لا يظهر
  const groups = () => [['sell', '🧾', T('البيع والمستندات', 'Sales & documents')], ['cash', '💰', T('فلوسك', 'Your money')], ['acc', '📒', T('المحاسبة', 'Accounting')], ['buy', '🚚', T('الموردين والبنوك', 'Suppliers & banks')], ['stock', '📦', T('المخزون والضريبة', 'Stock & tax')], ['more', '✨', T('أدوات تسهّل شغلك', 'Tools that help')]];
  // الميزة: [المفتاح، المجموعة، الصفحة، الأيقونة، الاسم، السطر المختصر، التفاصيل]
  const features = () => [
    ['invoices', 'sell', 'invoices', '🧾', T('الفواتير', 'Invoices'), T('فاتورة مرتبة تطلع في ثواني', 'A tidy invoice in seconds'), [T('الضريبة والإجمالي بيتحسبوا براهم حسب دولتك', 'Tax and totals are worked out for your country'), T('5 تصاميم بشعارك وتوقيعك وألوانك', '5 designs with your logo, signature and colors'), T('اطبعها، نزّلها PDF، أو أرسلها واتساب', 'Print it, save a PDF or send it on WhatsApp')]],
    ['quotations', 'sell', 'quotations', '📄', T('عروض الأسعار', 'Quotations'), T('العميل وافق؟ حوّل العرض لفاتورة', 'Agreed? Turn the quote into an invoice'), [T('نفس الأصناف والأسعار بدون كتابة من جديد', 'Same items and prices, nothing retyped'), T('صور المنتجات داخل العرض، تشغّلها من الضبط', 'Product pictures inside the quote, switched on in Preferences')]],
    ['receipts', 'sell', 'receipts', '💵', T('إيصالات الاستلام', 'Receipts'), T('كل مبلغ دخل عليك له إيصال', 'A receipt for every amount you collect'), [T('الإيصال يرتبط بالفاتورة وينقص المتبقي منها', 'It links to the invoice and reduces what is left'), T('حدد دخل في الصندوق ولا في أي بنك', 'Choose whether it went to cash or which bank')]],
    ['deliveries', 'sell', 'deliveries', '📦', T('مذكرات التسليم', 'Delivery notes'), T('إثبات إن العميل استلم', 'Proof the customer received it'), [T('مذكرة تسليم بنفس بيانات العميل والأصناف', 'A delivery note with the same customer and items'), T('اطلعها من عرض السعر بضغطة', 'Create it from the quotation in one press')]],
    ['faults', 'sell', 'faults', '📋', T('التقارير اليومية والأعطال', 'Daily and fault reports'), T('وثّق شغل اليوم بالصور', 'Document the day\'s work with photos'), [T('تقرير يومي بالأعمال والعمالة ونسبة الإنجاز وخطة الغد', 'A daily report with work done, manpower, progress and the plan for tomorrow'), T('تقرير أعطال للصيانة، ولكل صورة وصف تحتها', 'Fault reports for maintenance, with a caption under each photo')]],
    ['contracts', 'sell', 'contracts', '📝', T('العقود', 'Contracts'), T('عقد باسم شركتك وقيمته وشروطه', 'A contract with your company, value and terms'), [T('جاهز للطباعة والتوقيع', 'Ready to print and sign'), T('محفوظ مع باقي مستندات العميل', 'Kept with the customer\'s other documents')]],
    ['claims', 'cash', 'claims', '📨', T('المطالبات المالية', 'Payment claims'), T('خطاب رسمي تطالب بيه بدفعتك', 'A formal letter to claim your payment'), [T('اختار عرض السعر، والعميل والمبالغ بتجي براها', 'Choose the quotation and the customer and amounts fill in'), T('جاهز للطباعة والواتساب، وفيه باركود ببيانات المطالبة', 'Ready to print or send on WhatsApp, with a QR of the claim details')]],
    ['collect', 'cash', 'collect', '💰', T('التحصيل والديون', 'Collections'), T('مين عليه كم، ومن متين', 'Who owes you, how much and since when'), [T('ذكّر العميل على الواتساب بضغطة', 'Remind the customer on WhatsApp in one press'), T('الفواتير المتأخرة قدامك أول بأول', 'Overdue invoices are always in view')]],
    ['statement', 'cash', 'statement', '📊', T('كشف حساب العميل', 'Customer statement'), T('كل حركة العميل في ورقة واحدة', 'All the customer\'s activity on one page'), [T('لأي فترة، بالفواتير والإيصالات والرصيد', 'Any period, with invoices, receipts and balance'), T('طباعة أو PDF أو Excel', 'Print, PDF or Excel')]],
    ['profit', 'cash', 'profit', '📉', T('المصروفات وصافي الربح', 'Expenses and net profit'), T('اعرف ربحك الحقيقي كل شهر', 'Know your real profit every month'), [T('المصروفات وتكلفة البضاعة بتتخصم من المبيعات', 'Expenses and cost of goods come off your sales'), T('مصروف بفاتورة ضريبية؟ ضريبته تتخصم من المستحق', 'Expense with a tax invoice? Its tax is deducted from what you owe')]],
    ['coa', 'acc', 'coa', '🌳', T('شجرة الحسابات', 'Chart of accounts'), T('دليل حسابات كامل وجاهز', 'A complete chart, ready to use'), [T('أصول وخصوم ورأس مال وإيرادات ومصروفات', 'Assets, liabilities, capital, revenue and expenses'), T('عدّل وأضف وفرّع زي ما تحب، أو استورده من Excel', 'Edit, add and branch as you like, or import from Excel'), T('أرصدة افتتاحية ومراكز تكلفة للفروع والمشاريع', 'Opening balances, plus cost centers for branches and projects')]],
    ['journal', 'acc', 'journal', '📒', T('القيود اليومية', 'Journal entries'), T('القيود بتتسجل براها', 'Entries are created for you'), [T('كل فاتورة وإيصال ومصروف وشراء له قيد متوازن', 'Every invoice, receipt, expense and purchase gets a balanced entry'), T('قيود يدوية وسندات قبض وصرف وتحويلات', 'Manual entries, receipt and payment vouchers, and transfers'), T('القيد غير المتوازن ما بيتحفظ', 'An unbalanced entry is never saved')]],
    ['finance', 'acc', 'finance', '📑', T('القوائم المالية', 'Financial statements'), T('قوائم جاهزة لمحاسبك أو للبنك', 'Statements ready for your accountant or bank'), [T('قائمة الدخل والميزانية مع مقارنة بالسنة السابقة', 'Income statement and balance sheet, compared with last year'), T('التدفقات النقدية وميزان المراجعة ودفتر الأستاذ', 'Cash flow, trial balance and general ledger'), T('أعمار ديون العملاء والموردين', 'Aging of customer and supplier debts')]],
    ['assets', 'acc', 'assets', '🏗', T('الأصول الثابتة', 'Fixed assets'), T('سيارات وأجهزة وأثاث بإهلاكها', 'Vehicles, equipment and furniture, depreciated'), [T('الإهلاك الشهري بيتسجل تلقائي', 'Monthly depreciation posts automatically'), T('بعت أصل؟ الربح أو الخسارة بتتحسب', 'Sold an asset? The gain or loss is worked out')]],
    ['closing', 'acc', 'closing', '🔒', T('التسوية والإقفال', 'Reconcile and close'), T('أقفل سنتك وأنت مطمئن', 'Close your year with confidence'), [T('طابق حسابك مع كشف البنك', 'Match your books to the bank statement'), T('قيود متكررة زي الإيجار المدفوع مقدماً', 'Recurring entries such as prepaid rent'), T('إقفال السنة وترحيل الربح، مع إمكانية فتحها', 'Close the year and carry profit forward, and reopen if needed')]],
    ['suppliers', 'buy', 'suppliers', '🚚', T('الموردين والمشتريات', 'Suppliers and purchases'), T('عليك كم، ولمين', 'What you owe, and to whom'), [T('فواتير شراء ومرتجعات وسداد وكشف حساب لكل مورد', 'Bills, returns, payments and a statement for each supplier'), T('البضاعة بتدخل المخزون وتكلفتها بتتحدث', 'Goods enter stock and their cost is updated')]],
    ['banks', 'buy', 'banks', '🏦', T('البنوك والصناديق', 'Banks and cash'), T('رصيد كل بنك وصندوق قدامك', 'The balance of every bank and cash box'), [T('أضف أي عدد من الحسابات', 'Add as many accounts as you need'), T('إيداع وسحب وتحويل بين الحسابات', 'Deposit, withdraw and transfer between accounts')]],
    ['inventory', 'stock', 'inventory', '📦', T('المخزون', 'Inventory'), T('الفاتورة بتنقص الكمية براها', 'Invoices reduce the quantity for you'), [T('تنبيه لما الصنف يقرّب ينتهي', 'A warning when an item runs low'), T('سعر تكلفة وسعر بيع، ومخزون منفصل لكل شركة', 'Cost and sale price, with separate stock for each company'), T('جرد وتسجيل العجز أو الزيادة', 'Stock counts with shortages or surpluses recorded')]],
    ['reports', 'stock', 'reports', '📈', T('التقارير والضريبة', 'Reports and tax'), T('ضريبة المبيعات ناقص المشتريات', 'Tax on sales minus tax on purchases'), [T('ملخص لأي شهر أو ربع أو سنة', 'A summary for any month, quarter or year'), T('الأرقام جاهزة للإقرار، والتقديم بتعمله أنت', 'Figures ready for your return; you file it yourself')]],
    ['ai', 'more', 'ai', '🤖', T('المساعد الذكي', 'AI assistant'), T('ارفع جدول وخليه يجهّز المستند', 'Upload a table and get a document'), [T('جداول Excel وCSV تتحول لعرض سعر أو فاتورة تراجعها', 'Excel and CSV tables become a quote or invoice for you to review'), T('الصور وملفات PDF تحتاج مفتاح ذكاء اصطناعي خاص بيك', 'Pictures and PDFs need your own AI key')]],
    ['import', 'more', 'import', '📥', T('استيراد من Excel', 'Import from Excel'), T('ما تبدأ من الصفر', 'No need to start from zero'), [T('عملاء ومنتجات وموردين وأرصدة قديمة ودليل حسابات', 'Customers, products, suppliers, old balances and a chart of accounts'), T('نماذج جاهزة تملاها وترفعها', 'Ready templates to fill in and upload')]],
    ['companies', 'more', 'companies', '🏢', T('أكثر من شركة', 'More than one company'), T('كل شركة بحساباتها ومخزونها', 'Each with its own accounts and stock'), [T('شعار وتصميم وترقيم لكل شركة', 'A logo, design and numbering for each'), T('عدد الشركات حسب اشتراكك', 'The number of companies depends on your plan')]],
    ['team', 'more', 'team', '👥', T('الموظفون والصلاحيات', 'Staff and roles'), T('كل موظف يشوف المسموح ليه بس', 'Each person sees only what you allow'), [T('مدير ومحاسب ومبيعات، ولكل واحد شركاته', 'Manager, accountant and sales, each with their own companies'), T('تشتغلوا في نفس الوقت، وما في زول بيمسح شغل التاني', 'Work at the same time without overwriting each other'), T('سجل بمنو أضاف أو عدّل أو حذف', 'A log of who added, changed or deleted what')]],
    ['prefs', 'more', 'prefs', '🌍', T('أي دولة، عربي وإنجليزي', 'Any country, Arabic and English'), T('عملتك وضريبتك مضبوطة', 'Your currency and tax are set'), [T('كل دول العالم وعملاتها', 'Every country and its currency'), T('البرنامج كله بالعربي أو الإنجليزي', 'The whole program in Arabic or English'), T('يشتغل على الجوال والكمبيوتر بنفس البيانات', 'Phone and computer, with the same data')]],
    ['menus', 'more', 'prefs', '🧩', T('قوائم على قدر شغلك', 'Only the menus you need'), T('أخفِ القوائم الما محتاج ليها', 'Hide the ones you do not use'), [T('من صفحة "الضبط": علّم على البتحتاجه بس', 'From "Settings": tick only what you need'), T('بياناتك بتفضل محفوظة، والقائمة بترجع بضغطة', 'Your data stays saved, and a menu comes back with one tap')]],
    ['backup', 'more', 'backup', '☁️', T('حفظ سحابي ونسخ احتياطي', 'Cloud saving and backup'), T('بياناتك معاك في أي جهاز', 'Your data on any device'), [T('كل تعديل بيتحفظ في السحابة', 'Every change is saved to the cloud'), T('نسخة يومية تلقائية، وتنزيل نسخة في أي وقت', 'An automatic daily copy, and a download any time')]]
  ];
  // نوع النشاط: [المفتاح، الأيقونة، الاسم، لماذا، الميزات الأنسب]
  const types = () => [
    ['trade', '🛒', T('تجارة وبيع بضاعة', 'Trading'), T('أهم حاجة ليك: البضاعة، والموردين، ومين لسه ما دفع. ابدأ بديل.', 'What matters most to you is stock, suppliers and who has not paid. Start here.'), ['invoices', 'inventory', 'suppliers', 'collect', 'profit', 'reports']],
    ['serv', '🛠️', T('خدمات وصيانة', 'Services'), T('عرض سعر سريع، وفاتورة، وتحصيل. وتعرف ربحك بعد المصروفات.', 'A quick quote, an invoice and collection, then your profit after expenses.'), ['quotations', 'invoices', 'deliveries', 'collect', 'profit', 'statement']],
    ['build', '🏗️', T('مقاولات ومشاريع', 'Contracting'), T('اعمل مركز تكلفة لكل مشروع، وشوف كل مشروع كسب كم.', 'Create a cost center for each project and see what each one earned.'), ['claims', 'quotations', 'contracts', 'coa', 'suppliers', 'finance']],
    ['big', '🏢', T('شركة كبيرة', 'Large company'), T('دورة محاسبية كاملة: من شجرة الحسابات لحدي إقفال السنة.', 'A full accounting cycle, from the chart of accounts to closing the year.'), ['coa', 'journal', 'banks', 'team', 'finance', 'closing']]
  ];
  let W = { ty: '', tab: 'sell', open: '', amt: '1000' };
  const inApp = () => !!X.status(), arr = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  // خطوات البداية من بيانات الحساب نفسها: [الصفحة، الاسم، تمت؟]
  const todo = () => [['companies', T('أضف بيانات شركتك', 'Add your company'), arr('inv2_co').length], ['customers', T('أضف أول عميل', 'Add your first customer'), arr('inv2_cu').length], ['invoices', T('اعمل أول فاتورة', 'Create your first invoice'), arr('inv2_doc').some((d) => d.type === 'invoice')], ['coa', T('سجّل أرصدتك الافتتاحية (بنك، رأس مال، أصول)', 'Enter opening balances (bank, capital, assets)'), arr('inv2_glset').some((x) => x.open && Object.keys(x.open.v || {}).length)]];
  function sample() {
    const n = Math.min(Math.max(+W.amt || 0, 0), 1e9), rate = window.VATR === undefined ? .15 : window.VATR, v = Math.round(n * rate * 100) / 100, f = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), li = (a, b) => '<dt>' + a + '</dt><dd>' + f(b) + '</dd>';
    return (v ? li(T('الضريبة ', 'Tax ') + Math.round(rate * 1e4) / 100 + '%', v) : '') + li(T('إجمالي الفاتورة', 'Invoice total'), n + v) + '<dt class="h">' + T('والقيد اتسجل براهو:', 'And the entry is created for you:') + '</dt>' + li(T('مدين: العملاء', 'Debit: customers'), n + v) + li(T('دائن: المبيعات', 'Credit: sales'), n) + (v ? li(T('دائن: ضريبة المبيعات', 'Credit: sales tax'), v) : '');
  }
  function drawHub(focus) {
    let g = document.getElementById('gw'); const E = X.esc, app = inApp(), demo = X.viewing(), nm = app && !demo ? first() : '', y = types().find((t) => t[0] === W.ty), F = features().filter((f) => can(f[2])), top = g ? g.firstChild.scrollTop : 0;
    if (!g) { g = document.createElement('div'); g.id = 'gw'; g.setAttribute('translate', 'no'); document.body.appendChild(g); }
    const list = W.tab === 'me' && y ? y[4].map((k) => F.find((f) => f[0] === k)).filter(Boolean) : F.filter((f) => f[1] === W.tab), td = app && !demo ? todo().filter((t) => can(t[0])) : [], ok = td.filter((t) => t[2]).length, fresh = app && !demo && ok < 3;
    const tab = (k, t) => '<button data-f="tab-' + k + '" aria-pressed="' + (W.tab === k) + '" onclick="Guide.set(\'tab\',\'' + k + '\')">' + t + '</button>';
    g.innerHTML = '<div class="gw-b" role="dialog" aria-modal="true" aria-labelledby="gw-t" tabindex="-1"><div class="gw-hero"><button class="gw-x" data-f="x" onclick="Guide.close()">✕ ' + T('إغلاق', 'Close') + '</button><div><h2 id="gw-t">' + (nm ? T('أهلاً ', 'Welcome, ') + E(nm) + T('، نوّرت ميزان 👋', ' 👋') : T('أهلاً بيك في ميزان 👋', 'Welcome to Mizan 👋')) + '</h2><p>' + T('من أول عرض سعر لحدي إقفال السنة المالية: مبيعاتك وتحصيلك ومخزونك وحساباتك في مكان واحد. اكتب الفاتورة مرة، والباقي على البرنامج.', 'From your first quote to closing the financial year: sales, collections, stock and accounts in one place. Write the invoice once and the program does the rest.') + '</p><div class="gw-go">' +
      (app ? '<button class="gw-p" data-f="tour" onclick="Guide.tour()">▶ ' + T('اشرح لي خطوة بخطوة', 'Show me step by step') + '</button>' + (fresh ? '' : '<button class="gw-p s" data-f="inv" onclick="Guide.tryIt(\'invoices\')">' + T('افتح الفواتير', 'Open invoices') + '</button>') : '<button class="gw-p" data-f="demo" onclick="Guide.tryIt(\'dashboard\')">▶ ' + T('جرّبه الآن بدون تسجيل', 'Try it now, no sign-up') + '</button><button class="gw-p s" data-f="su" onclick="Guide.close();Cloud.auth(\'signup\')">' + T('أنشئ حسابك', 'Create an account') + '</button>') + '</div></div>' +
      '<div class="gw-try"><label for="gw-a">' + T('جرّب: اكتب مبلغ بيع', 'Try it: type a sale amount') + '<input id="gw-a" data-f="amt" type="number" inputmode="decimal" min="0" value="' + E(W.amt) + '" oninput="Guide.amt(this.value)"></label><dl id="gw-s" aria-live="polite">' + sample() + '</dl></div></div>' +
      '<div class="gw-m"><h3>' + T('شغلك في شنو؟', 'What kind of business do you run?') + '</h3><div class="gw-ty">' + types().map((t) => '<button data-f="ty-' + t[0] + '" aria-pressed="' + (W.ty === t[0]) + '" onclick="Guide.set(\'ty\',\'' + t[0] + '\')">' + t[1] + ' ' + t[2] + '</button>').join('') + '</div>' +
      '<h3>' + T('كل إمكانيات البرنامج', 'Everything the program can do') + '</h3><div class="gw-tabs">' + (y ? tab('me', '⭐ ' + T('الأنسب ليك', 'Best for you')) : '') + groups().filter((x) => F.some((f) => f[1] === x[0])).map((x) => tab(x[0], x[1] + ' ' + x[2])).join('') + '</div>' + (W.tab === 'me' && y ? '<p class="gw-why">' + y[3] + '</p>' : '') +
      '<div class="gw-fs">' + list.map((f) => { const o = W.open === f[0]; return '<div class="gw-f"><button data-f="f-' + f[0] + '" aria-expanded="' + o + '" onclick="Guide.set(\'open\',\'' + f[0] + '\')"><span aria-hidden="true" style="font-size:21px">' + f[3] + '</span><span><b>' + f[4] + '</b><small>' + f[5] + '</small></span><span class="ch" aria-hidden="true">' + (o ? '−' : '+') + '</span></button>' + (o ? '<div class="gw-d"><ul>' + f[6].map((d) => '<li>' + d + '</li>').join('') + '</ul><button data-f="go-' + f[0] + '" onclick="Guide.tryIt(\'' + f[2] + '\')">' + (app ? T('افتح الصفحة', 'Open the page') : T('جرّبها ببيانات تجريبية', 'Try it with sample data')) + '</button></div>' : '') + '</div>'; }).join('') + '</div>' +
      (td.length && ok < td.length ? '<div class="gw-st"><h3>' + T('خطوات البداية: تم ', 'Getting started: ') + ok + T(' من ', ' of ') + td.length + T('', ' done') + '</h3><progress max="' + td.length + '" value="' + ok + '" aria-label="' + T('التقدم', 'Progress') + '"></progress>' + td.map((t) => '<button data-f="td-' + t[0] + '" class="' + (t[2] ? 'ok' : '') + '" onclick="Guide.tryIt(\'' + t[0] + '\')"><span>' + (t[2] ? '✅' : '⬜') + '</span>' + t[1] + (t[2] ? '' : '<i>' + T('ابدأ', 'Start') + '</i>') + '</button>').join('') + '</div>' : '') +
      '<p class="gw-ft">' + (app ? T('الشاشة دي بتلقاها في أي وقت في القائمة: "دليل الاستخدام". ولأي سؤال أرسل "ألو" على الواتساب.', 'You can reopen this any time from the menu: "User guide". For any question, send "Hello" on WhatsApp.') : T('عندك سؤال قبل ما تبدأ؟ أرسل "ألو" على الواتساب.', 'A question before you start? Send "Hello" on WhatsApp.')) + '</p></div></div>';
    const b = g.firstChild; b.scrollTop = top; const el = (focus && g.querySelector('[data-f="' + focus + '"]')) || b; el.focus({ preventScroll: true });
    // على الجوال: التبويب المختار يبقى ظاهراً داخل الشريط
    const ts = g.querySelector('.gw-tabs'), on = ts.querySelector('[aria-pressed=true]'); if (on) { const a = on.getBoundingClientRect(), c = ts.getBoundingClientRect(); ts.scrollLeft += a.left + a.width / 2 - c.left - c.width / 2; }
  }
  function show() {
    const sb = document.getElementById('sidebar'), ov = document.getElementById('sb-overlay'); if (sb) sb.classList.remove('open'); if (ov) ov.classList.remove('open');
    hub = true; drawHub(); if (inApp() && !X.viewing()) localStorage.setItem(KEY, SEEN);
  }
  function hideHub() { const g = document.getElementById('gw'); if (g) g.remove(); hub = false; }
  // يفتح الصفحة، وقبل تسجيل الدخول يبدأ التجربة أولاً ثم يفتحها
  function tryIt(pg) {
    hideHub(); const out = !inApp(); if (out) window.Cloud.demo(); let n = 0;
    (function wait() { if (typeof window.nav === 'function' && document.getElementById('page-' + pg)) { window.nav(pg); window.scrollTo(0, 0); } else if (out && inApp() && n++ < 50) setTimeout(wait, 100); })();
  }
  function set(k, v) {
    if (k === 'open') { W.open = W.open === v ? '' : v; return drawHub('f-' + v); }
    W[k] = v; W.open = ''; if (k === 'ty') W.tab = 'me'; drawHub(k + '-' + v);
  }

  /* ---------- 2) الشرح خطوة بخطوة ---------- */
  function steps() {
    return [
      { pg: 'companies', at: '#page-companies .btn.primary', h: T('ابدأ ببيانات شركتك', 'Start with your company'), p: T('اضغط "إضافة شركة"، اكتب الاسم والرقم الضريبي، وارفع الشعار، واختر تصميم الفاتورة. البيانات دي بتظهر في كل مستند.', 'Press "Add company", enter the name and tax number, upload your logo and choose an invoice design. These details appear on every document.') },
      { pg: 'customers', at: '#page-customers .btn.primary', h: T('أضف عملاءك', 'Add your customers'), p: T('سجّل العميل مرة واحدة، وبعدها تختاره من القائمة. وعندك ملف Excel؟ استورد الكل من صفحة "استيراد من Excel".', 'Save a customer once, then pick them from the list. Have an Excel file? Bring everyone in from the "Import from Excel" page.') },
      { pg: 'invoices', at: '#page-invoices .btn.primary', h: T('اعمل أول فاتورة', 'Create your first invoice'), p: T('اختر الشركة والعميل، وأضف الأصناف. الإجمالي والضريبة بيتحسبوا براهم. بعد الحفظ اطبعها أو نزّلها PDF أو أرسلها.', 'Choose the company and customer, then add items. Totals and tax are calculated for you. After saving, print it, download a PDF or send it.') },
      { pg: 'quotations', at: '#page-quotations .btn.primary', h: T('عروض الأسعار', 'Quotations'), p: T('جهّز عرض السعر بنفس الطريقة. ولما العميل يوافق، حوّله لفاتورة بدون ما تكتبه من جديد.', 'Prepare a quotation the same way. When the customer agrees, turn it into an invoice without typing it again.') },
      { pg: 'collect', at: '#page-collect .page-header', h: T('تابع فلوسك عند العملاء', 'Follow up on what you are owed'), p: T('هنا تشوف مين عليه كم ومن متى، وترسل له تذكير بالواتساب.', 'See who owes you, how much and since when, and send them a WhatsApp reminder.') },
      { pg: 'profit', at: '#page-profit .page-header', h: T('المصروفات والأرباح', 'Expenses and profit'), p: T('سجّل مصروفاتك، والبرنامج يوريك صافي ربحك كل شهر.', 'Record your expenses and the program shows your net profit each month.') },
      { pg: 'coa', at: '#page-coa .page-header', h: T('المحاسبة الكاملة', 'Full accounting'), p: T('دليل حسابات جاهز، وقيود يومية تتسجل براها من الفواتير والمصروفات. سجّل فيه أرصدتك الافتتاحية من البنك ورأس المال والأصول.', 'A ready chart of accounts, with journal entries created for you from invoices and expenses. Enter your opening bank, capital and asset balances here.') },
      { pg: 'suppliers', at: '#page-suppliers .page-header', h: T('الموردين والمشتريات', 'Suppliers and purchases'), p: T('سجّل فاتورة الشراء، فتدخل البضاعة المخزون ويظهر المبلغ عليك للمورد.', 'Record a purchase bill: the goods enter stock and the amount shows as owed to the supplier.') },
      { pg: 'finance', at: '#page-finance .page-header', h: T('القوائم المالية', 'Financial statements'), p: T('قائمة الدخل والميزانية والتدفقات النقدية وأعمار الديون، جاهزة للطباعة وExcel.', 'Income statement, balance sheet, cash flow and aging, ready to print or export to Excel.') },
      { pg: 'inventory', at: '#page-inventory .btn.primary', h: T('المخزون', 'Inventory'), p: T('أضف أصنافك بالكمية وسعر التكلفة. كل فاتورة بنفس اسم الصنف تنقص من المخزون.', 'Add your items with quantity and cost price. Each invoice using the same item name reduces the stock.') },
      { pg: 'reports', at: '#page-reports .page-header', h: T('التقارير والضريبة', 'Reports and tax'), p: T('ملخص المبيعات والضريبة لأي فترة، جاهز للطباعة.', 'A sales and tax summary for any period, ready to print.') },
      { hero: 1, h: T('جاهز تبدأ 🎉', 'You are ready 🎉'), p: !can('companies') ? T('كل شغلك بيتحفظ تلقائياً، وزملاءك بيشوفوه أول بأول.', 'Your work is saved automatically and your teammates see it as it happens.') : T('لو لسه ما أضفت شركتك، ابدأ بيها، وبعدها اعمل أول فاتورة. كل شغلك بيتحفظ تلقائياً.', 'If you have not added your company yet, start there, then create your first invoice. Your work is saved automatically.'),
        more: T('تقدر تفتح الشرح وكل الإمكانيات في أي وقت من القائمة: "دليل الاستخدام".', 'You can open this guide and the full feature list any time from the menu: "User guide".') }
    ].filter((s) => !s.pg || can(s.pg));
  }
  const el = () => document.getElementById('gd');
  function draw() {
    const S = steps(), s = S[i], last = i === S.length - 1;
    let g = el();
    if (!g) { g = document.createElement('div'); g.id = 'gd'; g.setAttribute('translate', 'no'); g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); document.body.appendChild(g); }
    if (s.pg) { try { window.nav(s.pg); } catch (e) { console.warn('guide', e); } window.scrollTo(0, 0); }
    g.innerHTML = '<div class="gd-dim"></div><div class="gd-ring" hidden></div><div class="gd-card" tabindex="-1" aria-labelledby="gd-t">' +
      '<div class="gd-h"><span class="gd-n">' + (last ? '' : T('خطوة ' + (i + 1) + ' من ' + (S.length - 1), 'Step ' + (i + 1) + ' of ' + (S.length - 1))) + '</span><button class="gd-x" onclick="Guide.close()">✕ ' + T('إغلاق', 'Close') + '</button></div>' +
      (s.hero ? '<div class="gd-hero"><h3 id="gd-t">' + X.esc(s.h) + '</h3><p>' + X.esc(s.p) + '</p></div><p style="text-align:center">' + X.esc(s.more) + '</p>' : '<h3 id="gd-t">' + X.esc(s.h) + '</h3><p>' + X.esc(s.p) + '</p>') +
      '<div class="gd-bar"><b style="width:' + Math.round(i / (S.length - 1) * 100) + '%"></b></div>' +
      '<div class="gd-f">' + '<button class="cl-btn cl-sec" onclick="Guide.go(-1)">' + T('السابق', 'Previous') + '</button>' +
      '<button class="cl-btn" id="gd-next" onclick="Guide.go(1)">' + (last ? (can('companies') ? T('افتح الشركات', 'Open companies') : T('ابدأ الشغل', 'Start working')) : T('التالي', 'Next')) + '</button></div></div>';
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
  function tour() { hideHub(); i = 0; live = true; draw(); }
  function close(page) {
    if (hub) return hideHub();
    const g = el(); if (g) g.remove();
    if (!live) return;
    live = false;
    window.nav(page || 'dashboard');
  }
  function go(d) { const n = i + d; if (n >= steps().length) return close(can('companies') ? 'companies' : 'invoices'); if (n < 0) { const g = el(); if (g) g.remove(); live = false; return show(); } i = n; draw(); }
  // يفتح مرة واحدة لكل حساب، جديداً كان أو قديماً. يرجع true إذا فُتح (فلا تظهر معه نافذة العرض)
  function auto() {
    if (localStorage.getItem(KEY) === SEEN) return false;
    hub = true; setTimeout(show, 500);
    return true;
  }
  document.addEventListener('keydown', (e) => {
    if (hub) {
      const g = document.getElementById('gw'); if (!g) return;
      if (e.key === 'Escape') return hideHub();
      if (e.key !== 'Tab') return;
      const b = [...g.querySelectorAll('button,input')], k = b.indexOf(document.activeElement);
      if (e.shiftKey ? k <= 0 : k === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); }
      return;
    }
    if (!live) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go((e.key === 'ArrowLeft') === (document.documentElement.dir === 'rtl') ? 1 : -1);
    else if (e.key === 'Tab') { // التنقل يبقى داخل النافذة
      const b = [...el().querySelectorAll('button')], k = b.indexOf(document.activeElement);
      e.preventDefault(); b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  });
  addEventListener('resize', () => live && place());
  I18N.onChange(() => { if (live) setTimeout(draw, 0); else if (document.getElementById('gw')) setTimeout(drawHub, 0); });
  window.Guide = { init: (ctx) => { X = ctx; }, kind: (t) => { W.ty = t; W.tab = 'me'; }, open: show, tour, tryIt, set, amt: (v) => { W.amt = v; document.getElementById('gw-s').innerHTML = sample(); }, close: () => close(), go, auto, get on() { return live || hub; } };
})();
