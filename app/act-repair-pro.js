/* ACT REPAIR PRO — تطوير قسم الصيانة
   - نموذج استلام جهاز موسّع (ماركة/موديل/قفل/مرفقات/فحص/موظف/عطل/حساب)
   - خصم قطعة الغيار من المخزن تلقائيًا
   - فاتورة + QR + رسائل واتساب (استلام / جاهز / مرفوض)
   - سجل الاستلام وسجل كل موظف
   يعتمد على: window.actRepairApi, window.actData, window.actAccessory*  (معرّفة في script.js) */
(function () {
  'use strict';
  const A = window.ARP = window.ARP || {};

  /* ---------- helpers ---------- */
  const uid = () => (window.actCurrentUid ? window.actCurrentUid() : 'guest');
  const K = n => 'actPhoneManager_' + n + '_' + uid();
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  const wr = (k, v) => {
    const s = JSON.stringify(v);
    try { localStorage.setItem(k, s); } catch (_) { alert('مساحة التخزين ممتلئة. نزّل نسخة احتياطية ونظّف البيانات القديمة.'); return false; }
    try { window.actSaveCloud && window.actSaveCloud(k, s); } catch (_) {}
    return true;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; };
  const fmt = n => num(n).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = s => DAYS[new Date(s + 'T00:00:00').getDay()];
  const fmtDate = s => { try { return dayName(s) + ' ' + new Date(s + 'T00:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (_) { return s; } };
  const fmtTime = ms => { try { return new Date(ms).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
  const norm = s => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const api = () => window.actRepairApi || null;
  const shopName = () => { try { return (window.actProUtil && window.actProUtil.shopName && window.actProUtil.shopName()) || 'ACT Manager'; } catch (_) { return 'ACT Manager'; } };
  const COLORS = ['linear-gradient(135deg,#f59e0b,#ef4444)', 'linear-gradient(135deg,#6366f1,#8b5cf6)', 'linear-gradient(135deg,#0ea5e9,#2563eb)', 'linear-gradient(135deg,#14b8a6,#0d9488)', 'linear-gradient(135deg,#ec4899,#be185d)'];
  A.util = { uid, K, rd, wr, esc, num, fmt, pad, ymd, DAYS, dayName, fmtDate, fmtTime, norm, shopName, COLORS };

  function toast(msg) {
    const t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:11px 18px;border-radius:14px;z-index:100500;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.4);direction:rtl;max-width:88vw;text-align:center';
    t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  A.toast = toast;

  /* ---------- overlay / modal ---------- */
  function overlay(title, bodyHtml) {
    const o = document.createElement('div'); o.className = 'rp-overlay';
    o.innerHTML = '<div class="rp-sheet"><div class="rp-bar"><button type="button" class="rp-back" data-rp-close>→ رجوع</button><b>' + esc(title) + '</b></div><div class="rp-body">' + bodyHtml + '</div></div>';
    document.body.appendChild(o); document.documentElement.style.overflow = 'hidden';
    o.addEventListener('click', e => { if (e.target.closest('[data-rp-close]')) { closeOverlay(o); } });
    return o;
  }
  function closeOverlay(o) { o.remove(); if (!document.querySelector('.rp-overlay')) document.documentElement.style.overflow = ''; }
  function modal(title, bodyHtml) {
    const m = document.createElement('div'); m.className = 'rp-modal';
    m.innerHTML = '<div class="rp-dlg"><h2><span>' + title + '</span><button type="button" class="rp-x" data-rp-x>✕</button></h2><div class="rp-mb">' + bodyHtml + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-rp-x]')) m.remove(); });
    return m;
  }
  A.overlay = overlay; A.closeOverlay = closeOverlay; A.modal = modal;

  /* ---------- data: settings / events / ledger / staff ---------- */
  const DEFAULTS = { receiveFee: 10, profitShare: 0 };
  A.settings = () => Object.assign({}, DEFAULTS, rd(K('repairSettings'), {}));
  A.saveSettings = s => wr(K('repairSettings'), s);
  A.logEvent = function (e) {
    const list = rd(K('dayEvents'), []);
    list.push(Object.assign({ id: 'ev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), ts: Date.now(), date: ymd() }, e));
    if (list.length > 6000) list.splice(0, list.length - 6000);
    wr(K('dayEvents'), list);
  };
  A.addLedger = function (e) {
    const list = rd(K('staffLedger'), []);
    list.push(Object.assign({ id: 'lg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), ts: Date.now(), date: ymd() }, e));
    wr(K('staffLedger'), list);
  };
  const ROLES = { cashier: 'كاشير', cleaner: 'موظف تنضيف', repair: 'فني صيانة', stock: 'مخزن', other: 'أخرى' };
  A.ROLES = ROLES;
  A.staff = function () {
    const out = [];
    try { ((window.actData && window.actData.employees()) || []).forEach(e => out.push({ id: e.id, name: e.name || 'موظف', role: e.job || 'موظف', type: 'employee' })); } catch (_) {}
    rd(K('dailyWorkers'), []).filter(w => !w.deleted).forEach(w => out.push({ id: w.id, name: w.name, role: ROLES[w.role] || w.role || '', type: 'worker' }));
    return out;
  };
  A.staffById = id => A.staff().find(s => s.id === id) || null;

  /* ---------- constants ---------- */
  const BRANDS = ['سامسونج', 'آيفون', 'إنفنكس', 'أوبو', 'ريلمي', 'شاومي', 'هواوي', 'تكنو', 'فيفو', 'نوكيا', 'ون بلس', 'موتورولا'];
  const LOCKS = [['none', 'بدون قفل'], ['password', 'باسورد'], ['pin', 'PIN'], ['pattern', 'نمط (Pattern)'], ['fingerprint', 'بصمة']];
  const ACCS = ['شريحة', 'كفر', 'كارت ميموري', 'شاحن', 'علبة', 'سماعة'];
  const CONDS = ['شغال', 'مطفي', 'مكسور', 'مبلول', 'بيعلّق'];
  const CHECKS = [['charge', '🔋', 'الشحن'], ['sound', '🔊', 'الصوت'], ['camera', '📷', 'الكاميرا'], ['finger', '👆', 'البصمة'], ['touch', '✋', 'اللمس'], ['network', '📶', 'الشبكة'], ['mic', '🎤', 'المايك'], ['screen', '🖥️', 'الشاشة']];
  const FAULTS = [
    { k: 'شاشة', kw: ['شاشة', 'screen', 'lcd', 'display'] }, { k: 'بطارية', kw: ['بطارية', 'battery'] },
    { k: 'سوكت شحن', kw: ['سوكت', 'شحن', 'charging', 'socket', 'فليكس'] }, { k: 'سماعة', kw: ['سماعة', 'speaker'] },
    { k: 'ميكروفون', kw: ['مايك', 'ميكروفون', 'mic'] }, { k: 'كاميرا', kw: ['كاميرا', 'camera'] },
    { k: 'تاتش/زجاج', kw: ['تاتش', 'زجاج', 'touch', 'glass'] }, { k: 'سوفت وير', kw: [] }, { k: 'عطل آخر', kw: [] }
  ];

  /* ---------- stock matching ---------- */
  function stockMatches(fault, model) {
    if (!fault.kw.length || !window.actAccessoryList) return [];
    let list = []; try { list = window.actAccessoryList() || []; } catch (_) {}
    const tokens = norm(model).split(/\s+/).filter(t => t.length >= 2);
    return list.filter(x => fault.kw.some(k => norm(x.name + ' ' + x.category).includes(norm(k))))
      .map(x => Object.assign({}, x, { score: tokens.filter(t => norm(x.name).includes(t)).length }))
      .sort((a, b) => (b.quantity > 0) - (a.quantity > 0) || b.score - a.score || b.quantity - a.quantity).slice(0, 10);
  }

  /* ---------- form enhancer ---------- */
  function enhanceForm(modalEl) {
    if (modalEl.dataset.rp) return;
    const grid = modalEl.querySelector('.maintenance-add-grid');
    const nameInput = modalEl.querySelector('#maintenance-phone-name');
    const probInput = modalEl.querySelector('#maintenance-problem');
    const priceInput = modalEl.querySelector('#maintenance-price');
    if (!grid || !nameInput || !probInput || !priceInput) return;
    modalEl.dataset.rp = '1';
    const st = { brand: '', model: '', lock: 'none', acc: {}, cond: 'شغال', quick: {}, faults: {}, stock: {} };
    modalEl._rp = st;

    const nameGroup = nameInput.closest('.form-group'), probGroup = probInput.closest('.form-group'), priceGroup = priceInput.closest('.form-group');
    if (nameGroup) nameGroup.style.display = 'none';
    if (priceGroup) priceGroup.style.display = 'none';
    const chip = (attr, val, label, cls) => '<div class="rp-chip ' + (cls || '') + '" ' + attr + '="' + esc(val) + '">' + esc(label) + '</div>';
    const staff = A.staff();

    const devBlock = document.createElement('div'); devBlock.className = 'rp-fx';
    devBlock.innerHTML = '<div class="rp-card"><h3><i>📱</i>نوع الجهاز<em>اختار الماركة</em></h3><div class="rp-chips" data-grp="brand">' +
      BRANDS.map(b => chip('data-v', b, b)).join('') + chip('data-v', '__other', '+ أخرى') + '</div>' +
      '<input class="rp-in" id="rp-brand-other" placeholder="اكتب الماركة" style="display:none;margin-top:8px">' +
      '<label class="rp-lbl">الموديل</label><input class="rp-in" id="rp-model" placeholder="مثال: Galaxy A54"></div>';
    grid.insertBefore(devBlock, grid.firstChild);

    const lockBlock = document.createElement('div'); lockBlock.className = 'rp-fx';
    lockBlock.innerHTML =
      '<div class="rp-card"><h3><i>🔐</i>قفل الجهاز<em>لو الجهاز مقفول</em></h3><div class="rp-chips" data-grp="lock">' + LOCKS.map(l => chip('data-v', l[0], l[1], l[0] === 'none' ? 'on' : '')).join('') + '</div>' +
      '<div id="rp-lock-secret" style="display:none"><label class="rp-lbl">كلمة السر / النمط</label><input class="rp-in" id="rp-lock-val" placeholder="اكتب كلمة السر أو أرقام النمط (مثال 1-5-9-8)"></div></div>' +
      '<div class="rp-card"><h3><i>🎒</i>الحاجات اللي جت مع الجهاز</h3><div class="rp-chips" data-grp="acc">' + ACCS.map(a => chip('data-v', a, a)).join('') + '</div>' +
      '<input class="rp-in" id="rp-acc-other" placeholder="حاجة تانية (اختياري)" style="margin-top:8px"></div>' +
      '<div class="rp-card"><h3><i>📋</i>حالة الجهاز عند الاستلام</h3><div class="rp-chips" data-grp="cond">' + CONDS.map(c => chip('data-v', c, c, c === 'شغال' ? 'on' : '')).join('') + '</div>' +
      '<input class="rp-in" id="rp-cond-note" placeholder="ملاحظات الحالة (خدوش، كسر...)" style="margin-top:8px"></div>' +
      '<div class="rp-card"><h3><i>⚡</i>الفحص السريع<em>اضغط لتغيير: ✓ / ✗ / لم يُفحص</em></h3><div class="rp-chips" data-grp="quick">' +
      CHECKS.map(c => '<div class="rp-chip amb" data-q="' + c[0] + '">' + c[1] + ' ' + c[2] + ' ؟</div>').join('') + '</div></div>' +
      '<div class="rp-card"><h3><i>👨‍🔧</i>الموظف المستلم</h3><select class="rp-sel" id="rp-receiver"><option value="">— اختار الموظف —</option>' +
      '<option value="__owner">صاحب المحل</option>' + staff.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + ' — ' + esc(s.role) + '</option>').join('') + '<option value="__other">✍ اسم آخر...</option></select>' +
      '<input class="rp-in" id="rp-receiver-other" placeholder="اكتب اسم الموظف" style="display:none;margin-top:8px">' +
      '<label class="rp-lbl">الفني اللي هيصلّحه (اختياري — ممكن تحدده بعدين)</label><select class="rp-sel" id="rp-tech"><option value="">— لسه محدش —</option>' + staff.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + ' — ' + esc(s.role) + '</option>').join('') + '</select></div>' +
      '<div class="rp-card"><h3><i>🛠️</i>العطل<em>الخصم تلقائي من المخزن</em></h3><div class="rp-chips" data-grp="faults">' + FAULTS.map(f => chip('data-v', f.k, f.k)).join('') + '</div><div id="rp-stock"></div></div>';
    grid.insertBefore(lockBlock, probGroup || null);

    const chargeBlock = document.createElement('div'); chargeBlock.className = 'rp-fx';
    chargeBlock.innerHTML = '<div class="rp-card"><h3><i>💰</i>الحساب</h3>' +
      '<div class="rp-row"><div><label class="rp-lbl">🔩 حساب القطعة والخدمة (ج)</label><input class="rp-in" id="rp-parts" type="number" inputmode="decimal" placeholder="0"></div>' +
      '<div><label class="rp-lbl">🧑‍🔧 حساب الفني (ج)</label><input class="rp-in" id="rp-fee" type="number" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="rp-tot"><span>الإجمالي على العميل</span><b id="rp-total">0 ج</b></div></div>';
    grid.insertBefore(chargeBlock, priceGroup || null);

    const $ = s => modalEl.querySelector(s);
    const syncName = () => {
      const brand = st.brand === '__other' ? ($('#rp-brand-other').value.trim()) : st.brand;
      st.brandName = brand; st.model = $('#rp-model').value.trim();
      nameInput.value = [brand, st.model].filter(Boolean).join(' ');
    };
    const syncTotal = () => {
      const t = num($('#rp-parts').value) + num($('#rp-fee').value);
      $('#rp-total').textContent = fmt(t) + ' ج'; priceInput.value = t ? String(t) : '';
    };
    const syncProblem = () => {
      const picked = Object.keys(st.faults).filter(k => st.faults[k]);
      const auto = picked.join(' + ');
      if (!probInput.value.trim() || probInput.value === st._autoProblem) probInput.value = auto;
      st._autoProblem = auto;
    };
    const renderStock = () => {
      const box = $('#rp-stock'); const picked = FAULTS.filter(f => st.faults[f.k]); const parts = [];
      picked.forEach(f => {
        const matches = stockMatches(f, st.model);
        if (!matches.length) { st.stock[f.k] = ''; parts.push('<div class="rp-auto warn">📦 «' + esc(f.k) + '»: ' + (f.kw.length ? 'مفيش صنف مطابق في المخزن — مش هيتخصم حاجة.' : 'عطل بدون قطعة — مفيش خصم من المخزن.') + '</div>'); return; }
        if (st.stock[f.k] === undefined) { const best = matches.find(m => m.quantity > 0); st.stock[f.k] = best ? best.id : ''; }
        parts.push('<div class="rp-auto">📦 «' + esc(f.k) + '» ← اختار القطعة اللي هتتخصم من القسم:<select class="rp-sel" data-stock="' + esc(f.k) + '" style="margin-top:6px"><option value="">بدون خصم</option>' +
          matches.map(m => '<option value="' + esc(m.id) + '"' + (st.stock[f.k] === m.id ? ' selected' : '') + '>' + esc(m.name) + ' — المتاح: ' + m.quantity + '</option>').join('') + '</select></div>');
      });
      box.innerHTML = parts.join('');
    };

    modalEl.addEventListener('click', e => {
      const c = e.target.closest('.rp-chip'); if (!c) return; const grp = c.parentElement.dataset.grp;
      if (grp === 'brand') { st.brand = c.dataset.v; c.parentElement.querySelectorAll('.rp-chip').forEach(x => x.classList.toggle('on', x === c)); $('#rp-brand-other').style.display = st.brand === '__other' ? 'block' : 'none'; syncName(); }
      else if (grp === 'lock') { st.lock = c.dataset.v; c.parentElement.querySelectorAll('.rp-chip').forEach(x => x.classList.toggle('on', x === c)); $('#rp-lock-secret').style.display = (st.lock === 'password' || st.lock === 'pin' || st.lock === 'pattern') ? 'block' : 'none'; }
      else if (grp === 'cond') { st.cond = c.dataset.v; c.parentElement.querySelectorAll('.rp-chip').forEach(x => x.classList.toggle('on', x === c)); }
      else if (grp === 'acc') { st.acc[c.dataset.v] = !st.acc[c.dataset.v]; c.classList.toggle('ok', !!st.acc[c.dataset.v]); c.textContent = (st.acc[c.dataset.v] ? '✓ ' : '') + c.dataset.v; }
      else if (grp === 'quick') {
        const key = c.dataset.q, cur = st.quick[key] || 'na', nx = cur === 'na' ? 'ok' : cur === 'ok' ? 'bad' : 'na'; st.quick[key] = nx;
        const def = CHECKS.find(x => x[0] === key); c.className = 'rp-chip ' + (nx === 'ok' ? 'ok' : nx === 'bad' ? 'bad' : 'amb'); c.textContent = def[1] + ' ' + def[2] + ' ' + (nx === 'ok' ? '✓' : nx === 'bad' ? '✗' : '؟');
      }
      else if (grp === 'faults') { const k = c.dataset.v; st.faults[k] = !st.faults[k]; c.classList.toggle('on', !!st.faults[k]); if (!st.faults[k]) delete st.stock[k]; syncProblem(); renderStock(); }
    });
    modalEl.addEventListener('input', e => {
      if (e.target.id === 'rp-model') { syncName(); renderStock(); }
      else if (e.target.id === 'rp-brand-other') syncName();
      else if (e.target.id === 'rp-parts' || e.target.id === 'rp-fee') syncTotal();
    });
    modalEl.addEventListener('change', e => {
      if (e.target.id === 'rp-receiver') $('#rp-receiver-other').style.display = e.target.value === '__other' ? 'block' : 'none';
      if (e.target.dataset && e.target.dataset.stock) st.stock[e.target.dataset.stock] = e.target.value;
    });

    // التحقق قبل الحفظ (capture: يشتغل قبل معالج البرنامج الأصلي)
    const saveBtn = modalEl.querySelector('#save-maintenance-device');
    if (saveBtn) saveBtn.addEventListener('click', ev => {
      syncName(); syncTotal();
      const r = $('#rp-receiver').value;
      if (!r) { ev.stopImmediatePropagation(); ev.preventDefault(); alert('اختار الموظف المستلم للجهاز.'); $('#rp-receiver').focus(); return; }
      if (r === '__other' && !$('#rp-receiver-other').value.trim()) { ev.stopImmediatePropagation(); ev.preventDefault(); alert('اكتب اسم الموظف المستلم.'); return; }
    }, true);
  }

  /* ---------- after device is created ---------- */
  function normalizePhone(p) {
    let ph = String(p || '').replace(/\D/g, ''); if (!ph) return '';
    if (ph.startsWith('00')) ph = ph.slice(2);
    if (/^01\d{9}$/.test(ph)) ph = '20' + ph.slice(1); else if (/^1\d{9}$/.test(ph)) ph = '20' + ph;
    return (/^\d{8,15}$/.test(ph) && !ph.startsWith('0')) ? ph : '';
  }
  A.normalizePhone = normalizePhone;
  function waUrl(device, text) { const ph = normalizePhone(device.customerPhone); return ph ? 'https://wa.me/' + ph + '?text=' + encodeURIComponent(text) : ''; }
  function trackingUrl(device) { try { return (api() && api().trackingUrl(device)) || ''; } catch (_) { return ''; } }
  function openWA(url) { if (!url) return false; try { const w = window.open(url, '_blank'); return !!w; } catch (_) { return false; } }

  function invoiceText(d) {
    const R = d.repair || {}; const link = trackingUrl(d);
    return ['🧾 *فاتورة صيانة #' + (R.invoiceNo || '') + '*', shopName(), '',
      'العميل: ' + (d.customerName || ''), 'الجهاز: ' + (d.phoneName || ''), R.faultsText ? 'العطل: ' + R.faultsText : (d.problem ? 'العطل: ' + d.problem : ''),
      'حساب القطعة والخدمة: ' + fmt(R.partsPrice) + ' ج', 'حساب الفني: ' + fmt(R.techFee) + ' ج', '*الإجمالي: ' + fmt(R.total) + ' ج*',
      'استلمه: ' + ((R.receivedBy && R.receivedBy.name) || ''), 'التاريخ: ' + fmtDate(d.receiveDate || ymd()) + ' ' + (d.receiveTime || ''),
      link ? '\nتابع حالة جهازك من هنا:\n' + link : ''].filter(x => x !== '').join('\n');
  }

  function showInvoice(d) {
    const R = d.repair || {}; const link = trackingUrl(d);
    const m = modal('🧾 فاتورة الصيانة #' + esc(R.invoiceNo || ''), '<div class="rp-inv" id="rp-inv">' +
      '<h4>' + esc(shopName()) + '</h4>' +
      '<div class="row"><span>العميل</span><b>' + esc(d.customerName) + '</b></div><div class="row"><span>الجهاز</span><b>' + esc(d.phoneName) + '</b></div>' +
      (R.faultsText ? '<div class="row"><span>العطل</span><b>' + esc(R.faultsText) + '</b></div>' : '') +
      '<div class="row"><span>حساب القطعة والخدمة</span><b>' + fmt(R.partsPrice) + ' ج</b></div><div class="row"><span>حساب الفني</span><b>' + fmt(R.techFee) + ' ج</b></div>' +
      '<div class="row tot"><span>الإجمالي</span><b>' + fmt(R.total) + ' ج</b></div>' +
      '<div class="row"><span>استلمه</span><b>' + esc((R.receivedBy && R.receivedBy.name) || '') + '</b></div>' +
      '<div class="qr" id="rp-qr"></div><div style="text-align:center;font-size:11px;color:#555">امسح الكود لمتابعة حالة جهازك</div></div>' +
      '<div class="rp-noprint" style="display:grid;gap:8px;margin-top:12px">' +
      (normalizePhone(d.customerPhone) ? '<button type="button" class="rp-btn g" id="rp-send-wa">📲 إرسال الفاتورة على واتساب العميل</button>' : '<div class="rp-note">مفيش رقم واتساب للعميل — اتحفظت الفاتورة بدون إرسال.</div>') +
      '<button type="button" class="rp-btn n" id="rp-print">🖨️ طباعة</button></div>');
    const qr = m.querySelector('#rp-qr');
    if (link && window.QRCode) { try { new window.QRCode(qr, { text: link, width: 150, height: 150 }); } catch (_) {} }
    else if (link) qr.innerHTML = '<a href="' + esc(link) + '" target="_blank" rel="noopener" style="word-break:break-all;font-size:11px">' + esc(link) + '</a>';
    m.querySelector('#rp-send-wa') && m.querySelector('#rp-send-wa').addEventListener('click', () => openWA(waUrl(d, invoiceText(d))));
    m.querySelector('#rp-print').addEventListener('click', () => window.print());
  }
  A.showInvoice = showInvoice;

  window.actRepairOnCreate = function (device, modalEl) {
    const st = modalEl && modalEl._rp; if (!st) return;
    const $ = s => modalEl.querySelector(s);
    const S = A.settings();
    // الموظف المستلم
    const rv = $('#rp-receiver').value; let recv;
    if (rv === '__owner') recv = { id: 'owner', name: 'صاحب المحل', type: 'owner' };
    else if (rv === '__other') recv = { id: 'name:' + $('#rp-receiver-other').value.trim(), name: $('#rp-receiver-other').value.trim(), type: 'adhoc' };
    else { const s = A.staffById(rv); recv = s ? { id: s.id, name: s.name, type: s.type } : { id: rv, name: rv, type: 'adhoc' }; }
    const techId = $('#rp-tech').value; const tech = techId ? A.staffById(techId) : null;
    const partsPrice = num($('#rp-parts').value), techFee = num($('#rp-fee').value), total = partsPrice + techFee;
    const faults = Object.keys(st.faults).filter(k => st.faults[k]);
    // الخصم من المخزن
    const deducted = [], warns = []; let partsCost = 0;
    faults.forEach(k => {
      const id = st.stock[k]; if (!id) return;
      let item = null; try { item = (window.actAccessoryList() || []).find(x => x.id === id); } catch (_) {}
      if (!item || !window.actAccessoryConsumeSale) return;
      let res = null; try { res = window.actAccessoryConsumeSale(item.name, 1); } catch (_) {}
      if (res && res.matched && res.ok) { deducted.push({ fault: k, name: item.name, itemId: item.id, cost: num(item.cost), remaining: res.remaining }); partsCost += num(item.cost); }
      else warns.push('«' + item.name + '» المخزون مش كفاية');
    });
    const quick = {}; CHECKS.forEach(c => { quick[c[0]] = st.quick[c[0]] || 'na'; });
    const seq = (rd(K('repairInvSeq'), 1000) || 1000) + 1; wr(K('repairInvSeq'), seq);
    const profit = total - techFee - partsCost;
    const accList = Object.keys(st.acc).filter(k => st.acc[k]); const accOther = ($('#rp-acc-other').value || '').trim(); if (accOther) accList.push(accOther);
    const now = Date.now();
    const R = device.repair = {
      invoiceNo: seq, brand: st.brandName || '', model: st.model || '',
      lock: { type: st.lock, secret: (st.lock === 'none' || st.lock === 'fingerprint') ? '' : ($('#rp-lock-val').value || '').trim() },
      accessories: accList, condition: st.cond, conditionNote: ($('#rp-cond-note').value || '').trim(), quick: quick,
      receivedBy: recv, technician: tech ? { id: tech.id, name: tech.name, type: tech.type } : null,
      faults: faults, faultsText: faults.join(' + ') || device.problem || '', deducted: deducted,
      partsPrice: partsPrice, techFee: techFee, total: total, partsCost: partsCost, profit: profit,
      history: [{ ts: now, type: 'received', by: recv.name }]
    };
    if (!device.changedParts && deducted.length) device.changedParts = deducted.map(x => x.name).join('، ');
    // دفتر الموظفين
    const fee = S.receiveFee, share = profit > 0 ? Math.round(profit * S.profitShare) / 100 : 0;
    R.receiveFee = fee; R.receiveShare = share;
    A.addLedger({ staffId: recv.id, staffName: recv.name, kind: 'receive', deviceId: device.id, label: 'استلام ' + device.phoneName, amount: fee + share, fee: fee, share: share });
    if (tech && techFee) A.addLedger({ staffId: tech.id, staffName: tech.name, kind: 'fix', deviceId: device.id, label: 'صيانة ' + device.phoneName, amount: techFee });
    A.logEvent({ kind: 'repair', icon: '🔧', title: 'استلام جهاز صيانة: ' + device.phoneName, sub: 'العميل ' + (device.customerName || '') + ' · استلمه ' + recv.name + (total ? ' · ' + fmt(total) + ' ج' : ''), amount: total, actor: recv.name, ref: { type: 'device', id: device.id } });
    deducted.forEach(x => A.logEvent({ kind: 'stock', icon: '📦', title: 'خصم من المخزن: ' + x.name, sub: 'عطل ' + x.fault + ' · جهاز ' + device.phoneName + ' · المتبقي ' + x.remaining, ref: { type: 'device', id: device.id } }));
    try { api().saveDevices(); } catch (_) {}
    try { api().syncTracking(device); } catch (_) {}
    if (warns.length) toast('⚠️ ' + warns.join(' — '));
    // فاتورة + واتساب فورًا (داخل ضغطة الحفظ فمسموح فتح واتساب)
    if (normalizePhone(device.customerPhone)) { if (openWA(waUrl(device, invoiceText(device)))) A.logEvent({ kind: 'whatsapp', icon: '💬', title: 'فاتورة اتبعتت على واتساب العميل', sub: device.customerName + ' · ' + device.phoneName, ref: { type: 'device', id: device.id } }); }
    setTimeout(() => showInvoice(device), 250);
  };

  /* ---------- status change ---------- */
  const STATUS_NAMES = { 'maintenance-pending': 'قيد الإصلاح', 'maintenance-ready': 'جاهز', 'maintenance-failed': 'مرفوض / لم يتم الإصلاح', 'maintenance-delivered': 'تم التسليم' };
  function statusMessage(device, kind) {
    const R = device.repair || {}; const link = trackingUrl(device); const nm = device.customerName || '';
    if (kind === 'ready') return '✅ تليفونك *خلص* يا ' + nm + ' 🎉\nاتوجه للمحل علشان تستلم جهازك (' + (device.phoneName || '') + ').' + (R.total ? '\nالمطلوب: ' + fmt(R.total) + ' ج' : '') + (link ? '\n\nتابع جهازك:\n' + link : '') + '\n' + shopName();
    return '⚠️ تم *رفض* جهازك (' + (device.phoneName || '') + ') يا ' + nm + '.\nللتفاصيل اتواصل مع المحل، وتقدر تستلم جهازك في أي وقت.' + (link ? '\n\nتفاصيل:\n' + link : '') + '\n' + shopName();
  }
  window.actRepairOnStatus = function (device, oldS, newS) {
    if (oldS === newS) return;
    const R = device.repair = device.repair || { history: [] }; R.history = R.history || [];
    R.history.push({ ts: Date.now(), type: 'status', from: oldS, to: newS, fromName: STATUS_NAMES[oldS] || oldS, toName: STATUS_NAMES[newS] || newS });
    A.logEvent({ kind: 'repair', icon: newS === 'maintenance-ready' ? '✅' : newS === 'maintenance-failed' ? '⚠️' : newS === 'maintenance-delivered' ? '📦' : '🔧', title: device.phoneName + ' ← ' + (STATUS_NAMES[newS] || newS), sub: 'العميل ' + (device.customerName || ''), ref: { type: 'device', id: device.id } });
    const S = A; const sendKind = newS === 'maintenance-ready' ? 'ready' : newS === 'maintenance-failed' ? 'rejected' : '';
    if (sendKind) {
      if (normalizePhone(device.customerPhone)) { const ok = openWA(waUrl(device, statusMessage(device, sendKind))); if (ok) A.logEvent({ kind: 'whatsapp', icon: '💬', title: (sendKind === 'ready' ? 'رسالة «الجهاز خلص»' : 'رسالة «تم رفض الجهاز»') + ' اتبعتت للعميل', sub: device.customerName + ' · ' + device.phoneName, ref: { type: 'device', id: device.id } }); else toast('اسمح بفتح النوافذ المنبثقة عشان واتساب يفتح'); }
      else toast('مفيش رقم واتساب للعميل — الرسالة ماتبعتتش');
    }
    if (newS === 'maintenance-delivered') R.deliveredAt = Date.now();
    if (newS === 'maintenance-ready' && !R.technician && A.staff().length) setTimeout(() => askTechnician(device), 500);
  };
  function askTechnician(device) {
    const R = device.repair; const st = A.staff();
    const m = modal('👨‍🔧 مين صلّح الجهاز؟', '<div class="rp-note" style="margin:0 0 8px">حساب الفني هيتسجل في حسابه.</div><select class="rp-sel" id="rp-t-sel"><option value="">— اختار —</option>' + st.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + ' — ' + esc(s.role) + '</option>').join('') + '</select>' +
      '<label class="rp-lbl">حساب الفني (ج)</label><input class="rp-in" id="rp-t-fee" type="number" inputmode="decimal" value="' + (R.techFee || '') + '"><div style="margin-top:12px"><button class="rp-btn g" id="rp-t-ok" type="button">حفظ</button></div>');
    m.querySelector('#rp-t-ok').addEventListener('click', () => {
      const id = m.querySelector('#rp-t-sel').value; if (!id) { m.remove(); return; }
      const s = A.staffById(id), fee = num(m.querySelector('#rp-t-fee').value);
      R.technician = { id: s.id, name: s.name, type: s.type }; R.techFee = fee; R.total = num(R.partsPrice) + fee; R.profit = R.total - fee - num(R.partsCost);
      if (fee) A.addLedger({ staffId: s.id, staffName: s.name, kind: 'fix', deviceId: device.id, label: 'صيانة ' + device.phoneName, amount: fee });
      A.logEvent({ kind: 'repair', icon: '🧑‍🔧', title: s.name + ' صلّح ' + device.phoneName, sub: fee ? 'حساب الفني ' + fmt(fee) + ' ج' : '', ref: { type: 'device', id: device.id } });
      try { api().saveDevices(); api().renderMaintenance(); } catch (_) {} m.remove(); toast('اتسجّل في حساب ' + s.name);
    });
  }

  /* ---------- receiving log ---------- */
  function periodFilter(p) {
    const now = new Date(), today = ymd(now);
    if (p === 'today') return d => d === today;
    if (p === 'week') { const from = ymd(new Date(now.getTime() - 6 * 864e5)); return d => d >= from && d <= today; }
    if (p === 'month') { const pre = today.slice(0, 7); return d => d.slice(0, 7) === pre; }
    return () => true;
  }
  function devById(id) { try { return (api().devices() || []).find(x => x.id === id); } catch (_) { return null; } }
  function renderLog(o, period) {
    const f = periodFilter(period); const led = rd(K('staffLedger'), []).filter(x => x.kind === 'receive' && f(x.date));
    const map = {}; led.forEach(x => { const k = x.staffId; (map[k] = map[k] || { id: k, name: x.staffName, count: 0, total: 0, last: 0 }); map[k].count++; map[k].total += num(x.amount); map[k].last = Math.max(map[k].last, x.ts); });
    const rows = Object.values(map).sort((a, b) => b.count - a.count);
    const totalDev = rows.reduce((a, r) => a + r.count, 0), totalFee = rows.reduce((a, r) => a + r.total, 0);
    const tabs = [['all', 'الكل'], ['today', 'النهارده'], ['week', 'الأسبوع'], ['month', 'الشهر']];
    o.querySelector('.rp-body').innerHTML =
      '<div class="rp-hero"><div class="ic">📒</div><div><small>RECEIVING LOG</small><b>سجل الاستلام</b><span>مين استلم كام جهاز — اضغط على الاسم لتفاصيله</span></div></div>' +
      '<div class="rp-tabs">' + tabs.map(t => '<div class="rp-chip ' + (t[0] === period ? 'on' : '') + '" data-p="' + t[0] + '">' + t[1] + '</div>').join('') + '<div class="rp-chip" data-settings>⚙️ نسبة الاستلام</div></div>' +
      '<div class="rp-stats"><div class="rp-stat" style="background:linear-gradient(135deg,#2563eb,#38bdf8)"><small>أجهزة مستلمة</small><b>' + fmt(totalDev) + '</b></div><div class="rp-stat" style="background:linear-gradient(135deg,#059669,#34d399)"><small>مكافآت الاستلام</small><b>' + fmt(totalFee) + ' ج</b></div></div>' +
      (rows.length ? rows.map((r, i) => '<div class="rp-li" data-staff="' + esc(r.id) + '"><div class="rp-av" style="background:' + COLORS[i % COLORS.length] + '">' + (i + 1) + '</div><div class="m"><b>' + esc(r.name) + (i === 0 ? ' 🏆' : '') + '</b><span>استلم ' + r.count + ' جهاز · آخر استلام ' + esc(fmtDate(ymd(new Date(r.last)))) + ' ' + esc(fmtTime(r.last)) + '</span></div><span class="rp-pill rp-p-g">' + fmt(r.total) + ' ج</span></div>').join('') : '<div class="rp-empty">مفيش أجهزة مستلمة في الفترة دي.</div>') +
      '<div class="rp-note" style="text-align:center">نسبة الاستلام الحالية: ' + fmt(A.settings().receiveFee) + ' ج لكل جهاز + ' + fmt(A.settings().profitShare) + '% من الربح</div>';
    o.querySelectorAll('[data-p]').forEach(c => c.addEventListener('click', () => renderLog(o, c.dataset.p)));
    o.querySelector('[data-settings]').addEventListener('click', openSettings.bind(null, () => renderLog(o, period)));
    o.querySelectorAll('[data-staff]').forEach(c => c.addEventListener('click', () => openStaffRecord(c.dataset.staff)));
  }
  function openSettings(done) {
    const S = A.settings();
    const m = modal('⚙️ نسبة الاستلام', '<label class="rp-lbl">مكافأة الموظف عن كل جهاز يستلمه (ج)</label><input class="rp-in" id="rp-s-fee" type="number" inputmode="decimal" value="' + S.receiveFee + '">' +
      '<label class="rp-lbl">نسبة الموظف من ربح الجهاز (%)</label><input class="rp-in" id="rp-s-share" type="number" inputmode="decimal" value="' + S.profitShare + '">' +
      '<div class="rp-note">الربح = الإجمالي − حساب الفني − تكلفة القطعة من المخزن. التعديل يسري على الأجهزة الجديدة بس.</div><div style="margin-top:12px"><button class="rp-btn g" id="rp-s-ok" type="button">حفظ</button></div>');
    m.querySelector('#rp-s-ok').addEventListener('click', () => { A.saveSettings({ receiveFee: num(m.querySelector('#rp-s-fee').value), profitShare: num(m.querySelector('#rp-s-share').value) }); m.remove(); done && done(); });
  }
  A.openReceiveLog = function () { const o = overlay('سجل الاستلام', ''); renderLog(o, 'all'); };

  function openStaffRecord(staffId) {
    const led = rd(K('staffLedger'), []).filter(x => x.staffId === staffId).sort((a, b) => b.ts - a.ts);
    const s = A.staffById(staffId) || { name: (led[0] && led[0].staffName) || 'موظف', role: staffId === 'owner' ? 'صاحب المحل' : '' };
    const recv = led.filter(x => x.kind === 'receive'), fix = led.filter(x => x.kind === 'fix');
    const feeSum = recv.reduce((a, x) => a + num(x.fee), 0), shareSum = recv.reduce((a, x) => a + num(x.share), 0);
    const card = (x) => {
      const d = devById(x.deviceId) || {}; const R = d.repair || {}; const stName = d.category ? (STATUS_NAMES[d.category] || d.status || '') : 'اتحذف';
      const pill = d.category === 'maintenance-ready' ? 'rp-p-g' : d.category === 'maintenance-failed' ? 'rp-p-r' : d.category === 'maintenance-delivered' ? 'rp-p-b' : 'rp-p-a';
      const changed = [R.faultsText, (R.deducted || []).map(y => y.name).join('، ') || d.changedParts].filter(Boolean).join(' — ');
      return '<div class="rp-card" style="padding:12px"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + esc(d.phoneName || x.label) + '</b><span class="rp-pill ' + pill + '">' + esc(stName) + '</span></div>' +
        '<div class="rp-note" style="margin:5px 0">📅 ' + esc(fmtDate(x.date)) + ' · ' + esc(fmtTime(x.ts)) + '</div><div class="rp-chips" style="margin-top:6px">' +
        (changed ? '<div class="rp-chip amb" style="padding:5px 9px;font-size:11.5px">🛠 اتغيّر: ' + esc(changed) + '</div>' : '') +
        (R.total ? '<div class="rp-chip ok" style="padding:5px 9px;font-size:11.5px">' + fmt(R.total) + ' ج</div>' : '') +
        '<div class="rp-chip" style="padding:5px 9px;font-size:11.5px">' + (x.kind === 'fix' ? 'أجره ' : 'نسبته ') + fmt(x.amount) + ' ج</div></div></div>';
    };
    const o = overlay('سجل: ' + s.name, '<div class="rp-hero" style="display:block"><div style="display:flex;gap:12px;align-items:center"><div class="rp-av" style="background:' + COLORS[0] + ';width:56px;height:56px;font-size:22px">' + esc((s.name || '؟')[0]) + '</div><div><b style="font-size:18px">' + esc(s.name) + '</b><span style="display:block;margin-top:3px">' + esc(s.role || '') + '</span></div></div>' +
      '<div class="rp-stats" style="margin:12px 0 0"><div class="rp-stat" style="background:rgba(37,99,235,.35)"><small>أجهزة استلمها</small><b>' + recv.length + '</b></div><div class="rp-stat" style="background:rgba(5,150,105,.4)"><small>مكافأة الاستلام</small><b>' + fmt(feeSum) + ' ج</b></div><div class="rp-stat" style="background:rgba(217,119,6,.4)"><small>من الربح</small><b>' + fmt(shareSum) + ' ج</b></div></div>' +
      '<div class="rp-note">💡 المبالغ دي <b>غير أجر التصليح</b> (استلام + حصة ربح بس).</div></div>' +
      '<div style="font-weight:800;margin:6px 2px 10px">🗂️ الأجهزة اللي استلمها</div>' + (recv.length ? recv.map(card).join('') : '<div class="rp-empty">لسه ماستلمش أجهزة.</div>') +
      (fix.length ? '<div style="font-weight:800;margin:14px 2px 10px">🔧 الأجهزة اللي صلّحها (أجر الفني ' + fmt(fix.reduce((a, x) => a + num(x.amount), 0)) + ' ج)</div>' + fix.map(card).join('') : ''));
  }
  A.openStaffRecord = openStaffRecord;

  /* ---------- ربح الصيانة يدخل إحصائيات البرنامج (مبيعات/ربح اليوم والأسبوع) ---------- */
  window.actRepairVirtualSales = function () {
    let list = []; try { list = (api() && api().devices()) || []; } catch (_) {}
    return list.filter(d => d.repair && d.repair.deliveredAt && num(d.repair.total) > 0).map(d => {
      const R = d.repair, at = new Date(R.deliveredAt), cost = num(R.techFee) + num(R.partsCost);
      return { id: 'rep_' + d.id, source: 'repair', invoiceNumber: 'صيانة-' + (R.invoiceNo || ''), date: ymd(at), createdAt: at.toISOString(),
        customerName: d.customerName || '', customerPhone: d.customerPhone || '', productName: 'صيانة ' + (d.phoneName || ''), total: num(R.total), paid: num(R.total), due: 0, discount: 0, paymentMethod: 'كاش',
        employee: (R.receivedBy && R.receivedBy.name) || '', items: [{ type: 'service', name: 'صيانة ' + (d.phoneName || '') + (R.faultsText ? ' (' + R.faultsText + ')' : ''), quantity: 1, unitPrice: num(R.total), cost: cost, returnedQuantity: 0 }] };
    });
  };

  /* ---------- كارت الجهاز الغني + عدّادات الحالات ---------- */
  const QNAME = { charge: 'الشحن', sound: 'الصوت', camera: 'الكاميرا', finger: 'البصمة', touch: 'اللمس', network: 'الشبكة', mic: 'المايك', screen: 'الشاشة' };
  const LOCKN = { none: 'بدون قفل', password: 'باسورد', pin: 'PIN', pattern: 'نمط', fingerprint: 'بصمة' };
  function cardBlock(d) {
    const R = d.repair; const st = d.category || '';
    const pill = st === 'maintenance-ready' ? 'rp-p-g' : st === 'maintenance-failed' ? 'rp-p-r' : st === 'maintenance-delivered' ? 'rp-p-b' : 'rp-p-a';
    const lockTxt = LOCKN[R.lock && R.lock.type] || 'بدون قفل'; const hasSecret = R.lock && R.lock.secret;
    return '<div class="rp-cp">' +
      '<div class="rp-cp-top"><span class="rp-pill ' + pill + '">' + esc(STATUS_NAMES[st] || d.status || '') + '</span><span class="rp-pill rp-p-p">🧾 فاتورة #' + esc(R.invoiceNo) + '</span><span class="rp-cp-dt">📅 ' + esc(fmtDate(d.receiveDate || ymd())) + ' · ' + esc(d.receiveTime || '') + '</span></div>' +
      '<div class="rp-cp-grid">' +
      '<div class="rp-cp-t"><small>👨‍💼 استلمه</small><b>' + esc(R.receivedBy && R.receivedBy.name || '—') + '</b></div>' +
      '<div class="rp-cp-t"><small>🧑‍🔧 الفني</small><b>' + esc(R.technician ? R.technician.name : 'لسه محدش') + '</b></div>' +
      '<div class="rp-cp-t"><small>🔐 القفل</small><b>' + esc(lockTxt) + (hasSecret ? ' <a href="#" data-reveal="' + esc(R.lock.secret) + '">إظهار</a>' : '') + '</b></div>' +
      '<div class="rp-cp-t"><small>📋 الحالة عند الاستلام</small><b>' + esc(R.condition || '—') + '</b></div></div>' +
      ((R.accessories || []).length ? '<div class="rp-chips" style="margin:8px 0">' + R.accessories.map(a => '<span class="rp-chip ok" style="padding:5px 10px;font-size:11.5px">✓ ' + esc(a) + '</span>').join('') + '</div>' : '') +
      '<div class="rp-chips" style="margin:8px 0">' + Object.keys(QNAME).map(k => { const v = (R.quick || {})[k] || 'na'; return '<span class="rp-chip ' + (v === 'ok' ? 'ok' : v === 'bad' ? 'bad' : '') + '" style="padding:5px 9px;font-size:11px">' + QNAME[k] + ' ' + (v === 'ok' ? '✓' : v === 'bad' ? '✗' : '؟') + '</span>'; }).join('') + '</div>' +
      (R.conditionNote ? '<div class="rp-note" style="margin:4px 0">📝 ' + esc(R.conditionNote) + '</div>' : '') +
      ((R.deducted || []).length ? '<div class="rp-auto" style="margin:6px 0">📦 اتخصم من المخزن: ' + esc(R.deducted.map(x => x.name).join('، ')) + '</div>' : '') +
      '<div class="rp-cp-money"><div><small>القطعة والخدمة</small><b>' + fmt(R.partsPrice) + '</b></div><span>+</span><div><small>حساب الفني</small><b>' + fmt(R.techFee) + '</b></div><span>=</span><div class="tot"><small>الإجمالي</small><b>' + fmt(R.total) + ' ج</b></div></div>' +
      '<div class="rp-cp-btns"><button type="button" data-rp-act="inv">🧾 الفاتورة</button><button type="button" data-rp-act="wa">💬 واتساب</button><button type="button" data-rp-act="edit">✏️ الحساب والفني</button><button type="button" data-rp-act="rec">📒 سجل الموظف</button></div></div>';
  }
  function decorateCards() {
    const list = document.getElementById('maintenance-device-list'); if (!list) return;
    list.querySelectorAll('.maintenance-card[data-device-id]').forEach(card => {
      if (card.querySelector('.rp-cp')) return;
      const d = devById(card.dataset.deviceId); if (!d || !d.repair || !d.repair.invoiceNo) return;
      card.dataset.rpStatus = d.category || '';
      const anchor = card.querySelector('.premium-device-heading'); if (!anchor) return;
      anchor.insertAdjacentHTML('afterend', cardBlock(d));
      const box = card.querySelector('.rp-cp');
      box.addEventListener('click', e => {
        const rv = e.target.closest('[data-reveal]'); if (rv) { e.preventDefault(); rv.outerHTML = '<span style="color:#f59e0b">' + esc(rv.dataset.reveal) + '</span>'; return; }
        const b = e.target.closest('[data-rp-act]'); if (!b) return; const dev = devById(card.dataset.deviceId); if (!dev) return;
        const act = b.dataset.rpAct;
        if (act === 'inv') showInvoice(dev);
        else if (act === 'wa') { if (!normalizePhone(dev.customerPhone)) toast('مفيش رقم واتساب للعميل'); else openWA(waUrl(dev, invoiceText(dev))); }
        else if (act === 'edit') editCharges(dev);
        else if (act === 'rec' && dev.repair.receivedBy) openStaffRecord(dev.repair.receivedBy.id);
      });
    });
  }
  function editCharges(d) {
    const R = d.repair; const st = A.staff();
    const m = modal('✏️ الحساب والفني', '<label class="rp-lbl">الفني اللي صلّح / هيصلّح</label><select class="rp-sel" id="ec-t"><option value="">— لسه محدش —</option>' + st.map(s => '<option value="' + esc(s.id) + '"' + (R.technician && R.technician.id === s.id ? ' selected' : '') + '>' + esc(s.name) + ' — ' + esc(s.role) + '</option>').join('') + '</select>' +
      '<div class="rp-row"><div><label class="rp-lbl">القطعة والخدمة (ج)</label><input class="rp-in" id="ec-p" type="number" inputmode="decimal" value="' + num(R.partsPrice) + '"></div><div><label class="rp-lbl">حساب الفني (ج)</label><input class="rp-in" id="ec-f" type="number" inputmode="decimal" value="' + num(R.techFee) + '"></div></div>' +
      '<div class="rp-note">الإجمالي والربح وحساب الفني بيتعدلوا تلقائي في كل السجلات.</div><div style="margin-top:12px"><button class="rp-btn g" id="ec-ok" type="button">حفظ</button></div>');
    m.querySelector('#ec-ok').addEventListener('click', () => {
      const tid = m.querySelector('#ec-t').value, parts = num(m.querySelector('#ec-p').value), fee = num(m.querySelector('#ec-f').value); const s = tid ? A.staffById(tid) : null;
      R.partsPrice = parts; R.techFee = fee; R.total = parts + fee; R.profit = R.total - fee - num(R.partsCost); R.technician = s ? { id: s.id, name: s.name, type: s.type } : null; d.price = String(R.total);
      const led = rd(K('staffLedger'), []).filter(x => !(x.kind === 'fix' && x.deviceId === d.id && !x.sid)); wr(K('staffLedger'), led);
      if (s && fee) A.addLedger({ staffId: s.id, staffName: s.name, kind: 'fix', deviceId: d.id, label: 'صيانة ' + d.phoneName, amount: fee });
      A.logEvent({ kind: 'repair', icon: '✏️', title: 'تعديل حساب ' + d.phoneName, sub: 'الإجمالي ' + fmt(R.total) + ' ج' + (s ? ' · الفني ' + s.name : ''), amount: R.total, ref: { type: 'device', id: d.id } });
      try { api().saveDevices(); api().renderMaintenance(); } catch (_) {} m.remove(); toast('اتحدّث الحساب');
    });
  }
  function updateCounts() {
    const btns = document.querySelectorAll('.maintenance-buttons button[data-section]'); if (!btns.length) return;
    let list = []; try { list = (api() && api().devices()) || []; } catch (_) {}
    const mdev = list.filter(d => d.section === 'maintenance');
    btns.forEach(b => {
      const n = mdev.filter(d => d.category === b.dataset.section).length; let em = b.querySelector('.rp-count');
      if (!em) { em = document.createElement('em'); em.className = 'rp-count'; b.appendChild(em); }
      if (em.textContent !== String(n)) em.textContent = String(n);
    });
  }

  /* ---------- injection: buttons / observers ---------- */
  function ensureLogButton() {
    const box = document.querySelector('.maintenance-buttons'); if (!box || box.querySelector('#rp-log-btn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'rp-log-btn';
    b.innerHTML = '<span class="maintenance-icon">📒</span><span>سجل الاستلام</span><small>مين استلم كام جهاز</small>';
    b.addEventListener('click', A.openReceiveLog); box.appendChild(b);
  }
  const mo = new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.id === 'maintenance-add-modal') enhanceForm(n);
      else if (n.querySelector && n.querySelector('#maintenance-add-modal')) enhanceForm(n.querySelector('#maintenance-add-modal'));
    }
    ensureLogButton(); clearTimeout(decT); decT = setTimeout(() => { decorateCards(); updateCounts(); }, 120);
  });
  let decT = null;
  function start() { mo.observe(document.body, { childList: true, subtree: true }); ensureLogButton(); decorateCards(); updateCounts(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
