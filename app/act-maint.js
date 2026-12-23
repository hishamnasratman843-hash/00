/* =====================================================================
   ACT MAINT — تطوير قسم الصيانة + عمّال اليومية + سجل العمليات
   (A) أدوات مشتركة  (B) نموذج استلام جهاز  (C) الفاتورة والواتساب
===================================================================== */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; };
  const fmt = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hhmm = d => pad((d || new Date()).getHours()) + ':' + pad((d || new Date()).getMinutes());
  const today = () => ymd(new Date());
  const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = v => { try { const d = new Date(String(v).length <= 10 ? v + 'T12:00:00' : v); return isNaN(d) ? '' : DAYS[d.getDay()]; } catch (_) { return ''; } };
  const dayOf = v => { try { const d = new Date(v); return isNaN(d) ? '' : ymd(d); } catch (_) { return ''; } };
  const niceDT = v => { try { const d = new Date(v); return isNaN(d) ? '' : dayName(v) + ' ' + d.toLocaleDateString('en-GB') + ' • ' + hhmm(d); } catch (_) { return ''; } };
  const uid = () => (window.actCurrentUid ? window.actCurrentUid() : 'guest');
  const K = n => 'actPhoneManager_' + n + '_' + uid();
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  const wr = (k, v) => { const s = JSON.stringify(v); try { localStorage.setItem(k, s); } catch (_) { alert('مساحة التخزين ممتلئة.'); return false; } try { window.actSaveCloud && window.actSaveCloud(k, s); } catch (_) {} return true; };
  const rid = p => p + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  const U = () => window.actProUtil || {};
  const activeW = () => { try { return JSON.parse(sessionStorage.getItem('actActiveWorker') || 'null'); } catch (_) { return null; } };
  const staffS = () => { try { return JSON.parse(sessionStorage.getItem('actAccessSession') || 'null'); } catch (_) { return null; } };
  const actor = () => { const ss = staffS(); if (ss && ss.type === 'staff' && ss.name) return ss.name; if (ss && ss.type === 'mgr') { const a0 = activeW(); if (!(a0 && a0.name)) return 'المدير'; } const a = activeW(); if (a && a.name) return a.name; try { return U().userName ? (U().userName() || 'المدير') : 'المدير'; } catch (_) { return 'المدير'; } };
  const shop = () => { try { return U().shopName ? U().shopName() : 'ACT Shop'; } catch (_) { return 'ACT Shop'; } };
  const DEVS = () => (window.actData ? window.actData.devices() : []);
  const ST = { pending: 'maintenance-pending', ready: 'maintenance-ready', failed: 'maintenance-failed', delivered: 'maintenance-delivered' };
  const ST_LABEL = { 'maintenance-pending': 'قيد الإصلاح', 'maintenance-ready': 'جاهز', 'maintenance-failed': 'لم يتم الإصلاح', 'maintenance-delivered': 'تم التسليم' };
  const stOf = d => { const r = String((d && (d.category || d.status)) || ''); if (ST_LABEL[r]) return r; const m = { 'قيد الإصلاح': ST.pending, 'جاهز': ST.ready, 'لم يتم الإصلاح': ST.failed, 'مرفوض / لم يتم الإصلاح': ST.failed, 'تم التسليم': ST.delivered }; return m[r] || ST.pending; };
  const isMaint = d => d && (d.section === 'maintenance' || (d.category && String(d.category).indexOf('maintenance') === 0));
  window.actMaintUtil = { $, esc, num, fmt, ymd, today, dayName, dayOf, niceDT, K, rd, wr, rid, actor, activeW, shop, DEVS, ST, ST_LABEL, stOf, isMaint, hhmm, DAYS };

  /* ---------- إعدادات الصيانة ---------- */
  const cfgKey = () => K('maintcfg');
  const cfg = () => Object.assign({ receptionPct: 5, autoWhatsApp: true }, rd(cfgKey(), {}));
  window.actMaintCfg = { get: cfg, set: c => wr(cfgKey(), c) };

  /* ---------- سجل العمليات الدائم ---------- */
  const logKey = () => K('actlog');
  function logEvent(type, title, detail, extra) {
    const a = rd(logKey(), []); const now = new Date();
    a.unshift(Object.assign({ id: rid('ev'), ts: now.toISOString(), day: ymd(now), type: type, title: title, detail: detail || '', by: actor() }, extra || {}));
    wr(logKey(), a.slice(0, 20000));
  }
  window.actLogEvent = logEvent;
  window.actLogOperation = function (op) { if (!op) return; logEvent('op:' + (op.type || 'general'), op.title || 'عملية', op.details || '', { amount: op.amount == null ? null : op.amount, icon: op.icon || '' }); const a = activeW(); if (a && window.actWorkers) { try { window.actWorkers.addOp(a.id, { type: op.title || 'عملية', desc: op.details || '', amount: 0, silent: true }); } catch (_) {} } };

  /* ---------- الأجهزة والموديلات ---------- */
  const BRANDS = [['samsung', 'سامسونج', 'Samsung'], ['apple', 'آيفون', 'iPhone'], ['infinix', 'إنفينكس', 'Infinix'], ['tecno', 'تكنو', 'Tecno'], ['oppo', 'أوبو', 'Oppo'], ['realme', 'ريلمي', 'Realme'], ['xiaomi', 'شاومي', 'Xiaomi'], ['redmi', 'ريدمي', 'Redmi'], ['poco', 'بوكو', 'Poco'], ['huawei', 'هواوي', 'Huawei'], ['honor', 'أونور', 'Honor'], ['vivo', 'فيفو', 'Vivo'], ['nokia', 'نوكيا', 'Nokia'], ['motorola', 'موتورولا', 'Motorola'], ['itel', 'آيتل', 'Itel'], ['lenovo', 'لينوفو', 'Lenovo'], ['sony', 'سوني', 'Sony'], ['oneplus', 'ون بلس', 'OnePlus'], ['pixel', 'جوجل', 'Pixel'], ['tablet', 'تابلت', 'Tablet'], ['other', 'أخرى', 'Other']];
  const MODELS = {
    samsung: ['Galaxy A03', 'Galaxy A04', 'Galaxy A05', 'Galaxy A12', 'Galaxy A13', 'Galaxy A14', 'Galaxy A15', 'Galaxy A23', 'Galaxy A24', 'Galaxy A25', 'Galaxy A32', 'Galaxy A33', 'Galaxy A34', 'Galaxy A35', 'Galaxy A52', 'Galaxy A53', 'Galaxy A54', 'Galaxy S21', 'Galaxy S22', 'Galaxy S23', 'Galaxy S24', 'Galaxy Note 20', 'Galaxy M13', 'Galaxy M14'],
    apple: ['iPhone 7', 'iPhone 8', 'iPhone X', 'iPhone XR', 'iPhone XS Max', 'iPhone 11', 'iPhone 11 Pro', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 14', 'iPhone 14 Pro', 'iPhone 15', 'iPhone 15 Pro', 'iPhone 16'],
    infinix: ['Hot 10', 'Hot 11', 'Hot 12', 'Hot 20', 'Hot 30', 'Hot 40', 'Smart 6', 'Smart 7', 'Smart 8', 'Note 12', 'Note 30', 'Zero 20'],
    tecno: ['Spark 8', 'Spark 10', 'Spark 20', 'Camon 19', 'Camon 20', 'Pova 4'],
    oppo: ['A15', 'A16', 'A17', 'A54', 'A57', 'A58', 'Reno 7', 'Reno 8'],
    realme: ['C11', 'C21', 'C25', 'C35', 'C53', 'C55', 'Realme 8', 'Realme 9', 'Realme 10', 'Realme 11'],
    xiaomi: ['Mi 11', 'Mi 12', '12T', '13T', 'Note 12'], redmi: ['Redmi 9', 'Redmi 10', 'Redmi 12', 'Note 10', 'Note 11', 'Note 12', 'Note 13'], poco: ['X3 Pro', 'X5', 'F5'],
    huawei: ['Y6', 'Y7', 'Y9', 'Nova 7i', 'P30', 'P40'], vivo: ['Y12', 'Y20', 'Y21', 'Y33', 'V21', 'V23'], honor: ['X6', 'X7', 'X8', 'X9'], nokia: ['C20', 'C30', 'G10', 'G21']
  };
  const brandName = (k, other) => k === 'other' ? String(other || '').trim() : ((BRANDS.find(b => b[0] === k) || [])[2] || '');
  const brandAr = k => (BRANDS.find(b => b[0] === k) || [])[1] || '';
  const LOCKS = [['none', 'بدون قفل', '🔓'], ['password', 'كلمة سر', '🔑'], ['pin', 'رقم سري PIN', '🔢'], ['pattern', 'نمط (Pattern)', '🔷'], ['fingerprint', 'بصمة فقط', '🖐️'], ['face', 'وجه', '🙂']];
  const ACCS = ['شريحة', 'كارت ميموري', 'كفر / جراب', 'جلاس / سكرينة', 'شاحن', 'كابل', 'سماعة', 'علبة الجهاز', 'قلم'];
  const CONDS = ['ممتاز', 'خدوش', 'كسر في الشاشة', 'كسر في الجسم', 'دخل ماء / رطوبة', 'سبق فتحه / صيانة', 'مفيش بطارية'];
  const QUICK = [['charging', 'الشحن', '🔌'], ['sound', 'الصوت', '🔊'], ['camera', 'الكاميرا', '📷'], ['fingerprint', 'البصمة', '🖐️'], ['touch', 'اللمس', '👆'], ['screen', 'الشاشة', '📱'], ['network', 'الشبكة / الواي فاي', '📶'], ['buttons', 'الأزرار', '🔘']];
  const FAULTS = [
    { k: 'screen', l: 'شاشة', i: '📺', cats: ['screens'] },
    { k: 'battery', l: 'بطارية', i: '🔋', cats: ['batteries'] },
    { k: 'port', l: 'فيش شحن / سوكت', i: '⚡', cats: ['sockets', 'flat_charge', 'flats'] },
    { k: 'camera', l: 'كاميرا', i: '📷', cats: ['cameras', 'flats'] },
    { k: 'speaker', l: 'سماعة / مايك', i: '🔊', cats: ['speakers_int', 'mics', 'flats'] },
    { k: 'back', l: 'غطاء خلفي', i: '🔙', cats: ['backs'] },
    { k: 'buttons', l: 'زراير / باور', i: '🔘', cats: ['flat_power', 'flats'] },
    { k: 'finger', l: 'بصمة', i: '🖐️', cats: ['flats'], kw: /بصم/ },
    { k: 'body', l: 'شاسيه / إطار', i: '📱', cats: ['chassis'] },
    { k: 'board', l: 'بورد / آي سي', i: '🧩', cats: ['boards', 'ics'] },
    { k: 'soft', l: 'سوفت وير / فورمات', i: '💿' },
    { k: 'water', l: 'ماء / سوائل', i: '💧' },
    { k: 'network', l: 'شبكة / شريحة', i: '📶' },
    { k: 'other', l: 'عطل آخر', i: '🛠️' }
  ];
  const faultDef = k => FAULTS.find(f => f.k === k);

  function stockRows() { try { return window.actAccessoryStore ? window.actAccessoryStore.read() : []; } catch (_) { return []; } }
  function catOf(r) { const C = window.actAccessoryCats; if (C && C.catOf) return C.catOf(r); return r.category || r.subCategory || r.sub || ''; }
  function partsFor(fk, hint) {
    const d = faultDef(fk); if (!d || !d.cats) return [];
    const hs = String(hint || '').toLowerCase().split(/\s+/).filter(x => x.length > 1);
    const list = stockRows().filter(r => d.cats.indexOf(catOf(r)) >= 0 && (!d.kw || d.kw.test(String(r.name || '').toLowerCase())));
    const score = r => hs.reduce((t, h) => t + (String(r.name || '').toLowerCase().indexOf(h) >= 0 ? 1 : 0), 0);
    return list.sort((a, b) => score(b) - score(a) || String(a.name).localeCompare(String(b.name), 'ar')).slice(0, 80);
  }
  window.actMaintParts = { partsFor, faultDef, FAULTS };

  /* ---------- ضغط الصور ---------- */
  function compress(file, cb) {
    const rdr = new FileReader();
    rdr.onload = () => { const img = new Image(); img.onload = () => { const sc = Math.min(1, 600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.55)); }; img.onerror = () => cb(''); img.src = rdr.result; };
    rdr.onerror = () => cb(''); rdr.readAsDataURL(file);
  }

  /* =====================================================================
     (B) نموذج استلام جهاز للصيانة
  ===================================================================== */
  let F = null, defStatus = ST.pending;
  const newState = def => ({ brand: '', brandOther: '', model: '', customer: '', phone: '', serial: '', lock: { type: 'none', secret: '' }, acc: [], accNote: '', cond: [], condNote: '', quick: {}, faults: {}, faultText: '', recv: '', recvOther: '', labor: '', partsTotal: '', partsManual: false, extraName: '', extraFee: '', deposit: '', status: def || ST.pending, photo: '', notes: '', date: today(), time: hhmm() });
  function people() {
    const out = [];
    try { (window.actData ? window.actData.employees() : []).forEach(e => { if (e && e.name) out.push({ id: 'emp:' + e.id, name: e.name, kind: 'موظف' }); }); } catch (_) {}
    try { (window.actWorkers ? window.actWorkers.list() : []).forEach(w => { if (w.active !== false) out.push({ id: 'wrk:' + w.id, name: w.name, kind: w.role || 'عامل يومية' }); }); } catch (_) {}
    return out;
  }
  window.actMaintPeople = people;
  function selectedParts() {
    const rows = stockRows(); const out = [];
    Object.keys(F.faults).forEach(k => { const f = F.faults[k]; if (f && f.part) { const r = rows.find(x => String(x.id) === String(f.part)); if (r) out.push({ fault: k, id: r.id, name: r.name, price: num(r.price), cost: num(r.cost), qty: num(r.quantity) }); } });
    return out;
  }
  function calc() {
    const parts = selectedParts(); const pSum = parts.reduce((t, p) => t + p.price, 0); const pCost = parts.reduce((t, p) => t + p.cost, 0);
    const partsTotal = F.partsManual ? num(F.partsTotal) : pSum; const labor = num(F.labor), extra = num(F.extraFee), total = labor + partsTotal + extra;
    return { parts, pSum, pCost, partsTotal, labor, extra, total, rest: total - num(F.deposit) };
  }
  const sec = (n, ic, t, sub, body) => '<section class="am-sec"><div class="am-sh"><span class="am-n">' + n + '</span><div><b>' + ic + ' ' + t + '</b><small>' + sub + '</small></div></div>' + body + '</section>';
  const chip = (on, attr, label) => '<button type="button" class="am-chip' + (on ? ' on' : '') + '" ' + attr + '>' + label + '</button>';

  function formHtml() {
    const c = calc(); const pp = people();
    const brands = '<div class="am-brands">' + BRANDS.map(b => '<button type="button" class="am-brand' + (F.brand === b[0] ? ' on' : '') + '" data-am-brand="' + b[0] + '"><b>' + b[1] + '</b><small>' + b[2] + '</small></button>').join('') + '</div>' + (F.brand === 'other' ? '<input class="am-in" data-am-f="brandOther" placeholder="اكتب نوع الجهاز" value="' + esc(F.brandOther) + '">' : '');
    const dl = '<datalist id="am-models">' + (MODELS[F.brand] || []).map(m => '<option value="' + esc(m) + '">').join('') + '</datalist>';
    const lockBody = '<div class="am-chips">' + LOCKS.map(l => chip(F.lock.type === l[0], 'data-am-lock="' + l[0] + '"', l[2] + ' ' + l[1])).join('') + '</div>' +
      (F.lock.type === 'password' || F.lock.type === 'pin' ? '<input class="am-in" data-am-lockv placeholder="' + (F.lock.type === 'pin' ? 'اكتب الرقم السري' : 'اكتب كلمة السر') + '" value="' + esc(F.lock.secret) + '" inputmode="' + (F.lock.type === 'pin' ? 'numeric' : 'text') + '">' : '') +
      (F.lock.type === 'pattern' ? '<div class="am-pat">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => { const idx = String(F.lock.secret || '').split('-').indexOf(String(n)); return '<button type="button" class="am-dot' + (idx >= 0 ? ' on' : '') + '" data-am-dot="' + n + '">' + (idx >= 0 ? idx + 1 : '') + '</button>'; }).join('') + '</div><div class="am-patinfo">الترتيب: <b>' + esc(F.lock.secret || '—') + '</b> <button type="button" class="am-lnk" data-am-patreset>مسح</button></div>' : '');
    const quick = '<div class="am-quick">' + QUICK.map(q => { const v = F.quick[q[0]] || ''; return '<button type="button" class="am-q ' + (v || 'na') + '" data-am-q="' + q[0] + '"><span>' + q[2] + '</span><b>' + q[1] + '</b><em>' + (v === 'ok' ? '✅ يعمل' : v === 'bad' ? '❌ لا يعمل' : '➖ لم يُفحص') + '</em></button>'; }).join('') + '</div><button type="button" class="am-lnk" data-am-allok>✅ الكل يعمل</button>';
    const faultChips = '<div class="am-chips">' + FAULTS.map(f => chip(!!F.faults[f.k], 'data-am-fault="' + f.k + '"', f.i + ' ' + f.l)).join('') + '</div>';
    const hint = brandName(F.brand, F.brandOther) + ' ' + F.model;
    const partRows = Object.keys(F.faults).map(k => {
      const d = faultDef(k); if (!d || !d.cats) return ''; const list = partsFor(k, hint); const cur = F.faults[k].part || '';
      return '<div class="am-part"><div class="am-pt">' + d.i + ' ' + d.l + '<small>اختر القطعة من المخزون — هتتخصم تلقائيًا</small></div><select class="am-in" data-am-part="' + k + '"><option value="">— بدون قطعة من المخزون —</option>' + list.map(r => '<option value="' + esc(r.id) + '"' + (String(cur) === String(r.id) ? ' selected' : '') + (num(r.quantity) <= 0 ? ' disabled' : '') + '>' + esc(r.name) + ' • المتاح ' + num(r.quantity) + ' • ' + fmt(r.price) + ' ج</option>').join('') + '</select>' + (list.length ? '' : '<small class="am-warn">لا توجد قطع من هذا النوع في المخزون — أضفها من قسم الإكسسوارات.</small>') + '</div>';
    }).join('');
    const recvOpts = '<option value="">— اختر الموظف المستلم —</option>' + pp.map(p => '<option value="' + esc(p.id) + '"' + (F.recv === p.id ? ' selected' : '') + '>' + esc(p.name) + ' (' + esc(p.kind) + ')</option>').join('') + '<option value="other"' + (F.recv === 'other' ? ' selected' : '') + '>اسم آخر...</option>';
    return dl +
      sec(1, '👤', 'بيانات العميل', 'الاسم ورقم الواتساب لإرسال الفاتورة والتنبيهات',
        '<div class="am-grid"><label>اسم العميل<input class="am-in" data-am-f="customer" value="' + esc(F.customer) + '" placeholder="الاسم بالكامل"></label><label>رقم الواتساب<input class="am-in" data-am-f="phone" value="' + esc(F.phone) + '" placeholder="01xxxxxxxxx" inputmode="tel"></label></div>') +
      sec(2, '📱', 'الجهاز', 'اختر نوع الجهاز ثم اكتب الموديل', brands + '<div class="am-grid"><label>الموديل<input class="am-in" list="am-models" data-am-f="model" value="' + esc(F.model) + '" placeholder="مثال: Galaxy A54"></label><label>IMEI / السيريال<input class="am-in" data-am-f="serial" value="' + esc(F.serial) + '" placeholder="اختياري"></label></div><label class="am-photo">📷 صورة الجهاز<input type="file" accept="image/*" data-am-photo>' + (F.photo ? '<img src="' + F.photo + '" alt="">' : '') + '</label>') +
      sec(3, '🔐', 'قفل الجهاز', 'علشان الفني يقدر يفتح الجهاز ويختبره', lockBody) +
      sec(4, '🎒', 'المرفقات اللي جت مع الجهاز', 'اختر كل حاجة سلّمها العميل', '<div class="am-chips">' + ACCS.map(a => chip(F.acc.indexOf(a) >= 0, 'data-am-acc="' + esc(a) + '"', a)).join('') + '</div><input class="am-in" data-am-f="accNote" value="' + esc(F.accNote) + '" placeholder="مرفقات أخرى (اختياري)">') +
      sec(5, '🩺', 'حالة الجهاز عند الاستلام والفحص السريع', 'سجّل الحالة قبل الصيانة لحماية حقك وحق العميل', '<div class="am-chips">' + CONDS.map(a => chip(F.cond.indexOf(a) >= 0, 'data-am-cond="' + esc(a) + '"', a)).join('') + '</div><input class="am-in" data-am-f="condNote" value="' + esc(F.condNote) + '" placeholder="ملاحظات على الشكل الخارجي (اختياري)">' + quick) +
      sec(6, '🛠️', 'العطل وقطع الغيار', 'اختر العطل — والقطعة بتتخصم من المخزون وتتسجل', faultChips + partRows + '<textarea class="am-in" rows="2" data-am-f="faultText" placeholder="وصف إضافي للعطل (اختياري)">' + esc(F.faultText) + '</textarea>') +
      sec(7, '🧾', 'الاستلام والحساب', 'مين استلم الجهاز + المصنعية وقطع الغيار', '<div class="am-grid"><label>الموظف المستلم<select class="am-in" data-am-f="recv">' + recvOpts + '</select></label>' + (F.recv === 'other' ? '<label>اسم المستلم<input class="am-in" data-am-f="recvOther" value="' + esc(F.recvOther) + '"></label>' : '<label>التاريخ والوقت<input class="am-in" type="datetime-local" data-am-dt value="' + F.date + 'T' + F.time + '"></label>') + '</div>' +
        '<div class="am-grid"><label>المصنعية (أجرة الصيانة)<input class="am-in" data-am-f="labor" value="' + esc(F.labor) + '" inputmode="decimal" placeholder="0"></label><label>قطع الغيار (تلقائي ويمكن تعديله)<input class="am-in" data-am-f="partsTotal" value="' + (F.partsManual ? esc(F.partsTotal) : (c.pSum || '')) + '" inputmode="decimal" placeholder="0"></label><label>اسم فني/عامل آخر (اختياري)<input class="am-in" data-am-f="extraName" value="' + esc(F.extraName) + '"></label><label>أجره<input class="am-in" data-am-f="extraFee" value="' + esc(F.extraFee) + '" inputmode="decimal" placeholder="0"></label><label>العربون المدفوع<input class="am-in" data-am-f="deposit" value="' + esc(F.deposit) + '" inputmode="decimal" placeholder="0"></label><label>حالة الجهاز<select class="am-in" data-am-f="status">' + [ST.pending, ST.ready, ST.failed, ST.delivered].map(s => '<option value="' + s + '"' + (F.status === s ? ' selected' : '') + '>' + ST_LABEL[s] + '</option>').join('') + '</select></label></div><textarea class="am-in" rows="2" data-am-f="notes" placeholder="ملاحظات للصيانة (اختياري)">' + esc(F.notes) + '</textarea>');
  }
  function totalBar() { const c = calc(); return '<div class="am-tot"><div><small>المصنعية</small><b id="am-t-l">' + fmt(c.labor) + '</b></div><div><small>قطع الغيار</small><b id="am-t-p">' + fmt(c.partsTotal) + '</b></div><div><small>أجر آخر</small><b id="am-t-e">' + fmt(c.extra) + '</b></div><div class="big"><small>الإجمالي</small><b id="am-t-t">' + fmt(c.total) + ' ج</b></div><div><small>المتبقي</small><b id="am-t-r">' + fmt(c.rest) + '</b></div></div>'; }
  function paintTotals() { const c = calc(); const set = (id, v) => { const e = $(id); if (e) e.textContent = v; }; set('am-t-l', fmt(c.labor)); set('am-t-p', fmt(c.partsTotal)); set('am-t-e', fmt(c.extra)); set('am-t-t', fmt(c.total) + ' ج'); set('am-t-r', fmt(c.rest)); }
  function mount() {
    let m = $('am-modal'); const first = !m;
    if (!m) { m = document.createElement('div'); m.id = 'am-modal'; m.className = 'am-modal'; m.setAttribute('dir', 'rtl'); document.body.appendChild(m); m.addEventListener('click', onClick); m.addEventListener('input', onInput); m.addEventListener('change', onChange); document.documentElement.classList.add('sa-lock'); }
    const body = m.querySelector('.am-body'); const st = body ? body.scrollTop : 0;
    m.innerHTML = '<div class="am-box"><div class="am-top"><div><b>🔧 استلام جهاز للصيانة</b><small>املأ البيانات بدقة — كل حاجة بتتسجل باسم المستلم</small></div><button type="button" class="am-x" data-am-close aria-label="إغلاق">✕</button></div><div class="am-body">' + formHtml() + '</div><div class="am-foot">' + totalBar() + '<div class="am-acts"><button type="button" class="am-save" data-am-save>💾 حفظ وإرسال الفاتورة</button><button type="button" class="am-cancel" data-am-close>إلغاء</button></div></div></div>';
    const nb = m.querySelector('.am-body'); if (!first) nb.scrollTop = st;
  }
  function closeForm() { const m = $('am-modal'); if (m) m.remove(); document.documentElement.classList.remove('sa-lock'); F = null; }
  function onInput(e) {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.amF) { const k = t.dataset.amF; if (k === 'partsTotal') { F.partsManual = true; F.partsTotal = t.value; } else F[k] = t.value; if (/labor|partsTotal|extraFee|deposit/.test(k)) paintTotals(); }
    if (t.hasAttribute('data-am-lockv')) F.lock.secret = t.value;
  }
  function onChange(e) {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.amF === 'recv' || t.dataset.amF === 'status') { F[t.dataset.amF] = t.value; if (t.dataset.amF === 'recv') mount(); return; }
    if (t.hasAttribute('data-am-dt')) { const v = String(t.value || '').split('T'); if (v[0]) F.date = v[0]; if (v[1]) F.time = v[1]; return; }
    if (t.dataset.amPart) { const k = t.dataset.amPart; F.faults[k] = { part: t.value }; F.partsManual = false; mount(); return; }
    if (t.hasAttribute('data-am-photo') && t.files && t.files[0]) compress(t.files[0], url => { F.photo = url; mount(); });
  }
  function onClick(e) {
    const t = e.target.closest ? e.target.closest('button,[data-am-close]') : null; if (!t) { if (e.target.id === 'am-modal') return; return; }
    const d = t.dataset;
    if (d.amClose !== undefined) { if (confirm('إغلاق النموذج؟ البيانات اللي كتبتها هتتمسح.')) closeForm(); return; }
    if (d.amSave !== undefined) { saveForm(); return; }
    if (d.amBrand) { F.brand = d.amBrand; if (d.amBrand !== 'other') F.brandOther = ''; mount(); return; }
    if (d.amLock) { F.lock = { type: d.amLock, secret: '' }; mount(); return; }
    if (d.amDot) { const seq = String(F.lock.secret || '').split('-').filter(Boolean); if (seq.indexOf(d.amDot) < 0) seq.push(d.amDot); F.lock.secret = seq.join('-'); mount(); return; }
    if (d.amPatreset !== undefined) { F.lock.secret = ''; mount(); return; }
    if (d.amAcc) { const i = F.acc.indexOf(d.amAcc); if (i >= 0) F.acc.splice(i, 1); else F.acc.push(d.amAcc); mount(); return; }
    if (d.amCond) { const i = F.cond.indexOf(d.amCond); if (i >= 0) F.cond.splice(i, 1); else F.cond.push(d.amCond); mount(); return; }
    if (d.amQ) { const cur = F.quick[d.amQ] || ''; F.quick[d.amQ] = cur === '' ? 'ok' : cur === 'ok' ? 'bad' : ''; mount(); return; }
    if (d.amAllok !== undefined) { QUICK.forEach(q => { F.quick[q[0]] = 'ok'; }); mount(); return; }
    if (d.amFault) { if (F.faults[d.amFault]) delete F.faults[d.amFault]; else F.faults[d.amFault] = { part: '' }; F.partsManual = false; mount(); return; }
  }

  function saveForm() {
    const bn = brandName(F.brand, F.brandOther);
    if (!bn) { alert('اختر نوع الجهاز (سامسونج / آيفون / إنفينكس ...).'); return; }
    if (!F.model.trim()) { alert('اكتب موديل الجهاز.'); return; }
    if (!F.customer.trim()) { alert('اكتب اسم العميل.'); return; }
    const faultKeys = Object.keys(F.faults);
    if (!faultKeys.length && !F.faultText.trim()) { alert('اختر العطل أو اكتبه.'); return; }
    let recvName = '', recvId = '';
    if (F.recv === 'other') recvName = F.recvOther.trim(); else if (F.recv) { const p = people().find(x => x.id === F.recv); if (p) { recvName = p.name; recvId = p.id; } }
    if (!recvName) { alert('اختر الموظف المستلم للجهاز.'); return; }
    const c = calc(); const consumed = [];
    for (let i = 0; i < c.parts.length; i++) {
      const p = c.parts[i]; let r = { matched: false, ok: true };
      try { if (window.actAccessoryConsumeSale) r = window.actAccessoryConsumeSale(p.name, 1); } catch (_) {}
      if (r.matched && !r.ok) { consumed.forEach(n => { try { window.actAccessoryRestoreSale && window.actAccessoryRestoreSale(n, 1); } catch (_) {} }); alert('القطعة «' + p.name + '» نفدت من المخزون. اختر قطعة أخرى أو شيلها.'); return; }
      if (r.matched && r.ok) { consumed.push(p.name); p.deducted = true; } else p.deducted = false;
    }
    const now = new Date(); const created = new Date(F.date + 'T' + F.time + ':00'); const when = isNaN(created) ? now : created;
    const faults = faultKeys.map(k => { const d = faultDef(k); const part = c.parts.find(p => p.fault === k) || null; return { key: k, label: d.l, part: part ? { id: part.id, name: part.name, price: part.price, cost: part.cost, deducted: !!part.deducted } : null }; });
    const dev = {
      id: rid('device'), number: Date.now(), phoneName: (F.model.trim().toLowerCase().indexOf(bn.toLowerCase()) === 0 ? F.model.trim() : (bn + ' ' + F.model.trim())).trim(), brand: bn, model: F.model.trim(),
      customerName: F.customer.trim(), customerPhone: F.phone.trim(), serialNumber: F.serial.trim(), receiveDate: F.date, receiveTime: F.time,
      problem: faults.map(f => f.label).concat(F.faultText.trim() ? [F.faultText.trim()] : []).join(' + '), changedParts: c.parts.map(p => p.name).join('، '),
      price: String(c.total), notes: F.notes.trim(), photo: F.photo || '', category: F.status, section: 'maintenance', status: ST_LABEL[F.status], createdAt: now.toISOString(),
      lock: { type: F.lock.type, secret: F.lock.secret }, accessories: F.acc.slice(), accessoriesNote: F.accNote.trim(), condition: F.cond.slice(), conditionNote: F.condNote.trim(),
      quick: Object.assign({}, F.quick), faults: faults, faultText: F.faultText.trim(),
      receivedBy: { id: recvId, name: recvName }, labor: c.labor, partsTotal: c.partsTotal, partsCost: c.pCost, extraName: F.extraName.trim(), extraFee: c.extra, total: c.total, deposit: num(F.deposit),
      history: [{ ts: when.toISOString(), by: recvName, action: 'استلام الجهاز', to: ST_LABEL[F.status], note: (faults.map(f => f.label).join('، ') || 'عطل مسجّل') }]
    };
    DEVS().unshift(dev);
    try { if (window.actData.trackingUrl) window.actData.trackingUrl(dev); } catch (_) {}
    window.actData.saveDevices();
    try { window.actData.syncTracking && window.actData.syncTracking(dev); } catch (_) {}
    logEvent('maint-receive', 'استلام جهاز صيانة — ' + dev.phoneName, 'العميل: ' + dev.customerName + ' • المستلم: ' + recvName + ' • العطل: ' + dev.problem, { amount: c.total, ref: { kind: 'maint', id: dev.id }, by: recvName });
    try { if (recvId && /^wrk:/.test(recvId) && window.actWorkers) window.actWorkers.addOp(recvId.slice(4), { type: 'استلام جهاز', desc: dev.phoneName + ' — ' + dev.customerName, amount: 0, silent: true, ref: dev.id }); } catch (_) {}
    closeForm();
    try { window.actData.renderMaintenance(dev.category); } catch (_) {}
    showReceipt(dev, true);
  }
  window.actMaintOpenForm = function (def) { defStatus = def || ST.pending; F = newState(defStatus); mount(); };
  window.actMaintStatusLabel = ST_LABEL;
  window.actMaintInternal = { cfg, logEvent, people, stockRows };

  /* =====================================================================
     (C) الفاتورة + الواتساب + QR
  ===================================================================== */
  function waNumber(p) { let n = String(p || '').replace(/\D/g, ''); if (!n) return ''; if (n.indexOf('00') === 0) n = n.slice(2); if (/^01\d{9}$/.test(n)) n = '20' + n.slice(1); else if (/^1\d{9}$/.test(n)) n = '20' + n; return /^\d{8,15}$/.test(n) && n[0] !== '0' ? n : ''; }
  const waUrl = (phone, text) => { const n = waNumber(phone); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(text) : ''; };
  const invNo = d => 'M-' + String(d.number || '').slice(-6);
  const trackUrl = d => { try { return window.actData.trackingUrl(d) || ''; } catch (_) { return ''; } };
  function qrBox(url, size) { const box = document.createElement('div'); box.className = 'am-qrbox'; try { if (window.QRCode && url) new window.QRCode(box, { text: url, width: size, height: size, correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0 }); } catch (_) {} return box; }
  function invoiceText(d) {
    const L = [];
    L.push('🧾 *فاتورة استلام جهاز للصيانة*'); L.push('🏪 ' + shop()); L.push('رقم: ' + invNo(d) + ' • ' + dayName(d.receiveDate) + ' ' + d.receiveDate + ' ' + (d.receiveTime || '')); L.push('');
    L.push('👤 العميل: ' + (d.customerName || '')); L.push('📱 الجهاز: ' + (d.phoneName || '')); if (d.serialNumber) L.push('🔢 IMEI: ' + d.serialNumber);
    L.push('🛠️ العطل: ' + (d.problem || '—'));
    if ((d.accessories || []).length || d.accessoriesNote) L.push('🎒 المرفقات: ' + (d.accessories || []).concat(d.accessoriesNote ? [d.accessoriesNote] : []).join('، '));
    if (d.receivedBy && d.receivedBy.name) L.push('✍️ المستلم: ' + d.receivedBy.name);
    L.push('');
    if (num(d.labor)) L.push('المصنعية: ' + fmt(d.labor) + ' ج'); if (num(d.partsTotal)) L.push('قطع الغيار: ' + fmt(d.partsTotal) + ' ج'); if (num(d.extraFee)) L.push('أجر إضافي: ' + fmt(d.extraFee) + ' ج');
    L.push('💰 *الإجمالي: ' + fmt(d.total) + ' ج*'); if (num(d.deposit)) { L.push('المدفوع مقدمًا: ' + fmt(d.deposit) + ' ج'); L.push('المتبقي: ' + fmt(num(d.total) - num(d.deposit)) + ' ج'); }
    const u = trackUrl(d); if (u) { L.push(''); L.push('🔗 تابع حالة جهازك من هنا:'); L.push(u); }
    L.push(''); L.push('شكرًا لثقتكم 🙏'); return L.join('\n');
  }
  const msgReady = d => 'مرحبًا ' + (d.customerName || '') + ' 👋\n✅ تم الانتهاء من صيانة جهازك *' + (d.phoneName || '') + '*.\nمن فضلك توجّه للمحل لاستلام تلفونك.' + (num(d.total) ? '\n💰 المطلوب: ' + fmt(num(d.total) - num(d.deposit)) + ' ج' : '') + '\n🏪 ' + shop() + (trackUrl(d) ? '\n🔗 ' + trackUrl(d) : '');
  const msgRejected = d => 'مرحبًا ' + (d.customerName || '') + '،\n⚠️ للأسف تم *رفض* صيانة جهازك *' + (d.phoneName || '') + '*' + (d.rejectReason ? '\nالسبب: ' + d.rejectReason : '') + '.\nيمكنك التوجّه للمحل لاستلام الجهاز.\n🏪 ' + shop();
  window.actMaintMsg = { ready: msgReady, rejected: msgRejected, invoice: invoiceText, waUrl: waUrl, invNo: invNo };
  function openWA(phone, text) { const u = waUrl(phone, text); if (!u) { alert('رقم واتساب العميل غير مسجّل أو غير صحيح.'); return false; } window.open(u, '_blank'); return true; }
  window.actMaintOpenWA = openWA;

  function drawInvoice(d, qrEl) {
    return new Promise(resolve => {
      const W = 760, P = 36; const rows = [['العميل', d.customerName], ['رقم الواتساب', d.customerPhone], ['الجهاز', d.phoneName], ['IMEI', d.serialNumber], ['العطل', d.problem], ['المرفقات', (d.accessories || []).concat(d.accessoriesNote ? [d.accessoriesNote] : []).join('، ')], ['المستلم', d.receivedBy && d.receivedBy.name], ['التاريخ', dayName(d.receiveDate) + ' ' + d.receiveDate + ' ' + (d.receiveTime || '')], ['المصنعية', num(d.labor) ? fmt(d.labor) + ' ج' : ''], ['قطع الغيار', num(d.partsTotal) ? fmt(d.partsTotal) + ' ج' : ''], ['أجر إضافي', num(d.extraFee) ? fmt(d.extraFee) + ' ج' : ''], ['المدفوع مقدمًا', num(d.deposit) ? fmt(d.deposit) + ' ج' : ''], ['الإجمالي', fmt(d.total) + ' ج'], ['المتبقي', fmt(num(d.total) - num(d.deposit)) + ' ج']].filter(r => r[1]);
      const cv = document.createElement('canvas'); cv.width = W; const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.textAlign = 'right';
      const wrap = (txt, maxW, font) => { ctx.font = font; const words = String(txt).split(/\s+/); const lines = []; let cur = ''; words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; };
      let h = 150; const rowH = rows.map(r => Math.max(1, wrap(r[1], W - 2 * P - 200, '600 24px Tahoma,Arial')).length * 34 + 16); h += rowH.reduce((a, b) => a + b, 0) + 250; cv.height = h;
      const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#38bdf8');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, h); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 120);
      ctx.fillStyle = '#fff'; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.font = '800 36px Tahoma,Arial'; ctx.fillText(shop(), W - P, 56); ctx.font = '600 22px Tahoma,Arial'; ctx.fillText('فاتورة استلام جهاز للصيانة • ' + invNo(d), W - P, 94);
      let y = 150;
      rows.forEach((r, i) => { const lines = wrap(r[1], W - 2 * P - 200, '600 24px Tahoma,Arial'); const hh = rowH[i]; if (i % 2 === 0) { ctx.fillStyle = '#f1f5fb'; ctx.fillRect(P - 12, y - 6, W - 2 * P + 24, hh); } ctx.fillStyle = '#64748b'; ctx.font = '700 22px Tahoma,Arial'; ctx.textAlign = 'right'; ctx.fillText(r[0], W - P, y + 28); ctx.fillStyle = r[0] === 'الإجمالي' ? '#b91c1c' : '#0f172a'; ctx.font = (r[0] === 'الإجمالي' ? '800' : '600') + ' 24px Tahoma,Arial'; lines.forEach((ln, j) => { ctx.fillText(ln, W - P - 190, y + 28 + j * 34); }); y += hh; });
      y += 20; const qc = qrEl && (qrEl.querySelector('canvas') || qrEl.querySelector('img'));
      ctx.fillStyle = '#475569'; ctx.font = '600 20px Tahoma,Arial'; ctx.textAlign = 'center';
      if (qc) { try { ctx.drawImage(qc, W / 2 - 80, y, 160, 160); } catch (_) {} ctx.fillText('امسح الكود لمتابعة حالة جهازك', W / 2, y + 190); }
      ctx.fillText('شكرًا لثقتكم 🙏', W / 2, y + 226);
      cv.toBlob(b => resolve(b), 'image/png');
    });
  }
  function showReceipt(d, fresh) {
    const old = $('am-receipt'); if (old) old.remove();
    const m = document.createElement('div'); m.id = 'am-receipt'; m.className = 'am-modal'; m.setAttribute('dir', 'rtl');
    const url = trackUrl(d);
    const rows = [['العميل', d.customerName], ['الجهاز', d.phoneName], ['العطل', d.problem], ['المستلم', d.receivedBy && d.receivedBy.name], ['التاريخ', dayName(d.receiveDate) + ' ' + d.receiveDate], ['المصنعية', num(d.labor) ? fmt(d.labor) + ' ج' : ''], ['قطع الغيار', num(d.partsTotal) ? fmt(d.partsTotal) + ' ج' : ''], ['أجر إضافي', num(d.extraFee) ? fmt(d.extraFee) + ' ج' : '']].filter(r => r[1]);
    m.innerHTML = '<div class="am-box am-rbox"><div class="am-top"><div><b>🧾 الفاتورة ' + esc(invNo(d)) + '</b><small>' + (fresh ? 'تم حفظ الجهاز بنجاح' : 'فاتورة الاستلام') + '</small></div><button type="button" class="am-x" data-rc-close aria-label="إغلاق">✕</button></div><div class="am-body"><div class="am-inv"><div class="am-inv-h"><b>' + esc(shop()) + '</b><small>فاتورة استلام جهاز للصيانة</small></div>' + rows.map(r => '<div class="am-ir"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>').join('') + '<div class="am-ir tot"><span>الإجمالي</span><b>' + fmt(d.total) + ' ج</b></div>' + (num(d.deposit) ? '<div class="am-ir"><span>المتبقي</span><b>' + fmt(num(d.total) - num(d.deposit)) + ' ج</b></div>' : '') + '<div class="am-qrwrap" id="am-qrwrap"></div><small class="am-qrc">امسح الكود لمتابعة حالة الجهاز</small></div></div><div class="am-foot"><div class="am-acts"><button type="button" class="am-save wa" data-rc-wa>📲 إرسال على واتساب</button><button type="button" class="am-save" data-rc-img>🖼️ مشاركة كصورة (مع QR)</button><button type="button" class="am-cancel" data-rc-print>🖨️ طباعة</button></div></div></div>';
    document.body.appendChild(m); document.documentElement.classList.add('sa-lock');
    const qw = $('am-qrwrap'); const qb = qrBox(url, 150); qw.appendChild(qb); if (url && !qb.querySelector('canvas,img')) { const u2 = document.createElement('div'); u2.className = 'am-qrurl'; u2.textContent = url; qw.appendChild(u2); }
    m.addEventListener('click', async e => {
      const t = e.target.closest ? e.target.closest('button') : null; if (!t) return;
      if (t.hasAttribute('data-rc-close')) { m.remove(); document.documentElement.classList.remove('sa-lock'); return; }
      if (t.hasAttribute('data-rc-wa')) { openWA(d.customerPhone, invoiceText(d)); return; }
      if (t.hasAttribute('data-rc-print')) { printInvoice(d, qb); return; }
      if (t.hasAttribute('data-rc-img')) {
        const blob = await drawInvoice(d, qb); if (!blob) return; const file = new File([blob], 'invoice-' + invNo(d) + '.png', { type: 'image/png' });
        try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: invoiceText(d) }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); alert('اتحفظت صورة الفاتورة. ابعتها للعميل من الواتساب.');
      }
    });
    if (fresh && d.customerPhone && cfg().autoWhatsApp) { setTimeout(() => { openWA(d.customerPhone, invoiceText(d)); }, 150); }
  }
  function printInvoice(d, qb) {
    const w = window.open('', '_blank'); if (!w) { alert('اسمح بالنوافذ المنبثقة للطباعة.'); return; }
    const qc = qb && (qb.querySelector('canvas') || qb.querySelector('img')); const qs = qc ? (qc.toDataURL ? qc.toDataURL() : qc.src) : '';
    w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>فاتورة ' + esc(invNo(d)) + '</title><style>body{font-family:Tahoma,Arial;padding:18px;max-width:420px;margin:auto}h2{text-align:center}.r{display:flex;justify-content:space-between;border-bottom:1px dashed #bbb;padding:6px 0}.t{font-weight:900;font-size:18px}</style></head><body><h2>' + esc(shop()) + '</h2><p style="text-align:center">فاتورة استلام جهاز للصيانة ' + esc(invNo(d)) + '</p>' +
      [['العميل', d.customerName], ['الجهاز', d.phoneName], ['العطل', d.problem], ['المستلم', d.receivedBy && d.receivedBy.name], ['التاريخ', d.receiveDate + ' ' + (d.receiveTime || '')], ['الإجمالي', fmt(d.total) + ' ج'], ['المدفوع', fmt(d.deposit) + ' ج'], ['المتبقي', fmt(num(d.total) - num(d.deposit)) + ' ج']].map(r => '<div class="r"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>').join('') + (qs ? '<p style="text-align:center"><img src="' + qs + '" width="150"></p>' : '') + '<script>setTimeout(function(){print()},400)<\/script></body></html>'); w.document.close();
  }
  window.actMaintShowReceipt = showReceipt;
})();

/* =====================================================================
   (D) حالة الجهاز: واتساب + رفض + التسليم والربح + بطاقات الصيانة + سجل الصيانة
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil, I = window.actMaintInternal; if (!M || !I) return;
  const { $, esc, num, fmt, today, dayName, niceDT, K, rd, wr, rid, actor, DEVS, ST, ST_LABEL, stOf, isMaint } = M;
  const MSG = window.actMaintMsg;
  const nowIso = () => new Date().toISOString();
  function restoreParts(d) {
    (d.faults || []).forEach(f => { if (f.part && f.part.deducted && !f.part.restored) { try { if (window.actAccessoryRestoreSale) window.actAccessoryRestoreSale(f.part.name, 1); f.part.restored = true; } catch (_) {} } });
  }
  function finalizeDelivery(d) {
    if (d.saleId) return;
    const total = num(d.total != null ? d.total : d.price); d.deliveredAt = nowIso();
    const techAmt = d.technician ? num(d.technician.amount) : 0; const cost = num(d.partsCost) + num(d.extraFee) + techAmt; const profit = total - cost; d.profit = profit;
    const pct = I.cfg().receptionPct; d.receptionPct = pct; d.receptionCommission = Math.round(Math.max(0, profit) * pct) / 100;
    if (total > 0 && window.actPhoneManagerSales && window.actPhoneManagerSales.addExternal) {
      const n = nowIso();
      const sale = { id: rid('sale'), invoiceNumber: window.actPhoneManagerSales.nextInvoiceNumber ? window.actPhoneManagerSales.nextInvoiceNumber() : Date.now(), productName: 'صيانة ' + (d.phoneName || ''), serial: d.serialNumber || '', items: [{ type: 'service', name: 'صيانة — ' + (d.phoneName || '') + (d.problem ? ' (' + d.problem + ')' : ''), quantity: 1, price: total, unitPrice: total, cost: cost, returnedQuantity: 0, stockSource: 'service' }], customerName: d.customerName || '', customerPhone: d.customerPhone || '', price: total, discount: 0, total: total, paid: total, due: 0, paymentMethod: 'cash', notes: 'فاتورة صيانة ' + MSG.invNo(d), dueDate: '', date: n, createdAt: n, source: 'maintenance', maintenanceId: d.id };
      if (window.actPhoneManagerSales.addExternal(sale)) d.saleId = sale.id;
    }
    I.logEvent('maint-deliver', 'تسليم جهاز — ' + d.phoneName, 'العميل: ' + d.customerName + ' • الإجمالي ' + fmt(total) + ' ج • الربح ' + fmt(profit) + ' ج • عمولة الاستلام ' + fmt(d.receptionCommission) + ' ج (' + (d.receivedBy && d.receivedBy.name || '') + ')', { amount: total, ref: { kind: 'maint', id: d.id } });
    try { if (d.receivedBy && /^wrk:/.test(d.receivedBy.id || '') && window.actWorkers) window.actWorkers.addOp(String(d.receivedBy.id).slice(4), { type: 'استلام جهاز', desc: d.phoneName + ' — ' + d.customerName, amount: d.receptionCommission, ref: d.id }); } catch (_) {}
  }
  window.actMaintOnStatus = function (d, oldS, newS) {
    if (!isMaint(d) || oldS === newS) return;
    d.history = d.history || [];
    d.history.push({ ts: nowIso(), by: actor(), action: 'تغيير الحالة', from: ST_LABEL[oldS], to: ST_LABEL[newS] });
    I.logEvent('maint-status', ST_LABEL[newS] + ' — ' + d.phoneName, 'من «' + ST_LABEL[oldS] + '» إلى «' + ST_LABEL[newS] + '» • العميل: ' + d.customerName, { ref: { kind: 'maint', id: d.id } });
    const auto = I.cfg().autoWhatsApp;
    if (newS === ST.ready) { d.readyAt = nowIso(); if (!d.technician) setTimeout(function () { askTechnician(d); }, 350); if (auto) { if (d.customerPhone) window.actMaintOpenWA(d.customerPhone, MSG.ready(d)); else alert('الجهاز جاهز ✅ — لا يوجد رقم واتساب للعميل لإبلاغه.'); } }
    if (newS === ST.failed && d.rejected) { restoreParts(d); if (auto && d.customerPhone) window.actMaintOpenWA(d.customerPhone, MSG.rejected(d)); }
    if (newS === ST.delivered) finalizeDelivery(d);
    try { window.actData.syncTracking && window.actData.syncTracking(d); } catch (_) {}
  };
  function askTechnician(d) {
    const old = $('am-tech'); if (old) old.remove();
    const pp = I.people(); const cur = d.technician || {}; const def = cur.pct != null ? cur.pct : (I.cfg().techPct != null ? I.cfg().techPct : 30);
    const m = document.createElement('div'); m.id = 'am-tech'; m.className = 'am-modal'; m.setAttribute('dir', 'rtl');
    m.innerHTML = '<div class="am-box am-rbox"><div class="am-top"><div><b>👨‍🔧 نسبة الفني</b><small>' + esc(d.phoneName) + ' — المصنعية ' + fmt(d.labor) + ' ج</small></div><button type="button" class="am-x" data-t-close>✕</button></div><div class="am-body"><label class="am-lbl">الفني اللي صلّح الجهاز<select class="am-in" id="am-t-who"><option value="">— اختر الفني —</option>' + pp.map(p => '<option value="' + esc(p.id) + '"' + (cur.id === p.id ? ' selected' : '') + '>' + esc(p.name) + ' (' + esc(p.kind) + ')</option>').join('') + '<option value="other">اسم آخر...</option></select></label><input class="am-in" id="am-t-other" placeholder="اسم الفني" style="display:none"><label class="am-lbl">النسبة المئوية للفني (%) من المصنعية<input class="am-in" id="am-t-pct" type="number" min="0" max="100" step="0.5" value="' + def + '" inputmode="decimal"></label><div class="am-cost"><span>المصنعية <b>' + fmt(d.labor) + '</b></span><span class="t">حساب الفني <b id="am-t-amt">' + fmt(num(d.labor) * def / 100) + ' ج</b></span></div></div><div class="am-foot"><div class="am-acts"><button type="button" class="am-save" data-t-save>💾 حفظ نسبة الفني</button><button type="button" class="am-cancel" data-t-close>لاحقًا</button></div></div></div>';
    document.body.appendChild(m);
    const calc = () => { const el = $('am-t-amt'); if (el) el.textContent = fmt(num(d.labor) * num($('am-t-pct').value) / 100) + ' ج'; };
    m.addEventListener('input', e => { if (e.target.id === 'am-t-pct') calc(); });
    m.addEventListener('change', e => { if (e.target.id === 'am-t-who') $('am-t-other').style.display = e.target.value === 'other' ? 'block' : 'none'; });
    m.addEventListener('click', e => {
      const t = e.target; if (t === m || (t.closest && t.closest('[data-t-close]'))) { m.remove(); return; }
      if (t.closest && t.closest('[data-t-save]')) {
        const who = $('am-t-who').value; const pct = Math.max(0, Math.min(100, num($('am-t-pct').value)));
        let name = '', id = ''; if (who === 'other') name = ($('am-t-other').value || '').trim(); else if (who) { const p = pp.find(x => x.id === who); if (p) { name = p.name; id = p.id; } }
        if (!name) { alert('اختر الفني.'); return; }
        const amount = Math.round(num(d.labor) * pct) / 100;
        d.technician = { id, name, pct, amount }; d.history = d.history || []; d.history.push({ ts: nowIso(), by: actor(), action: 'نسبة الفني', note: name + ' — ' + pct + '% = ' + fmt(amount) + ' ج' });
        const c = I.cfg(); c.techPct = pct; window.actMaintCfg.set(c);
        window.actData.saveDevices(); I.logEvent('maint-tech', 'نسبة فني — ' + d.phoneName, name + ' — ' + pct + '% من المصنعية = ' + fmt(amount) + ' ج', { amount: amount, ref: { kind: 'maint', id: d.id }, by: name });
        try { if (/^wrk:/.test(id) && window.actWorkers) window.actWorkers.addOp(id.slice(4), { type: 'نسبة فني', desc: d.phoneName + ' — ' + pct + '%', amount: amount, silent: true, ref: d.id }); } catch (_) {}
        m.remove(); try { window.actData.renderMaintenance(); } catch (_) {}
      }
    });
  }
  window.actMaintAskTechnician = askTechnician;
  function rejectDevice(id) {
    const d = DEVS().find(x => String(x.id) === String(id)); if (!d) return;
    const reason = prompt('سبب رفض الجهاز (يظهر للعميل في الرسالة) — اتركه فارغًا لو مفيش سبب:'); if (reason === null) return;
    d.rejected = true; d.rejectReason = reason.trim(); d.rejectedAt = nowIso();
    if (stOf(d) === ST.failed) { d.history = d.history || []; d.history.push({ ts: nowIso(), by: actor(), action: 'رفض الجهاز', note: d.rejectReason }); restoreParts(d); window.actData.saveDevices(); if (d.customerPhone) window.actMaintOpenWA(d.customerPhone, MSG.rejected(d)); window.actData.renderMaintenance(); return; }
    d.history = d.history || []; d.history.push({ ts: nowIso(), by: actor(), action: 'رفض الجهاز', note: d.rejectReason });
    window.actData.setMaintenanceStatus(d.id, ST.failed);
  }
  function showHistory(d) {
    const old = $('am-hist'); if (old) old.remove();
    const m = document.createElement('div'); m.id = 'am-hist'; m.className = 'am-modal'; m.setAttribute('dir', 'rtl');
    const h = (d.history || []).slice().sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
    m.innerHTML = '<div class="am-box am-rbox"><div class="am-top"><div><b>📜 سجل الجهاز</b><small>' + esc(d.phoneName) + ' — ' + esc(d.customerName) + '</small></div><button type="button" class="am-x" data-h-close>✕</button></div><div class="am-body">' + (h.length ? '<div class="am-tl">' + h.map(e => '<div class="am-tli"><i></i><div><b>' + esc(e.action) + (e.to ? ' ← ' + esc(e.to) : '') + '</b><small>' + esc(niceDT(e.ts)) + ' • بواسطة ' + esc(e.by || '—') + (e.note ? ' • ' + esc(e.note) : '') + '</small></div></div>').join('') + '</div>' : '<div class="am-empty">لا يوجد سجل لهذا الجهاز (تم إدخاله قبل تفعيل السجل).</div>') + '</div></div>';
    document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m || (e.target.closest && e.target.closest('[data-h-close]'))) m.remove(); });
  }
  const QL = { charging: 'الشحن', sound: 'الصوت', camera: 'الكاميرا', fingerprint: 'البصمة', touch: 'اللمس', screen: 'الشاشة', network: 'الشبكة', buttons: 'الأزرار' };
  function extraHtml(d) {
    const st = stOf(d); const q = d.quick || {}; const qk = Object.keys(q).filter(k => q[k]);
    const lockTxt = d.lock && d.lock.type && d.lock.type !== 'none' ? ({ password: 'كلمة سر', pin: 'PIN', pattern: 'نمط', fingerprint: 'بصمة', face: 'وجه' }[d.lock.type] || '') : '';
    let h = '<div class="am-extra">';
    h += '<div class="am-badges">' + (d.receivedBy ? '<span class="am-b">✍️ المستلم: <b>' + esc(d.receivedBy.name) + '</b></span>' : '') + '<span class="am-b">🗓️ ' + esc(dayName(d.receiveDate)) + ' ' + esc(d.receiveDate || '') + ' ' + esc(d.receiveTime || '') + '</span>' + (lockTxt ? '<span class="am-b">🔐 ' + lockTxt + (d.lock.secret && d.lock.type !== 'fingerprint' && d.lock.type !== 'face' ? ' <button type="button" class="am-lnk" data-am-act="lock" data-id="' + esc(d.id) + '">إظهار</button>' : '') + '</span>' : '') + (d.rejected ? '<span class="am-b bad">🚫 مرفوض</span>' : '') + '</div>';
    h += '<details class="am-fold"><summary>📋 تفاصيل الاستلام والفحص والحساب</summary>';
    if ((d.accessories || []).length || d.accessoriesNote) h += '<div class="am-line"><small>🎒 المرفقات</small>' + (d.accessories || []).concat(d.accessoriesNote ? [d.accessoriesNote] : []).map(a => '<span class="am-tag">' + esc(a) + '</span>').join('') + '</div>';
    if ((d.condition || []).length || d.conditionNote) h += '<div class="am-line"><small>🩺 الحالة عند الاستلام</small>' + (d.condition || []).concat(d.conditionNote ? [d.conditionNote] : []).map(a => '<span class="am-tag">' + esc(a) + '</span>').join('') + '</div>';
    if (qk.length) h += '<div class="am-line"><small>⚡ الفحص السريع</small>' + qk.map(k => '<span class="am-tag ' + (q[k] === 'ok' ? 'ok' : 'bad') + '">' + (q[k] === 'ok' ? '✅' : '❌') + ' ' + (QL[k] || k) + '</span>').join('') + '</div>';
    if ((d.faults || []).length) h += '<div class="am-line"><small>🛠️ الأعطال وقطع الغيار</small>' + d.faults.map(f => '<span class="am-tag">' + esc(f.label) + (f.part ? ' ← ' + esc(f.part.name) + (f.part.deducted ? (f.part.restored ? ' (اترجعت للمخزون)' : ' (اتخصمت من المخزون)') : '') : '') + '</span>').join('') + '</div>';
    if (num(d.total)) h += '<div class="am-cost"><span>المصنعية <b>' + fmt(d.labor) + '</b></span><span>قطع الغيار <b>' + fmt(d.partsTotal) + '</b></span>' + (num(d.extraFee) ? '<span>أجر ' + esc(d.extraName || 'آخر') + ' <b>' + fmt(d.extraFee) + '</b></span>' : '') + '<span class="t">الإجمالي <b>' + fmt(d.total) + ' ج</b></span>' + (num(d.deposit) ? '<span>المدفوع <b>' + fmt(d.deposit) + '</b></span><span>المتبقي <b>' + fmt(num(d.total) - num(d.deposit)) + '</b></span>' : '') + '</div>';
    if (d.technician) h += '<div class="am-line"><small>👨‍🔧 الفني</small><span class="am-tag ok">' + esc(d.technician.name) + ' — ' + d.technician.pct + '% = ' + fmt(d.technician.amount) + ' ج</span></div>';
    if (st === ST.delivered && d.receptionCommission != null) h += '<div class="am-line"><small>💰 الربح</small><span class="am-tag ok">الربح ' + fmt(d.profit) + ' ج</span><span class="am-tag">عمولة الاستلام ' + fmt(d.receptionCommission) + ' ج (' + d.receptionPct + '%)</span></div>';
    h += '</details>';
    h += '<div class="am-actions"><button type="button" data-am-act="invoice" data-id="' + esc(d.id) + '">🧾 الفاتورة / QR</button>' + (d.customerPhone ? '<button type="button" data-am-act="wa" data-id="' + esc(d.id) + '">📲 رسالة للعميل</button>' : '') + '<button type="button" data-am-act="tech" data-id="' + esc(d.id) + '">👨‍🔧 نسبة الفني</button><button type="button" data-am-act="hist" data-id="' + esc(d.id) + '">📜 السجل</button>' + (st !== ST.delivered && !d.rejected ? '<button type="button" class="bad" data-am-act="reject" data-id="' + esc(d.id) + '">🚫 رفض الجهاز</button>' : '') + '</div></div>';
    return h;
  }
  function decorate() {
    const list = $('maintenance-device-list'); if (!list) return;
    list.querySelectorAll('article[data-device-id]').forEach(art => {
      if (art.querySelector('.am-extra')) return;
      const d = DEVS().find(x => String(x.id) === String(art.dataset.deviceId)); if (!d) return;
      const box = document.createElement('div'); box.innerHTML = extraHtml(d); art.appendChild(box.firstChild);
      const qr = art.querySelector('.act-repair-inline-panel'); if (qr && !qr.closest('.am-fold')) { const f = document.createElement('details'); f.className = 'am-fold'; f.innerHTML = '<summary>▦ QR متابعة العميل</summary>'; qr.before(f); f.appendChild(qr); }
    });
  }
  let obsOn = false;
  function watch() {
    const list = $('maintenance-device-list'); if (!list) return false; if (obsOn) return true; obsOn = true;
    new MutationObserver(() => decorate()).observe(list, { childList: true }); decorate(); return true;
  }
  function addLogButton() {
    const bar = document.querySelector('.maintenance-buttons'); if (!bar || bar.querySelector('[data-am-openlog]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-am-openlog', ''); b.className = 'am-logbtn';
    b.innerHTML = '<span class="maintenance-icon">📒</span><span>سجل الصيانة</span><small>مين استلم الأجهزة وإيه اتغيّر</small>'; bar.appendChild(b);
  }
  document.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    if (t.closest('[data-am-openlog]')) { e.preventDefault(); e.stopPropagation(); if (window.actProOpen) window.actProOpen('mlog'); return; }
    const a = t.closest('[data-am-act]'); if (!a) return; e.preventDefault(); e.stopPropagation();
    const d = DEVS().find(x => String(x.id) === String(a.dataset.id)); if (!d) return; const k = a.dataset.amAct;
    if (k === 'invoice') window.actMaintShowReceipt(d, false);
    else if (k === 'wa') { const st = stOf(d); window.actMaintOpenWA(d.customerPhone, d.rejected ? MSG.rejected(d) : st === ST.ready ? MSG.ready(d) : MSG.invoice(d)); }
    else if (k === 'hist') showHistory(d);
    else if (k === 'reject') rejectDevice(d.id);
    else if (k === 'lock') alert('قفل الجهاز: ' + (d.lock.secret || '—'));
    else if (k === 'tech') askTechnician(d);
  }, true);
  let n = 0; const iv = setInterval(() => { addLogButton(); watch(); if (++n > 60) clearInterval(iv); }, 800);
  ['act-devices-data-updated', 'act-user-data-ready'].forEach(ev => window.addEventListener(ev, () => setTimeout(() => { addLogButton(); decorate(); }, 200)));

  /* ---------- أداة: سجل الصيانة (مين استلم الأجهزة) ---------- */
  const UI = () => window.actProUI; const L = { emp: '' };
  const pillCls = s => s === ST.delivered ? 'ok' : s === ST.failed ? 'bad' : s === ST.ready ? 'ok' : 'warn';
  function groups() { const by = {}; DEVS().filter(isMaint).forEach(d => { const nm = (d.receivedBy && d.receivedBy.name) || 'غير مسجّل'; const g = by[nm] = by[nm] || { name: nm, list: [], comm: 0, delivered: 0 }; g.list.push(d); g.comm += num(d.receptionCommission); if (stOf(d) === ST.delivered) g.delivered++; }); return Object.keys(by).map(k => by[k]).sort((a, b) => b.list.length - a.list.length); }
  if (window.actProRegister) window.actProRegister('mlog', {
    title: 'سجل الصيانة', icon: '📒', grad: 'linear-gradient(135deg,#be123c,#fb7185)', accent: '#be123c', parent: 'العملاء والصيانة',
    open() { L.emp = ''; },
    render() {
      const u = UI(); const gs = groups(); const c = I.cfg();
      if (L.emp) {
        const g = gs.find(x => x.name === L.emp); if (!g) { L.emp = ''; return this.render(); }
        const list = g.list.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return u.hero('✍️ ' + esc(g.name), 'كل الأجهزة اللي استلمها', 'linear-gradient(135deg,#9f1239,#be123c 60%,#fb7185)', [['أجهزة مستلمة', g.list.length], ['اتسلّمت', g.delivered], ['عمولته', fmt(g.comm) + ' ج']]) +
          u.btn('← كل المستلمين', 'data-ml-back', 'ghost') +
          list.map(d => { const st = stOf(d); const h = (d.history || []).slice().sort((a, b) => String(a.ts).localeCompare(String(b.ts))); return u.card('<div class="pp-ch2"><b>' + esc(d.phoneName) + '</b>' + u.pill(ST_LABEL[st], pillCls(st)) + '</div><div class="am-mini">👤 ' + esc(d.customerName || '') + ' • 🗓️ ' + esc(dayName(d.receiveDate)) + ' ' + esc(d.receiveDate || '') + ' ' + esc(d.receiveTime || '') + '</div><div class="am-mini">🛠️ ' + esc(d.problem || '—') + (num(d.total) ? ' • 💰 ' + fmt(d.total) + ' ج' : '') + (d.receptionCommission != null ? ' • عمولة الاستلام ' + fmt(d.receptionCommission) + ' ج' : '') + '</div>' + (h.length ? '<div class="am-tl">' + h.map(e => '<div class="am-tli"><i></i><div><b>' + esc(e.action) + (e.to ? ' ← ' + esc(e.to) : '') + '</b><small>' + esc(niceDT(e.ts)) + ' • ' + esc(e.by || '') + (e.note ? ' • ' + esc(e.note) : '') + '</small></div></div>').join('') + '</div>' : '<div class="am-mini">لا يوجد تغييرات مسجلة.</div>')); }).join('');
      }
      const total = gs.reduce((t, g) => t + g.list.length, 0); const comm = gs.reduce((t, g) => t + g.comm, 0);
      return u.hero('📒 سجل الصيانة', 'اعرف مين استلم أجهزة كتير وكافئه', 'linear-gradient(135deg,#9f1239,#be123c 60%,#fb7185)', [['إجمالي الأجهزة', total], ['عدد المستلمين', gs.length], ['إجمالي العمولات', fmt(comm) + ' ج']]) +
        u.card(u.head('⚙️', 'linear-gradient(135deg,#475569,#94a3b8)', 'إعدادات الاستلام', 'نسبة المستلم من ربح كل جهاز يتسلّم') + u.f('نسبة المستلم من الربح (%)', u.inp('ml-pct', '5', c.receptionPct, 'number', 'min="0" max="100" step="0.5"')) + '<label class="pp-tgl"><span>📲 إرسال واتساب تلقائي (فاتورة / جاهز / رفض)</span><input type="checkbox" data-ml-auto' + (c.autoWhatsApp ? ' checked' : '') + '><i></i></label>' + u.btn('💾 حفظ النسبة', 'data-ml-savepct')) +
        (gs.length ? gs.map(g => u.card('<div class="pp-ch2"><b>✍️ ' + esc(g.name) + '</b>' + u.pill(g.list.length + ' جهاز', 'ok') + '</div><div class="am-mini">اتسلّم منهم: ' + g.delivered + ' • عمولته: ' + fmt(g.comm) + ' ج • آخر استلام: ' + esc((g.list.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] || {}).receiveDate || '') + '</div>' + u.btn('📂 فتح سجله', 'data-ml-emp="' + esc(g.name) + '"'))).join('') : u.empty('لسه مفيش أجهزة اتسجلت. أول جهاز تستلمه هيظهر هنا باسم المستلم.'));
    },
    click(t) {
      const e = t.closest('[data-ml-emp]'); if (e) { L.emp = e.dataset.mlEmp; window.actProRerender(false); return; }
      if (t.closest('[data-ml-back]')) { L.emp = ''; window.actProRerender(false); return; }
      if (t.closest('[data-ml-savepct]')) { const c = I.cfg(); c.receptionPct = Math.max(0, Math.min(100, num(($('ml-pct') || {}).value))); window.actMaintCfg.set(c); alert('تم حفظ النسبة: ' + c.receptionPct + '% (تُطبّق على الأجهزة اللي هتتسلّم من الآن).'); window.actProRerender(); }
    },
    change(t) { if (t.hasAttribute('data-ml-auto')) { const c = I.cfg(); c.autoWhatsApp = t.checked; window.actMaintCfg.set(c); } }
  });
})();

/* =====================================================================
   (E) عمّال اليومية: حضور / غياب تلقائي / سلف / عمليات / محاسبة
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil, I = window.actMaintInternal; if (!M || !I || !window.actProRegister) return;
  const { $, esc, num, fmt, today, ymd, dayName, niceDT, K, rd, wr, rid, hhmm, activeW } = M; const UI = () => window.actProUI;
  const WK = () => K('workers'), AK = () => K('worker_att'), LK = () => K('worker_loans'), OK = () => K('worker_ops'), PK = () => K('worker_pays');
  const workers = () => rd(WK(), []); const saveW = a => wr(WK(), a);
  function hs(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0, ch; i < s.length; i++) { ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
  const hash = (v, w) => hs('act|' + w + '|' + String(v).trim());
  const ROLES = [['cashier', 'كاشير'], ['staff', 'موظف'], ['clean', 'تنضيف'], ['tech', 'فني صيانة'], ['recv', 'مستلم أجهزة'], ['other', 'أخرى']];
  const roleL = k => (ROLES.find(r => r[0] === k) || [0, k || 'عامل'])[1];
  const allAtt = () => rd(AK(), {}), saveAtt = a => wr(AK(), a);
  const loansOf = id => rd(LK(), []).filter(x => x.wid === id), opsOf = id => rd(OK(), []).filter(x => x.wid === id), paysOf = id => rd(PK(), []).filter(x => x.wid === id);
  function days(w) {
    const att = allAtt()[w.id] || {}; const out = []; const start = new Date((w.since || today()) + 'T12:00:00'); const d = new Date(start);
    for (let i = 0; i < 800 && ymd(d) <= today(); i++) { const k = ymd(d); const a = att[k]; let status = a && a.in ? 'present' : (a && a.excused ? 'excused' : (k < today() ? 'absent' : 'pending')); out.push({ day: k, status: status, in: a && a.in, out: a && a.out }); d.setDate(d.getDate() + 1); }
    return out.reverse();
  }
  function acct(w) {
    const ds = days(w); const present = ds.filter(x => x.status === 'present').length, absent = ds.filter(x => x.status === 'absent').length;
    const earned = present * num(w.wage); const ops = opsOf(w.id), loans = loansOf(w.id), pays = paysOf(w.id);
    const bonus = ops.filter(x => x.type === 'مكافأة').reduce((t, x) => t + num(x.amount), 0); const opsSum = ops.filter(x => x.type !== 'مكافأة').reduce((t, x) => t + num(x.amount), 0), loanSum = loans.reduce((t, x) => t + num(x.amount), 0), paid = pays.reduce((t, x) => t + num(x.amount), 0);
    return { ds, present, absent, earned, bonus, opsSum, loanSum, paid, balance: earned + bonus + opsSum - loanSum - paid };
  }
  const opsToday = id => opsOf(id).filter(o => o.date === today() && o.type !== 'مكافأة').length;
  function addOp(wid, op) { const a = rd(OK(), []); const now = new Date(); a.unshift({ id: rid('wop'), wid: wid, date: ymd(now), ts: now.toISOString(), type: op.type || 'عملية', desc: op.desc || '', amount: num(op.amount), ref: op.ref || '' }); wr(OK(), a); const w = workers().find(x => x.id === wid); if (!op.silent) I.logEvent('worker-op', (w ? w.name : 'عامل') + ' — ' + (op.type || 'عملية'), (op.desc || '') + (num(op.amount) ? ' • ' + fmt(op.amount) + ' ج' : ''), { by: w ? w.name : '', amount: num(op.amount) || null }); try { badge(); } catch (_) {} }
  window.actWorkers = { list: workers, addOp, opsToday };
  const cfgW = () => rd(K('workers_cfg'), {}); const saveCfgW = c => wr(K('workers_cfg'), c);
  function setActive(w) { try { sessionStorage.setItem('actActiveWorker', JSON.stringify({ id: w.id, name: w.name })); } catch (_) {} badge(); }
  function clearActive() { try { sessionStorage.removeItem('actActiveWorker'); } catch (_) {} badge(); }
  function badge() {
    let b = $('am-activeworker'); const a = activeW();
    if (!a) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'am-activeworker'; b.className = 'am-activeworker'; document.body.appendChild(b); b.addEventListener('click', e => { if (e.target.closest('[data-aw-out]')) { if (confirm('إنهاء جلسة العامل؟ العمليات الجاية هتتسجل باسم المدير.')) clearActive(); } }); }
    b.innerHTML = '<span>👷 <b>' + esc(a.name) + '</b></span><span>عمليات النهارده: <b>' + opsToday(a.id) + '</b></span><button type="button" data-aw-out aria-label="إنهاء الجلسة">✕</button>';
  }
  setInterval(badge, 4000); setTimeout(badge, 1500);
  const dayUnlocked = {};
  function mark(wid, kind) {
    const w = workers().find(x => x.id === wid); if (!w) return false; const att = allAtt(); att[wid] = att[wid] || {}; const k = today(); const cur = att[wid][k] || {};
    if (kind === 'in') { if (cur.in) { alert('تم تسجيل حضورك النهارده الساعة ' + cur.in); return false; } cur.in = hhmm(); delete cur.excused; } else { if (!cur.in) { alert('سجّل الحضور الأول.'); return false; } if (cur.out) { alert('تم تسجيل الانصراف الساعة ' + cur.out); return false; } cur.out = hhmm(); }
    att[wid][k] = cur; saveAtt(att); I.logEvent('worker-' + kind, (kind === 'in' ? '✅ حضور ' : '🚪 انصراف ') + w.name, dayName(k) + ' ' + k + ' • ' + hhmm(), { by: w.name }); return true;
  }
  const W = { tab: 'owner', view: 'list', sel: '', sub: 'sum', locked: false };
  const todayPill = (w, u) => { const a = (allAtt()[w.id] || {})[today()]; return a && a.in ? u.pill('حاضر ' + a.in + (a.out ? ' • انصرف ' + a.out : ''), 'ok') : u.pill('لم يسجّل حضور', 'warn'); };
  const stP = (s, u) => s === 'present' ? u.pill('حاضر', 'ok') : s === 'absent' ? u.pill('غائب', 'bad') : s === 'excused' ? u.pill('إجازة', 'warn') : u.pill('اليوم', 'warn');
  const opSel = '<select id="w-op-type" class="am-in"><option>بيع</option><option>استلام جهاز</option><option>صيانة جهاز</option><option>تنضيف</option><option>كاشير / وردية</option><option>توصيل / مشوار</option><option>أخرى</option></select>';
  window.actProRegister('workers', {
    title: 'عمّال اليومية', icon: '👷', grad: 'linear-gradient(135deg,#0f766e,#2dd4bf)', accent: '#0f766e', parent: 'المزيد',
    open() { W.tab = 'owner'; W.view = 'list'; W.sel = ''; W.locked = false; },
    render() {
      const u = UI(); const ws = workers().filter(w => w.active !== false);
      const tabs = '<div class="pp-chips"><button type="button" class="pp-chip' + (W.tab === 'owner' ? ' on' : '') + '" data-wk-tab="owner">👑 إدارة (المالك)</button><button type="button" class="pp-chip' + (W.tab === 'gate' ? ' on' : '') + '" data-wk-tab="gate">🪪 بوابة العامل</button></div>';
      if (W.tab === 'gate' && !W.locked) {
        return u.hero('🪪 بوابة العامل', 'حضور وانصراف برقم سري — وبياناتك بكلمة سر', 'linear-gradient(135deg,#0f766e,#14b8a6 60%,#5eead4)', [['عمّال', ws.length], ['حاضرين اليوم', ws.filter(w => ((allAtt()[w.id] || {})[today()] || {}).in).length]]) + tabs +
          u.card(u.head('🔐', 'linear-gradient(135deg,#0f766e,#2dd4bf)', 'دخول العامل', 'اختر اسمك واكتب الرقم السري') + u.f('اسمك', '<select id="g-w" class="am-in"><option value="">— اختر —</option>' + ws.map(w => '<option value="' + esc(w.id) + '">' + esc(w.name) + ' (' + esc(roleL(w.role)) + ')</option>').join('') + '</select>') + u.f('الرقم السري للحضور والانصراف (PIN)', u.inp('g-pin', '••••', '', 'password', 'inputmode="numeric"')) + '<div class="am-two">' + u.btn('✅ تسجيل حضور', 'data-g-in') + u.btn('🚪 تسجيل انصراف', 'data-g-out', 'ghost') + '</div>' + u.f('كلمة سر البيانات (لعرض حسابك وسجلك)', u.inp('g-pass', '••••••', '', 'password')) + u.btn('📂 فتح بياناتي', 'data-g-data'));
      }
      if (W.view === 'add') {
        return u.hero('➕ عامل جديد', 'أدخل بياناته وأرقامه السرية', 'linear-gradient(135deg,#0f766e,#14b8a6)', null) + u.card(u.f('الاسم', u.inp('nw-name', 'اسم العامل')) + u.f('النوع', '<select id="nw-role" class="am-in">' + ROLES.map(r => '<option value="' + r[0] + '">' + r[1] + '</option>').join('') + '</select>') + u.f('رقم الموبايل', u.inp('nw-phone', '01xxxxxxxxx', '', 'tel')) + u.f('اليومية (جنيه)', u.inp('nw-wage', '0', '', 'number')) + u.f('تاريخ البداية', u.inp('nw-since', '', today(), 'date')) + u.f('الرقم السري للحضور والانصراف (4 أرقام)', u.inp('nw-pin', '1234', '', 'password', 'inputmode="numeric"')) + u.f('كلمة سر بياناته', u.inp('nw-pass', 'كلمة سر', '', 'password')) + '<div class="am-two">' + u.btn('💾 حفظ العامل', 'data-wk-savenew') + u.btn('إلغاء', 'data-wk-cancel', 'ghost') + '</div>');
      }
      if (W.sel) {
        const w = workers().find(x => x.id === W.sel); if (!w) { W.sel = ''; return this.render(); } const a = acct(w);
        const subs = [['sum', 'الملخص'], ['days', 'الأيام'], ['loans', 'السلف'], ['ops', 'العمليات'], ['pays', 'المدفوعات']];
        let body = '';
        if (W.sub === 'sum') body = u.card('<div class="am-cost"><span>أيام الحضور <b>' + a.present + '</b></span><span>أيام الغياب <b>' + a.absent + '</b></span><span>اليومية <b>' + fmt(w.wage) + '</b></span><span>مستحق الحضور <b>' + fmt(a.earned) + '</b></span><span>عمليات/عمولات <b>' + fmt(a.opsSum) + '</b></span><span>مكافآت <b>+' + fmt(a.bonus) + '</b></span><span>سلف مخصومة <b>−' + fmt(a.loanSum) + '</b></span><span>عمليات النهارده <b>' + opsToday(w.id) + '</b></span><span>مدفوع <b>−' + fmt(a.paid) + '</b></span><span class="t">المتبقي له <b>' + fmt(a.balance) + ' ج</b></span></div>' + (!W.locked ? u.btn('💰 محاسبة وتسليم ' + fmt(a.balance) + ' ج', 'data-wk-pay="' + w.id + '"') : ''));
        if (W.sub === 'days' && !W.locked && !dayUnlocked[w.id]) body = u.card(u.head('🔐', 'linear-gradient(135deg,#475569,#94a3b8)', 'سجل الحضور والغياب محمي', cfgW().ownerPassH ? 'اكتب كلمة السر لفتح السجل' : 'اعمل كلمة سر للمالك لحماية السجل') + (cfgW().ownerPassH ? u.f('كلمة السر (المالك أو كلمة سر العامل)', u.inp('wl-pass', '••••••', '', 'password')) + u.btn('🔓 فتح السجل', 'data-wk-unlockdays="' + w.id + '"') : u.f('كلمة سر المالك الجديدة', u.inp('wl-ownpass', '••••••', '', 'password')) + u.btn('💾 حفظ كلمة السر', 'data-wk-setown')));
        else if (W.sub === 'days') body = a.ds.slice(0, 90).map(d => u.card('<div class="pp-ch2"><b>' + esc(dayName(d.day)) + ' ' + d.day + '</b>' + stP(d.status, u) + '</div>' + (d.in ? '<div class="am-mini">حضور ' + d.in + (d.out ? ' • انصراف ' + d.out : '') + '</div>' : '') + (d.status === 'absent' && !W.locked ? u.btn('🏖️ اعتبره إجازة بعذر', 'data-wk-excuse="' + d.day + '"', 'ghost') : ''))).join('') || u.empty('لا أيام بعد.');
        if (W.sub === 'loans') body = (!W.locked ? u.card(u.head('🎁', 'linear-gradient(135deg,#d97706,#facc15)', 'مكافأة', 'بتتضاف على مرتبه') + u.f('مبلغ المكافأة', u.inp('wb-amt', '0', '', 'number')) + u.f('السبب', u.inp('wb-note', 'اختياري')) + u.btn('🎁 إضافة مكافأة', 'data-wk-bonus="' + w.id + '"')) + u.card(u.head('💸', 'linear-gradient(135deg,#be123c,#fb7185)', 'سلفة', 'بتتخصم من مستحقاته (يوميته) تلقائي') + u.f('مبلغ السلفة', u.inp('wl-amt', '0', '', 'number')) + u.f('ملاحظة', u.inp('wl-note', 'اختياري')) + u.btn('💸 تسجيل سلفة وخصمها', 'data-wk-loan="' + w.id + '"')) : '') + (loansOf(w.id).map(l => u.card('<div class="pp-ch2"><b>' + fmt(l.amount) + ' ج</b>' + u.pill(esc(dayName(l.date)) + ' ' + l.date, 'warn') + '</div><div class="am-mini">' + esc(l.note || '') + '</div>')).join('') || u.empty('لا سلف.'));
        if (W.sub === 'ops') body = (!W.locked ? u.card(u.f('نوع العملية', opSel) + u.f('التفاصيل', u.inp('wo-desc', 'مثال: نضّف المحل / باع شاحن')) + u.f('مبلغها له (اختياري)', u.inp('wo-amt', '0', '', 'number')) + u.btn('➕ تسجيل عملية', 'data-wk-op="' + w.id + '"')) : '') + (opsOf(w.id).map(o => u.card('<div class="pp-ch2"><b>' + esc(o.type) + '</b>' + (num(o.amount) ? u.pill(fmt(o.amount) + ' ج', 'ok') : '') + '</div><div class="am-mini">' + esc(o.desc || '') + ' • ' + esc(niceDT(o.ts)) + '</div>')).join('') || u.empty('لا عمليات مسجلة.'));
        if (W.sub === 'pays') body = paysOf(w.id).map(p => u.card('<div class="pp-ch2"><b>' + fmt(p.amount) + ' ج</b>' + u.pill(esc(dayName(p.date)) + ' ' + p.date, 'ok') + '</div><div class="am-mini">' + esc(p.note || '') + '</div>')).join('') || u.empty('لا مدفوعات.');
        return u.hero('👷 ' + esc(w.name), esc(roleL(w.role)) + ' • يومية ' + fmt(w.wage) + ' ج', 'linear-gradient(135deg,#0f766e,#14b8a6 60%,#5eead4)', [['المتبقي له', fmt(a.balance) + ' ج'], ['عمليات اليوم', opsToday(w.id)], ['حضور', a.present], ['غياب', a.absent]]) + u.btn(W.locked ? '🔒 خروج' : '← كل العمّال', 'data-wk-back', 'ghost') + '<div class="pp-chips">' + subs.map(s => '<button type="button" class="pp-chip' + (W.sub === s[0] ? ' on' : '') + '" data-wk-sub="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>' + body;
      }
      const owed = ws.reduce((t, w) => t + Math.max(0, acct(w).balance), 0);
      return u.hero('👷 عمّال اليومية', 'كاشير • موظف • تنضيف • صيانة — كل واحد بحسابه', 'linear-gradient(135deg,#0f766e,#14b8a6 60%,#5eead4)', [['عمّال', ws.length], ['حاضرين اليوم', ws.filter(w => ((allAtt()[w.id] || {})[today()] || {}).in).length], ['مستحقات', fmt(owed) + ' ج']]) + tabs + u.btn('➕ إضافة عامل', 'data-wk-add') +
        (ws.length ? ws.map(w => { const a = acct(w); return u.card('<div class="pp-ch2"><b>' + esc(w.name) + '</b>' + u.pill(esc(roleL(w.role)), '') + '</div><div class="am-mini">يومية ' + fmt(w.wage) + ' ج • المتبقي له <b>' + fmt(a.balance) + ' ج</b> • عمليات النهارده: <b>' + opsToday(w.id) + '</b></div>' + todayPill(w, u) + '<div class="am-two" style="margin-top:8px">' + u.btn('✅ حضور', 'data-wk-in="' + w.id + '"') + u.btn('🚪 انصراف', 'data-wk-out="' + w.id + '"', 'ghost') + '</div><div class="am-two">' + u.btn('📂 السجل والحساب', 'data-wk-open="' + w.id + '"') + u.btn('⏹️ إيقاف', 'data-wk-stop="' + w.id + '"', 'ghost') + '</div>'); }).join('') : u.empty('لسه مفيش عمّال. اضغط «إضافة عامل».'));
    },
    click(t) {
      const re = () => window.actProRerender(false); const g = a => { const e = t.closest('[' + a + ']'); return e ? e.getAttribute(a) : null; };
      let v;
      if ((v = g('data-wk-tab'))) { W.tab = v; W.view = 'list'; W.sel = ''; W.locked = false; re(); return; }
      if (t.closest('[data-wk-add]')) { W.view = 'add'; re(); return; }
      if (t.closest('[data-wk-cancel]')) { W.view = 'list'; re(); return; }
      if (t.closest('[data-wk-back]')) { W.sel = ''; if (W.locked) { W.locked = false; W.tab = 'gate'; } re(); return; }
      if ((v = g('data-wk-open'))) { W.sel = v; W.sub = 'sum'; re(); return; }
      if ((v = g('data-wk-sub'))) { W.sub = v; re(); return; }
      if (t.closest('[data-wk-savenew]')) {
        const val = id => ($(id) || {}).value || ''; const name = val('nw-name').trim(); if (!name) { alert('اكتب اسم العامل.'); return; } const pin = val('nw-pin').trim(), pass = val('nw-pass').trim(); if (!/^\d{4,8}$/.test(pin)) { alert('الرقم السري للحضور لازم يكون من 4 إلى 8 أرقام.'); return; } if (pass.length < 4) { alert('كلمة سر البيانات لازم تكون 4 حروف/أرقام على الأقل.'); return; }
        const id = rid('wk'); const a = workers(); a.push({ id, name, role: val('nw-role'), phone: val('nw-phone').trim(), wage: num(val('nw-wage')), since: val('nw-since') || today(), pinH: hash(pin, id), passH: hash(pass, id), active: true }); saveW(a); I.logEvent('worker-add', 'إضافة عامل — ' + name, roleL(val('nw-role')) + ' • يومية ' + fmt(val('nw-wage')) + ' ج'); W.view = 'list'; re(); return;
      }
      if ((v = g('data-wk-in'))) { if (mark(v, 'in')) re(); return; } if ((v = g('data-wk-out'))) { if (mark(v, 'out')) re(); return; }
      if ((v = g('data-wk-stop'))) { if (confirm('إيقاف هذا العامل؟ سجلّه هيفضل محفوظ.')) { const a = workers(); const w = a.find(x => x.id === v); if (w) { w.active = false; saveW(a); } re(); } return; }
      if ((v = g('data-wk-loan'))) { const amt = num(($('wl-amt') || {}).value); if (amt <= 0) { alert('اكتب مبلغ السلفة.'); return; } const a = rd(LK(), []); const now = new Date(); a.unshift({ id: rid('wl'), wid: v, date: ymd(now), ts: now.toISOString(), amount: amt, note: ($('wl-note') || {}).value || '' }); wr(LK(), a); const w = workers().find(x => x.id === v); I.logEvent('worker-loan', '💸 سلفة — ' + (w ? w.name : ''), fmt(amt) + ' ج', { by: w ? w.name : '', amount: amt }); re(); return; }
      if ((v = g('data-wk-bonus'))) { const amt = num(($('wb-amt') || {}).value); if (amt <= 0) { alert('اكتب مبلغ المكافأة.'); return; } addOp(v, { type: 'مكافأة', desc: ($('wb-note') || {}).value || '', amount: amt }); re(); return; }
      if (t.closest('[data-wk-setown]')) { const pw = (($('wl-ownpass') || {}).value || '').trim(); if (pw.length < 4) { alert('كلمة السر 4 حروف/أرقام على الأقل.'); return; } const c = cfgW(); c.ownerPassH = hash(pw, 'owner'); saveCfgW(c); alert('تم حفظ كلمة سر المالك. هتحتاجها لفتح سجل الحضور والغياب.'); re(); return; }
      if ((v = g('data-wk-unlockdays'))) { const pw = (($('wl-pass') || {}).value || ''); const w = workers().find(x => x.id === v); if (hash(pw, 'owner') === cfgW().ownerPassH || (w && hash(pw, w.id) === w.passH)) { dayUnlocked[v] = true; re(); } else alert('كلمة السر غير صحيحة.'); return; }
      if ((v = g('data-wk-op'))) { const desc = (($('wo-desc') || {}).value || '').trim(); addOp(v, { type: ($('w-op-type') || {}).value, desc, amount: ($('wo-amt') || {}).value }); re(); return; }
      if ((v = g('data-wk-pay'))) { const w = workers().find(x => x.id === v); const a = acct(w); if (a.balance <= 0) { alert('لا يوجد مستحق للدفع.'); return; } if (!confirm('تسليم ' + fmt(a.balance) + ' ج للعامل ' + w.name + '؟')) return; const p = rd(PK(), []); const now = new Date(); p.unshift({ id: rid('wp'), wid: v, date: ymd(now), ts: now.toISOString(), amount: a.balance, note: 'محاسبة' }); wr(PK(), p); I.logEvent('worker-pay', '💰 محاسبة — ' + w.name, 'تم تسليم ' + fmt(a.balance) + ' ج', { by: w.name, amount: a.balance }); re(); return; }
      if ((v = g('data-wk-excuse'))) { const w = workers().find(x => x.id === W.sel); const att = allAtt(); att[w.id] = att[w.id] || {}; att[w.id][v] = { excused: true }; saveAtt(att); re(); return; }
      const gw = () => ($('g-w') || {}).value; const gp = () => ($('g-pin') || {}).value || '';
      if (t.closest('[data-g-in],[data-g-out]')) { const id = gw(); const w = workers().find(x => x.id === id); if (!w) { alert('اختر اسمك.'); return; } if (hash(gp(), id) !== w.pinH) { alert('الرقم السري غير صحيح.'); return; } if (mark(id, t.closest('[data-g-in]') ? 'in' : 'out')) { if (t.closest('[data-g-in]')) setActive(w); alert('تم التسجيل ✅' + (t.closest('[data-g-in]') ? '\nأي عملية هتعملها دلوقتي هتتسجل باسمك.' : '')); re(); } return; }
      if (t.closest('[data-g-data]')) { const id = gw(); const w = workers().find(x => x.id === id); if (!w) { alert('اختر اسمك.'); return; } if (hash(($('g-pass') || {}).value || '', id) !== w.passH) { alert('كلمة السر غير صحيحة.'); return; } W.sel = id; W.sub = 'sum'; W.locked = true; setActive(w); re(); }
    }
  });
})();

/* =====================================================================
   (F) سجل العمليات اليومي (كل اللي حصل في أي يوم) + أزرار الرئيسية
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil, I = window.actMaintInternal; if (!M || !window.actProRegister) return;
  const { $, esc, num, fmt, today, ymd, dayName, dayOf, niceDT, K, rd, ST, ST_LABEL, stOf, isMaint, DEVS } = M; const UI = () => window.actProUI; const PU = () => window.actProUtil || {};
  const D = { day: today(), kind: 'all', q: '' };
  const KINDS = [['all', 'الكل'], ['sale', '🛒 مبيعات'], ['buy', '📥 مشتريات'], ['maint', '🔧 صيانة'], ['stock', '📦 مخزون'], ['money', '💰 خزنة'], ['staff', '👥 عمّال']];
  const tm = v => { try { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
  const nm = it => (it && (it.name || it.productName || it.phoneName)) || '';
  function eventsFor(day) {
    const ev = []; const add = e => { if (e.ts && dayOf(e.ts) === day) ev.push(e); };
    try { (PU().SALES ? PU().SALES() : []).forEach(s => { const items = Array.isArray(s.items) ? s.items : []; add({ ts: s.date || s.createdAt, k: 'sale', ic: s.source === 'maintenance' ? '🔧' : '🛒', title: 'فاتورة بيع #' + (s.invoiceNumber || ''), sub: (s.customerName || 'عميل') + ' • ' + (items.map(nm).filter(Boolean).slice(0, 3).join('، ') || s.productName || ''), amount: num(s.total), rows: [['العميل', s.customerName], ['الهاتف', s.customerPhone], ['البنود', items.map(i => nm(i) + ' × ' + (i.quantity || 1) + ' = ' + fmt((i.unitPrice != null ? i.unitPrice : i.price) * (i.quantity || 1))).join(' | ')], ['الإجمالي', fmt(s.total) + ' ج'], ['المدفوع', fmt(s.paid) + ' ج'], ['المتبقي', fmt(s.due) + ' ج'], ['طريقة الدفع', s.paymentMethod], ['ملاحظات', s.notes]], nav: 'nav-sales' }); }); } catch (_) {}
    try { (rd(K('returns'), [])).forEach(r => add({ ts: r.date || r.createdAt, k: 'sale', ic: '↩️', title: 'مرتجع', sub: (r.customerName || '') + ' ' + (r.productName || ''), amount: num(r.total || r.amount), rows: Object.keys(r).filter(k => typeof r[k] !== 'object').slice(0, 12).map(k => [k, r[k]]), nav: 'nav-sales' })); } catch (_) {}
    try { (PU().PURCH ? PU().PURCH() : []).forEach(p => add({ ts: p.date || p.createdAt, k: 'buy', ic: '📥', title: 'مشتريات', sub: (p.supplierName || p.supplier || '') + ' ' + (p.productName || p.name || ''), amount: num(p.total || p.price), rows: Object.keys(p).filter(k => typeof p[k] !== 'object').slice(0, 12).map(k => [k, p[k]]), nav: 'nav-purchases' })); } catch (_) {}
    try { (window.actData ? window.actData.phonePurchases() : []).forEach(p => add({ ts: p.createdAt || p.date, k: 'buy', ic: '📱', title: 'شراء تلفون — ' + (p.phoneName || ''), sub: (p.sellerName || '') + ' • ' + (p.serialNumber || p.serial || ''), amount: num(p.purchasePrice || p.price), rows: [['الجهاز', p.phoneName], ['البائع', p.sellerName], ['الهاتف', p.sellerPhone], ['السعر', fmt(p.purchasePrice || p.price) + ' ج'], ['IMEI', p.serialNumber || p.serial]], nav: 'nav-purchases' })); } catch (_) {}
    try { DEVS().forEach(d => { if (!isMaint(d)) add({ ts: d.createdAt, k: 'stock', ic: '📱', title: 'إضافة جهاز — ' + (d.phoneName || ''), sub: d.serialNumber || '', rows: [['الجهاز', d.phoneName], ['IMEI', d.serialNumber], ['السعر', d.price]], nav: 'nav-devices' }); else if (!(d.history && d.history.length)) add({ ts: d.createdAt, k: 'maint', ic: '🔧', title: 'استلام جهاز صيانة — ' + (d.phoneName || ''), sub: (d.customerName || '') + ' • ' + (d.problem || ''), rows: [['العميل', d.customerName], ['الجهاز', d.phoneName], ['العطل', d.problem]], nav: 'more-maintenance' }); }); } catch (_) {}
    try { const ST2 = window.actAccessoryStore; (ST2 ? ST2.readMovements() : []).forEach(m => add({ ts: m.date || m.createdAt, k: 'stock', ic: '🎧', title: ({ sale: 'بيع إكسسوار', return: 'إرجاع للمخزون', purchase: 'توريد' }[m.kind] || 'حركة مخزون') + ' — ' + (m.name || ''), sub: 'الكمية ' + (m.quantity || m.delta || ''), rows: [['الصنف', m.name], ['النوع', m.kind], ['الكمية', m.quantity || m.delta], ['الإجمالي', m.total]], nav: 'more-accessories' })); } catch (_) {}
    try { ['wallet_transactions', 'wallet_transactions_bills', 'wallet_transactions_deposit', 'wallet_transactions_recharge', 'wallet_transactions_transfer', 'wallet_transactions_withdraw'].forEach(n => (rd(K(n), []) || []).forEach(x => add({ ts: x.date || x.createdAt, k: 'money', ic: '🏦', title: 'عملية محفظة — ' + (x.type || n.replace('wallet_transactions_', '')), sub: (x.customerName || x.note || ''), amount: num(x.amount || x.value), rows: Object.keys(x).filter(k => typeof x[k] !== 'object').slice(0, 12).map(k => [k, x[k]]), nav: 'more-wallet' }))); } catch (_) {}
    try { (rd(K('actlog'), [])).forEach(e => { if (e.day !== day) return; if (/^op:(sale|return|purchase|phone-purchase|wallet)$/.test(e.type)) return; const k = /^maint/.test(e.type) ? 'maint' : /^worker/.test(e.type) ? 'staff' : /^op:(employee|devices)/.test(e.type) ? 'staff' : 'stock'; ev.push({ ts: e.ts, k, ic: e.icon || (k === 'maint' ? '🔧' : k === 'staff' ? '👥' : '📝'), title: e.title, sub: e.detail, amount: e.amount, by: e.by, rows: [['العملية', e.title], ['التفاصيل', e.detail], ['بواسطة', e.by], ['المبلغ', e.amount != null ? fmt(e.amount) + ' ج' : '']], ref: e.ref }); }); } catch (_) {}
    ev.sort((a, b) => String(a.ts).localeCompare(String(b.ts))); return ev;
  }
  function showEv(e) {
    const old = $('am-ev'); if (old) old.remove(); const m = document.createElement('div'); m.id = 'am-ev'; m.className = 'am-modal'; m.setAttribute('dir', 'rtl');
    m.innerHTML = '<div class="am-box am-rbox"><div class="am-top"><div><b>' + esc(e.ic) + ' ' + esc(e.title) + '</b><small>' + esc(niceDT(e.ts)) + (e.by ? ' • بواسطة ' + esc(e.by) : '') + '</small></div><button type="button" class="am-x" data-e-close>✕</button></div><div class="am-body">' + (e.rows || []).filter(r => r[1] !== undefined && r[1] !== '' && r[1] !== null).map(r => '<div class="am-ir"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('') + '</div><div class="am-foot">' + (e.nav ? '<div class="am-acts"><button type="button" class="am-save" data-e-go="' + esc(e.nav) + '">فتح القسم</button></div>' : '') + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', ev => { const t = ev.target; if (t === m || (t.closest && t.closest('[data-e-close]'))) { m.remove(); return; } const g = t.closest && t.closest('[data-e-go]'); if (g) { const id = g.dataset.eGo; m.remove(); if (window.actProClose) window.actProClose(); setTimeout(() => { const n = $(id); if (n) n.click(); }, 150); } });
  }
  window.actDayLogApi = { eventsFor: eventsFor, showEv: showEv, KINDS: KINDS };
  let CUR = [];
  window.actProRegister('daylog', {
    title: 'سجل العمليات', icon: '🗓️', grad: 'linear-gradient(135deg,#1d4ed8,#38bdf8)', accent: '#2563eb', parent: 'المزيد',
    open(p) { D.day = (p && p.day) || today(); D.kind = 'all'; D.q = ''; },
    render() {
      const u = UI(); let ev = eventsFor(D.day); const all = ev; if (D.kind !== 'all') ev = ev.filter(e => e.k === D.kind); const q = String(D.q || '').trim().toLowerCase(); if (q) ev = ev.filter(e => (e.title + ' ' + e.sub + ' ' + (e.by || '')).toLowerCase().indexOf(q) >= 0); CUR = ev;
      const sales = all.filter(e => e.k === 'sale' && e.ic !== '↩️'); const sum = sales.reduce((t, e) => t + num(e.amount), 0);
      const prev = ymd(new Date(new Date(D.day + 'T12:00:00').getTime() - 864e5)), next = ymd(new Date(new Date(D.day + 'T12:00:00').getTime() + 864e5));
      const nav = '<div class="am-daynav"><button type="button" data-d-go="' + prev + '">‹ اليوم اللي قبله</button><input type="date" id="dl-date" value="' + D.day + '" max="' + today() + '"><button type="button" data-d-go="' + next + '"' + (D.day >= today() ? ' disabled' : '') + '>اليوم اللي بعده ›</button></div>';
      return u.hero('🗓️ ' + dayName(D.day) + ' ' + D.day, 'كل اللي حصل في البرنامج في اليوم ده — اضغط على أي عملية لتفاصيلها', 'linear-gradient(135deg,#1e3a8a,#2563eb 60%,#38bdf8)', [['عمليات', all.length], ['فواتير بيع', sales.length], ['إجمالي المبيعات', fmt(sum) + ' ج']]) + nav +
        '<div class="pp-chips">' + KINDS.map(k => '<button type="button" class="pp-chip' + (D.kind === k[0] ? ' on' : '') + '" data-d-kind="' + k[0] + '">' + k[1] + '</button>').join('') + '</div>' + '<div class="pp-search"><input id="dl-q" placeholder="🔎 ابحث داخل اليوم (اسم عميل، جهاز، موظف...)" value="' + esc(D.q) + '"></div>' +
        (ev.length ? '<div class="am-tl big">' + ev.map((e, i) => '<button type="button" class="am-tli ev" data-d-ev="' + i + '"><i>' + esc(e.ic) + '</i><div><b>' + esc(e.title) + '</b><small>' + esc(tm(e.ts)) + (e.by ? ' • ' + esc(e.by) : '') + (e.sub ? ' • ' + esc(e.sub) : '') + '</small></div>' + (e.amount != null && num(e.amount) ? '<em>' + fmt(e.amount) + ' ج</em>' : '') + '</button>').join('') + '</div>' : u.empty('مفيش عمليات مسجلة في اليوم ده.'));
    },
    click(t) { const g = t.closest('[data-d-go]'); if (g && !g.disabled) { D.day = g.dataset.dGo; window.actProRerender(false); return; } const k = t.closest('[data-d-kind]'); if (k) { D.kind = k.dataset.dKind; window.actProRerender(false); return; } const e = t.closest('[data-d-ev]'); if (e) { const x = CUR[Number(e.dataset.dEv)]; if (x) showEv(x); } },
    change(t) { if (t.id === 'dl-date' && t.value) { D.day = t.value; window.actProRerender(false); } },
    input(t) { if (t.id === 'dl-q') { D.q = t.value; window.actProRerender(true); } }
  });
  function homeButton() {
    const box = document.querySelector('.dashboard-history-section'); if (!box || box.querySelector('[data-am-daylog]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-am-daylog', ''); b.className = 'am-homebtn'; b.innerHTML = '<span>📖</span><div><b>سجل العمليات الكامل</b><small>اختر أي يوم وشوف كل اللي حصل فيه</small></div><em>‹</em>';
    const first = box.querySelector('.dashboard-block-heading'); if (first) first.after(b); else box.prepend(b);
  }
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('[data-am-daylog]')) { if (window.actProOpen) window.actProOpen('daylog'); } }, true);
  let n = 0; const iv = setInterval(() => { homeButton(); if (++n > 40) clearInterval(iv); }, 900);
})();

/* باركود وملصقات كل قسم (إكسسوارات / قطع غيار) */
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest && e.target.closest('[data-acc-labels]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  var C = window.actAccessoryCats; window.actStockGroup = C ? C.getGroup() : ''; window.actStockCat = b.getAttribute('data-acc-labels') || '';
  if (window.actProOpen) window.actProOpen('stock');
}, true);


/* =====================================================================
   (G) الرئيسية: سجل العمليات الجديد بدل «سجل الأيام السابقة» + شكل قسم الصيانة
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil; if (!M) return;
  const { $, esc, num, fmt, today, ymd, dayName, DEVS, ST, stOf, isMaint } = M;
  const DI = { day: today(), kind: 'all', q: '' }; let CURI = [];
  const tm = v => { try { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
  function inlineHtml() {
    const api = window.actDayLogApi; if (!api) return '';
    let ev = api.eventsFor(DI.day); const all = ev; if (DI.kind !== 'all') ev = ev.filter(e => e.k === DI.kind);
    const q = String(DI.q || '').trim().toLowerCase(); if (q) ev = ev.filter(e => (e.title + ' ' + (e.sub || '') + ' ' + (e.by || '')).toLowerCase().indexOf(q) >= 0); CURI = ev;
    const sales = all.filter(e => e.k === 'sale' && e.ic !== '↩️'); const sum = sales.reduce((t, e) => t + num(e.amount), 0);
    const prev = ymd(new Date(new Date(DI.day + 'T12:00:00').getTime() - 864e5)), next = ymd(new Date(new Date(DI.day + 'T12:00:00').getTime() + 864e5));
    return '<div class="am-il-sum"><div><span>التاريخ</span><b>' + esc(dayName(DI.day)) + ' ' + DI.day + '</b></div><div><span>العمليات</span><b>' + all.length + '</b></div><div><span>فواتير بيع</span><b>' + sales.length + '</b></div><div><span>إجمالي المبيعات</span><b>' + fmt(sum) + ' ج</b></div></div>' +
      '<div class="am-daynav"><button type="button" data-i-go="' + prev + '">‹ اليوم اللي قبله</button><input type="date" id="il-date" value="' + DI.day + '" max="' + today() + '"><button type="button" data-i-go="' + next + '"' + (DI.day >= today() ? ' disabled' : '') + '>اليوم اللي بعده ›</button></div>' +
      '<div class="am-ilchips">' + api.KINDS.map(k => '<button type="button" class="am-chip' + (DI.kind === k[0] ? ' on' : '') + '" data-i-kind="' + k[0] + '">' + k[1] + '</button>').join('') + '</div>' +
      '<input class="am-in" id="il-q" type="search" placeholder="🔎 ابحث داخل اليوم (عميل، جهاز، موظف...)" value="' + esc(DI.q) + '">' +
      (ev.length ? '<div class="am-tl big">' + ev.map((e, i) => '<button type="button" class="am-tli ev" data-i-ev="' + i + '"><i>' + esc(e.ic) + '</i><div><b>' + esc(e.title) + '</b><small>' + esc(tm(e.ts)) + (e.by ? ' • ' + esc(e.by) : '') + (e.sub ? ' • ' + esc(e.sub) : '') + '</small></div>' + (e.amount != null && num(e.amount) ? '<em>' + fmt(e.amount) + ' ج</em>' : '') + '</button>').join('') + '</div>' : '<div class="am-empty">مفيش عمليات مسجلة في اليوم ده.</div>');
  }
  function paintInline(keepFocus) {
    const c = $('am-inline-log'); if (!c) return; const ae = document.activeElement; const had = keepFocus && ae && ae.id === 'il-q'; const pos = had ? ae.selectionStart : 0;
    c.innerHTML = inlineHtml(); if (had) { const el = $('il-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } }
  }
  function mountInline() {
    const box = document.querySelector('.dashboard-history-section'); if (!box || !window.actDayLogApi) return false;
    if (!box.dataset.amInline) {
      box.dataset.amInline = '1'; box.classList.add('am-inline-on');
      const h2 = box.querySelector('.dashboard-block-heading h2'), sp = box.querySelector('.dashboard-block-heading span'), pp = box.querySelector('.dashboard-block-heading p');
      if (h2) h2.textContent = 'سجل العمليات'; if (sp) sp.textContent = 'DAILY OPERATIONS LOG'; if (pp) pp.textContent = 'اختر أي يوم وشوف كل اللي حصل فيه — واضغط على أي عملية لتفاصيلها.';
      const c = document.createElement('div'); c.id = 'am-inline-log'; c.className = 'am-inline-log'; box.appendChild(c);
      c.addEventListener('click', e => {
        const t = e.target; if (!t.closest) return; const g = t.closest('[data-i-go]'); if (g && !g.disabled) { DI.day = g.dataset.iGo; paintInline(); return; }
        const k = t.closest('[data-i-kind]'); if (k) { DI.kind = k.dataset.iKind; paintInline(); return; }
        const ev = t.closest('[data-i-ev]'); if (ev) { const x = CURI[Number(ev.dataset.iEv)]; if (x) window.actDayLogApi.showEv(x); }
      });
      c.addEventListener('change', e => { if (e.target.id === 'il-date' && e.target.value) { DI.day = e.target.value; paintInline(); } });
      c.addEventListener('input', e => { if (e.target.id === 'il-q') { DI.q = e.target.value; paintInline(true); } });
    }
    return true;
  }
  let first = true;
  setInterval(() => { if (!mountInline()) return; const c = $('am-inline-log'); if (!c) return; const ae = document.activeElement; if (ae && ae.id === 'il-q') return; if (first || c.offsetParent !== null) { if (DI.day === today() || first) paintInline(); first = false; } }, 2500);
  ['act-user-data-ready', 'act-sales-data-updated', 'act-devices-data-updated', 'act-purchases-data-updated'].forEach(ev => window.addEventListener(ev, () => setTimeout(() => paintInline(), 250)));

  /* ---------- شكل قسم الصيانة من برّه: أعداد الحالات + زر استلام جهاز ---------- */
  function paintLanding() {
    const bar = document.querySelector('.maintenance-buttons'); if (!bar) return;
    const all = DEVS().filter(isMaint); const cnt = {}; all.forEach(d => { const s = stOf(d); cnt[s] = (cnt[s] || 0) + 1; });
    bar.querySelectorAll('button[data-section]').forEach(b => { let em = b.querySelector('.am-cnt'); if (!em) { em = document.createElement('em'); em.className = 'am-cnt'; b.appendChild(em); } const v = String(cnt[b.dataset.section] || 0); if (em.textContent !== v) em.textContent = v; });
    const head = document.querySelector('#customers-section .section-heading'); if (head && !head.querySelector('[data-am-new]')) { const nb = document.createElement('button'); nb.type = 'button'; nb.className = 'am-newbtn'; nb.setAttribute('data-am-new', ''); nb.textContent = '➕ استلام جهاز جديد'; head.appendChild(nb); }
  }
  document.addEventListener('click', e => { const n = e.target && e.target.closest && e.target.closest('[data-am-new]'); if (n) { e.preventDefault(); const pend = document.querySelector('.maintenance-buttons [data-section="maintenance-pending"]'); if (pend) pend.click(); if (window.actMaintOpenForm) window.actMaintOpenForm('maintenance-pending'); } }, true);
  setInterval(paintLanding, 1500);
})();
