/* =====================================================================
   الموظفون والصلاحيات (v45): دعوة موظف، تحديد صلاحيته وشركاته، إيقافه، وسجل النشاط
   إخفاء الأزرار هنا للراحة فقط؛ المنع الحقيقي في قاعدة البيانات (org_can في update-v45-users.sql)
   ===================================================================== */
(function () {
  'use strict';
  const T = (a, e) => I18N.T(a, e), $ = (id) => document.getElementById(id);
  let X = null, data = null, inv = null, link = null, log = null, tab = 'team';
  const ROLES = {
    manager: ['مدير', 'Manager', 'كل الشغل والتقارير، ما عدا الموظفين والاشتراك وحذف الشركات.', 'All work and reports, except staff, subscription and deleting companies.'],
    accountant: ['محاسب', 'Accountant', 'الفواتير والمصروفات والقيود والموردين والبنوك والتقارير. ما بيحذف مستندات ولا عملاء.', 'Invoices, expenses, entries, suppliers, banks and reports. Cannot delete documents or customers.'],
    sales: ['مبيعات', 'Sales', 'العروض والفواتير والإيصالات والعملاء. ما بيشوف الأرباح ولا المصروفات ولا سعر التكلفة، وبيعدّل مستنداته هو بس.', 'Quotations, invoices, receipts and customers. No profit, expenses or cost prices, and edits only their own documents.']
  };
  const roleName = (r) => (ROLES[r] ? T(ROLES[r][0], ROLES[r][1]) : T('مالك الحساب', 'Account owner'));
  const role = () => (X.status() || {}).role || 'owner';
  const BLOCK = {
    sales: ['claims', 'reports', 'profit', 'support', 'custom', 'companies', 'backup', 'import', 'coa', 'journal', 'suppliers', 'banks', 'finance', 'assets', 'closing', 'settings', 'team'],
    accountant: ['custom', 'companies', 'backup', 'import', 'settings', 'team'], manager: ['settings'], owner: []
  };
  const ERR = (e) => {
    const m = (e && e.message) || String(e), L = {
      BAD_EMAIL: ['اكتب إيميل صحيح', 'Enter a valid email'], BAD_NAME: ['اكتب اسم الموظف (حرفين على الأقل)', 'Enter the staff member name (2 letters or more)'], BAD_ROLE: ['اختار الصلاحية وشركة واحدة على الأقل', 'Choose a role and at least one company'],
      EMAIL_USED: ['الإيميل ده عنده حساب في ميزان من قبل. استخدم إيميل تاني للموظف.', 'This email already has a Mizan account. Use a different email for this person.'],
      USER_LIMIT: ['وصلت حد الموظفين في حسابك. أوقف دعوة أو احذف موظف، أو راسلنا ونزيد الحد.', 'You have reached your staff limit. Cancel an invitation, remove someone, or ask us to raise it.'], NOT_FOUND: ['الموظف ده ما موجود', 'This person was not found']
    };
    const k = Object.keys(L).find((x) => m.includes(x)); return k ? T(...L[k]) : X.authErr(e);
  };

  /* ---------- شاشة الموظفين ---------- */
  const cosOf = (c) => (c == null ? T('كل الشركات', 'All companies') : c.map((i) => { const o = companies.find((x) => String(x.id) === i); return o ? (I18N.en && o.nameEn) || o.nameAr : ''; }).filter(Boolean).join('، ') || '—');
  /* global companies, nav:writable, editDoc:writable, safeSnap:writable, stock */
  async function render() {
    const o = $('team-out'); if (!o) return;
    if (role() === 'manager') { tab = 'log'; }
    o.innerHTML = (role() === 'owner' ? '<div class="cl-row" style="justify-content:flex-start;margin-bottom:12px"><button class="cl-chip' + (tab === 'team' ? ' on' : '') + '" onclick="Team.tab(\'team\')">👥 ' + T('الموظفون', 'Staff') + '</button><button class="cl-chip' + (tab === 'log' ? ' on' : '') + '" onclick="Team.tab(\'log\')">🕘 ' + T('سجل النشاط', 'Activity') + '</button></div>' : '') + '<div id="team-b"><div class="cl-spin"></div></div>';
    if (X.viewing() && !X.viewing().demo) { $('team-b').innerHTML = '<div class="card">' + T('الموظفين بيديرهم العميل من حسابه هو، وما بيظهروا هنا.', 'The customer manages staff from their own account, so they are not shown here.') + '</div>'; return; }
    if (X.viewing()) { $('team-b').innerHTML = '<div class="card">' + T('إضافة الموظفين متاحة بعد ما تسجّل حسابك.', 'You can add staff once you create your account.') + '</div>'; return; }
    try { await (tab === 'log' ? drawLog(true) : drawTeam()); } catch (e) { const b = $('team-b'); if (b) b.innerHTML = '<div class="card">' + X.esc(ERR(e)) + ' <button class="btn sm" onclick="nav(\'team\')">' + T('أعد المحاولة', 'Try again') + '</button></div>'; }
  }
  async function rpc(f, a) { const { data: d, error } = await X.sb().rpc(f, a); if (error) throw error; return d; }
  async function drawTeam() {
    data = await rpc('team_list'); const b = $('team-b'); if (!b || tab !== 'team') return;
    const n = data.members.length + data.invites.filter((i) => !i.expired).length, full = data.limit > 0 && n >= data.limit, E = X.esc;
    const row = (m, i, k) => '<div class="tm-row"><div class="tm-w"><b>' + E(m.name || m.email) + '</b> <span class="gl-k' + (m.role === 'manager' ? ' m' : '') + '">' + roleName(m.role) + '</span>' + (m.disabled ? ' <span class="tm-off">' + T('موقوف', 'Turned off') + '</span>' : '') + '<br><small>' + E(m.email) + ' · ' + E(cosOf(m.cos)) + '</small><br><small>' +
      (k ? (m.expired ? '⌛ ' + T('انتهت صلاحية الرابط', 'Link expired') : '✉️ ' + T('الدعوة لسه ما اتقبلت، وبتنتهي ', 'Invitation pending, expires ') + X.fmtDate(m.expires_at)) : (m.seen ? T('آخر دخول: ', 'Last seen: ') + X.fmtDate(m.seen) : T('لسه ما دخل', 'Has not signed in yet'))) + '</small></div><div class="tm-a">' +
      (k ? '<button class="btn sm" onclick="Team.again(' + i + ')">🔗 ' + T('رابط جديد', 'New link') + '</button><button class="btn sm danger" onclick="Team.cancel(' + i + ')">' + T('إلغاء الدعوة', 'Cancel') + '</button>'
        : '<button class="btn sm" onclick="Team.form(' + i + ')">✏ ' + T('الصلاحية', 'Edit role') + '</button><button class="btn sm" onclick="Team.toggle(' + i + ')">' + (m.disabled ? '✅ ' + T('تفعيل', 'Turn on') : '⛔ ' + T('إيقاف', 'Turn off')) + '</button><button class="btn sm danger" onclick="Team.remove(' + i + ')">🗑 ' + T('حذف', 'Remove') + '</button>') + '</div></div>';
    b.innerHTML = '<div class="card"><div class="tm-h"><b>' + (data.limit > 0 ? T(n + ' من ' + data.limit + ' موظفين', n + ' of ' + data.limit + ' staff') : T('عدد الموظفين: ', 'Staff: ') + n) + '</b><button class="btn primary" onclick="Team.form()"' + (full ? ' disabled' : '') + '>+ ' + T('أضف موظف', 'Add staff') + '</button></div>' +
      (full ? '<p class="gl-hint">' + ERR('USER_LIMIT') + (X.C.PROVIDER_WHATSAPP ? ' <a target="_blank" rel="noopener" href="https://wa.me/' + String(X.C.PROVIDER_WHATSAPP).replace(/\D/g, '') + '?text=' + encodeURIComponent(T('السلام عليكم، أرغب في زيادة عدد الموظفين في حسابي في ميزان', 'Hello, I would like to add more staff to my Mizan account')) + '">' + T('راسلنا واتساب', 'WhatsApp us') + '</a>' : '') + '</p>' : '') +
      (data.members.map((m, i) => row(m, i)).join('') + data.invites.map((m, i) => row(m, i, 1)).join('') || '<div class="empty-state"><div class="ico">👥</div><p>' + T('لسه ما أضفت موظفين. كل موظف بيدخل بإيميله ويشوف المسموح ليه بس.', 'No staff yet. Each person signs in with their own email and sees only what you allow.') + '</p></div>') + '</div>' +
      '<div class="card"><div class="card-title">' + T('الصلاحيات', 'Roles') + '</div>' + Object.keys(ROLES).map((r) => '<p class="gl-hint"><b>' + roleName(r) + ':</b> ' + T(ROLES[r][2], ROLES[r][3]) + '</p>').join('') + '</div>';
  }
  function form(i) {
    const m = i == null ? null : data.members[i], cs = m ? m.cos : null, r0 = m ? m.role : 'accountant';
    X.modal('tm-form', '<span translate="no">' + (m ? T('صلاحية ', 'Role of ') + X.esc(m.name || m.email) : T('أضف موظف', 'Add staff')) + '</span>', '<div translate="no" class="tm-f">' +
      (m ? '' : '<label>' + T('الاسم', 'Name') + '<input id="tm-n" maxlength="60" autocomplete="off"></label><label>' + T('الإيميل', 'Email') + '<input id="tm-e" type="email" dir="ltr" autocomplete="off"></label>') +
      '<div class="tm-l">' + T('الصلاحية', 'Role') + '</div>' + Object.keys(ROLES).map((r) => '<label class="tm-o"><input type="radio" name="tm-r" value="' + r + '"' + (r === r0 ? ' checked' : '') + '><span><b>' + roleName(r) + '</b><small>' + T(ROLES[r][2], ROLES[r][3]) + '</small></span></label>').join('') +
      (companies.length > 1 || cs ? '<div class="tm-l">' + T('الشركات', 'Companies') + '</div><label class="tm-o"><input type="checkbox" id="tm-all"' + (cs ? '' : ' checked') + ' onchange="Team.all()"><span><b>' + T('كل الشركات، والجديدة كمان', 'All companies, including new ones') + '</b></span></label><div id="tm-cos">' +
        companies.map((c) => '<label class="tm-o"><input type="checkbox" class="tm-c" value="' + X.esc(String(c.id)) + '"' + (!cs || cs.includes(String(c.id)) ? ' checked' : '') + '><span>' + X.esc((I18N.en && c.nameEn) || c.nameAr) + '</span></label>').join('') + '</div><small class="gl-hint">' + T('قائمة العملاء مشتركة بين كل الشركات.', 'The customer list is shared by all companies.') + '</small>' : '') +
      '<div id="tm-m" class="cl-msg"></div><div class="cl-row"><button class="cl-btn" id="tm-s" onclick="Team.save(' + (m ? i : '') + ')">' + (m ? T('حفظ', 'Save') : T('اعمل رابط الدعوة', 'Create invitation link')) + '</button></div></div>');
    all();
  }
  function all() { const a = $('tm-all'), d = $('tm-cos'); if (a && d) d.style.display = a.checked ? 'none' : ''; }
  async function save(i) {
    const r = document.querySelector('input[name=tm-r]:checked').value, a = $('tm-all'), cos = !a || a.checked ? null : [...document.querySelectorAll('.tm-c:checked')].map((x) => x.value), b = $('tm-s');
    if (cos && !cos.length) return X.msg('tm-m', ERR('BAD_ROLE'));
    b.disabled = true;
    try {
      await Sync.flush(); // حتى تكون الشركات المختارة موجودة في السحابة
      if (i != null) { const m = data.members[i]; await rpc('team_update', { p_user: m.id, p_role: r, p_cos: cos, p_disabled: m.disabled }); $('tm-form').remove(); X.toast('✅ ' + T('تم حفظ الصلاحية', 'Role saved')); } else {
        const n = $('tm-n').value.trim(), e = $('tm-e').value.trim(); await invite(e, n, r, cos); $('tm-form').remove();
      }
      drawTeam();
    } catch (e) { b.disabled = false; X.msg('tm-m', ERR(e)); }
  }
  async function invite(e, n, r, cos) {
    const tok = await rpc('team_invite', { p_email: e, p_name: n, p_role: r, p_cos: cos }), co = (companies[0] || {}).nameAr || X.status().full_name || '';
    link = location.origin + location.pathname + '#invite=' + tok;
    const t = T('السلام عليكم ' + n + '\nأضفتك في برنامج ميزان لشغل ' + co + ' بصلاحية ' + roleName(r) + '.\nافتح الرابط واختار كلمة مرور:\n' + link + '\nالرابط ليك وحدك وصالح 7 أيام.', 'Hello ' + n + ',\nYou have been added to ' + co + ' on Mizan as ' + roleName(r) + '.\nOpen the link and choose a password:\n' + link + '\nThe link is for you only and is valid for 7 days.');
    X.modal('tm-link', '<span translate="no">' + T('رابط الدعوة جاهز', 'Invitation link is ready') + '</span>', '<div translate="no"><p class="cl-p">' + T('أرسل الرابط لـ ', 'Send this link to ') + '<b>' + X.esc(n) + '</b>. ' + T('بيختار كلمة مروره ويدخل بإيميل ', 'They choose a password and sign in with ') + '<b dir="ltr">' + X.esc(e) + '</b>.</p>' +
      '<input id="tm-lk" readonly dir="ltr" value="' + X.esc(link) + '" onclick="this.select()"><div class="cl-row" style="margin-top:10px"><a class="cl-btn cl-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(t) + '">💬 ' + T('أرسل بالواتساب', 'Send on WhatsApp') + '</a><button class="cl-btn cl-sec" onclick="Team.copy()">📋 ' + T('نسخ الرابط', 'Copy link') + '</button></div>' +
      '<p class="cl-small">' + T('الرابط صالح 7 أيام، وبيشتغل مرة واحدة.', 'The link is valid for 7 days and works once.') + '</p></div>');
  }
  async function copy() { try { await navigator.clipboard.writeText(link); X.toast('✅ ' + T('تم النسخ', 'Copied')); } catch (e) { $('tm-lk').select(); document.execCommand('copy'); } }
  const act = async (f) => { try { await f(); } catch (e) { alert(ERR(e)); } drawTeam().catch(() => {}); };
  const again = (i) => { const m = data.invites[i]; act(() => invite(m.email, m.name, m.role, m.cos)); };
  const cancel = (i) => { if (confirm(T('إلغاء الدعوة؟ الرابط بيوقف.', 'Cancel this invitation? The link will stop working.'))) act(() => rpc('team_cancel', { p_id: data.invites[i].id })); };
  const toggle = (i) => { const m = data.members[i]; if (m.disabled || confirm(T('إيقاف دخول ' + m.name + '؟ شغله بيفضل محفوظ، وتقدر ترجّعه في أي وقت.', 'Turn off access for ' + m.name + '? Their work stays saved and you can turn it back on any time.'))) act(() => rpc('team_update', { p_user: m.id, p_role: m.role, p_cos: m.cos, p_disabled: !m.disabled })); };
  const remove = (i) => { const m = data.members[i]; if (confirm(T('حذف ' + m.name + ' نهائياً؟ حسابه بيتقفل، والفواتير العملها بتفضل عندك.', 'Remove ' + m.name + ' permanently? Their login is deleted. The invoices they made stay with you.'))) act(() => rpc('team_remove', { p_user: m.id })); };

  /* ---------- سجل النشاط ---------- */
  const KN = { inv2_doc: ['مستند', 'document'], inv2_cu: ['عميل', 'customer'], inv2_co: ['شركة', 'company'], inv2_stock: ['صنف مخزون', 'stock item'], inv2_exp: ['مصروف', 'expense'], inv2_support: ['عروض مساندة', 'supporting quotes'], inv2_custom: ['تخصيص الطباعة', 'print settings'], inv2_qterms: ['شروط العروض', 'quotation terms'], inv2_glacc: ['حساب', 'account'], inv2_glcc: ['مركز تكلفة', 'cost center'], inv2_glje: ['قيد', 'journal entry'], inv2_glsup: ['مورد', 'supplier'], inv2_glbill: ['فاتورة شراء', 'purchase bill'], inv2_glpay: ['سداد مورد', 'supplier payment'] };
  const AN = { i: ['أضاف', 'added'], u: ['عدّل', 'edited'], d: ['حذف', 'deleted'] };
  async function drawLog(first) {
    const r = await rpc('team_log', { p_before: first ? null : log[log.length - 1].at }), b = $('team-b'); if (!b || tab !== 'log') return; log = first ? r : log.concat(r);
    const E = X.esc, f = (d) => new Date(d).toLocaleString(T('ar-EG-u-nu-latn', 'en-GB'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    b.innerHTML = '<div class="card">' + (log.length ? log.map((x) => '<div class="tm-lg"><small>' + f(x.at) + '</small><span><b>' + E(x.who || '—') + '</b> ' + T(...AN[x.act]) + ' ' + T(...(KN[x.k] || ['سجل محاسبي', 'accounting record'])) + (x.label && x.k !== 'inv2_co' ? ' <b>' + E(x.label) + '</b>' : '') + (x.co ? ' <small>' + E(x.co) + '</small>' : '') + '</span></div>').join('') : '<p class="gl-hint">' + T('لسه ما في نشاط.', 'No activity yet.') + '</p>') + (r.length === 100 ? '<div class="cl-row"><button class="btn" onclick="Team.more()">' + T('الأقدم', 'Older') + '</button></div>' : '') + '</div>';
  }

  /* ---------- قبول الدعوة ---------- */
  const token = () => (location.hash.match(/^#invite=([0-9a-f]{64})$/) || [])[1];
  async function invited(session) {
    const t = token(); if (!t) { if (/^#invite=/.test(location.hash)) { drop(); if (!session) { X.showAuth('login', T('الرابط ناقص. افتحه كامل من الرسالة.', 'The link is incomplete. Open the full link from the message.')); return true; } } return false; }
    const { data: d, error } = await X.sb().rpc('invite_info', { p_token: t });
    if (error || !d) { if (!error) drop(); if (session) { if (!error) setTimeout(() => X.toast(T('رابط الدعوة منتهي أو مستخدم من قبل.', 'This invitation link has expired or was already used.')), 4000); return false; } X.showAuth('login', error ? X.authErr(error) : T('رابط الدعوة منتهي أو مستخدم من قبل. لو قبلته قبل كده سجّل دخولك، وإلا اطلب رابط جديد.', 'This link has expired or was already used. If you accepted it before, sign in. Otherwise ask for a new link.')); return true; }
    inv = { ...d, token: t, session }; X.showAuth('invite'); return true;
  }
  const drop = () => history.replaceState(null, '', location.pathname + location.search);
  const inviteHead = () => (inv ? ['<span translate="no">' + T('أهلاً ', 'Welcome ') + X.esc(inv.name) + '</span>', '<span translate="no"><b>' + X.esc(inv.company || '') + '</b> ' + T('أضافك في ميزان بصلاحية ' + roleName(inv.role), 'added you to Mizan as ' + roleName(inv.role)) + '</span>'] : ['', '']);
  function inviteBody(f) {
    if (inv.session) return '<div translate="no"><div class="cl-note">' + T('إنت داخل هسي بحساب ', 'You are signed in as ') + '<b dir="ltr">' + X.esc(inv.session.user.email) + '</b>. ' + T('اطلع منه عشان تقبل الدعوة، وبياناته بتفضل محفوظة.', 'Sign out to accept the invitation. That account keeps its data.') + '</div><button class="cl-btn" onclick="Team.leave()">' + T('اطلع وكمّل الدعوة', 'Sign out and continue') + '</button><a class="cl-link" onclick="Team.skip()">' + T('أفضل في حسابي', 'Stay in my account') + '</a></div>';
    return '<div translate="no" style="display:contents">' + f('mail', '<input id="cl-email" type="email" readonly value="' + X.esc(inv.email) + '" autocomplete="username">') + f('lock', '<input id="cl-pass" type="password" placeholder="' + T('اختار كلمة مرور (6 أحرف على الأقل)', 'Choose a password (6 characters or more)') + '" autocomplete="new-password" onkeydown="if(event.key===\'Enter\')Team.join()">', true) + '<button class="cl-btn" onclick="Team.join()">' + T('ادخل', 'Join') + '</button></div>';
  }
  async function join() {
    const password = $('cl-pass').value; if (password.length < 6) return X.msg('cl-msg', T('كلمة المرور 6 أحرف على الأقل', 'Use at least 6 characters'));
    X.msg('cl-msg', T('جاري التجهيز...', 'Setting up...'), '#4a5568');
    const { data: d, error } = await X.sb().auth.signUp({ email: inv.email, password, options: { data: { invite: inv.token, full_name: inv.name }, emailRedirectTo: location.origin + location.pathname } });
    if (error) return X.msg('cl-msg', /Database error|INVITE_INVALID/i.test(error.message) ? T('رابط الدعوة منتهي أو اتلغى. اطلب رابط جديد.', 'This invitation has expired or was cancelled. Ask for a new link.') : X.authErr(error));
    drop(); if (d.session) return X.boot(d.session);
    X.showAuth('login', T('تم إنشاء حسابك. افتح رسالة التأكيد في بريدك، وبعدها سجّل دخولك هنا.', 'Your account is ready. Open the confirmation email, then sign in here.'));
  }

  /* ---------- إخفاء ما لا يخص الدور ---------- */
  function start() {
    const css = document.createElement('style'), r = role(), hide = [];
    css.textContent = '.tm-row{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--border)}.tm-w{min-width:0;flex:1 1 220px;overflow-wrap:anywhere;line-height:1.7}.tm-w small{color:var(--text2)}.tm-a{display:flex;gap:6px;flex-wrap:wrap}.tm-h{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:12px}.tm-h .btn:disabled{opacity:.45;cursor:not-allowed}.tm-off{font-size:11px;color:#c53030;font-weight:700}' +
      '.tm-f{display:flex;flex-direction:column;gap:10px}.tm-f>label:not(.tm-o){font-size:13px;font-weight:700;display:flex;flex-direction:column;gap:4px}.tm-l{font-size:13px;font-weight:700;margin-top:4px}.tm-o{display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid #e2e8f0;border-radius:10px;cursor:pointer;font-size:14px}.tm-f #tm-cos{display:flex;flex-direction:column;gap:6px}.cl-mbox .tm-o input{width:auto;margin-top:4px}.tm-o small{display:block;color:#718096;font-size:12px;line-height:1.7}.tm-lg{display:flex;gap:12px;padding:8px 0;border-top:1px solid #f0f4f8;font-size:13.5px;overflow-wrap:anywhere}.tm-lg:first-child{border-top:0}.tm-lg>small{white-space:nowrap;color:var(--text2);min-width:104px}.tm-lg span small{color:var(--text2)}';
    BLOCK[r].forEach((p) => hide.push('.sidebar-item[onclick*="\'' + p + '\'"]', '.qa [onclick*="\'' + p + '\'"]', '.btn[onclick*="nav(\'' + p + '\'"]', '.mz-btn[onclick*="\'' + p + '\'"]', '.mz-k[onclick*="\'' + p + '\'"]:not([onclick*="reports"])'));
    if (r !== 'owner') hide.push('[onclick^="delCompany("]');
    if (r === 'accountant' || r === 'sales') hide.push('[onclick^="delDoc("]', '#bk-warn', '.mz-start', '.btn[onclick^="exportBackup("]', '.btn[onclick^="delSup("]');
    if (r === 'sales') hide.push('[onclick^="Claims.form("]', '[onclick^="openCredit("]', '.fg:has(>#f-pay-acc)', '#page-inventory [onclick^="stkAdj("]', '#page-inventory [onclick^="stkDel("]', '#page-inventory .card:has(#sk-cost)', '#page-inventory table :is(th,td):nth-child(4)', '#page-inventory table :is(th,td):nth-child(n+6)', '#sk-sum .stat:nth-child(2)');
    css.textContent += hide.join(',') + (hide.length ? '{display:none!important}' : ''); document.head.appendChild(css);
    const at = [...document.querySelectorAll('.sidebar-item')].find((x) => /nav\('prefs'\)/.test(x.getAttribute('onclick') || ''));
    if (at && (r === 'owner' || r === 'manager')) at.insertAdjacentHTML('afterend', '<div class="sidebar-item" translate="no" onclick="nav(\'team\')"><span class="sidebar-ico">👥</span> <span id="tm-nav"></span></div>');
    document.querySelector('.content').insertAdjacentHTML('beforeend', '<div class="page" id="page-team"><div class="page-header" translate="no"><h2 id="tm-t"></h2><p id="tm-d"></p></div><div id="team-out" translate="no"></div></div>');
    const words = () => { const m = r === 'manager'; if ($('tm-nav')) $('tm-nav').textContent = m ? T('سجل النشاط', 'Activity') : T('الموظفون والصلاحيات', 'Staff and roles'); $('tm-t').textContent = '👥 ' + (m ? T('سجل النشاط', 'Activity') : T('الموظفون والصلاحيات', 'Staff and roles')); $('tm-d').textContent = m ? T('منو أضاف أو عدّل شنو، ومتين.', 'Who added or changed what, and when.') : T('أضف موظفينك، وحدد كل واحد يشوف شنو ويعدّل شنو.', 'Add your staff and choose what each person can see and change.'); };
    words(); I18N.onChange(words);
    const n0 = nav; nav = function (pg) { if (BLOCK[r].includes(pg)) { X.toast('⛔ ' + T('الصفحة دي ما ضمن صلاحيتك.', 'This page is not part of your role.')); return; } n0(pg); if (pg === 'team') render(); };
    if (r !== 'owner') safeSnap = async () => {}; // نسخ الجهاز الاحتياطية للمالك فقط
    if (r === 'sales') { const e0 = editDoc; editDoc = function () { if (!Sync.own(viewDocId)) { alert(T('المستند ده عمله زميلك. صلاحيتك تعديل مستنداتك بس.', 'A teammate created this document. You can edit only your own.')); return; } return e0(); }; }
  }
  /* global viewDocId */
  window.Team = {
    blocked: (pg) => (BLOCK[role()] || BLOCK.sales).includes(pg),
    init: (x) => { X = x; }, start, roleName, render, form, all, save, copy, again, cancel, toggle, remove, invited, inviteHead, inviteBody, join, more: () => drawLog(false).catch((e) => alert(ERR(e))),
    tab: (t) => { tab = t; render(); }, leave: () => Cloud.logout(), skip: () => { drop(); location.reload(); }
  };
})();
