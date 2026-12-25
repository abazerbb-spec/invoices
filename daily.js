/* =====================================================================
   التقارير اليومية وتقارير الأعطال (v48): صفحة واحدة لنوعين، وصور بوصف تحتها لكليهما
   التقرير اليومي مستند بنوع fault ومعه daily، فيعمل بنفس صلاحيات قاعدة البيانات لكل الأدوار، ولا يدخل في الحسابات.
   daily: { project, by, workers, hours, pct, done, mats, issues, next, off }   off: خانات أخفاها المستخدم، قيمتها محفوظة ولا تُطبع (انظر vis)   الصور: atts، ووصفها: capts بنفس الترتيب
   ===================================================================== */
(function () {
  'use strict';
  /* global documents, companies, customers, custom, DOC_TYPES, TPL_PALETTES, docKind, attOk, attBusy, attRender, viewDocId:writable,
     buildDocHTML:writable, editDoc:writable, openNew:writable */
  const T = (a, e) => I18N.T(a, e), $ = (id) => document.getElementById(id), E = (s) => esc(s), by = (id) => documents.find((x) => x.id === id);
  const dmy = (d) => String(d || '').split('-').reverse().join('/');
  const now = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const wday = (d, en) => { try { return new Date(d + 'T12:00').toLocaleDateString(en ? 'en' : 'ar', { weekday: 'long' }); } catch (e) { return ''; } };
  const PRI = { critical: ['🔴 حرجة', '🔴 Critical'], high: ['🟠 عالية', '🟠 High'], medium: ['🟡 متوسطة', '🟡 Medium'], low: ['🟢 منخفضة', '🟢 Low'] };
  const KEYS = ['project', 'cust', 'done', 'workers', 'hours', 'pct', 'mats', 'issues', 'next', 'by', 'photos', 'appr'];
  let tab = 'all', q0 = '', F = null;

  /* ---------- القائمة ---------- */
  function page() {
    $('page-faults').innerHTML = '<div class="page-header"><h2>📋 ' + T('التقارير اليومية والأعطال', 'Daily and fault reports') + '</h2><p>' + T('اختار نوع التقرير، وأضف ليه الصور.', 'Choose the report type and add photos to it.') + '</p></div>' +
      '<div class="btn-row no-print" style="margin:0 0 14px"><button class="btn primary" onclick="Daily.form()">+ ' + T('تقرير يومي', 'Daily report') + '</button><button class="btn secondary" onclick="openNew(\'fault\')">+ ' + T('تقرير أعطال', 'Fault report') + '</button></div>' +
      '<div class="btn-row no-print" id="dr-tabs" style="margin:0 0 10px"></div><div class="search-bar"><input type="text" id="dr-q" placeholder="🔍 ' + T('ابحث بالرقم أو العميل أو المشروع', 'Search by number, customer or project') + '" oninput="Daily.find(this.value)"></div><div class="card" style="padding:0;overflow:hidden" id="dr-out"></div>';
    $('dr-q').value = q0; $('dr-nav').textContent = T('تقارير يومية وأعطال', 'Daily & fault reports');
  }
  function render() {
    const o = $('dr-out'); if (!o) return;
    const all = documents.filter((d) => d.type === 'fault'), is = (d, t) => t === 'all' || docKind(d) === t, s = q0.toLowerCase();
    $('dr-tabs').innerHTML = [['all', T('الكل', 'All')], ['daily', '📋 ' + T('يومية', 'Daily')], ['fault', '⚠️ ' + T('أعطال', 'Faults')]].map(([k, l]) => '<button class="btn sm' + (k === tab ? ' primary' : '') + '" aria-pressed="' + (k === tab) + '" onclick="Daily.tab(\'' + k + '\')">' + l + ' (' + all.filter((d) => is(d, k)).length + ')</button>').join('');
    const L = all.filter((d) => is(d, tab) && (!s || [d.num, d.custName, d.coName, d.fltDevice, d.daily && d.daily.project].join(' ').toLowerCase().includes(s))).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || b.id - a.id);
    const sum = (d) => { const r = d.daily; if (r) return [r.project && '<b>' + E(r.project) + '</b>', r.workers && T('العمالة ', 'Workers ') + E(r.workers), r.pct !== '' && r.pct != null && T('الإنجاز ', 'Progress ') + E(r.pct) + '%'].filter(Boolean).join(' · ') || '—'; return [d.fltDevice && '<b>' + E(d.fltDevice) + '</b>', PRI[d.fltPriority] && T(...PRI[d.fltPriority]), d.grand > 0 && fmt(d.grand)].filter(Boolean).join(' · ') || '—'; };
    o.innerHTML = L.length ? '<div class="tbl-wrap"><table class="lst"><thead><tr>' + [T('رقم التقرير', 'Report no.'), T('النوع', 'Type'), T('التاريخ', 'Date'), T('العميل', 'Customer'), T('التفاصيل', 'Details'), T('الصور', 'Photos'), T('الشركة', 'Company'), T('إجراءات', 'Actions')].map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
      L.map((d) => { const c = DOC_TYPES[docKind(d)], n = (d.atts || []).length; return '<tr data-bd="1"><td><strong>' + E(d.num) + '</strong>' + (d.draft ? ' <span style="color:#BA7517;font-size:11px;font-weight:700">📝 ' + T('مسودة', 'Draft') + '</span>' : '') + '</td><td><span class="badge ' + c.badge + '" style="white-space:nowrap">' + c.ico + ' ' + T(c.label, c.labelEn) + '</span></td><td style="white-space:nowrap">' + E(d.date) + '</td><td>' + (E(d.custName) || '—') + '</td><td style="font-size:12.5px">' + sum(d) + '</td><td style="white-space:nowrap">' + (n ? '📷 ' + n : '—') + '</td><td style="font-size:12px;color:var(--text2)">' + E(d.coName) + '</td><td style="white-space:nowrap"><button class="btn sm" title="' + T('عرض', 'View') + '" onclick="viewDoc(' + d.id + ')">👁</button> <button class="btn sm" title="' + T('تعديل', 'Edit') + '" onclick="Daily.edit(' + d.id + ')">✏️</button> ' + (d.daily ? '' : '<button class="btn sm" title="' + T('نسخ', 'Copy') + '" onclick="dupDoc(' + d.id + ')">📋</button> ') + '<button class="btn sm danger" title="' + T('حذف', 'Delete') + '" onclick="delDoc(' + d.id + ')">🗑</button></td></tr>'; }).join('') + '</tbody></table></div>'
      : '<div class="empty-state"><div class="ico">📋</div><p>' + (q0 ? T('لا توجد نتائج', 'No results') : T('لا توجد تقارير هنا. ابدأ بزر «تقرير يومي» أو «تقرير أعطال».', 'No reports here yet. Start with “Daily report” or “Fault report”.')) + '</p></div>';
  }

  /* ---------- النموذج ---------- */
  function form(id) {
    const d = id ? by(id) : null; if (id && !d) return;
    if (!companies.length) { alert(T('يرجى إضافة شركة أولاً', 'Add a company first')); return; }
    // التقرير الجديد يبدأ ببيانات آخر تقرير يومي، لأن المشروع ومعد التقرير غالباً لا يتغيران
    const l = d || documents.find((x) => x.daily && companies.some((c) => c.nameAr === x.coName)), r = l ? l.daily : {}, keep = (k) => E(r[k] == null ? '' : r[k]), own = (k) => (d ? keep(k) : '');
    F = { id: id || null }; window.__att = d && d.atts ? [...d.atts] : []; window.__cap = d && d.capts ? [...d.capts] : [];
    let m = $('dr-modal'); if (!m) { m = document.createElement('div'); m.className = 'overlay'; m.id = 'dr-modal'; m.setAttribute('translate', 'no'); document.body.appendChild(m); }
    const off = r.off || [], tick = (k, t) => '<label class="dr-l"><input type="checkbox" id="dr-on-' + k + '"' + (off.includes(k) ? '' : ' checked') + ' onchange="Daily.on(\'' + k + '\')"><span>' + t + '</span><i>' + T('لا يظهر', 'Hidden') + '</i></label>';
    // k: خانة يمكن إخفاؤها من الطباعة
    const fg = (t, x, k) => '<div class="fg"' + (k ? ' data-k="' + k + '"' : '') + ' style="margin-bottom:11px">' + (k ? tick(k, t) : '<label>' + t + '</label>') + x + '</div>', row = (n, x) => '<div class="form-grid ' + n + '">' + x + '</div>';
    const area = (k, t, ph, rows) => fg(t, '<textarea id="dr-' + k + '" rows="' + rows + '" placeholder="' + ph + '">' + own(k) + '</textarea>', k);
    const ci = l ? companies.findIndex((c) => c.nameAr === l.coName) : 0;
    m.innerHTML = '<div class="modal"><div class="modal-head"><h2>📋 ' + (d ? T('تعديل التقرير ', 'Edit report ') + E(d.num) : T('تقرير يومي جديد', 'New daily report')) + '</h2><button class="close-btn" onclick="closeModal(\'dr-modal\')">✕</button></div>' +
      '<div style="background:var(--green-light);border-radius:10px;padding:9px 13px;margin-bottom:12px;font-size:13px;line-height:1.8">' + T('<b>الخانة المعلّمة ✔ بتظهر في الطباعة.</b> شيل العلامة من أي خانة ما عايزها، واختيارك بيتحفظ للتقرير الجاي.', '<b>Ticked ✔ fields are printed.</b> Untick any field you do not want. Your choice is kept for the next report.') + '</div>' +
      row('two', fg('🏢 ' + T('الشركة', 'Company'), '<select id="dr-co">' + companies.map((c, i) => '<option value="' + i + '"' + (i === ci ? ' selected' : '') + '>' + E(I18N.en && c.nameEn ? c.nameEn : c.nameAr) + '</option>').join('') + '</select>') + fg('📅 ' + T('التاريخ', 'Date'), '<input type="date" id="dr-date" value="' + (d ? E(d.date) : now()) + '">')) +
      row('two', fg('🏗️ ' + T('المشروع / الموقع', 'Project / site'), '<input type="text" id="dr-project" maxlength="120" value="' + keep('project') + '">', 'project') + fg('👤 ' + T('العميل', 'Customer'), '<input type="text" id="dr-cust" list="dr-cl" maxlength="120" value="' + E(l ? l.custName : '') + '"><datalist id="dr-cl">' + customers.map((c) => '<option value="' + E(c.name) + '">').join('') + '</datalist>', 'cust')) +
      area('done', '✅ ' + T('الأعمال المنجزة اليوم', 'Work done today'), T('كل عمل في سطر', 'One item per line'), 4) +
      row('three', fg('👷 ' + T('عدد العمالة', 'Workers'), '<input type="number" inputmode="numeric" min="0" id="dr-workers" value="' + keep('workers') + '">', 'workers') + fg('⏱ ' + T('ساعات العمل', 'Working hours'), '<input type="number" inputmode="decimal" min="0" max="24" step="any" id="dr-hours" value="' + keep('hours') + '">', 'hours') + fg('📈 ' + T('نسبة الإنجاز الكلية %', 'Overall progress %'), '<input type="number" inputmode="decimal" min="0" max="100" step="any" id="dr-pct" value="' + keep('pct') + '">', 'pct')) +
      row('two', area('mats', '🧱 ' + T('المواد والمعدات المستخدمة', 'Materials and equipment'), '', 2) + area('issues', '⚠️ ' + T('المعوقات والملاحظات', 'Issues and notes'), '', 2)) +
      row('two', area('next', '🗓 ' + T('خطة الغد', 'Plan for tomorrow'), '', 2) + fg('✍️ ' + T('معد التقرير', 'Prepared by'), '<input type="text" id="dr-by" maxlength="80" value="' + keep('by') + '">', 'by')) +
      '<div class="fg" data-k="photos" style="margin:4px 0 14px">' + tick('photos', '📷 ' + T('صور التقرير', 'Report photos')) + '<div class="att-list" id="dr-photos"></div></div><div class="fg" data-k="appr">' + tick('appr', '🖊️ ' + T('مكان توقيع العميل / الاستشاري', 'Customer / consultant signature space')) + '</div>' +
      '<div class="btn-row" style="margin-top:18px"><button class="btn primary" onclick="Daily.save()">💾 ' + T('حفظ وعرض', 'Save and view') + '</button><button class="btn" onclick="closeModal(\'dr-modal\')">' + T('إلغاء', 'Cancel') + '</button></div></div>';
    attRender(); KEYS.forEach(on); closeModal('view-modal'); openModal('dr-modal');
  }
  // الخانة المطفأة تبهت وتُقفل، وقيمتها تبقى لو رجّعها
  function on(k) { const c = $('dr-on-' + k), w = c.closest('.fg'); w.classList.toggle('dr-off', !c.checked); w.querySelectorAll('input:not([id^="dr-on-"]),textarea').forEach((x) => { if (k !== 'photos') x.disabled = !c.checked; }); }
  const isOn = (k) => $('dr-on-' + k).checked;
  function save() {
    if (attBusy) { alert(T('الصور لسه بتتجهز، ثواني وجرّب تاني', 'Photos are still being prepared. Try again in a moment.')); return; }
    const o = F.id ? by(F.id) : null, v = (k) => $('dr-' + k).value.trim(), co = companies[+$('dr-co').value], atts = [...window.__att]; if (!co) return;
    if (!v('date')) { alert(T('اختر تاريخ التقرير.', 'Choose the report date.')); return; }
    if (!(atts.length && isOn('photos')) && !['done', 'mats', 'issues', 'next', 'workers', 'hours', 'pct'].some((k) => isOn(k) && v(k))) { alert(T('التقرير فاضي. اكتب في خانة معلّمة واحدة على الأقل أو أضف صورة.', 'The report is empty. Fill in at least one ticked field or add a photo.')); return; }
    if (isOn('pct') && (+v('pct') < 0 || +v('pct') > 100)) { alert(T('نسبة الإنجاز بين 0 و100.', 'Progress must be between 0 and 100.')); return; }
    const c = customers.find((x) => (x.name || '').trim() === v('cust')) || {}, daily = {}; ['project', 'by', 'workers', 'hours', 'pct', 'done', 'mats', 'issues', 'next'].forEach((k) => { daily[k] = v(k); }); daily.off = KEYS.filter((k) => !isOn(k));
    const d = { id: o ? o.id : Sync.id(), type: 'fault', daily, num: o && o.coName === co.nameAr ? o.num : autoNum('daily', co.nameAr), palette: co.palette || 1, template: co.template || 1, date: v('date'), due: v('date'),
      custName: v('cust'), custVat: c.vat || '', custAddr: c.addr || '', custPhone: c.phone || '', custCr: c.cr || '', notes: '', items: [], sub: 0, disc: 0, taxBase: 0, vat: 0, grand: 0,
      coName: co.nameAr, coNameEn: co.nameEn || '', coVat: co.vat || '', coCr: co.cr || '', coAddr: co.addr || '', coPhone: co.phone || '', coEmail: co.email || '', coLogoData: co.logoData || '', coSigData: co.sigData || '' };
    if (atts.length) { d.atts = atts; d.capts = atts.map((_, i) => (window.__cap[i] || '').trim()); }
    if (o) documents[documents.indexOf(o)] = d; else documents.unshift(d);
    commitSeq(d); sbSave('doc', documents); closeModal('dr-modal'); renderDashboard(); render(); viewDoc(d.id);
  }

  /* ---------- الطباعة ---------- */
  function look(d) { const cu = custom[d.coName] || {}, p = TPL_PALETTES.find((x) => x.id === (d.palette || 1)) || TPL_PALETTES[0]; return { h: cu.hide || {}, C1: cu.c1 || p.c1, C2: cu.c1 ? cu.c2 || cu.c1 : p.c2 }; }
  // نسخة للطباعة بدون الخانات المخفية، فلا تظهر في التقرير ولا في الباركود
  function vis(d) {
    const off = (d.daily && d.daily.off) || []; if (!off.length) return d;
    const n = { ...d, daily: { ...d.daily } }; off.forEach((k) => { if (k === 'cust') n.custName = ''; else if (k === 'photos') n.atts = []; else if (k !== 'appr') n.daily[k] = ''; }); return n;
  }
  function html(d, L) {
    d = vis(d);
    const en = L === 'en', t = (a, e) => (en ? e : a), r = d.daily, { h, C1, C2 } = look(d), nm = t(d.coName, d.coNameEn || d.coName), pct = r.pct === '' || r.pct == null ? null : Math.max(0, Math.min(100, +r.pct || 0));
    const meta = (a, v) => '<div><span style="color:#6b7280">' + a + ':</span> <b><bdi>' + E(v) + '</bdi></b></div>';
    const info = [[t('المشروع / الموقع', 'Project / site'), r.project], [t('العميل', 'Customer'), d.custName], [t('معد التقرير', 'Prepared by'), r.by]].filter((x) => x[1]);
    const tile = (a, v) => '<div style="flex:1;border:1px solid #d9dee5;border-radius:8px;padding:9px 14px;text-align:center"><div style="font-size:12px;color:#6b7280">' + a + '</div><div style="font-size:21px;line-height:1.5;font-weight:800;color:' + C1 + '">' + v + '</div></div>';
    const tiles = [r.workers && tile(t('عدد العمالة', 'Workers'), E(r.workers)), r.hours && tile(t('ساعات العمل', 'Working hours'), E(r.hours)), pct != null && tile(t('نسبة الإنجاز الكلية', 'Overall progress'), '<bdi dir="ltr">' + pct + '%</bdi><div style="height:6px;border-radius:3px;background:#e5e7eb;overflow:hidden"><div style="height:6px;width:' + pct + '%;background:' + C2 + '"></div></div>')].filter(Boolean).join('');
    const sec = (a, v, list) => { if (!v) return ''; const ls = String(v).split('\n').map((x) => x.trim()).filter(Boolean); return '<div style="margin-top:16px"><div style="font-weight:800;color:' + C1 + ';border-inline-start:4px solid ' + C2 + ';padding-inline-start:10px;line-height:1.5;margin-bottom:6px">' + a + '</div>' + (list && ls.length > 1 ? '<ol style="margin:0;padding-inline-start:30px;overflow-wrap:anywhere">' + ls.map((x) => '<li>' + E(x.replace(/^(\d+[.)-]|[-•*])\s*/, '')) + '</li>').join('') + '</ol>' : '<div style="padding-inline-start:14px;white-space:pre-line;overflow-wrap:anywhere">' + E(v) + '</div>') + '</div>'; };
    const n = (d.atts || []).length, sign = (a, v, img) => '<div style="flex:1"><div style="font-weight:800">' + a + '</div><div style="font-size:13px">' + (v ? E(v) : '&nbsp;') + '</div><div style="height:66px;border-bottom:1px dotted #6b7280">' + (img ? '<img src="' + img + '" alt="" style="max-width:150px;height:64px;object-fit:contain">' : '') + '</div></div>';
    const foot = [!h.addr && d.coAddr && E(d.coAddr), !h.phone && d.coPhone && '<bdi dir="ltr">' + E(d.coPhone) + '</bdi>', !h.email && d.coEmail && '<bdi dir="ltr">' + E(d.coEmail) + '</bdi>'].filter(Boolean).join(' &nbsp;•&nbsp; ');
    return '<div data-full="1" style="background:#fff;overflow-x:auto;overflow-y:hidden"><div dir="' + t('rtl', 'ltr') + '" style="width:794px;min-height:1078px;margin:0 auto;box-sizing:border-box;padding:44px 56px 26px;background:#fff;color:#1f2937;font:14.5px/1.85 \'Segoe UI\',Tahoma,Arial,sans-serif;display:flex;flex-direction:column">' +
      '<div style="display:flex;align-items:center;gap:18px;padding-bottom:16px;border-bottom:3px solid ' + C1 + '">' + (d.coLogoData ? '<img src="' + d.coLogoData + '" alt="" style="width:92px;height:76px;object-fit:contain;flex:none">' : '') + '<div style="flex:1;min-width:0"><div style="font-size:21px;line-height:1.5;font-weight:800;color:' + C1 + '">' + E(nm) + '</div>' + (!h.cr && d.coCr ? '<div style="font-size:12px;color:#6b7280">' + t('السجل التجاري: ', 'CR: ') + E(d.coCr) + '</div>' : '') + '</div>' +
      '<div style="flex:none;font-size:13px;line-height:1.95">' + meta(t('الرقم', 'No.'), d.num) + meta(t('التاريخ', 'Date'), dmy(d.date)) + meta(t('اليوم', 'Day'), wday(d.date, en)) + '</div></div>' +
      '<div style="text-align:center;margin:22px 0 18px;font-size:23px;line-height:1.6;font-weight:800;color:' + C1 + '">' + t('تقرير يومي', 'Daily Report') + '</div>' +
      (info.length ? '<table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.7">' + info.map((x) => '<tr><td style="width:150px;padding:7px 14px;border:1px solid #d9dee5;background:#f6f7f9;color:#4b5563">' + x[0] + '</td><td style="padding:7px 14px;border:1px solid #d9dee5;font-weight:700;overflow-wrap:anywhere">' + E(x[1]) + '</td></tr>').join('') + '</table>' : '') +
      (tiles ? '<div style="display:flex;gap:12px;margin-top:14px">' + tiles + '</div>' : '') +
      sec(t('الأعمال المنجزة اليوم', 'Work done today'), r.done, 1) + sec(t('المواد والمعدات المستخدمة', 'Materials and equipment used'), r.mats) + sec(t('المعوقات والملاحظات', 'Issues and notes'), r.issues) + sec(t('خطة الغد', 'Plan for tomorrow'), r.next) +
      (n ? '<div style="margin-top:16px;font-size:13px;color:#6b7280">' + t('مرفق مع التقرير صور الموقع، وعددها ', 'Site photos attached to this report: ') + n + '</div>' : '') +
      '<div style="margin-top:auto;padding-top:30px"><div style="display:flex;gap:36px;align-items:center">' + sign(t('معد التقرير', 'Prepared by'), r.by, d.coSigData) + Stamp.small(d, en) + ((r.off || []).includes('appr') ? '' : sign(t('اعتماد العميل / الاستشاري', 'Customer / consultant approval'), '')) + '</div>' +
      (foot ? '<div style="margin-top:20px;border-top:1px solid #d9dee5;padding-top:8px;text-align:center;font-size:11.5px;line-height:1.8;color:#6b7280">' + foot + '</div>' : '') + '</div></div></div>';
  }
  // صفحات الصور بعد التقرير: 6 صور في الصفحة، والصورة تظهر كاملة بدون قص
  function pages(d, L) {
    d = vis(d);
    const P = (d.atts || []).map((a, i) => ({ a, c: (d.capts || [])[i] || '', n: i + 1 })).filter((x) => attOk(x.a)); if (!P.length) return [];
    const en = L === 'en', t = (a, e) => (en ? e : a), { C1, C2 } = look(d), nm = t(d.coName, d.coNameEn || d.coName), c = DOC_TYPES[docKind(d)], k = Math.ceil(P.length / 6), sub = d.daily ? d.daily.project : d.fltDevice, out = [];
    for (let i = 0; i < k; i++) {
      const G = P.slice(i * 6, i * 6 + 6), one = G.length < 3, H = [0, 800, 385, 385, 385, 245, 245][G.length];
      out.push('<div class="qg-page" dir="' + t('rtl', 'ltr') + '" style="font-family:\'Segoe UI\',Tahoma,Arial,sans-serif;background:#fff;color:#1f2937;padding:4px 0;width:100%;max-width:718px;margin:0 auto"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:10px;border-bottom:3px solid ' + C2 + ';margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px">' + (d.coLogoData ? '<img src="' + d.coLogoData + '" style="max-height:48px;max-width:90px;object-fit:contain">' : '') + '<div style="font-size:16px;font-weight:800;color:' + C1 + '">' + E(nm) + '</div></div><div style="text-align:end"><div style="font-size:18px;font-weight:800;color:' + C1 + '">' + t('صور التقرير', 'Report photos') + '</div><div style="font-size:11.5px;color:#6b7280">' + t(c.label, c.labelEn) + ' <b><bdi>' + E(d.num) + '</bdi></b> · <bdi>' + dmy(d.date) + '</bdi>' + (sub ? ' · ' + E(sub) : '') + '</div></div></div>' +
        '<div style="display:grid;grid-template-columns:repeat(' + (one ? 1 : 2) + ',minmax(0,1fr));gap:14px">' + G.map((x) => '<div style="border:1px solid #d9dee5;border-radius:8px;overflow:hidden;page-break-inside:avoid"><div style="height:' + H + 'px;background:#f3f4f6;display:flex;align-items:center;justify-content:center"><img src="' + x.a + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain;display:block"></div><div style="padding:7px 12px;font-size:13px;line-height:1.5;overflow-wrap:anywhere"><b style="color:' + C1 + '">' + t('صورة ', 'Photo ') + x.n + '</b>' + (x.c ? ': ' + E(x.c) : '') + '</div></div>').join('') + '</div>' +
        (k > 1 ? '<div style="margin-top:10px;text-align:center;font-size:11px;color:#6b7280">' + t('صفحة الصور ', 'Photo page ') + (i + 1) + ' / ' + k + '</div>' : '') + '</div>');
    }
    return out;
  }

  function init() {
    const css = document.createElement('style'); css.textContent = '.fg .dr-l{display:flex;align-items:center;gap:7px;cursor:pointer;min-height:26px}.fg .dr-l input{width:18px;height:18px;flex:none;margin:0;padding:0;accent-color:#0F6E56;cursor:pointer}.dr-l i{display:none;font-style:normal;font-size:11px;font-weight:700;color:#BA7517;background:#FFF4DD;border-radius:10px;padding:1px 8px;margin-inline-start:auto}.dr-off .dr-l i{display:inline}.dr-off .dr-l span{text-decoration:line-through;opacity:.6}.dr-off>input,.dr-off>textarea,.dr-off>.att-list{opacity:.4}'; document.head.appendChild(css);
    page(); I18N.onChange(() => { page(); render(); });
    const b0 = buildDocHTML; buildDocHTML = function (d, t, L, q) { return d && d.daily ? html(d, L) : b0(d, t, L, q); };
    const e0 = editDoc; editDoc = function () { const d = by(viewDocId); return d && d.daily ? form(d.id) : e0(); };
    const o0 = openNew; openNew = function (t) { return t === 'daily' ? form() : o0(t); };
  }
  window.Daily = { init, form, on, save, render, pages, edit: (id) => { viewDocId = id; editDoc(); }, tab: (t) => { tab = t; render(); }, find: (v) => { q0 = v.trim(); render(); } };
})();
