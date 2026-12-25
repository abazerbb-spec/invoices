/* =====================================================================
   إرسال المستندات بالإيميل (v53): زر «إيميل» بجانب زر الواتساب في شاشة عرض المستند
   الرسالة تخرج من إيميل المستخدم نفسه، ولا يمر شيء عبر خادم للبرنامج.
   - الجوال: قائمة المشاركة ومعها ملف الـ PDF (المتصفح لا يسمح بتحديد المستلم، فننسخ عنوانه)
   - الكمبيوتر: Gmail أو برنامج الإيميل برسالة مكتوبة، والملف يُنزَّل ليرفقه المستخدم (لا يمكن إرفاقه من رابط)
   ===================================================================== */
(function () {
  'use strict';
  /* global documents, customers, DOC_TYPES, docKind, esc, openModal, closeModal, sbSave, custToast, makePdfBlob, waSig, waText, waDrop, renderPipe:writable */
  const T = (a, e) => I18N.T(a, e), $ = (id) => document.getElementById(id), by = (id) => documents.find((x) => x.id === id);
  const cust = (d) => { const n = (d.custName || '').trim().toLowerCase(); return n ? customers.find((c) => (c.name || '').trim().toLowerCase() === n) : null; };
  const phone = () => matchMedia('(pointer:coarse)').matches;
  let S = null; // { id, sig, file, job }

  function open(id, to) {
    const d = by(id); if (!d) return;
    waDrop();
    let m = $('ml-modal');
    if (!m) { m = document.createElement('div'); m.className = 'overlay'; m.id = 'ml-modal'; m.setAttribute('translate', 'no'); document.body.appendChild(m); }
    const k = DOC_TYPES[docKind(d)], c = cust(d), co = I18N.en ? d.coNameEn || d.coName : d.coName;
    m.innerHTML = '<div class="modal" style="max-width:520px"><div class="modal-head"><h2>✉️ ' + T('إرسال بالإيميل', 'Send by email') + ' <span dir="ltr">' + esc(d.num) + '</span></h2><button class="close-btn" aria-label="' + T('إغلاق', 'Close') + '" onclick="closeModal(\'ml-modal\')">✕</button></div>' +
      '<div class="fg" style="margin-bottom:10px"><label for="ml-to">' + T('إيميل العميل', 'Customer email') + '</label><input type="email" multiple id="ml-to" dir="ltr" placeholder="name@example.com" autocomplete="off"></div>' +
      (c ? '<label style="display:flex;gap:7px;align-items:center;font-size:12px;margin:0 0 12px"><input type="checkbox" id="ml-keep" checked style="width:auto"> ' + T('احفظ الإيميل في بيانات العميل', 'Save this email to the customer') + '</label>' : '') +
      '<div class="fg" style="margin-bottom:10px"><label for="ml-sub">' + T('عنوان الرسالة', 'Subject') + '</label><input type="text" id="ml-sub"></div>' +
      '<div class="fg"><label for="ml-msg">' + T('نص الرسالة', 'Message') + '</label><textarea id="ml-msg" rows="6" style="font-family:inherit;line-height:1.7"></textarea></div>' +
      '<div id="ml-act" aria-live="polite"></div></div>';
    $('ml-to').value = to != null ? to : (c && c.email) || '';
    $('ml-sub').value = T(k.label + ' رقم ' + d.num + ' من ' + co, k.labelEn + ' ' + d.num + ' from ' + co);
    $('ml-msg').value = waText(d);
    openModal('ml-modal'); prepare(id);
  }

  async function prepare(id) {
    const job = {}, d = by(id); S = { id, sig: waSig(id), file: null, job };
    $('ml-act').innerHTML = '<p style="margin:14px 0 0;font-size:13px">⏳ ' + T('جاري تجهيز ملف PDF...', 'Preparing the PDF...') + '</p>';
    let file = null;
    try { const b = await makePdfBlob(d); if (b && b.size >= 8000) file = new File([b], d.num + '.pdf', { type: 'application/pdf' }); } catch (e) { /* نعرض خيار النص فقط */ }
    if (!S || S.job !== job) return;
    S.file = file; actions();
  }

  function actions() {
    const f = S.file, can = !!(f && navigator.canShare && navigator.canShare({ files: [f] })), ph = phone();
    const b = (fn, t, main) => '<button class="btn' + (main ? ' primary' : '') + '" onclick="Mail.' + fn + '">' + t + '</button>';
    const h = [];
    if (ph && can) h.push(b('share()', '📤 ' + T('إرسال مع الملف', 'Send with the file'), 1));
    if (!ph) h.push(b("go('gmail')", '✉️ ' + T('فتح في Gmail', 'Open in Gmail'), 1), b("go('app')", '📧 ' + T('برنامج الإيميل (Outlook وغيره)', 'Email app (Outlook, etc.)')));
    else if (!can) h.push(b("go('app')", '📧 ' + T('فتح تطبيق الإيميل', 'Open email app'), 1));
    if (f) h.push(b('save()', '⬇️ ' + T('تنزيل PDF', 'Download PDF')));
    else h.push(b('retry()', '🔄 ' + T('جرّب تجهيز الملف تاني', 'Try the PDF again')));
    const hint = !f ? '⚠️ ' + T('تعذر تجهيز ملف الـ PDF. تأكد من الإنترنت، أو أرسل النص فقط.', 'The PDF could not be prepared. Check your connection, or send the text only.')
      : ph && can ? T('اختار Gmail أو تطبيق الإيميل من القائمة، والملف بيكون مرفق. عنوان العميل بننسخه ليك، الصقه في خانة «إلى».', 'Pick Gmail or your email app from the list; the file is already attached. We copy the customer address, so paste it in “To”.')
      : ph ? T('نزّل الـ PDF أولاً، وبعدها افتح الإيميل وأرفقه.', 'Download the PDF first, then open your email app and attach it.')
      : T('الرسالة بتفتح جاهزة وملف الـ PDF بينزل على جهازك. اسحبه على الرسالة أو أرفقه، وبعدها اضغط إرسال.', 'The message opens ready and the PDF downloads to your computer. Drag it into the message or attach it, then press send.');
    $('ml-act').innerHTML = '<div class="btn-row">' + h.join('') + '</div><p style="font-size:12px;color:var(--text2);margin:10px 0 0;line-height:1.7">' + hint + '</p>';
  }

  // المستند اتعدل بعد تجهيز الملف (من جهاز تاني مثلاً): الملف القديم لا يُرسل
  function stale() {
    if (!S) return true;
    if (waSig(S.id) === S.sig) return false;
    if (!by(S.id)) { closeModal('ml-modal'); return true; }
    open(S.id, $('ml-to').value); custToast(T('المستند اتعدل، بنجهز نسخة جديدة', 'The document changed, preparing a new copy')); return true;
  }
  // يرجع العناوين مفصولة بفاصلة، أو null إن كان فيها خطأ
  function address(need) {
    const l = $('ml-to').value.split(/[,;،\s]+/).filter(Boolean);
    if ((need && !l.length) || l.some((x) => !/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>".]+$/.test(x))) { alert(T('اكتب إيميل العميل بشكل صحيح', 'Enter a valid customer email')); $('ml-to').focus(); return null; }
    const to = l.join(','), c = cust(by(S.id));
    if (to && c && $('ml-keep') && $('ml-keep').checked && c.email !== to) { c.email = to; sbSave('cu', customers); }
    return to;
  }
  function save() {
    if (stale() || !S.file) return;
    const a = document.createElement('a'), u = URL.createObjectURL(S.file); a.href = u; a.download = S.file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  function go(how) {
    if (stale()) return;
    const to = address(true); if (to == null) return;
    const q = encodeURIComponent, su = q($('ml-sub').value.trim()), bo = q($('ml-msg').value.replace(/\r?\n/g, '\r\n')), a = document.createElement('a');
    if (how === 'gmail') { a.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + q(to) + '&su=' + su + '&body=' + bo; a.target = '_blank'; a.rel = 'noopener'; }
    else a.href = 'mailto:' + to.split(',').map((x) => q(x).replace('%40', '@')).join(',') + '?subject=' + su + '&body=' + bo;
    if (!phone()) save();
    a.click();
  }
  async function share() {
    if (stale() || !S.file) return;
    const to = address(false); if (to == null) return;
    if (to && navigator.clipboard) navigator.clipboard.writeText(to).catch(() => {});
    try { await navigator.share({ files: [S.file], title: $('ml-sub').value.trim(), text: $('ml-msg').value }); }
    catch (e) { if (e && e.name !== 'AbortError') alert(T('تعذر المشاركة، استخدم زر التنزيل', 'Could not share. Use the download button')); }
  }

  /* ---------- الربط مع البرنامج: يُستدعى من آخر app-main ---------- */
  function init() {
    const p0 = renderPipe; renderPipe = function (id) {
      p0(id); const d = by(id), w = document.querySelector('#pipe-btns [onclick^="waSend("]'); if (!d || !w) return;
      w.insertAdjacentHTML('afterend', '<button class="btn sm" translate="no" style="background:#1a5fb4;color:#fff;border-color:#1a5fb4" onclick="Mail.open(' + d.id + ')">✉️ ' + T('إيميل', 'Email') + '</button>');
    };
  }
  window.Mail = { init, open, go, share, save, retry: () => S && prepare(S.id) };
})();
