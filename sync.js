/* =====================================================================
   المزامنة سجلاً بسجل (v45): كل فاتورة أو عميل أو قيد يُحفظ لوحده، فلا يمسح حفظ مستخدم شغل غيره

   البرنامج يحفظ القوائم كاملة في localStorage كما كان. هنا نقارن القائمة بآخر نسخة وصلت من الخادم (base)
   ونرسل السجلات المتغيرة فقط مع رقم نسختها. الخادم (org_save في update-v45-users.sql) يفحص الصلاحية،
   ويرفض الكتابة فوق نسخة أحدث، ويعطي المستند الجديد رقماً آخر إذا سبقه زميل للرقم نفسه.
   العمليات التي لم يصل ردها محفوظة في cloud_ops:* وتُعاد كما هي بنفس الرقم (oid)، فلا تُطبَّق مرتين.
   ===================================================================== */
(function () {
  'use strict';
  const MAP = ['inv2_seq', 'inv2_custom'], ONE = ['inv2_qterms', 'inv2_seeded', 'inv2_custsync'], LIST = ['inv2_co', 'inv2_cu', 'inv2_doc', 'inv2_stock', 'inv2_exp', 'inv2_support'];
  const shared = (k) => MAP.includes(k) || ONE.includes(k) || LIST.includes(k) || /^inv2_gl[a-z]{2,8}$/.test(k);
  const NEWEST = ['inv2_doc', 'inv2_support']; // الأحدث أولاً
  const T = (a, e) => I18N.T(a, e), J = JSON.stringify;
  const S = Storage.prototype, rawSet = S.setItem, rawDel = S.removeItem, rawGet = S.getItem;
  // المستندات فيها صور، ومساحة المتصفح 5 ميجا فقط: نبقيها في ذاكرة الصفحة، وتُحمَّل من السحابة عند كل فتح.
  // أي قائمة أخرى تمتلئ بها المساحة تنتقل للذاكرة أيضاً بدل أن يتوقف الحفظ.
  const RAM = new Map();
  const disk = {
    get: (k) => (RAM.has(k) ? RAM.get(k) : rawGet.call(localStorage, k)),
    set: (k, v) => {
      if (k !== 'inv2_doc' && !RAM.has(k)) try { rawSet.call(localStorage, k, v); return; } catch (e) { if (!shared(k)) throw e; }
      RAM.set(k, String(v)); rawDel.call(localStorage, k);
    },
    del: (k) => { RAM.delete(k); rawDel.call(localStorage, k); }
  };
  // بيانات العميل عند دخول الدعم تبقى في الذاكرة (X.mem) ولا تختلط ببيانات المدير على هذا الجهاز
  const mem = (k) => (k.startsWith('inv2_') && X && X.mem()) || null;
  const get = (k) => { const m = mem(k); return m ? (m.has(k) ? m.get(k) : null) : disk.get(k); };
  const put = (k, v) => { const m = mem(k); if (m) m.set(k, String(v)); else disk.set(k, v); }, del = (k) => { const m = mem(k); if (m) m.delete(k); else disk.del(k); };
  const parse = (t, f) => { try { const x = JSON.parse(t); return x == null ? f : x; } catch (e) { return f; } };
  const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const rnd = () => Math.random().toString(36).slice(2, 10), tab = 'cloud_ops:' + Date.now().toString(36) + rnd(), sess = rnd() + rnd();
  const key = (k, id) => k + '\n' + id;

  let X = null, base = {}, cursor = 0, pend = new Map(), fly = null, bad = new Map(), failed = new Set(), prev = [], conf = [], sig = null, team = false, on = false, timer = 0, busy = null, touched = false, denied = 0, lost = false;
  let role = 'owner', lastId = 0;
  const own = new Set(); // مستندات أنشأها موظف المبيعات بنفسه

  /* ---------- تفكيك القوائم إلى سجلات ---------- */
  // العملاء والشركات القديمة بلا id، وبعض القوائم فيها id مكرر. يرجع true إذا عدّل
  function ids(k, L, old) {
    if (!Array.isArray(L)) return false;
    const seen = new Set(L.map((x) => x && x.id).filter((x) => x != null).map(String)), used = new Set(); let ch = false;
    L.forEach((x) => {
      if (!x || typeof x !== 'object') return;
      let id = x.id == null || !/^[\w.-]+$/.test(String(x.id)) ? null : String(x.id);
      if (id != null && !used.has(id)) { used.add(id); return; }
      const nm = x.nameAr || x.name || '', dup = id != null, num = typeof x.id === 'number';
      if (!dup && old) for (const [i, b] of old) if (!seen.has(i) && !used.has(i)) { const o = parse(b.s, {}); if ((o.nameAr || o.name) === nm) { id = i; break; } }
      if (id == null || used.has(id)) { let n = 0; do { id = num ? String(x.id + ++n) : 'c' + hash(nm) + (n++ ? '-' + n : ''); } while (used.has(id) || seen.has(id)); }
      x.id = num ? +id : id; used.add(id); ch = true;
    });
    return ch;
  }
  function split(k, text) {
    const m = new Map(); if (text == null) return m;
    if (ONE.includes(k)) { m.set('_', String(text)); return m; }
    const v = parse(text, null); if (!v) return m;
    if (MAP.includes(k)) { Object.keys(v).forEach((i) => { if (v[i] != null) m.set(i, v[i]); }); return m; }
    if (Array.isArray(v)) v.forEach((x) => { if (x && x.id != null) m.set(String(x.id), x); });
    return m;
  }
  const canWrite = (k) => role === 'owner' || role === 'manager' || (role === 'accountant' ? !['inv2_co', 'inv2_custom', 'inv2_seeded', 'inv2_custsync'].includes(k) : ['inv2_doc', 'inv2_cu', 'inv2_seq', 'inv2_stock'].includes(k));

  /* ---------- النسخة الحية داخل البرنامج ---------- */
  /* global companies, customers, documents, stock, supportDocs, EXP, custom, qterms */
  function live(k) {
    try {
      switch (k) {
        case 'inv2_co': return companies; case 'inv2_cu': return customers; case 'inv2_doc': return documents; case 'inv2_stock': return stock;
        case 'inv2_support': return supportDocs; case 'inv2_exp': return EXP; case 'inv2_custom': return custom; case 'inv2_seq': return seqGet();
        default: { const f = Object.keys(Ledger.KEYS).find((x) => Ledger.KEYS[x] === k); return f ? Ledger.data()[f] : null; }
      }
    } catch (e) { return null; } // قبل تشغيل البرنامج
  }
  function patch(k, L, id, d) {
    if (!L) return;
    if (MAP.includes(k)) { if (d == null) delete L[id]; else L[id] = d; return; }
    const i = L.findIndex((x) => x && String(x.id) === id);
    if (d == null) { if (i > -1) L.splice(i, 1); } else if (i > -1) L[i] = d; else if (NEWEST.includes(k)) L.unshift(d); else L.push(d);
  }
  // rows: [[id, d]]  يكتب التغييرات في التخزين وفي ذاكرة البرنامج معاً
  function apply(k, rows) {
    if (!rows.length) return;
    if (ONE.includes(k)) { const d = rows[rows.length - 1][1]; if (d == null) del(k); else put(k, d); if (k === 'inv2_qterms') try { qterms = parse(d, qterms); } catch (e) { /* البرنامج لم يبدأ */ } return; }
    const st = parse(get(k), MAP.includes(k) ? {} : []), lv = on ? live(k) : null;
    rows.forEach(([id, d]) => { patch(k, st, id, d); if (lv && lv !== st) patch(k, lv, id, d == null ? null : parse(J(d), d)); });
    put(k, J(st)); if (/^inv2_gl/.test(k) && window.Ledger && Ledger.fresh) Ledger.fresh();
  }
  const local = (k, id) => { const m = split(k, get(k)); return m.has(id) ? m.get(id) : null; };

  /* ---------- ما الذي تغيّر؟ ---------- */
  function diff(k) {
    const cur = split(k, get(k)), b = base[k] || (base[k] = new Map()), mk = (id, op) => {
      const q = key(k, id), s = J(op); if (failed.delete(q)) { bad.set(q, s); pend.delete(q); } if (bad.get(q) === s) return; const old = pend.get(q);
      if (old && old.s === s) return; bad.delete(q); pend.set(q, { s, op: { oid: rnd() + rnd() + Date.now().toString(36), k, id, ...op } });
    };
    if (!canWrite(k)) return;
    if (!ONE.includes(k) && !MAP.includes(k) && b.size && get(k) == null) return; // القائمة غير موجودة (صفحة أخرى مسحتها)، وهذا ليس حذفاً لكل السجلات
    (NEWEST.includes(k) ? [...cur].reverse() : [...cur]).forEach(([id, d]) => { // الأقدم يُرسل أولاً ليبقى الترتيب
      const o = b.get(id), s = J(d); if (o && o.s === s) { pend.delete(key(k, id)); return; }
      if (!o) { if (role === 'sales' && k === 'inv2_stock') return; mk(id, { d }); return; }
      const op = { d, v: o.v };
      if (k === 'inv2_stock' || k === 'inv2_glset') { const p = parse(o.s, {}), f = {}; Object.keys(d).forEach((x) => { if (J(d[x]) !== J(p[x]) && x !== 'qty' && x !== 'seq') f[x] = d[x]; }); op.f = f; if (k === 'inv2_stock') op.dq = Math.round(((+d.qty || 0) - (+p.qty || 0)) * 1e6) / 1e6; }
      mk(id, op);
    });
    b.forEach((o, id) => { if (!cur.has(id)) mk(id, { d: null, v: o.v }); });
    [...pend.keys()].forEach((q) => { const [kk, id] = q.split('\n'); if (kk === k && !cur.has(id) && !b.has(id)) pend.delete(q); });
  }
  function store() {
    lost = false;
    try {
      if (!pend.size && !fly && !conf.length) del(tab);
      else put(tab, J({ uid: X.uid(), cursor, fly, pend: [...pend.values()].map((x) => x.op), conf }));
    } catch (e) { lost = true; console.warn('cloud_ops', e); } // مساحة المتصفح ممتلئة: تبقى في الذاكرة حتى تصل
  }
  function changed(k) {
    const L = parse(get(k), null);
    if (Array.isArray(L) && ids(k, L, base[k])) { put(k, J(L)); const lv = live(k); if (Array.isArray(lv) && lv.length === L.length) lv.forEach((x, i) => { if (x) x.id = L[i].id; }); }
    diff(k); store(); if (pend.size) soon(k === 'inv2_doc' ? 250 : 900);
  }
  function soon(ms) { clearTimeout(timer); timer = setTimeout(push, ms); }

  /* ---------- الإرسال ---------- */
  async function call(ops, since) { const { data, error } = await X.sb().rpc(X.org() ? 'support_save' : 'org_save', { ...(X.org() && { p_org: X.org() }), p_ops: ops, p_since: since, p_sess: sess }); if (error) throw error; return data.res; }
  function push() { if (busy) return busy.then(() => (pend.size || fly ? push() : null)); busy = push0().finally(() => { busy = null; }); return busy; }
  async function push0() {
    if (!on || X.viewing()) return;
    if (!fly) {
      if (!pend.size) return;
      let size = 0; fly = [];
      for (const [q, p] of pend) { const n = p.s.length; if (fly.length && (size + n > 1500000 || fly.length >= 300)) break; size += n; fly.push(p.op); pend.delete(q); }
      // نفترض نجاحها، حتى يُحسب أي تعديل جديد فوقها
      prev = fly.map((o) => base[o.k].get(o.id));
      fly.forEach((o) => { const b = base[o.k]; if (o.d == null) b.delete(o.id); else b.set(o.id, { v: o.oid, s: J(o.d) }); });
      store();
    }
    X.sync('⏳ ' + T('جاري الحفظ في السحابة...', 'Saving to the cloud...'));
    let res;
    try { res = await call(fly, cursor); } catch (e) {
      console.warn('cloud push', e);
      if (/INACTIVE|42501|permission/i.test((e.message || '') + (e.code || ''))) { if (await X.recheck()) return; }
      X.sync('⚠️ ' + T('لم يُحفظ في السحابة — ستتم إعادة المحاولة', 'Not saved to the cloud yet. Retrying')); soon(15000); return;
    }
    const sent = fly, was = prev, keys = new Set(); fly = null;
    res.forEach((r, i) => { keys.add(sent[i].k); settle(sent[i], r, was[i]); });
    keys.forEach((k) => diff(k)); store();
    if (pend.size) soon(300); else if (!bad.size) X.sync('☁️ ' + T('تم الحفظ ', 'Saved ') + new Date().toLocaleTimeString(T('ar-EG-u-nu-latn', 'en-GB'), { hour: '2-digit', minute: '2-digit' }));
    else X.sync('⚠️ ' + T('في تعديل ما اتحفظ. أعد فتح الصفحة وجرّب تاني', 'One change was not saved. Reload the page and try again'));
    if (res.some((r) => r.num || r.s !== 'ok')) refresh();
    askConf();
  }
  const same = (a, b) => J(a) === J(b);
  function settle(op, r, was) {
    const b = base[op.k], id = op.id, now = local(op.k, id);
    const setBase = (d) => { if (d == null) b.delete(id); else b.set(id, { v: r.ver, s: J(d) }); };
    if (r.s === 'ok') {
      if (op.d == null) return;
      const d = r.d === undefined ? op.d : r.d; setBase(d); if (op.k === 'inv2_doc' && op.v == null) own.add(id);
      if (r.d !== undefined && now != null) {
        if (same(now, op.d)) apply(op.k, [[id, d]]);
        else if (op.k === 'inv2_stock') apply(op.k, [[id, { ...now, qty: Math.round(((+d.qty || 0) + (+now.qty || 0) - (+op.d.qty || 0)) * 1e6) / 1e6 }]]);
        else if (op.k === 'inv2_seq') apply(op.k, [[id, Math.max(now, d)]]);
        else if (r.num) apply(op.k, [[id, { ...now, [op.k === 'inv2_doc' ? 'num' : 'no']: r.num }]]);
      }
      if (r.num) {
        const o = op.d.num || op.d.no; X.toast(T('الرقم ' + o + ' أخده زميلك قبلك، فمستندك بقى رقمه ' + r.num, o + ' was just used by a teammate, so yours is now ' + r.num));
        try { if (op.k === 'inv2_doc' && String(viewDocId) === id && document.querySelector('#view-modal.open')) viewDoc(viewDocId); } catch (e) { /* العرض مقفول */ }
      }
      return;
    }
    if (r.s === 'error') { console.error('org_save', op.k, id, r.m); if (was) b.set(id, was); else b.delete(id); failed.add(key(op.k, id)); return; } // لا نكرر عملية يرفضها الخادم حتى تتغير
    if (r.s === 'denied') {
      setBase(r.d); apply(op.k, [[id, r.d == null ? null : r.d]]);
      if (op.k !== 'inv2_seq' && Date.now() - denied > 4000) { denied = Date.now(); X.toast('⛔ ' + T('صلاحيتك ما بتسمح بالتعديل ده، فرجّعناه زي ما كان.', 'Your role does not allow this change, so it was undone.')); }
      return;
    }
    // تعارض: نعرض نسخة الزميل ونسأل
    setBase(r.gone ? null : r.d); apply(op.k, [[id, r.gone ? null : r.d]]);
    if (op.d == null) X.toast(T('ما اتحذف: ' + (r.by || 'زميلك') + ' عدّل فيه قبل لحظات.', 'Not deleted: ' + (r.by || 'a teammate') + ' just changed it.'));
    else if (op.k === 'inv2_glset') return; // ينشئها البرنامج تلقائياً
    else if (op.k === 'inv2_glacc' || op.k === 'inv2_custom') X.toast(T('زميلك عدّل نفس السجل، فخلينا نسخته. راجعها وعدّل لو محتاج.', 'A teammate changed the same record, so theirs was kept. Please review it.'));
    else conf.push({ k: op.k, id, mine: now != null ? now : op.d, by: r.by || '', gone: !!r.gone });
  }

  /* ---------- الجديد من الزملاء ---------- */
  const editing = () => !!document.querySelector('.overlay.open,.cl-modal:not(#of-pop),#gw,#gd');
  async function pull(first) {
    if (!first && (!on || X.viewing() || editing() || fly)) return;
    const { data, error } = await X.sb().rpc(X.org() ? 'support_pull' : 'org_pull', { ...(X.org() && { p_org: X.org() }), p_since: first ? 0 : cursor });
    if (X.org() && data && data.rows) data.rows.forEach((r) => { r.d = X.clean(r.d); });
    if (error) { if (first) throw error; if (/INACTIVE/.test(error.message)) X.recheck(); return; }
    if (data.new) { if (!first) location.reload(); return data; }
    if (first) { base = {}; cursor = 0; } else if (editing()) return; // فتح نافذة أثناء التحميل
    if (sig != null && data.sig !== sig) { await push(); location.reload(); return; } // تغيّرت صلاحيته
    sig = data.sig; team = data.team; role = sig.split('|')[0];
    const by = {}; let n = 0;
    data.rows.forEach((r) => {
      if (r.me) own.add(r.id);
      const b = base[r.k] || (base[r.k] = new Map()), o = b.get(r.id);
      if (!first && (pend.has(key(r.k, r.id)) || (o && (typeof o.v === 'string' || o.v >= r.v)) || (r.x && !o))) return;
      if (r.x) b.delete(r.id); else b.set(r.id, { v: r.v, s: J(r.d) });
      (by[r.k] = by[r.k] || []).push([r.id, r.x ? null : r.d]); n++;
    });
    if (first) Object.keys(by).forEach((k) => {
      const L = by[k].map((x) => x[1]);
      put(k, ONE.includes(k) ? L[0] : J(MAP.includes(k) ? Object.fromEntries(by[k]) : NEWEST.includes(k) ? L.reverse() : L));
    }); else Object.keys(by).forEach((k) => apply(k, by[k]));
    cursor = data.rev; if (n && !first) refresh();
    return data;
  }
  function refresh() {
    if (!on || editing()) return; const p = document.querySelector('.page.active'); if (!p || /^page-(ai|import|prefs|team)$/.test(p.id)) return;
    const a = document.activeElement; if (touched || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && p.contains(a))) return; // لا نمسح ما يكتبه
    const y = window.scrollY, c = document.querySelector('.content'), cy = c ? c.scrollTop : 0, sb = document.getElementById('sidebar'), op = sb && sb.classList.contains('open');
    try { nav(p.id.slice(5)); } catch (e) { console.warn('refresh', e); }
    if (op) { sb.classList.add('open'); document.getElementById('sb-overlay').classList.add('open'); }
    window.scrollTo(0, y); if (c) c.scrollTop = cy;
  }

  /* ---------- نفس السجل عدّله اثنان ---------- */
  const NAMES = { inv2_doc: ['المستند', 'document'], inv2_cu: ['العميل', 'customer'], inv2_co: ['بيانات الشركة', 'company'], inv2_exp: ['المصروف', 'expense'], inv2_glje: ['القيد', 'entry'], inv2_glsup: ['المورد', 'supplier'], inv2_glbill: ['فاتورة الشراء', 'purchase bill'], inv2_glpay: ['السداد', 'payment'] };
  function askConf() {
    if (!conf.length || !on || document.getElementById('sy-conf')) return;
    if (editing()) { setTimeout(askConf, 1500); return; }
    const c = conf[0], n = NAMES[c.k] || ['السجل', 'record'], lb = c.mine.num || c.mine.no || c.mine.nameAr || c.mine.name || '', who = X.esc(c.by || T('زميلك', 'A teammate'));
    X.modal('sy-conf', '<span translate="no">' + T('تعديل من شخصين', 'Changed by two people') + '</span>', '<div translate="no"><p class="cl-p">' +
      (c.gone ? T('<b>' + who + '</b> حذف ' + n[0] + ' <b>' + X.esc(lb) + '</b> وإنت بتعدّل فيه.', '<b>' + who + '</b> deleted the ' + n[1] + ' <b>' + X.esc(lb) + '</b> while you were editing it.')
        : T('<b>' + who + '</b> حفظ تعديل على ' + n[0] + ' <b>' + X.esc(lb) + '</b> قبلك. النسختين موجودات، اختار البتفضل.', '<b>' + who + '</b> saved a change to the ' + n[1] + ' <b>' + X.esc(lb) + '</b> before you. Choose which version to keep.')) +
      (c.mine.grand != null && !c.gone ? '<br>' + T('الإجمالي عندك: ', 'Your total: ') + X.esc(fmtNum(c.mine.grand)) + ' · ' + T('المحفوظ: ', 'saved total: ') + X.esc(fmtNum((local(c.k, c.id) || {}).grand)) : '') + '</p>' +
      '<div class="cl-row"><button class="cl-btn" onclick="Sync.keep(0)">' + (c.gone ? T('خليه محذوف', 'Leave it deleted') : T('خلي المحفوظ', 'Keep the saved one')) + '</button><button class="cl-btn cl-sec" onclick="Sync.keep(1)">' + (c.gone ? T('رجّعه بتعديلي', 'Bring it back with my change') : T('احفظ تعديلي أنا', 'Use my version')) + '</button></div></div>');
    const x = document.querySelector('#sy-conf .cl-mhead button'); if (x) x.remove();
  }
  function keep(mine) {
    const c = conf.shift(), m = document.getElementById('sy-conf'); if (m) m.remove(); if (!c) return;
    if (mine) { apply(c.k, [[c.id, c.mine]]); diff(c.k); soon(100); }
    store(); refresh(); askConf();
  }

  /* ---------- البداية ---------- */
  // عمليات لم يصل ردها قبل إغلاق الصفحة
  async function recover() {
    const uid = X.uid(), ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('cloud_ops:')) ks.push(k); }
    for (const k of ks) {
      const o = parse(get(k), null); if (!o || o.uid !== uid) { if (!o) del(k); continue; }
      const ops = [...(o.fly || []), ...(o.pend || [])];
      for (let i = 0; i < ops.length; i += 200) {
        const part = ops.slice(i, i + 200), res = await call(part, o.cursor || 0);
        res.forEach((r, j) => { const p = part[j]; if (r.s === 'conflict' && p.d != null && !MAP.includes(p.k)) conf.push({ k: p.k, id: p.id, mine: p.d, by: r.by || '', gone: !!r.gone }); else if (r.s === 'error') console.error('org_save', p, r.m); });
      }
      conf.push(...(o.conf || [])); del(k);
    }
  }
  function records(rows) { // صفوف user_data القديمة → سجلات
    const out = []; let n = 0;
    rows.filter((r) => shared(r.key) && r.value != null).forEach((r) => {
      let v = r.value; const L = parse(v, null); if (Array.isArray(L) && !ONE.includes(r.key)) { ids(r.key, L); v = J(L); n = L.filter((x) => x && typeof x === 'object').length; } else n = -1;
      const m = [...split(r.key, v)]; if (n >= 0 && m.length !== n) throw new Error('migrate ' + r.key + ' ' + m.length + '/' + n);
      if (NEWEST.includes(r.key)) m.reverse(); m.forEach(([id, d]) => out.push({ k: r.key, id, d }));
    });
    return out;
  }
  async function legacyRows() { const { data, error } = await X.sb().from('user_data').select('key,value,updated_at').eq('user_id', X.user().id); if (error) throw error; return (data || []).filter((r) => shared(r.key)); }
  async function migrate() {
    for (let i = 0; i < 4; i++) {
      const rows = await legacyRows(), t = rows.map((r) => r.updated_at).sort((a, b) => new Date(a) - new Date(b) || (a < b ? -1 : 1)).pop() || null;
      const { data, error } = await X.sb().rpc('org_migrate', { p_rows: records(rows), p_count: rows.length, p_seen: t });
      if (error) throw error; if (data !== 'retry') return;
    }
    throw new Error(T('تعذّر تجهيز الحساب، أعد المحاولة', 'Could not prepare the account, please try again'));
  }
  // تعديلات حفظتها صفحة قديمة (قبل v45) على هذا الجهاز ولم تُرفع: نقارنها بالنسخة القديمة ونرسل الفرق فقط
  async function legacyDirty(keys) {
    const fr = await legacyRows(), ops = [], tag = 'legacy-' + rnd() + rnd() + '-';
    keys.forEach((k) => {
      const f = fr.find((r) => r.key === k), A = new Map(records(f ? [f] : []).map((x) => [x.id, x.d])), B = new Map(records([{ key: k, value: get(k) }]).map((x) => [x.id, x.d]));
      B.forEach((d, id) => { if (!A.has(id)) ops.push({ k, id, d }); else if (!same(A.get(id), d)) { const o = { k, id, d, v: 1 }; if (k === 'inv2_stock') { o.dq = (+d.qty || 0) - (+A.get(id).qty || 0); o.f = d; } if (k === 'inv2_glset') o.f = d; ops.push(o); } });
      A.forEach((d, id) => { if (!B.has(id)) ops.push({ k, id, d: null, v: 1 }); });
    });
    if (ops.length) put(tab + 'L', J({ uid: X.user().id, cursor: 0, pend: ops.map((o, i) => ({ oid: tag + i, ...o })) }));
  }
  // يرجع بعد أن تصير بيانات الحساب في localStorage جاهزة للبرنامج
  async function load({ dirty, clear, pushOld }) {
    let d = await pull(true);
    if (d.new && X.org()) throw new Error(T('الحساب ده لسه ما اتجهز للتعديل. خلي العميل يفتح البرنامج مرة واحدة، وبعدها جرّب تاني.', 'This account is not ready for editing yet. Ask the customer to open the program once, then try again.'));
    if (d.new) { await pushOld(); await migrate(); } else { if (dirty.length) await legacyDirty(dirty); }
    await recover(); clear(); d = await pull(true); if (d.new) throw new Error('NOT_MIGRATED');
  }
  function start() {
    on = true;
    let last = Date.now(); const go = () => { last = Date.now(); return pull().catch(() => {}); };
    setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - last >= (team || role !== 'owner' ? 15000 : 60000) - 500) go(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') go(); });
    window.addEventListener('beforeunload', (e) => { if (lost && (pend.size || fly)) e.preventDefault(); }); // تعديل كبير لم يصل للسحابة ولم تسعه مساحة المتصفح
    document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('.page')) touched = true; }, true);
    const n0 = nav; nav = function (pg) { touched = false; return n0(pg); };
    // لا يُطبع ولا يُرسل مستند قبل تثبيت رقمه
    const wait = (f, idOf) => function (...a) {
      const q = key('inv2_doc', String(idOf(a))), hot = () => pend.has(q) || (fly && fly.some((o) => key(o.k, o.id) === q)); if (!hot()) return f.apply(this, a);
      return push().then(() => (hot() && (team || role !== 'owner') ? alert(T('رقم المستند لسه ما اتأكد لأن النت مقطوع. جرّب بعد ما يرجع الاتصال.', 'The document number is not confirmed yet because you are offline. Try again once connected.')) : f.apply(this, a)));
    };
    printDoc = wait(printDoc, () => viewDocId); waSend = wait(waSend, (a) => a[0]); Mail.open = wait(Mail.open, (a) => a[0]);
    askConf(); if (pend.size) soon(500);
  }
  /* global nav:writable, printDoc:writable, waSend:writable, viewDocId, viewDoc, fmtNum, seqGet */
  window.Sync = {
    disk, init: (x) => { X = x; }, own: (id) => own.has(String(id)), role: () => role, shared, load, start, changed, push, pull, refresh, keep, records,
    flush: async () => { clearTimeout(timer); if (on && (pend.size || fly)) await push(); }, idle: () => !pend.size && !fly && !conf.length, poke: () => { if (pend.size || fly) soon(100); },
    // معرّف فريد حتى لو أضاف اثنان في نفس اللحظة
    id: () => (lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)))
  };
})();
