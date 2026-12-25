/* =====================================================================
   باركود المستندات (v49): رمز QR فيه بيانات المستند نفسه على العقود والتقارير ومذكرات التسليم والكشوف والسندات
   نص عادي وليس رمز زاتكا. عروض الأسعار بدون رمز، والفواتير لها رمزها الضريبي (buildZatcaQR).
   ===================================================================== */
(function () {
  'use strict';
  /* global DOC_TYPES, docKind, qrcode, CUR, CUR_EN, HAS_QR, fmtNum, esc, today */
  const NONE = ['quotation', 'invoice'];
  const cut = (s) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > 70 ? s.slice(0, 69) + '…' : s; };
  const dmy = (d) => String(d || '').split('-').reverse().join('/');

  // صورة جاهزة، فتظهر في العرض والطباعة والـ PDF بنفس الشكل
  function img(text, size) {
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make();
      const n = q.getModuleCount(), z = 8, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n * z; x.fillStyle = '#fff'; x.fillRect(0, 0, n * z, n * z); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) x.fillRect(i * z, r * z, z, z);
      return '<img alt="QR" src="' + c.toDataURL('image/png') + '" style="width:' + size + 'px;height:' + size + 'px;display:block">';
    } catch (e) { console.error(e); return ''; }
  }
  // rows: [العنوان، القيمة]، والسطر الفاضي ما بيظهر
  const text = (title, rows) => [title].concat(rows.filter((r) => cut(r[1])).map((r) => r[0] + ': ' + cut(r[1]))).join('\n');

  function docText(d, en) {
    const t = (a, e) => (en ? e : a), k = docKind(d), c = DOC_TYPES[k], r = d.daily || {}, money = +d.grand > 0 ? fmtNum(d.grand) + ' ' + t(CUR, CUR_EN) : '';
    const st = { open: t('مفتوحة', 'Open'), inprog: t('قيد المعالجة', 'In progress'), done: t('تم الإصلاح', 'Fixed') };
    const own = {
      delivery: [[t('تاريخ التسليم', 'Delivered'), dmy(d.delDate)], [t('المرجع', 'Reference'), d.delRef || d.from]],
      contract: [[t('الموضوع', 'Subject'), d.cntSubject], [t('البداية', 'Start'), dmy(d.cntStart)], [t('النهاية', 'End'), dmy(d.cntEnd)], [t('القيمة', 'Value'), money]],
      fault: [[t('الجهاز', 'Device'), d.fltDevice], [t('الحالة', 'Status'), st[d.fltStatus]]],
      daily: [[t('المشروع', 'Project'), r.project], [t('نسبة الإنجاز', 'Progress'), r.pct === '' || r.pct == null ? '' : r.pct + '%']],
      receipt: [[t('المبلغ', 'Amount'), money], [t('المرجع', 'Reference'), d.refInv]],
      credit: [[t('المبلغ', 'Amount'), money], [t('المرجع', 'Reference'), d.refInv]]
    }[k] || [];
    return text(t(c.label, c.labelEn) + ' ' + d.num, [[t('من', 'From'), t(d.coName, d.coNameEn || d.coName)], [t('إلى', 'To'), d.custName], [t('التاريخ', 'Date'), dmy(d.date)]].concat(own));
  }

  const frame = (i) => '<div style="flex:none;padding:8px;border:1px solid #d9dee5;background:#fff">' + i + '</div>';
  const box = (i, note, en) => (i ? '<div class="mz-dqr" translate="no" dir="' + (en ? 'ltr' : 'rtl') + '" style="display:flex;align-items:center;gap:14px;margin-top:16px;break-inside:avoid;page-break-inside:avoid">' + frame(i) + '<div style="font-size:11px;line-height:1.8;color:#718096">' + note + '</div></div>' : '');

  window.Stamp = {
    img, docText,
    // المستندات التي تمر على buildDocHTML
    doc: (d, L) => { const en = L === 'en'; return NONE.includes(d.type) ? '' : box(img(docText(d, en), 104), en ? 'Scan to view the document details' : 'امسح الرمز لعرض بيانات المستند', en); },
    // التقرير اليومي: الرمز بين التوقيعين
    small: (d, en) => frame(img(docText(d, en), 104)),
    // الكشوف والتقارير المالية والسندات: rows كما في text
    sheet: (title, rows) => { const T = I18N.T; return box(img(text(title, rows.concat([[T('تاريخ الإصدار', 'Issued'), dmy(today())]])), 104), T('امسح الرمز لعرض بيانات المستند', 'Scan to view the document details') + '<br>' + T('صدر بتاريخ ', 'Issued on ') + '<bdi>' + dmy(today()) + '</bdi>', I18N.en); },
    // ملف PDF من أكثر من صفحة يُقص كل 297 مم: ننزّل الرمز للصفحة التالية لو وقع على خط القص. one = أقصى ارتفاع يبقى صفحة واحدة
    fit: (el, one) => {
      const P = el.offsetWidth * 297 / 210; if (el.offsetHeight <= one) return;
      el.querySelectorAll('.mz-dqr').forEach((q) => { const a = q.getBoundingClientRect(), top = a.top - el.getBoundingClientRect().top, end = (Math.floor(top / P) + 1) * P; if (top + a.height > end - 6) q.style.marginTop = 16 + Math.ceil(end - top) + 24 + 'px'; });
    }
  };
})();
