/* =====================================================================
   المطالبات المالية (v47): خطاب مطالبة مختصر مرتبط بعرض سعر، مع رمز QR فيه بيانات المطالبة
   المطالبة مستند عادي في inv2_doc بنوع claim، ولا تدخل في الحسابات ولا الضريبة ولا كشف الحساب.
   claim: { kind, qid, qnum, qdate, tax, total, paid, due, work, body, signer, bank }  و grand = due
   ===================================================================== */
(function () {
  'use strict';
  /* global documents, companies, customers, custom, DOC_TYPES, TPL_PALETTES, qrcode, viewDocId:writable,
     buildDocHTML:writable, editDoc:writable, renderPipe:writable, renderList:writable, delDoc:writable, nav:writable */
  const T = (a, e) => I18N.T(a, e), $ = (id) => document.getElementById(id), E = (s) => esc(s), N = (v) => '<bdi dir="ltr">' + fmtNum(v) + '</bdi>';
  const by = (id) => documents.find((x) => x.id === id), num = (id) => parseFloat($(id).value) || 0, r2 = (x) => { const k = Math.pow(10, DEC); return Math.round((x + Number.EPSILON) * k) / k; };
  const dmy = (d) => String(d || '').split('-').reverse().join('/'), pct = (a, b) => (b ? Math.round((a / b) * 10000) / 100 : 0);
  // نوع المطالبة: [عنوان الخطاب، اسم الدفعة، صفتها في الجدول] بالعربي ثم الإنجليزي
  const KIND = {
    final: ['مطالبة مالية ختامية', 'الدفعة الختامية', 'Final Payment Claim', 'final payment'],
    progress: ['مطالبة مالية', 'الدفعة المرحلية', 'Payment Claim', 'progress payment'],
    advance: ['مطالبة مالية', 'الدفعة المقدمة', 'Payment Claim', 'advance payment']
  };
  const kindOf = (c) => KIND[c.kind] || KIND.final;
  let F = null, q0 = '';

  /* ---------- نص الخطاب ---------- */
  function autoBody(c, en) {
    const ref = en ? 'quotation no. ' + c.qnum + (c.qdate ? ' dated ' + dmy(c.qdate) : '') : 'عرض السعر رقم ' + c.qnum + (c.qdate ? ' بتاريخ ' + dmy(c.qdate) : '');
    if (en) return { final: 'We confirm that all works agreed under ' + ref + ' have been completed. We kindly request release of the final payment as detailed below:', progress: 'With reference to the works being carried out under ' + ref + ', we kindly request release of the progress payment due as detailed below:', advance: 'With reference to ' + ref + ', we kindly request release of the advance payment so that work can begin, as detailed below:' }[c.kind];
    return { final: 'نفيدكم بإتمام جميع الأعمال المتفق عليها بموجب ' + ref + '، ونأمل منكم التكرم باعتماد وصرف الدفعة الختامية المستحقة حسب البيان التالي:', progress: 'إشارةً إلى الأعمال الجاري تنفيذها بموجب ' + ref + '، نأمل منكم التكرم باعتماد وصرف الدفعة المرحلية المستحقة حسب البيان التالي:', advance: 'إشارةً إلى ' + ref + '، نأمل منكم التكرم باعتماد وصرف الدفعة المقدمة للبدء في تنفيذ الأعمال، حسب البيان التالي:' }[c.kind];
  }
  function curName(en) { try { return new Intl.DisplayNames([en ? 'en' : 'ar'], { type: 'currency' }).of(CUR_EN); } catch (e) { return en ? CUR_EN : CUR; } }
  function qrText(d, en) {
    const c = d.claim, s = (x) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 70), k = kindOf(c);
    return (en ? [k[2] + ' ' + d.num, 'From: ' + s(d.coNameEn || d.coName), 'To: ' + s(d.custName), 'Quotation: ' + c.qnum, 'Amount due: ' + fmtNum(c.due) + ' ' + CUR_EN, 'Date: ' + dmy(d.date)]
      : [k[0] + ' ' + d.num, 'من: ' + s(d.coName), 'إلى: ' + s(d.custName), 'عرض السعر: ' + c.qnum, 'المبلغ المستحق: ' + fmtNum(c.due) + ' ' + CUR, 'التاريخ: ' + dmy(d.date)]).join('\n');
  }
  // صورة جاهزة داخل الخطاب، فتظهر في العرض والطباعة والـ PDF بنفس الشكل
  function qrImg(d, en) {
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(qrText(d, en), 'Byte'); q.make();
      const n = q.getModuleCount(), z = 8, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n * z; x.fillStyle = '#fff'; x.fillRect(0, 0, n * z, n * z); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) x.fillRect(i * z, r * z, z, z);
      return '<img alt="QR" src="' + c.toDataURL('image/png') + '" style="width:126px;height:126px;display:block">';
    } catch (e) { console.error(e); return ''; }
  }

  function html(d, L) {
    const en = L === 'en', c = d.claim, k = kindOf(c), cu = custom[d.coName] || {}, h = cu.hide || {}, p = TPL_PALETTES.find((x) => x.id === (d.palette || 1)) || TPL_PALETTES[0];
    const C1 = cu.c1 || p.c1, C2 = cu.c1 ? cu.c2 || cu.c1 : p.c2, cur = en ? CUR_EN : CUR, rest = r2(c.total - c.paid - c.due), t = (a, e) => (en ? e : a), nm = t(d.coName, d.coNameEn || d.coName);
    const part = t(k[1], k[3][0].toUpperCase() + k[3].slice(1)), P = (v) => ' <bdi dir="ltr">(' + pct(v, c.total) + '%)</bdi>', qr = qrImg(d, en);
    const row = (a, v, b) => '<tr' + (b ? ' style="font-weight:800;color:' + C1 + '"' : '') + '><td style="padding:10px 14px;border:1px solid #d9dee5">' + a + '</td><td style="padding:10px 14px;border:1px solid #d9dee5;text-align:center;white-space:nowrap">' + N(v) + ' ' + E(cur) + '</td></tr>';
    const meta = (a, v) => '<div><span style="color:#6b7280">' + a + ':</span> <b><bdi>' + E(v) + '</bdi></b></div>';
    const reg = [!h.cr && d.coCr && t('السجل التجاري: ', 'CR: ') + E(d.coCr), d.coVat && t('الرقم الضريبي: ', 'VAT No.: ') + E(d.coVat)].filter(Boolean).join(' &nbsp;|&nbsp; ');
    const foot = [!h.addr && d.coAddr, !h.phone && d.coPhone && '<bdi dir="ltr">' + E(d.coPhone) + '</bdi>', !h.email && d.coEmail && '<bdi dir="ltr">' + E(d.coEmail) + '</bdi>'].filter(Boolean).map((x, i) => (i === 0 && x === d.coAddr ? E(x) : x)).join(' &nbsp;•&nbsp; ');
    return '<div data-full="1" style="background:#fff;overflow-x:auto;overflow-y:hidden"><div dir="' + t('rtl', 'ltr') + '" style="width:794px;min-height:1078px;margin:0 auto;box-sizing:border-box;padding:44px 56px 26px;background:#fff;color:#1f2937;font:15px/1.9 \'Segoe UI\',Tahoma,Arial,sans-serif;display:flex;flex-direction:column">' +
      '<div style="display:flex;align-items:center;gap:18px;padding-bottom:16px;border-bottom:3px solid ' + C1 + '">' + (d.coLogoData ? '<img src="' + d.coLogoData + '" alt="" style="width:92px;height:76px;object-fit:contain;flex:none">' : '') +
      '<div style="flex:1;min-width:0"><div style="font-size:21px;line-height:1.5;font-weight:800;color:' + C1 + '">' + E(nm) + '</div>' + (!en && d.coNameEn ? '<div dir="ltr" style="text-align:right;font-size:12.5px;line-height:1.6;color:#6b7280">' + E(d.coNameEn) + '</div>' : '') + (reg ? '<div style="font-size:12px;color:#6b7280">' + reg + '</div>' : '') + '</div>' +
      '<div style="flex:none;font-size:13px;line-height:1.95">' + meta(t('الرقم', 'No.'), d.num) + meta(t('التاريخ', 'Date'), dmy(d.date)) + meta(t('المرجع', 'Ref.'), c.qnum) + '</div></div>' +
      '<div style="text-align:center;margin:30px 0 26px"><span style="display:inline-block;font-size:23px;line-height:1.6;font-weight:800;color:' + C1 + ';border-bottom:2px solid ' + C2 + ';padding:0 18px 4px">' + t(k[0], k[2]) + '</span></div>' +
      '<div style="font-size:16.5px;font-weight:700">' + t('السادة / ' + E(d.custName) + ' <span style="margin-inline-start:14px">المحترمين</span>', 'To: ' + E(d.custName)) + '</div><div>' + t('السلام عليكم ورحمة الله وبركاته،،', 'Dear Sir / Madam,') + '</div>' +
      '<div style="margin:16px 0;padding:9px 16px;background:#f6f7f9;border-inline-start:4px solid ' + C2 + '"><b style="color:' + C1 + '">' + t('الموضوع:', 'Subject:') + '</b> <b>' + t('المطالبة بصرف ' + k[1], 'Request for ' + k[3]) + (c.work ? t(' عن ', ' for ') + E(c.work) : '') + '</b></div>' +
      '<div style="text-align:justify;white-space:pre-line;overflow-wrap:anywhere">' + E(c.body || autoBody(c, en)) + '</div>' +
      '<table style="width:100%;border-collapse:collapse;margin:18px 0 0;font-size:14.5px;line-height:1.7"><thead><tr style="background:' + C1 + ';color:#fff"><th style="padding:9px 14px;text-align:start;border:1px solid ' + C1 + '">' + t('البيان', 'Description') + '</th><th style="padding:9px 14px;width:220px;border:1px solid ' + C1 + '">' + t('المبلغ', 'Amount') + '</th></tr></thead><tbody>' +
      row(t('إجمالي قيمة الأعمال' + (c.tax ? ' شامل الضريبة' : ''), 'Total value of works' + (c.tax ? ' (VAT included)' : '')), c.total) + (c.paid > 0 ? row(t('الدفعات السابقة المستلمة', 'Previous payments received') + P(c.paid), c.paid) : '') + row(part + t(' المستحقة', ' due') + P(c.due), c.due, 1) + (rest > 0 ? row(t('المتبقي بعد هذه الدفعة', 'Balance after this payment'), rest) : '') + '</tbody></table>' +
      '<div style="margin-top:16px;padding:11px 18px;border:2px solid ' + C1 + ';display:flex;justify-content:space-between;align-items:center;gap:14px;font-weight:800"><span>' + t('المبلغ المطلوب صرفه', 'Amount requested') + '</span><span style="font-size:19px;color:' + C1 + '">' + N(c.due) + ' ' + E(curName(en)) + t(' <span style="font-size:14px">فقط لا غير</span>', '') + '</span></div>' +
      (c.bank ? '<div style="margin-top:14px;font-size:14px;white-space:pre-line;overflow-wrap:anywhere"><b>' + t('بيانات التحويل:', 'Bank details:') + '</b> <bdi>' + E(c.bank) + '</bdi></div>' : '') +
      '<div style="margin-top:18px">' + t('شاكرين لكم حسن تعاونكم، وتفضلوا بقبول فائق الاحترام والتقدير.', 'Thank you for your cooperation. Yours sincerely,') + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-top:26px"><div style="min-width:300px;max-width:440px"><div style="font-weight:800;color:' + C1 + '">' + E(nm) + '</div>' + (c.signer ? '<div>' + t('الاسم: ', 'Name: ') + '<b>' + E(c.signer) + '</b></div>' : '') + '<div style="display:flex;align-items:flex-end;gap:8px;min-height:74px"><span>' + t('التوقيع والختم:', 'Signature & stamp:') + '</span>' + (d.coSigData ? '<img src="' + d.coSigData + '" alt="" style="max-width:190px;max-height:96px;object-fit:contain">' : '<span style="flex:1;border-bottom:1px dotted #6b7280;margin-bottom:8px"></span>') + '</div></div>' +
      (qr ? '<div style="flex:none;text-align:center"><div style="display:inline-block;padding:9px;border:1px solid #d9dee5;background:#fff">' + qr + '</div><div style="font-size:10.5px;line-height:1.7;color:#6b7280">' + t('امسح الرمز لعرض بيانات المطالبة', 'Scan to view the claim details') + '</div></div>' : '') + '</div>' +
      '<div style="margin-top:auto;padding-top:22px"><div style="border-top:1px solid #d9dee5;padding-top:8px;text-align:center;font-size:11.5px;line-height:1.8;color:#6b7280">' + (foot ? '<div>' + foot + '</div>' : '') + '<div>' + t('هذا الخطاب مطالبة مالية وليس فاتورة ضريبية', 'This letter is a payment claim, not a tax invoice') + '</div></div></div></div></div>';
  }

  /* ---------- القائمة ---------- */
  function render() {
    const o = $('cm-out'); if (!o) return;
    const L = documents.filter((d) => d.type === 'claim' && (!q0 || [d.num, d.custName, d.claim.qnum, d.claim.work].join(' ').toLowerCase().includes(q0.toLowerCase())));
    o.innerHTML = L.length ? '<div class="tbl-wrap"><table class="lst"><thead><tr>' + ['#', T('رقم المطالبة', 'Claim no.'), T('العميل', 'Customer'), T('عرض السعر', 'Quotation'), T('الدفعة', 'Payment'), T('التاريخ', 'Date'), T('المبلغ المطلوب', 'Amount due'), T('الشركة', 'Company'), T('إجراءات', 'Actions')].map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
      L.map((d, i) => '<tr><td style="color:var(--text3)">' + (i + 1) + '</td><td><strong>' + E(d.num) + '</strong></td><td>' + E(d.custName) + '</td><td>' + E(d.claim.qnum) + '</td><td>' + T(kindOf(d.claim)[1], kindOf(d.claim)[3]) + '</td><td>' + E(d.date) + '</td><td style="font-weight:700;color:var(--green-dark)">' + fmt(d.grand) + '</td><td style="font-size:12px;color:var(--text2)">' + E(d.coName) + '</td><td style="white-space:nowrap"><button class="btn sm" title="' + T('عرض', 'View') + '" onclick="viewDoc(' + d.id + ')">👁</button> <button class="btn sm" title="' + T('تعديل', 'Edit') + '" onclick="Claims.form(' + d.id + ')">✏️</button> <button class="btn sm danger" title="' + T('حذف', 'Delete') + '" onclick="delDoc(' + d.id + ')">🗑</button></td></tr>').join('') + '</tbody></table></div>'
      : '<div class="empty-state"><div class="ico">📨</div><p>' + (q0 ? T('لا توجد نتائج', 'No results') : T('لا توجد مطالبات. اضغط «مطالبة جديدة» واختر عرض السعر.', 'No claims yet. Press “New claim” and choose a quotation.')) + '</p></div>';
  }

  /* ---------- النموذج ---------- */
  const quotes = () => documents.filter((d) => d.type === 'quotation' && !d.draft && d.grand > 0);
  // المستلم من العميل عن هذا العرض: الإيصالات المرتبطة به أو بأي فاتورة خرجت منه
  function received(q) {
    const same = documents.filter((d) => !d.draft && d.coName === q.coName), S = new Set([q.num]); let n;
    do { n = S.size; same.forEach((d) => { if ((d.type === 'delivery' || d.type === 'invoice') && d.from && S.has(d.from)) S.add(d.num); }); } while (S.size > n);
    return Math.min(q.grand, r2(same.filter((d) => d.type === 'receipt' && d.custName === q.custName && S.has(String(d.refInv || '').trim())).reduce((a, d) => a + (+d.grand || 0), 0)));
  }
  const workOf = (q) => { const s = (q.items || []).map((x) => String(x.name || x.desc || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('، '); return s.length > 120 ? s.slice(0, 120).replace(/\s+\S*$/, '') + '…' : s; };
  function lastOf(co) { const l = documents.find((d) => d.type === 'claim' && d.coName === co); return l ? l.claim : null; }
  function bankOf(co) { const l = lastOf(co); if (l) return l.bank || ''; try { const a = Ledger.ix(co).leaf.find((x) => x.iban); return a ? a.name + ' - ' + a.iban : ''; } catch (e) { return ''; } }

  function form(id, qid) {
    const d = id ? by(id) : null; if (id && !d) return;
    if (!d && !quotes().length) { alert(T('اعمل عرض سعر أولاً، وبعدها اربط المطالبة بيه.', 'Create a quotation first, then link the claim to it.')); return; }
    F = { id: id || null, c: d ? { ...d.claim } : { kind: 'final', body: '' } };
    let m = $('cm-modal'); if (!m) { m = document.createElement('div'); m.className = 'overlay'; m.id = 'cm-modal'; m.setAttribute('translate', 'no'); document.body.appendChild(m); }
    const fg = (l, x, w) => '<div class="fg"' + (w ? ' style="margin-bottom:11px"' : '') + '><label>' + l + '</label>' + x + '</div>', two = (x) => '<div class="form-grid two" style="margin-bottom:11px">' + x + '</div>';
    const amt = (a, p, f) => '<div style="display:flex;gap:6px;align-items:center"><input type="number" min="0" step="any" id="' + a + '" oninput="Claims.calc(\'' + f + '\')"><input type="number" min="0" max="100" step="any" id="' + p + '" style="width:84px;flex:none" oninput="Claims.calc(\'' + f + 'P\')"><b>%</b></div>';
    m.innerHTML = '<div class="modal"><div class="modal-head"><h2>📨 ' + (d ? T('تعديل المطالبة ', 'Edit claim ') + E(d.num) : T('مطالبة مالية جديدة', 'New payment claim')) + '</h2><button class="close-btn" onclick="closeModal(\'cm-modal\')">✕</button></div>' +
      (quotes().length > 8 ? '<input type="text" id="cm-qs" style="margin-bottom:8px" placeholder="🔍 ' + T('ابحث عن العرض بالرقم أو اسم العميل', 'Find a quotation by number or customer') + '" oninput="Claims.opts()">' : '') + fg('📄 ' + T('عرض السعر المرتبط', 'Linked quotation'), '<select id="cm-q" onchange="Claims.pick()"></select>', 1) + '<div id="cm-info"></div>' +
      two(fg(T('نوع الدفعة', 'Payment type'), '<select id="cm-k" onchange="Claims.calc(\'k\')">' + Object.keys(KIND).map((k) => '<option value="' + k + '"' + (k === F.c.kind ? ' selected' : '') + '>' + T(KIND[k][1], KIND[k][3]) + '</option>').join('') + '</select>') + fg('📅 ' + T('تاريخ الخطاب', 'Letter date'), '<input type="date" id="cm-d" value="' + (d ? E(d.date) : today()) + '">')) +
      two(fg(T('المستلم سابقاً', 'Received so far'), amt('cm-p', 'cm-pp', 'p')) + fg(T('المبلغ المطلوب الآن', 'Amount requested now'), amt('cm-a', 'cm-ap', 'a'))) + '<div id="cm-sum" style="font-size:13px;margin:-3px 0 11px;color:var(--text2)"></div>' +
      fg(T('وصف الأعمال (يظهر في الموضوع)', 'Description of works (shown in the subject)'), '<input type="text" id="cm-w" maxlength="200">', 1) +
      fg(T('نص الخطاب (اتركه فارغاً للنص الجاهز)', 'Letter text (leave empty for the standard text)'), '<textarea id="cm-b" rows="3"></textarea>', 1) +
      two(fg(T('اسم الموقّع', 'Signatory name'), '<input type="text" id="cm-s" maxlength="80">') + fg(T('بيانات التحويل / الآيبان (اختياري)', 'Bank details / IBAN (optional)'), '<input type="text" id="cm-i" maxlength="160">')) +
      '<div class="btn-row"><button class="btn primary" onclick="Claims.save()">💾 ' + T('حفظ وعرض', 'Save and view') + '</button><button class="btn" onclick="closeModal(\'cm-modal\')">' + T('إلغاء', 'Cancel') + '</button></div></div>';
    if (d) { F.q = by(d.claim.qid) || null; F.sel = 'old'; } else { F.sel = String(qid || quotes()[0].id); }
    opts();
    if (d) { const c = F.c; $('cm-w').value = c.work || ''; $('cm-b').value = c.body || ''; $('cm-s').value = c.signer || ''; $('cm-i').value = c.bank || ''; $('cm-p').value = c.paid; $('cm-a').value = c.due; calc('p', 1); calc('a'); info(); } else pick();
    closeModal('view-modal'); openModal('cm-modal');
  }
  function opts() {
    const s = $('cm-qs'), q = s ? s.value.trim().toLowerCase() : '', d = F.id ? by(F.id) : null, L = quotes().filter((x) => String(x.id) === F.sel || !q || (x.num + ' ' + x.custName + ' ' + x.coName).toLowerCase().includes(q));
    const old = d ? '<option value="old">' + E(d.claim.qnum + ' · ' + d.custName) + ' · ' + fmt(d.claim.total) + '</option>' : '';
    $('cm-q').innerHTML = old + L.filter((x) => !d || x.id !== d.claim.qid || x.grand !== d.claim.total).map((x) => '<option value="' + x.id + '">' + E(x.num + ' · ' + (x.custName || '—')) + ' · ' + fmt(x.grand) + (companies.length > 1 ? ' · ' + E(x.coName) : '') + '</option>').join('');
    $('cm-q').value = F.sel;
  }
  function pick() {
    F.sel = $('cm-q').value; const d = F.id ? by(F.id) : null;
    if (F.sel === 'old') { F.c = { ...d.claim, kind: $('cm-k').value }; $('cm-w').value = F.c.work || ''; $('cm-p').value = F.c.paid; $('cm-a').value = F.c.due; calc('p', 1); calc('a'); info(); return; }
    const q = by(+F.sel); if (!q) return;
    const l = lastOf(q.coName); F.q = q; Object.assign(F.c, { qid: q.id, qnum: q.num, qdate: q.date, tax: q.vat > 0, total: q.grand });
    F.rc = received(q); $('cm-p').value = F.rc; $('cm-w').value = workOf(q); $('cm-s').value = l ? l.signer || '' : ''; $('cm-i').value = bankOf(q.coName);
    F.own = false; calc('p'); info();
  }
  function info() {
    const c = F.c, prev = documents.filter((d) => d.type === 'claim' && d.id !== F.id && d.claim.qid === c.qid);
    $('cm-info').innerHTML = '<div style="background:var(--green-light);border-radius:10px;padding:9px 13px;margin-bottom:11px;font-size:13px;line-height:1.9"><b>' + T('إجمالي العرض: ', 'Quotation total: ') + fmt(c.total) + '</b>' + (c.tax ? T(' شامل الضريبة', ' (VAT included)') : '') + (F.sel !== 'old' && F.rc > 0 ? '<br>💵 ' + T('إيصالات مسجلة على هذا العرض: ', 'Receipts recorded for this quotation: ') + fmt(F.rc) : '') + (prev.length ? '<br>⚠️ ' + T('سبق إصدار مطالبة لنفس العرض: ', 'Earlier claims for this quotation: ') + prev.map((d) => E(d.num) + ' (' + fmt(d.grand) + ')').join('، ') : '') + '</div>';
  }
  // f: الحقل الذي غيّره المستخدم. الدفعة الختامية دائماً تساوي المتبقي، وغيرها يكتبه المستخدم
  function calc(f, quiet) {
    const c = F.c, tot = c.total, fin = $('cm-k').value === 'final'; c.kind = $('cm-k').value;
    if (f === 'pP') $('cm-p').value = r2(tot * num('cm-pp') / 100); else if (f === 'p') $('cm-pp').value = pct(num('cm-p'), tot);
    if (quiet) return;
    if (f === 'aP') { $('cm-a').value = r2(tot * num('cm-ap') / 100); F.own = true; } else if (f === 'a') F.own = true;
    if (fin || (f !== 'a' && f !== 'aP' && !F.own)) $('cm-a').value = Math.max(0, r2(tot - num('cm-p')));
    if (f !== 'aP' || fin) $('cm-ap').value = pct(num('cm-a'), tot);
    $('cm-a').readOnly = $('cm-ap').readOnly = fin; $('cm-a').style.background = $('cm-ap').style.background = fin ? '#f8fafc' : '';
    const rest = r2(tot - num('cm-p') - num('cm-a')), s = $('cm-sum');
    s.innerHTML = rest < 0 ? '<b style="color:var(--red)">' + T('المستلم والمطلوب أكبر من إجمالي العرض بـ ', 'Received plus requested is above the quotation total by ') + fmt(-rest) + '</b>' : T('المتبقي بعد هذه الدفعة: ', 'Balance after this payment: ') + '<b>' + fmt(rest) + '</b>' + (fin ? ' · ' + T('الدفعة الختامية تساوي كل المتبقي', 'The final payment is the whole balance') : '');
    $('cm-b').placeholder = autoBody(c, I18N.en);
  }
  function save() {
    const c = F.c, o = F.id ? by(F.id) : null, base = F.sel === 'old' ? o : by(+F.sel); if (!base) return;
    const paid = r2(num('cm-p')), due = r2(num('cm-a')), v = (x) => $(x).value.trim();
    if (paid < 0 || due <= 0) { alert(T('المبلغ المطلوب لازم يكون أكبر من صفر.', 'The amount requested must be above zero.')); return; }
    if (r2(paid + due) > c.total) { alert(T('المستلم والمطلوب أكبر من إجمالي عرض السعر. راجع المبالغ.', 'Received plus requested is above the quotation total. Check the amounts.')); return; }
    if (!v('cm-d')) { alert(T('اختر تاريخ الخطاب.', 'Choose the letter date.')); return; }
    const co = companies.find((x) => x.nameAr === base.coName), g = (a, b) => (co ? co[a] || '' : base[b] || ''), work = v('cm-w');
    const claim = { kind: c.kind, qid: c.qid, qnum: c.qnum, qdate: c.qdate || '', tax: !!c.tax, total: c.total, paid, due, work, body: v('cm-b'), signer: v('cm-s'), bank: v('cm-i') };
    const d = { id: o ? o.id : Sync.id(), type: 'claim', num: o && o.coName === base.coName ? o.num : autoNum('claim', base.coName), palette: co ? co.palette || 1 : base.palette || 1, template: co ? co.template || 1 : base.template || 1, date: v('cm-d'), due: v('cm-d'),
      custName: base.custName || '', custVat: base.custVat || '', custAddr: base.custAddr || '', custPhone: base.custPhone || '', custCr: base.custCr || '', notes: '', items: [{ desc: work || kindOf(claim)[1], qty: 1, up: due, taxable: due, vat: 0, total: due }], sub: due, disc: 0, taxBase: due, vat: 0, grand: due,
      coName: base.coName, coNameEn: g('nameEn', 'coNameEn'), coVat: g('vat', 'coVat'), coCr: g('cr', 'coCr'), coAddr: g('addr', 'coAddr'), coPhone: g('phone', 'coPhone'), coEmail: g('email', 'coEmail'), coLogoData: g('logoData', 'coLogoData'), coSigData: g('sigData', 'coSigData'), claim };
    if (o) documents[documents.indexOf(o)] = d; else documents.unshift(d);
    commitSeq(d); sbSave('doc', documents); closeModal('cm-modal'); renderDashboard(); render(); viewDoc(d.id);
  }

  /* ---------- الربط مع البرنامج: يُستدعى من آخر app-main ---------- */
  function init() {
    DOC_TYPES.claim = { label: 'مطالبة مالية', labelEn: 'Payment Claim', ico: '📨', badge: 'cnt', prefix: 'CLM', hasVat: false, hasItems: true };
    const at = [...document.querySelectorAll('.sidebar-item')].find((x) => /nav\('contracts'\)/.test(x.getAttribute('onclick') || ''));
    at.insertAdjacentHTML('afterend', '<div class="sidebar-item" translate="no" onclick="nav(\'claims\')"><span class="sidebar-ico">📨</span> <span id="cm-nav"></span></div>');
    $('page-contracts').insertAdjacentHTML('afterend', '<div class="page" id="page-claims" translate="no"><div class="page-header"><h2 id="cm-t"></h2><p id="cm-h"></p></div><div class="btn-row no-print" style="margin-bottom:14px;margin-top:0"><button class="btn primary" id="cm-new" onclick="Claims.form()"></button></div><div class="search-bar"><input type="text" id="cm-s0" oninput="Claims.find(this.value)"></div><div class="card" style="padding:0;overflow:hidden" id="cm-out"></div></div>');
    const words = () => { $('cm-nav').textContent = T('مطالبات مالية', 'Payment claims'); $('cm-t').textContent = '📨 ' + T('المطالبات المالية', 'Payment claims'); $('cm-h').textContent = T('خطاب مطالبة رسمي مختصر، مبالغه من عرض السعر.', 'A short formal claim letter, with amounts taken from the quotation.'); $('cm-new').textContent = '+ ' + T('مطالبة جديدة', 'New claim'); $('cm-s0').placeholder = '🔍 ' + T('بحث...', 'Search...'); };
    words(); I18N.onChange(words);
    const b0 = buildDocHTML; buildDocHTML = function (d, t, L, q) { return d && d.type === 'claim' && d.claim ? html(d, L) : b0(d, t, L, q); };
    const e0 = editDoc; editDoc = function () { const d = by(viewDocId); return d && d.type === 'claim' ? form(d.id) : e0(); };
    const r0 = renderList; renderList = function (t) { return t === 'claim' ? render() : r0(t); };
    const x0 = delDoc; delDoc = function (id) { x0(id); render(); };
    const n0 = nav; nav = function (pg) { n0(pg); if (pg === 'claims') render(); };
    const p0 = renderPipe; renderPipe = function (id) { p0(id); const d = by(id); if (d && d.type === 'quotation' && !d.draft && d.grand > 0) $('pipe-btns').insertAdjacentHTML('beforeend', '<button class="btn sm" translate="no" onclick="Claims.form(null,' + d.id + ')">📨 ' + T('مطالبة مالية', 'Payment claim') + '</button>'); };
  }
  window.Claims = { init, form, opts, pick, calc, save, find: (v) => { q0 = v.trim(); render(); } };
})();
