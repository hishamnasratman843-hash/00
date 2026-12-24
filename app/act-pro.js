/* =========================================================
   ACT PRO — home dashboard, where-am-I bar, grouped More menu, tool pages framework.
   Loaded after script.js. Reads the app data through the window.* handles script.js exposes.
========================================================= */
(function () {
  'use strict';
  if (window.__actPro) return; window.__actPro = true;
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const fmt = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US');
  const norm = v => String(v == null ? '' : v).trim().toLocaleLowerCase('ar').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayStr = () => ymd(new Date());
  const dayOf = v => { try { const d = new Date(v); return isNaN(d) ? '' : ymd(d); } catch (_) { return ''; } };
  const fmtDT = v => { try { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const uid = () => (window.actCurrentUid ? window.actCurrentUid() : 'guest');
  const K = n => 'actPhoneManager_' + n + '_' + uid();
  function rd(key, def){ try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? def : v; } catch (_) { return def; } }
  function wr(key, val){ const s = JSON.stringify(val); try { localStorage.setItem(key, s); } catch (_) { alert('مساحة التخزين ممتلئة. نزّل نسخة احتياطية ونظّف البيانات القديمة.'); return false; } try { window.actSaveCloud && window.actSaveCloud(key, s); } catch (_) {} return true; }
  const SALES = () => { try { const api = window.actPhoneManagerSales; return api ? (api.getAllWithRepair ? api.getAllWithRepair() : api.getAll()) : []; } catch (_) { return []; } };
  const PURCH = () => { try { return window.actIndependentPurchases ? window.actIndependentPurchases.get() : []; } catch (_) { return []; } };
  const ACC = () => window.actAccessoryStore;
  const accItems = () => { try { const all = ACC() ? ACC().read() : []; const g = window.actStockGroup, cat = window.actStockCat, C = window.actAccessoryCats; if (!g || !C) return all; return all.filter(x => { const c = C.catOf(x); return cat ? c === cat : C.groupOf(x) === g; }); } catch (_) { return []; } };
  const DEV = () => { try { return window.actData ? window.actData.devices() : []; } catch (_) { return []; } };
  const saleDevices = () => DEV().filter(d => d.section === 'sale' || d.category === 'sale' || d.status === 'البيع');
  const itemsOf = s => (Array.isArray(s.items) && s.items.length) ? s.items : [{ type: 'other', name: s.productName || 'صنف', quantity: 1, unitPrice: num(s.price || s.total), returnedQuantity: num(s.returnedQuantity) }];
  const unitOf = it => num(it.unitPrice != null ? it.unitPrice : it.price);
  const waLink = (phone, text) => { let p = String(phone || '').replace(/\D/g, ''); if (!p) return ''; if (p.startsWith('00')) p = p.slice(2); else if (p.startsWith('0')) p = '20' + p.slice(1); return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text); };
  const shopName = () => { const p = rd(K('account_profile'), {}); return (p && (p.shopName || p.storeName || p.shop || p.name)) || 'ACT Shop'; };
  const userName = () => { const p = rd(K('account_profile'), {}); return (p && (p.ownerName || p.fullName || p.name)) || ''; };

  /* ---------- costs & profit ---------- */
  function costOf(it){
    if (it.cost != null && it.cost !== '') return num(it.cost);
    const name = norm(it.name);
    if (it.type === 'accessory') { const a = accItems().find(x => norm(x.name) === name); if (a) return num(a.cost); }
    if (Array.isArray(it.deviceRecords) && it.deviceRecords.length) { const c = it.deviceRecords.map(r => num(r.purchasePrice)).filter(v => v > 0); if (c.length) return c.reduce((t, v) => t + v, 0) / c.length; }
    if (it.type === 'phone') { const dv = it.serial ? DEV().find(d => String(d.serialNumber || d.serial || '') === String(it.serial) && num(d.purchasePrice) > 0) : null; if (dv) return num(dv.purchasePrice); const pp = (window.actData ? window.actData.phonePurchaseCards() : []).find(c => (it.serial && String(c.serial || '') === String(it.serial)) || norm(c.phoneName || c.name) === name); if (pp) return num(pp.price); }
    return null;
  }
  function saleProfit(s){
    let revenue = 0, cost = 0, unknown = 0;
    itemsOf(s).forEach(it => { const q = Math.max(0, num(it.quantity || 1) - num(it.returnedQuantity)); const r = q * unitOf(it); revenue += r; const c = costOf(it); if (c == null) unknown += r; else cost += q * c; });
    const disc = num(s.discount); const profit = revenue - disc - cost - unknown; // unknown-cost revenue is not counted as profit
    return { revenue: revenue - disc, profit: Math.max(-1e12, profit), unknown, cost };
  }
  function salesBetween(a, b){ return SALES().filter(s => { const d = dayOf(s.date || s.createdAt); return d >= a && d <= b; }); }
  function periodStats(a, b){
    const list = salesBetween(a, b); let revenue = 0, profit = 0, unknown = 0;
    list.forEach(s => { const p = saleProfit(s); revenue += p.revenue; profit += p.profit; unknown += p.unknown; });
    return { list, revenue, profit, unknown, count: list.length };
  }

  /* ---------- installments store (shared) ---------- */
  const instList = () => rd(K('installments'), []);
  function instOverdue(){
    const t = todayStr(); const out = [];
    instList().forEach(c => (c.schedule || []).forEach(r => { if (num(r.paid) + 0.001 < num(r.amount) && r.due < t) out.push({ c, r }); }));
    return out;
  }
  const instRemaining = () => instList().reduce((t, c) => t + (c.schedule || []).reduce((x, r) => x + Math.max(0, num(r.amount) - num(r.paid)), 0), 0);

  /* ---------- shifts store (shared) ---------- */
  const shifts = () => rd(K('shifts'), []);
  const activeShift = () => shifts().find(s => !s.closedAt) || null;
  function shiftExpected(sh){
    if (!sh) return 0; const start = sh.openedAt; let cash = 0;
    SALES().forEach(s => { if (String(s.createdAt || s.date) < start) return; if (s.paymentMethod === 'cash' || s.paymentMethod === undefined) cash += num(s.paid) - num(s.tradeIn && s.tradeIn.value); (s.payments || []).forEach(p => { if (String(p.date) >= start && String(s.createdAt || s.date) < start) cash += num(p.amount); }); });
    const exp = (sh.expenses || []).reduce((t, e) => t + num(e.amount), 0);
    return num(sh.opening) + cash - exp;
  }

  /* ---------- backup freshness ---------- */
  const lastBackup = () => num(localStorage.getItem('actProLastBackup_' + uid()));

  /* =====================================================
     TOOL PAGES FRAMEWORK
  ===================================================== */
  const TOOLS = {}; let curTool = '', pageRoot = null, pushed = false;
  window.actProRegister = function (id, def) { TOOLS[id] = def; };
  function ensurePage(){
    if (pageRoot) return pageRoot;
    pageRoot = document.createElement('div'); pageRoot.id = 'pro-page'; pageRoot.hidden = true; pageRoot.setAttribute('dir', 'rtl');
    pageRoot.innerHTML = '<div class="pp-bar"><button type="button" class="pp-back act-unified-back" data-pp-close aria-label="رجوع">→ رجوع</button><div class="pp-crumb"></div><div class="pp-title"></div></div><div class="pp-body"></div>';
    document.body.appendChild(pageRoot);
    pageRoot.addEventListener('click', e => { const t = e.target; if (!t.closest) return; if (t.closest('[data-pp-close]')) { closeTool(); return; } const d = TOOLS[curTool]; if (d && d.click) d.click(t, e); });
    pageRoot.addEventListener('input', e => { const d = TOOLS[curTool]; if (d && d.input) d.input(e.target, e); });
    pageRoot.addEventListener('change', e => { const d = TOOLS[curTool]; if (d && d.change) d.change(e.target, e); });
    return pageRoot;
  }
  function rerender(keepScroll){
    const d = TOOLS[curTool]; if (!d || !pageRoot) return;
    const body = pageRoot.querySelector('.pp-body'); const st = body.scrollTop; const fid = document.activeElement && document.activeElement.id; const pos = document.activeElement && document.activeElement.selectionStart;
    body.innerHTML = d.render();
    if (window.actHydrateImages) window.actHydrateImages(body);
    if (d.after) d.after(body);
    if (keepScroll !== false) body.scrollTop = st;
    if (fid && $(fid) && /search|q$/i.test(fid)) { const el = $(fid); el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
  }
  function openTool(id, params){
    if (window.actToolBlocked && window.actToolBlocked(id)) return;
    const d = TOOLS[id]; if (!d) { alert('الأداة دي لسه مش جاهزة.'); return; }
    ensurePage(); curTool = id; if (d.open) d.open(params || {});
    pageRoot.querySelector('.pp-title').innerHTML = '<span class="pp-ic" style="background:' + d.grad + '">' + d.icon + '</span><b>' + esc(d.title) + '</b>';
    pageRoot.querySelector('.pp-crumb').innerHTML = '<span>🏠 الرئيسية</span><i>›</i><span>' + (d.parent ? esc(d.parent) + '</span><i>›</i><span>' : '') + esc(d.title) + '</span>';
    pageRoot.style.setProperty('--pp-accent', d.accent || '#2563eb');
    pageRoot.hidden = false; document.documentElement.classList.add('sa-lock'); pageRoot.querySelector('.pp-body').scrollTop = 0;
    rerender(false);
    if (!pushed) { try { history.pushState({ actPro: true }, ''); pushed = true; } catch (_) {} }
    updateWhere();
  }
  function closeTool(){
    if (!pageRoot || pageRoot.hidden) return;
    const d = TOOLS[curTool]; if (d && d.close) d.close();
    pageRoot.hidden = true; document.documentElement.classList.remove('sa-lock'); curTool = '';
    if (pushed) { pushed = false; try { history.back(); } catch (_) {} }
    refreshHome(); updateWhere();
  }
  window.addEventListener('popstate', () => { if (pageRoot && !pageRoot.hidden) { pushed = false; closeTool(); } });
  window.actProOpen = openTool; window.actProClose = closeTool; window.actProRerender = rerender;
  window.actProUtil = { $, esc, num, fmt, norm, ymd, todayStr, dayOf, fmtDT, addDays, rd, wr, K, uid, SALES, PURCH, accItems, saleDevices, DEV, itemsOf, unitOf, waLink, costOf, saleProfit, periodStats, salesBetween, instList, instOverdue, instRemaining, shifts, activeShift, shiftExpected, shopName, userName, lastBackup, pad };

  /* =====================================================
     HOME DASHBOARD
  ===================================================== */
  const QUICK = [
    ['🛒', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'بيع سريع', { tool: 'pos' }],
    ['🪪', 'linear-gradient(135deg,#0ea5e9,#6366f1)', 'جواز الجهاز', { tool: 'passport' }],
    ['🔍', 'linear-gradient(135deg,#059669,#34d399)', 'فحص جهاز', { tool: 'inspect' }],
    ['🔄', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'مقايضة', { tool: 'trade' }],
    ['💳', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'الأقساط', { tool: 'inst' }],
    ['📦', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'الجرد والملصقات', { tool: 'stock' }]
  ];
  function lowStock(){ return accItems().filter(a => num(a.quantity) <= (a.minStock != null && a.minStock !== '' ? num(a.minStock) : 3)); }
  function debtors(){
    const map = new Map();
    SALES().forEach(s => { if (num(s.due) <= 0) return; const k = String(s.customerPhone || '').trim() || norm(s.customerName) || 'none'; if (!map.has(k)) map.set(k, { name: s.customerName || 'بدون اسم', phone: s.customerPhone || '', due: 0, oldest: s.date || s.createdAt }); const g = map.get(k); g.due += num(s.due); if (String(s.date || '') < String(g.oldest)) g.oldest = s.date; });
    return [...map.values()].sort((a, b) => b.due - a.due);
  }
  function homeData(){
    const t = todayStr(); const stat = periodStats(t, t); const w0 = ymd(addDays(new Date(), -6)); const week = periodStats(w0, t);
    const spark = []; for (let i = 6; i >= 0; i--) { const d = ymd(addDays(new Date(), -i)); spark.push(periodStats(d, d).revenue); }
    const low = lowStock(); const late = instOverdue(); const debt = debtors(); const owed = debt.reduce((x, g) => x + g.due, 0) + instRemaining();
    const sh = activeShift(); const days = lastBackup() ? Math.floor((Date.now() - lastBackup()) / 86400000) : 999;
    let score = 100 - Math.min(20, low.length * 4) - Math.min(24, late.length * 8) - (days > 14 ? 8 : 0) - (debt.some(g => Date.now() - new Date(g.oldest).getTime() > 14 * 86400000) ? 6 : 0);
    return { t, stat, week, spark, low, late, debt, owed, sh, days, score: Math.max(30, score) };
  }
  function pendingQueue(){ try { const q = rd(K('syncQueue'), []); return Array.isArray(q) ? q.length : 0; } catch (_) { return 0; } }
  function refreshHome(){
    const box = $('pro-home'); if (!box) return; const h = homeData();
    const online = navigator.onLine; const q = pendingQueue();
    const pill = !online ? '<span class="ph-pill off"><i></i>بدون اتصال</span>' : (q ? '<span class="ph-pill wait"><i></i>بانتظار المزامنة (' + q + ')</span>' : '<span class="ph-pill"><i></i>متصل · اتزامن</span>');
    const bellN = num((($('shop-notifications-count') || {}).textContent || '').replace(/\D/g, ''));
    const now = new Date(); const hr = now.getHours(); const greet = hr < 12 ? 'صباح الخير' : hr < 18 ? 'مساء الخير' : 'مساء النور';
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']; const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const checks = [[h.low.length ? 'w' : 'o', h.low.length ? h.low.length + ' أصناف ناقصة' : 'المخزون مظبوط'], [h.late.length ? 'w' : 'o', h.late.length ? h.late.length + ' قسط متأخر' : 'مفيش أقساط متأخرة'], [h.days > 14 ? 'w' : 'o', h.days > 14 ? 'خد نسخة احتياطية' : 'النسخة الاحتياطية حديثة'], [h.sh ? 'o' : 'n', h.sh ? 'وردية مفتوحة: ' + esc(h.sh.cashier) : 'مفيش وردية مفتوحة']];
    const max = Math.max(1, ...h.spark);
    const att = [];
    if (h.late.length) att.push(['⏰', 'rgba(255,107,122,.2)', h.late.length + ' قسط متأخر · ' + fmt(h.late.reduce((t, x) => t + (num(x.r.amount) - num(x.r.paid)), 0)) + ' ج', 'افتح الأقساط وابعت تذكير', 'تذكير', { tool: 'rem' }]);
    if (h.debt.length) att.push(['💸', 'rgba(251,191,36,.2)', h.debt.length + ' عميل عليهم فلوس', fmt(h.debt.reduce((t, g) => t + g.due, 0)) + ' ج · ' + esc(h.debt[0].name), 'عرض', { tool: 'rem' }]);
    if (h.low.length) att.push(['📦', 'rgba(251,191,36,.2)', h.low.length + ' أصناف ناقصة', esc(h.low.slice(0, 2).map(a => a.name).join(' · ')), 'اطلب', { click: 'nav-purchases' }]);
    if (h.days > 14) att.push(['💾', 'rgba(74,168,255,.2)', 'خد نسخة احتياطية', h.days > 900 ? 'لسه ماعملتش نسخة' : 'آخر نسخة من ' + h.days + ' يوم', 'نسخ', { tool: 'backup' }]);
    if (!att.length) att.push(['✅', 'rgba(52,211,153,.2)', 'كل حاجة تمام', 'مفيش حاجة محتاجة انتباهك دلوقتي', '', null]);
    window.__proHomeActions = att.map(a => a[5]);
    box.innerHTML =
      '<div class="ph-top"><div class="ph-logo">ACT</div><div class="ph-nm"><b>' + esc(shopName()) + '</b><small>' + (h.sh ? 'الوردية: ' + esc(h.sh.cashier) : 'ACT Manager') + '</small></div>' + pill + '</div>' +
      '<div class="ph-greet">' + greet + (userName() ? ' يا ' + esc(userName().split(' ')[0]) : '') + ' 👋<small>' + days[now.getDay()] + ' · ' + now.getDate() + ' ' + months[now.getMonth()] + ' ' + now.getFullYear() + '</small></div>' +
      '<div class="ph-health"><div class="ph-gauge" style="--v:' + h.score + '"><div><b>' + h.score + '%</b><small>صحة المحل</small></div></div><div class="ph-hl">' + checks.map(c => '<div><span class="' + c[0] + '">' + (c[0] === 'o' ? '✓' : c[0] === 'w' ? '⚠' : '•') + '</span>' + c[1] + '</div>').join('') + '</div></div>' +
      '<div class="ph-kg"><div class="ph-k k1"><span>💰 مبيعات اليوم</span><b>' + fmt(h.stat.revenue) + '</b><small>' + h.stat.count + ' فاتورة</small></div><div class="ph-k k2"><span>📈 ربح اليوم</span><b>' + fmt(h.stat.profit) + '</b><small>' + (h.stat.unknown > 0 ? 'تقديري' : (h.stat.revenue > 0 ? 'هامش ' + Math.round(h.stat.profit / h.stat.revenue * 100) + '%' : '—')) + '</small></div><div class="ph-k k3"><span>' + (h.sh ? '🏦 الدرج الآن' : '📊 مبيعات الأسبوع') + '</span><b>' + fmt(h.sh ? window.actProUtil.shiftExpected(h.sh) : h.week.revenue) + '</b><small>' + (h.sh ? 'المفروض في الدرج' : 'ربح ' + fmt(h.week.profit)) + '</small></div><div class="ph-k k4"><span>⏳ فلوس عند الناس</span><b>' + fmt(h.owed) + '</b><small>' + h.debt.length + ' عميل' + (instRemaining() ? ' + أقساط' : '') + '</small></div></div>' +
      '<div class="ph-sec">⚡ إجراءات سريعة</div><div class="ph-qa">' + QUICK.map((q, i) => '<button type="button" data-ph-q="' + i + '"><i style="background:' + q[1] + '">' + q[0] + '</i>' + q[2] + '</button>').join('') + '</div>' +
      '<div class="ph-sec">🎯 محتاج انتباهك</div><div class="ph-att">' + att.map((a, i) => '<div class="ph-a"><span class="ic" style="background:' + a[1] + '">' + a[0] + '</span><div><b>' + a[2] + '</b><small>' + a[3] + '</small></div>' + (a[4] ? '<button type="button" data-ph-a="' + i + '">' + a[4] + '</button>' : '') + '</div>').join('') + '</div>' +
      '<button type="button" class="ph-ask" data-ph-ask>🤖 <span>اسألني: «ربحي الأسبوع ده كام؟» أو «مين عليه فلوس؟»</span><i>🎤</i></button>';
    // counts on the module cards
    const set = (id, t) => { const c = $(id); const sm = c && c.querySelector('small'); if (sm) sm.textContent = t; };
    set('home-devices', saleDevices().length + ' جهاز معروض للبيع'); set('home-sales', salesBetween(h.t, h.t).length + ' فاتورة النهارده');
    set('home-purchases', new Set(PURCH().map(r => r.invoiceId || r.id)).size + ' عملية شراء'); set('home-accessories', accItems().length + ' صنف');
  }
  function buildHome(){
    const home = $('home-section'); if (!home || $('pro-home')) return;
    const box = document.createElement('div'); box.id = 'pro-home'; home.prepend(box);
    const grid = document.querySelector('#home-section .home-grid');
    if (grid && !$('home-purchases')) {
      [['home-purchases', '📥', 'المشتريات', 'عمليات الشراء والموردين', () => { const n = $('nav-purchases'); if (n) n.click(); }], ['home-accessories', '🎧', 'الإكسسوارات', 'مخزون الإكسسوارات', () => { window.actAccessorySetGroup && window.actAccessorySetGroup('acc'); const n = $('more-accessories'); if (n) n.click(); }]].forEach(c => {
        const b = document.createElement('button'); b.id = c[0]; b.className = 'home-card'; b.type = 'button'; b.innerHTML = '<span class="home-card-icon">' + c[1] + '</span><strong>' + c[2] + '</strong><small>' + c[3] + '</small>'; b.addEventListener('click', c[4]); grid.appendChild(b);
      });
    }
    box.addEventListener('click', e => {
      const t = e.target; if (!t.closest) return;
      if (t.closest('[data-ph-ask]')) { runAction({ tool: 'ask' }); return; }
      const q = t.closest('[data-ph-q]'); if (q) { runAction(QUICK[Number(q.dataset.phQ)][3]); return; }
      const a = t.closest('[data-ph-a]'); if (a) { runAction(window.__proHomeActions[Number(a.dataset.phA)]); return; }
    });
    refreshHome();
  }
  function runAction(a){
    if (!a) return;
    if (a.pre) { try { a.pre(); } catch (_) {} }
    if (a.tool) { openTool(a.tool); return; }
    if (a.click) { const el = $(a.click); if (el) el.click(); }
  }
  window.actProRun = runAction;

  /* =====================================================
     WHERE-AM-I BAR (phone)
  ===================================================== */
  const SECT = [
    ['sales-area', '📱', 'الأجهزة', '#2563eb'], ['independent-sales-section', '🧾', 'المبيعات', '#059669'], ['independent-purchases-section', '📥', 'المشتريات', '#ea580c'],
    ['customers-section', '🔧', 'العملاء والصيانة', '#db2777'], ['employees-section', '👨‍🔧', 'العاملين', '#7c3aed'], ['accessories-section', '🎧', 'الإكسسوارات', '#0891b2'],
    ['wallet-section', '💳', 'المحفظة', '#059669'], ['safe-overview-section', '🏦', 'الخزنة', '#059669'],
    ['general-reports-section', '📊', 'تقارير المحل', '#ea580c'], ['day-close-section', '📅', 'إقفال اليوم', '#475569'], ['previous-days-section', '🗂️', 'الأيام السابقة', '#475569'],
    ['settings-section', '⚙️', 'الإعدادات', '#475569'], ['account-section', '👤', 'حسابي', '#2563eb'], ['more-section', '☰', 'المزيد', '#2563eb']
  ];
  const isVisible = el => { if (!el) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0; };
  function subLabel(id){
    try {
      if (id === 'sales-area') { const t = document.querySelector('.device-sub-tab.active strong'); return t ? t.textContent.trim() : ''; }
      if (id === 'independent-sales-section') { const m = { 'sales-view-new': 'بيع جديد', 'sales-view-customers': 'حسابات العملاء', 'sales-view-returns': 'المرتجعات', 'sales-view-reports': 'التقارير', 'sales-view-history': 'سجل المبيعات' }; const v = [...document.querySelectorAll('#independent-sales-section .independent-sales-view')].find(isVisible); return v ? (m[v.id] || '') : ''; }
      if (id === 'accessories-section') { const h = document.querySelector('#acc2-root .acc2-hero h2'); const t = h ? h.textContent.trim() : ''; return /الإكسسوارات وقطع الغيار/.test(t) ? '' : t.replace(/^[^\u0600-\u06FF]+/, ''); }
      if (id === 'independent-purchases-section') { const h = document.querySelector('#pur2-root .pu-hero h2'); const t = h ? h.textContent.replace(/^[^\u0600-\u06FF]+/, '').trim() : ''; return /إدارة المشتريات/.test(t) ? '' : t; }
    } catch (_) {}
    return '';
  }
  let fromMore = false;
  function updateWhere(){
    let bar = $('act-where'); const main = $('main-page') || document.querySelector('.main-page');
    if (!bar) { if (!main) return; bar = document.createElement('div'); bar.id = 'act-where'; bar.hidden = true; main.prepend(bar); bar.addEventListener('click', e => { if (e.target.closest('[data-w-back]')) { if (pageRoot && !pageRoot.hidden) closeTool(); else if (window.actGoHome) window.actGoHome(); } }); }
    const mobile = window.matchMedia('(max-width: 767px)').matches; let hit = null;
    if (pageRoot && !pageRoot.hidden) { bar.hidden = true; return; }
    for (const s of SECT) { const el = $(s[0]); if (isVisible(el)) { hit = s; break; } }
    const home = $('home-section'); if (!hit || !mobile || (home && isVisible(home) && hit[0] !== 'more-section' && false)) { bar.hidden = !hit || !mobile; if (!hit) return; }
    if (!hit) { bar.hidden = true; return; }
    const sub = subLabel(hit[0]); const crumbs = ['🏠 الرئيسية'];
    if (hit[0] !== 'more-section' && fromMore && !['sales-area', 'independent-sales-section', 'independent-purchases-section', 'account-section'].includes(hit[0])) crumbs.push('☰ المزيد');
    crumbs.push(hit[1] + ' ' + hit[2]); if (sub) crumbs.push(sub);
    bar.style.setProperty('--w', hit[3]);
    bar.innerHTML = '<button type="button" class="w-back" data-w-back aria-label="رجوع للرئيسية">→</button><div class="w-main"><div class="w-crumb">' + crumbs.map((c, i) => (i === crumbs.length - 1 ? '<b>' + esc(c) + '</b>' : '<span>' + esc(c) + '</span>')).join('<i>›</i>') + '</div><div class="w-title"><span class="w-ic">' + hit[1] + '</span>' + esc(sub || hit[2]) + '</div></div>';
    bar.hidden = !mobile;
  }
  let wt = 0; const schedWhere = () => { clearTimeout(wt); wt = setTimeout(updateWhere, 80); };
  document.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    if (t.closest('.more-card,#pro-more [data-more-go]')) fromMore = true; else if (t.closest('.home-card,.bottom-nav-button,#nav-fab')) fromMore = false;
    schedWhere(); setTimeout(schedWhere, 350);
  }, true);
  window.addEventListener('resize', schedWhere);
  function watchWhere(){
    const main = $('main-page') || document.querySelector('.main-page'); if (!main || main.dataset.proWatch) return; main.dataset.proWatch = '1';
    new MutationObserver(recs => { const bar = $('act-where'); if (recs.some(r => !(bar && bar.contains(r.target)))) schedWhere(); }).observe(main, { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden'] });
  }

  /* =====================================================
     BOTTOM NAV: FAB + hide secondary tabs on phones
  ===================================================== */
  function buildNav(){
    const nav = $('nav-sales') && $('nav-sales').parentElement; if (!nav || $('nav-fab')) return;
    document.body.classList.add('pro-nav'); /* زرار ＋بيع سريع اتشال من الشريط — البيع السريع متاح من الرئيسية والمزيد */
  }

  /* =====================================================
     MORE MENU (grouped)
  ===================================================== */
  const MORE = [
    ['⚡ التشغيل اليومي', [
      ['🛒', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'بيع سريع', 'شاشة كاشير سريعة', { tool: 'pos' }, 'جديد'],
      ['🕘', 'linear-gradient(135deg,#0891b2,#22d3ee)', 'الورديات وتسليم الدرج', 'فتح وإقفال الوردية والعهدة', { tool: 'shift' }, 'جديد'],
      ['📅', 'linear-gradient(135deg,#475569,#94a3b8)', 'إقفال اليوم', 'ملخص اليوم والسجل', { click: 'more-day-close' }],
      ['🏦', 'linear-gradient(135deg,#059669,#34d399)', 'الخزنة والمحفظة', 'الإيداع والسحب والمصروفات', { click: 'more-safe' }],
      ['🗓️', 'linear-gradient(135deg,#1d4ed8,#38bdf8)', 'سجل العمليات', 'كل اللي حصل في أي يوم', { tool: 'daylog' }, 'جديد'],
      ['📥', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'المشتريات والموردين', 'عمليات الشراء', { click: 'nav-purchases' }]]],
    ['🤖 أدوات ذكية', [
      ['🤖', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'المساعد الذكي', 'اسأل عن محلك بالمصري', { tool: 'ask' }, 'جديد'],
      ['🪪', 'linear-gradient(135deg,#0ea5e9,#6366f1)', 'جواز الجهاز', 'تاريخ أي IMEI', { tool: 'passport' }, 'جديد'],
      ['🔍', 'linear-gradient(135deg,#059669,#34d399)', 'فحص الجهاز وشهادته', 'تقييم من 100', { tool: 'inspect' }, 'جديد'],
      ['🔄', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'المقايضة', 'تبديل جهاز بجهاز', { tool: 'trade' }, 'جديد'],
      ['🚨', 'linear-gradient(135deg,#991b1b,#fb7185)', 'موبايلي مسروق', 'افحص الـ IMEI قبل الشراء', { tool: 'stolen' }, 'جديد']]],
    ['💳 المالية والعملاء', [
      ['💳', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'الأقساط', 'جداول ومتابعة', { tool: 'inst' }, 'جديد'],
      ['📈', 'linear-gradient(135deg,#047857,#34d399)', 'تقرير الأرباح', 'يومي وأسبوعي وبالصنف', { tool: 'profit' }, 'جديد'],
      ['🔔', 'linear-gradient(135deg,#db2777,#fb7185)', 'مركز التذكيرات', 'واتساب جاهز لكل عميل', { tool: 'rem' }, 'جديد'],
      ['📊', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'تقارير المحل', 'ملخصات عامة', { click: 'more-reports' }]]],
    ['👨‍🔧 الفريق والصيانة', [
      ['🔧', 'linear-gradient(135deg,#db2777,#fb7185)', 'العملاء والصيانة', 'متابعة أجهزة الصيانة', { click: 'more-maintenance' }],
      ['📒', 'linear-gradient(135deg,#be123c,#fb7185)', 'سجل الصيانة', 'مين استلم الأجهزة وإيه اتغيّر', { tool: 'mlog' }, 'جديد'],
      ['👷', 'linear-gradient(135deg,#0f766e,#2dd4bf)', 'عمّال اليومية', 'حضور وسلف وحساب اليوم', { tool: 'workers' }, 'جديد'],
      ['🛡️', 'linear-gradient(135deg,#6d28d9,#c084fc)', 'الموظفين والصلاحيات', 'كلمة سر وصلاحيات لكل موظف', { tool: 'access' }, 'جديد'],
      ['👥', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'العاملين', 'حضور ومرتبات', { click: 'more-employees' }],
      ['🎯', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'الأهداف والعمولات', 'هدف شهري لكل موظف', { tool: 'targets' }, 'جديد'],
      ['🎓', 'linear-gradient(135deg,#0891b2,#22d3ee)', 'مركز التدريب', 'مدربين وطلاب', { click: 'more-training' }]]],
    ['📦 المخزون والنظام', [
      ['🎧', 'linear-gradient(135deg,#0891b2,#22d3ee)', 'الإكسسوارات', 'جرابات • جلاس • سماعات • شواحن • كابلات', { click: 'more-accessories', pre: () => { window.actStockGroup = ''; window.actAccessorySetGroup && window.actAccessorySetGroup('acc'); } }],
      ['🔩', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'قطع الغيار', 'بطاريات • شاشات • فلاتات • سوكت • شاسيه', { click: 'more-accessories', pre: () => { window.actStockGroup = ''; window.actAccessorySetGroup && window.actAccessorySetGroup('parts'); } }, 'جديد'],
      ['📦', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'الجرد وملصقات الأسعار', 'باركود وطباعة', { tool: 'stock', pre: () => { window.actStockGroup = ''; window.actStockCat = ''; } }, 'جديد'],
      ['💾', 'linear-gradient(135deg,#059669,#34d399)', 'نسخة احتياطية وتصدير', 'ملف استعادة وExcel', { tool: 'backup' }, 'جديد'],
        ['⚙️', 'linear-gradient(135deg,#475569,#94a3b8)', 'الإعدادات', 'إعدادات النظام', { click: 'more-settings' }]]]
  ];
  function buildMore(){
    const sec = $('more-section'); if (!sec || $('pro-more')) return;
    const box = document.createElement('div'); box.id = 'pro-more'; sec.classList.add('pro-more-on');
    box.innerHTML = '<div class="pm-search"><span>🔎</span><input type="search" id="pro-more-q" placeholder="ابحث عن أي قسم أو أداة..."></div>' +
      MORE.map(g => '<div class="pm-grp"><h4>' + g[0] + '</h4>' + g[1].map((r, i) => '<button type="button" class="pm-row" data-more-go="' + MORE.indexOf(g) + ':' + i + '" data-t="' + esc(r[2] + ' ' + r[3]) + '"><i style="background:' + r[1] + '">' + r[0] + '</i><span class="pm-t"><b>' + r[2] + '</b><small>' + r[3] + '</small></span>' + (r[5] ? '<em>' + r[5] + '</em>' : '<u>‹</u>') + '</button>').join('') + '</div>').join('');
    const anchor = sec.querySelector('.more-grid') || sec.lastElementChild; if (anchor) anchor.before(box); else sec.appendChild(box);
    box.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-more-go]'); if (!b) return; const [g, i] = b.dataset.moreGo.split(':'); runAction(MORE[Number(g)][1][Number(i)][4]); });
    box.addEventListener('input', e => { if (e.target.id !== 'pro-more-q') return; const q = norm(e.target.value); box.querySelectorAll('.pm-row').forEach(r => { r.hidden = q && !norm(r.dataset.t).includes(q); }); box.querySelectorAll('.pm-grp').forEach(gp => { gp.hidden = ![...gp.querySelectorAll('.pm-row')].some(r => !r.hidden); }); });
  }

  /* ---------- boot ---------- */
  function boot(){ buildHome(); buildNav(); buildMore(); updateWhere(); watchWhere(); }
  function bootLoop(){ let n = 0; const t = setInterval(() => { boot(); if (++n > 20 || ($('pro-home') && $('nav-fab') && $('pro-more'))) clearInterval(t); }, 500); }
  ['act-user-data-ready', 'act-sales-data-updated', 'act-accessories-data-updated', 'act-purchases-data-updated', 'act-devices-data-updated'].forEach(ev => window.addEventListener(ev, () => { setTimeout(refreshHome, 150); }));
  window.addEventListener('online', refreshHome); window.addEventListener('offline', refreshHome);
  setInterval(() => { if ($('home-section') && isVisible($('home-section'))) refreshHome(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshHome(); updateWhere(); } });
  window.actProRefreshHome = refreshHome; window.actProUpdateWhere = updateWhere;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootLoop); else bootLoop();
})();

/* =====================================================
   ACT PRO — tools part 1: UI helpers, POS, installments, reminders, profit, device passport
===================================================== */
(function () {
  'use strict';
  const U = window.actProUtil; if (!U) return;
  const { $, esc, num, fmt, norm, ymd, todayStr, dayOf, fmtDT, addDays, rd, wr, K, SALES, accItems, saleDevices, DEV, itemsOf, unitOf, waLink, costOf, saleProfit, periodStats, pad } = U;
  const reg = window.actProRegister;
  const fire = (el, t) => el && el.dispatchEvent(new Event(t, { bubbles: true }));

  /* ---------- shared UI helpers ---------- */
  const UI = window.actProUI = {
    hero: (title, sub, grad, tiles) => '<div class="pp-hero" style="background:' + grad + '"><h2>' + title + '</h2><p>' + sub + '</p>' + (tiles ? '<div class="pp-tiles c' + tiles.length + '">' + tiles.map(t => '<div' + (t[2] ? ' class="' + t[2] + '"' : '') + '><span>' + t[0] + '</span><b>' + t[1] + '</b></div>').join('') + '</div>' : '') + '</div>',
    card: (inner, cls) => '<div class="pp-card ' + (cls || '') + '">' + inner + '</div>',
    head: (icon, grad, t, s) => '<div class="pp-ch"><span class="pp-ci" style="background:' + grad + '">' + icon + '</span><div><strong>' + t + '</strong><small>' + s + '</small></div></div>',
    f: (label, inner) => '<div class="pp-f"><label>' + label + '</label>' + inner + '</div>',
    inp: (id, ph, val, type, extra) => '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + ' autocomplete="off">',
    chips: (items, cur, attr) => '<div class="pp-chips">' + items.map(c => '<button type="button" class="pp-chip' + (cur === c[0] ? ' on' : '') + '" ' + attr + '="' + esc(c[0]) + '">' + c[1] + '</button>').join('') + '</div>',
    btn: (t, attr, cls) => '<button type="button" class="pp-btn ' + (cls || '') + '" ' + attr + '>' + t + '</button>',
    empty: t => '<div class="pp-empty">' + t + '</div>',
    pill: (t, c) => '<span class="pp-pill ' + c + '">' + t + '</span>',
    val: id => { const e = $(id); return e ? e.value : ''; }
  };
  const V = UI.val;

  /* ---------- camera barcode scanner ----------
     يعمل على كل المتصفحات: BarcodeDetector لو موجود، وإلا مكتبة ZXing (تتحمّل عند أول استخدام). */
  const ZX_URLS = [
    'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js',
    'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js',
    'https://cdn.jsdelivr.net/npm/@zxing/library@0.20.0/umd/index.min.js'
  ];
  let zxPromise = null;
  function loadZXing(){
    if (window.ZXing && window.ZXing.MultiFormatReader) return Promise.resolve(window.ZXing);
    if (zxPromise) return zxPromise;
    zxPromise = new Promise((resolve, reject) => {
      let i = 0;
      const next = () => {
        if (i >= ZX_URLS.length) { zxPromise = null; reject(new Error('zxing-unavailable')); return; }
        const sc = document.createElement('script'); sc.src = ZX_URLS[i++]; sc.async = true;
        sc.onload = () => { if (window.ZXing && window.ZXing.MultiFormatReader) resolve(window.ZXing); else next(); };
        sc.onerror = () => { sc.remove(); next(); };
        document.head.appendChild(sc);
      };
      next();
    });
    return zxPromise;
  }
  window.actLoadZXing = loadZXing;
  window.actProScan = function () {
    return new Promise(resolve => {
      const manual = () => { const v = prompt('اكتب الباركود أو الـ IMEI:'); resolve(v && v.trim() ? v.trim() : null); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert(window.isSecureContext === false ? 'الكاميرا بتشتغل بس لما البرنامج يتفتح على رابط آمن (https). هتكتب الرقم يدويًا.' : 'الكاميرا مش متاحة في المتصفح ده. هتكتب الرقم يدويًا.');
        manual(); return;
      }
      const ov = document.createElement('div'); ov.className = 'pp-scan';
      ov.innerHTML = '<video playsinline muted autoplay></video><div class="pp-scan-frame"></div><div class="pp-scan-tip">جاري تشغيل الكاميرا...</div>' +
        '<div class="pp-scan-btns"><button type="button" class="pp-btn" data-scan-manual>⌨️ كتابة يدوية</button><button type="button" class="pp-btn" data-scan-cancel>إلغاء</button></div>';
      document.body.appendChild(ov);
      const vid = ov.querySelector('video'), tip = ov.querySelector('.pp-scan-tip');
      let stream = null, stop = false, finished = false;
      const done = v => { if (finished) return; finished = true; stop = true; try { stream && stream.getTracks().forEach(t => t.stop()); } catch (_) {} try { vid.srcObject = null; } catch (_) {} ov.remove(); resolve(v); };
      ov.querySelector('[data-scan-cancel]').onclick = () => done(null);
      ov.querySelector('[data-scan-manual]').onclick = () => { const v = prompt('اكتب الباركود أو الـ IMEI:'); if (v && v.trim()) done(v.trim()); };
      const open = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: true, audio: false }));
      open().then(st => {
        if (stop) { st.getTracks().forEach(t => t.stop()); return; }
        stream = st; vid.srcObject = st; vid.setAttribute('playsinline', ''); vid.muted = true;
        const pr = vid.play(); if (pr && pr.catch) pr.catch(() => {});
        tip.textContent = 'وجّه الكاميرا على الباركود أو الـ IMEI';
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
        let native = null, zx = null, zxReader = null;
        const FORMATS = ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'itf', 'data_matrix'];
        if ('BarcodeDetector' in window) { try { native = new BarcodeDetector({ formats: FORMATS }); } catch (_) { try { native = new BarcodeDetector(); } catch (__) { native = null; } } }
        const prepareZX = () => loadZXing().then(Z => {
          zx = Z; const hints = new Map();
          const F = Z.BarcodeFormat; const list = [F.CODE_128, F.CODE_39, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.QR_CODE, F.ITF, F.DATA_MATRIX].filter(x => x !== undefined);
          hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, list); hints.set(Z.DecodeHintType.TRY_HARDER, true);
          zxReader = new Z.MultiFormatReader(); zxReader.setHints(hints);
        });
        const zxDecode = () => {
          const w = vid.videoWidth, h = vid.videoHeight; if (!w || !h) return null;
          const scale = Math.min(1, 900 / Math.max(w, h)); canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          try { const src = new zx.HTMLCanvasElementLuminanceSource(canvas); const bmp = new zx.BinaryBitmap(new zx.HybridBinarizer(src)); const r = zxReader.decode(bmp); return r && r.getText ? r.getText() : null; } catch (_) { return null; } finally { try { zxReader.reset(); } catch (_) {} }
        };
        let zxFailed = false;
        const loop = () => {
          if (stop) return;
          if (vid.readyState < 2) { setTimeout(loop, 150); return; }
          if (native) {
            native.detect(vid).then(r => { if (r && r.length) done(r[0].rawValue); else setTimeout(loop, 200); })
              .catch(() => { native = null; setTimeout(loop, 100); });
            return;
          }
          if (zxReader) { const v = zxDecode(); if (v) { done(v); return; } setTimeout(loop, 160); return; }
          if (zxFailed) return;
          tip.textContent = 'جاري تجهيز قارئ الباركود...';
          prepareZX().then(() => { tip.textContent = 'وجّه الكاميرا على الباركود أو الـ IMEI'; loop(); })
            .catch(() => { zxFailed = true; tip.textContent = 'قارئ الباركود محتاج إنترنت أول مرة. اضغط «كتابة يدوية» أو اتصل بالنت وجرّب تاني.'; });
        };
        loop();
      }).catch(err => {
        const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
        alert(denied ? 'الكاميرا محجوبة. اسمح للبرنامج باستخدام الكاميرا من إعدادات المتصفح (أيقونة القفل بجوار الرابط) ثم جرّب تاني.' : 'تعذر فتح الكاميرا. تأكد إن مفيش برنامج تاني بيستخدمها.');
        done(null);
      });
    });
  };

  /* ---------- fill the real new-sale form and save through the app's own logic ---------- */
  function fillSale(spec){
    const v = $('sales-view-new'); if (!v || !$('save-new-sale-button')) { alert('شاشة البيع مش جاهزة. افتح قسم المبيعات مرة وارجع.'); return null; }
    const setv = (el, val) => { if (!el) return; el.value = val == null ? '' : val; fire(el, 'input'); fire(el, 'change'); };
    window.__actSuppressSaleNav = true; window.__actProSaleExtra = spec.extra || null; let savedId = null;
    const h = e => { savedId = e.detail && e.detail.id; }; window.addEventListener('act-sale-saved', h, { once: true });
    try {
      $('clear-new-sale-button').click();
      setv($('sale-customer'), spec.customer); setv($('sale-phone'), spec.phone);
      spec.items.forEach((it, i) => {
        let sc;
        if (i === 0) sc = { type: $('sale-item-type'), name: $('sale-product-name'), serial: $('sale-serial'), qty: $('sale-item-quantity'), price: $('sale-price') };
        else { $('sale-add-item-button').click(); const rows = v.querySelectorAll('#sale-extra-items [data-sale-item-row]'); const r = rows[rows.length - 1]; sc = { type: r.querySelector('[data-item-type]'), name: r.querySelector('[data-item-name]'), serial: r.querySelector('[data-item-serial]'), qty: r.querySelector('[data-item-quantity]'), price: r.querySelector('[data-item-price]') }; }
        setv(sc.type, it.type); setv(sc.name, it.name); setv(sc.serial, it.serial || ''); setv(sc.qty, it.qty); setv(sc.price, it.price);
      });
      setv($('sale-discount'), spec.discount || 0); setv($('sale-paid'), spec.paid); setv($('sale-payment-method'), spec.method || 'cash'); setv($('sale-notes'), spec.notes || ''); setv($('sale-due-date'), spec.dueDate || '');
      $('save-new-sale-button').click();
    } finally { window.removeEventListener('act-sale-saved', h); window.__actSuppressSaleNav = false; window.__actProSaleExtra = null; }
    return savedId;
  }
  window.actProFillSale = fillSale;

  /* =====================================================
     1) POS — بيع سريع
  ===================================================== */
  const P = { q: '', cat: 'top', cart: [], customer: '', phone: '', discount: '', paid: '', warranty: '0', done: null };
  function popular(){
    const cnt = new Map(); SALES().forEach(s => itemsOf(s).forEach(it => { const k = norm(it.name); cnt.set(k, (cnt.get(k) || 0) + num(it.quantity || 1)); }));
    return cnt;
  }
  function posTiles(){
    const phones = saleDevices().map(d => ({ key: 'p:' + (d.serialNumber || d.id), type: 'phone', name: d.phoneName || d.productName || d.name || 'جهاز', serial: String(d.serialNumber || d.serial || ''), price: num(d.price) || num(d.phonePrice), stock: 1, sub: d.serialNumber || '' }));
    const acc = accItems().filter(a => num(a.quantity) > 0).map(a => ({ key: 'a:' + a.id, type: 'accessory', name: a.name, serial: '', price: num(a.price), stock: num(a.quantity), sub: 'متاح ' + num(a.quantity), code: a.code || '', category: a.category || '' }));
    const q = norm(P.q); let list = [];
    if (q) list = phones.concat(acc).filter(x => norm(x.name).includes(q) || norm(x.serial).includes(q) || norm(x.code || '').includes(q));
    else if (P.cat === 'phones') list = phones;
    else if (P.cat.startsWith('acc:')) list = acc.filter(a => (a.category || 'misc') === P.cat.slice(4));
    else { const pop = popular(); list = acc.slice().sort((a, b) => (pop.get(norm(b.name)) || 0) - (pop.get(norm(a.name)) || 0)).slice(0, 9).concat(phones.slice(0, 3)); }
    return list.slice(0, 18);
  }
  const posTotal = () => Math.max(0, P.cart.reduce((t, c) => t + c.qty * c.price, 0) - num(P.discount));
  function posAdd(t){
    const ex = P.cart.find(c => c.key === t.key);
    if (ex) { if (t.type === 'phone') return alert('الجهاز ده في السلة بالفعل.'); if (ex.qty + 1 > t.stock) return alert('المتاح ' + t.stock + ' فقط.'); ex.qty++; }
    else P.cart.push({ key: t.key, type: t.type, name: t.name, serial: t.serial, price: t.price, qty: 1, stock: t.stock });
    rerenderKeep();
  }
  function rerenderKeep(){ window.actProRerender(); }
  function posRender(){
    if (P.done) return posDone();
    const tiles = posTiles(); const total = posTotal();
    const cats = [['top', '⭐ الأكتر مبيعًا'], ['phones', '📱 أجهزة']].concat((window.actAccessoryCats ? window.actAccessoryCats.CATS : []).map(c => ['acc:' + c.id, c.icon + ' ' + c.label]));
    const custs = [...new Set(SALES().map(s => s.customerName).filter(Boolean))].slice(0, 80);
    return '<div class="pp-search"><span>🔎</span><input id="pos-q" type="search" placeholder="ابحث بالاسم أو الكود أو IMEI" value="' + esc(P.q) + '"><button type="button" class="pp-cam" data-pos-scan aria-label="مسح بالكاميرا">📷</button></div>' +
      '<div class="pp-chips pp-scroll">' + cats.map(c => '<button type="button" class="pp-chip' + (P.cat === c[0] && !P.q ? ' on' : '') + '" data-pos-cat="' + esc(c[0]) + '">' + c[1] + '</button>').join('') + '</div>' +
      (tiles.length ? '<div class="pp-tilegrid">' + tiles.map((t, i) => '<button type="button" class="pp-tile" data-pos-add="' + i + '"><i style="background:' + (t.type === 'phone' ? 'linear-gradient(135deg,#2563eb,#38bdf8)' : 'linear-gradient(135deg,#059669,#34d399)') + '">' + (t.type === 'phone' ? '📱' : '🎧') + '</i><b>' + esc(t.name) + '</b><small>' + esc(t.sub) + '</small><em>' + fmt(t.price) + ' ج</em></button>').join('') + '</div>' : UI.empty('مفيش أصناف مطابقة.')) +
      UI.card('<div class="pp-ch2"><b>🛍️ السلة (' + P.cart.length + ')</b>' + (P.cart.length ? '<button type="button" class="pp-lnk" data-pos-clear>مسح</button>' : '') + '</div>' +
        (P.cart.length ? P.cart.map((c, i) => '<div class="pp-cart"><div><b>' + esc(c.name) + '</b><small>' + (c.type === 'phone' ? 'IMEI ' + esc(c.serial || '—') : 'متاح ' + c.stock) + '</small></div><div class="pp-q">' + (c.type === 'phone' ? '' : '<button type="button" data-pos-q="' + i + ':-1">−</button><b>' + c.qty + '</b><button type="button" data-pos-q="' + i + ':1">＋</button>') + '</div><input class="pp-pr" data-pos-price="' + i + '" type="number" inputmode="decimal" value="' + c.price + '"><button type="button" class="pp-x" data-pos-rm="' + i + '">✕</button></div>').join('') : '<div class="pp-hint">اختار أصناف من فوق.</div>')) +
      UI.card(UI.head('👤', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'العميل', 'اختياري للكاش، لازم للآجل') + '<datalist id="pos-custs">' + custs.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist><div class="pp-r2">' + UI.f('الاسم', UI.inp('pos-cust', '👤 اسم العميل', P.customer, 'text', 'list="pos-custs"')) + UI.f('الهاتف', UI.inp('pos-phone', '📞 رقم الهاتف', P.phone, 'tel')) + '</div><div class="pp-r2">' + UI.f('الخصم', UI.inp('pos-disc', '🏷️ 0', P.discount, 'number', 'min="0" inputmode="decimal"')) + UI.f('ضمان الأجهزة', '<select id="pos-warr"><option value="0"' + (P.warranty === '0' ? ' selected' : '') + '>بدون</option><option value="1"' + (P.warranty === '1' ? ' selected' : '') + '>شهر</option><option value="3"' + (P.warranty === '3' ? ' selected' : '') + '>3 شهور</option><option value="6"' + (P.warranty === '6' ? ' selected' : '') + '>6 شهور</option><option value="12"' + (P.warranty === '12' ? ' selected' : '') + '>سنة</option></select>') + '</div>') +
      UI.card('<div class="pp-tot"><span>الإجمالي</span><b>' + fmt(P.cart.reduce((t, c) => t + c.qty * c.price, 0)) + '</b></div>' + (num(P.discount) ? '<div class="pp-tot"><span>الخصم</span><b>− ' + fmt(P.discount) + '</b></div>' : '') + '<div class="pp-big"><span>المطلوب</span><b>' + fmt(total) + ' ج</b></div>' +
        UI.f('المدفوع (للآجل أو التقسيط)', UI.inp('pos-paid', 'اتركه فاضي لو كاش كامل', P.paid, 'number', 'min="0" inputmode="decimal"')) +
        '<div class="pp-pay"><button type="button" class="p1" data-pos-pay="cash">💵 كاش</button><button type="button" class="p2" data-pos-pay="credit">🧾 آجل</button><button type="button" class="p3" data-pos-pay="installment">💳 تقسيط</button></div>');
  }
  function posDone(){
    const d = P.done;
    return UI.card('<div class="pp-ok"><span>✅</span><h3>تم البيع</h3><p>فاتورة #' + esc(d.no) + ' · ' + fmt(d.total) + ' ج</p></div><div class="pp-tiles c3 dark"><div><span>الإجمالي</span><b>' + fmt(d.total) + '</b></div><div><span>المدفوع</span><b>' + fmt(d.paid) + '</b></div><div class="bad"><span>المتبقي</span><b>' + fmt(d.due) + '</b></div></div>' +
      '<div class="pp-acts"><button type="button" class="pp-btn" data-pos-print>🖨️ طباعة</button>' + (d.phone ? '<button type="button" class="pp-btn" data-pos-wa>💬 واتساب</button>' : '') + '</div>' + (d.method === 'installment' && d.due > 0 ? '<div class="pp-acts"><button type="button" class="pp-btn main" data-pos-inst>💳 إنشاء عقد أقساط للمتبقي (' + fmt(d.due) + ')</button></div>' : '') + '<div class="pp-acts"><button type="button" class="pp-btn main" data-pos-new>🛒 بيع جديد</button></div>');
  }
  function posPay(method){
    if (!P.cart.length) return alert('السلة فاضية.');
    const total = posTotal(); let paid = P.paid === '' ? (method === 'cash' ? total : 0) : num(P.paid);
    if (method === 'cash') paid = total;
    if (paid > total) return alert('المدفوع أكبر من المطلوب.');
    if (paid < total && !String(P.customer).trim()) return alert('اكتب اسم العميل عشان الآجل والتقسيط.');
    if (method === 'installment' && paid >= total) return alert('التقسيط محتاج مدفوع أقل من الإجمالي.');
    const id = fillSale({ customer: P.customer, phone: P.phone, items: P.cart.map(c => ({ type: c.type, name: c.name, serial: c.serial, qty: c.qty, price: c.price })), discount: num(P.discount), paid, method, notes: 'بيع سريع', extra: { warrantyMonths: num(P.warranty), method } });
    if (!id) return;
    const s = SALES().find(x => String(x.id) === String(id)); if (!s) return;
    P.done = { id, no: s.invoiceNumber, total: num(s.total), paid: num(s.paid), due: num(s.due), phone: s.customerPhone || '', customer: s.customerName || '', method };
    P.cart = []; P.paid = ''; P.discount = ''; P.q = ''; window.actProRerender(false);
  }
  reg('pos', {
    title: 'بيع سريع', icon: '🛒', grad: 'linear-gradient(135deg,#ea580c,#fbbf24)', accent: '#ea580c', parent: '',
    open() { P.done = null; }, render: posRender,
    input(t) {
      if (t.id === 'pos-q') { P.q = t.value; window.actProRerender(); }
      else if (t.id === 'pos-cust') P.customer = t.value; else if (t.id === 'pos-phone') P.phone = t.value;
      else if (t.id === 'pos-paid') P.paid = t.value; else if (t.id === 'pos-disc') { P.discount = t.value; }
      else if (t.dataset && t.dataset.posPrice != null) { const c = P.cart[Number(t.dataset.posPrice)]; if (c) c.price = num(t.value); }
    },
    change(t) { if (t.id === 'pos-warr') P.warranty = t.value; if (t.id === 'pos-disc' || (t.dataset && t.dataset.posPrice != null)) window.actProRerender(); if (t.id === 'pos-cust') { const m = SALES().find(s => s.customerName === t.value); if (m && !P.phone) { P.phone = m.customerPhone || ''; window.actProRerender(); } } },
    click(t) {
      const a = t.closest('[data-pos-add]'); if (a) { posAdd(posTiles()[Number(a.dataset.posAdd)]); return; }
      const c = t.closest('[data-pos-cat]'); if (c) { P.cat = c.dataset.posCat; P.q = ''; window.actProRerender(); return; }
      const q = t.closest('[data-pos-q]'); if (q) { const [i, d] = q.dataset.posQ.split(':'); const it = P.cart[Number(i)]; const n = it.qty + Number(d); if (n < 1) return; if (n > it.stock) return alert('المتاح ' + it.stock + ' فقط.'); it.qty = n; window.actProRerender(); return; }
      const rm = t.closest('[data-pos-rm]'); if (rm) { P.cart.splice(Number(rm.dataset.posRm), 1); window.actProRerender(); return; }
      if (t.closest('[data-pos-clear]')) { P.cart = []; window.actProRerender(); return; }
      if (t.closest('[data-pos-scan]')) { window.actProScan().then(code => { if (!code) return; const hit = posTiles().concat([]).find(x => x.serial === code || x.code === code) || (function () { P.q = code; return null; })(); const all = saleDevices().map(d => ({ key: 'p:' + (d.serialNumber || d.id), type: 'phone', name: d.phoneName || 'جهاز', serial: String(d.serialNumber || ''), price: num(d.price), stock: 1 })).concat(accItems().map(a => ({ key: 'a:' + a.id, type: 'accessory', name: a.name, serial: '', price: num(a.price), stock: num(a.quantity), code: a.code }))); const f = all.find(x => x.serial === code || x.code === code); if (f) { P.q = ''; posAdd(f); } else { P.q = code; window.actProRerender(); } }); return; }
      const pay = t.closest('[data-pos-pay]'); if (pay) { posPay(pay.dataset.posPay); return; }
      if (t.closest('[data-pos-new]')) { P.done = null; window.actProRerender(false); return; }
      if (t.closest('[data-pos-print]')) { const s = SALES().find(x => String(x.id) === String(P.done.id)); if (s && window.actSalesPrint) window.actSalesPrint.invoice(s); return; }
      if (t.closest('[data-pos-wa]')) { const s = SALES().find(x => String(x.id) === String(P.done.id)); if (!s) return; const link = waLink(s.customerPhone, 'فاتورة #' + s.invoiceNumber + '\nالإجمالي: ' + fmt(s.total) + ' جنيه\nالمدفوع: ' + fmt(s.paid) + ' جنيه\nالمتبقي: ' + fmt(s.due) + ' جنيه\nشكرًا من ' + U.shopName()); if (link) window.open(link, '_blank'); return; }
      if (t.closest('[data-pos-inst]')) { const d = P.done; P.done = null; window.actProOpen('inst', { prefill: { customer: d.customer, phone: d.phone, total: d.due, item: 'متبقي فاتورة #' + d.no } }); return; }
    }
  });

  /* =====================================================
     2) INSTALLMENTS
  ===================================================== */
  const I = { view: 'list', id: '', f: { customer: '', phone: '', item: '', total: '', down: '', count: 5, start: '', note: '' } };
  const saveInst = l => wr(K('installments'), l);
  function addMonths(dateStr, n){ const d = new Date(dateStr + 'T12:00:00'); const day = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() < day) d.setDate(0); return ymd(d); }
  const instInfo = c => { const sch = c.schedule || []; const paid = sch.reduce((t, r) => t + num(r.paid), 0); const total = sch.reduce((t, r) => t + num(r.amount), 0); const t = todayStr(); const late = sch.filter(r => num(r.paid) + 0.001 < num(r.amount) && r.due < t); const next = sch.find(r => num(r.paid) + 0.001 < num(r.amount)); return { paid, total, left: total - paid, late, next, done: !next }; };
  function instApply(c, amount){
    let left = amount; const t = new Date().toISOString();
    (c.schedule || []).forEach(r => { if (left <= 0.001) return; const need = num(r.amount) - num(r.paid); if (need <= 0.001) return; const p = Math.min(need, left); r.paid = num(r.paid) + p; if (num(r.paid) + 0.001 >= num(r.amount)) r.paidAt = t; left -= p; });
    c.log = [{ t: 'دفعة ' + fmt(amount - left) + ' ج', d: t }].concat(c.log || []); return amount - left;
  }
  function instList(){
    const list = U.instList(); const t = todayStr(); let dueToday = 0, late = 0, month = 0, rem = 0; const mo = t.slice(0, 7);
    list.forEach(c => { const i = instInfo(c); rem += i.left; late += i.late.length; (c.schedule || []).forEach(r => { if (r.due === t && num(r.paid) + 0.001 < num(r.amount)) dueToday++; if (r.paidAt && r.paidAt.slice(0, 7) === mo) month += num(r.amount); }); });
    return UI.hero('💳 الأقساط', 'بيع بالتقسيط ومتابعة كل قسط', 'linear-gradient(135deg,#1e3a8a,#2563eb 60%,#38bdf8)', [['مستحق اليوم', dueToday], ['متأخر', late, 'r'], ['محصّل الشهر', fmt(month)], ['باقي عند الناس', fmt(rem)]]) +
      '<button type="button" class="pp-addbig" data-i-new style="background:linear-gradient(135deg,#2563eb,#38bdf8)">＋ عقد تقسيط جديد</button>' +
      (list.length ? list.map(c => { const i = instInfo(c); const st = i.done ? UI.pill('مسدد', 'ok') : i.late.length ? UI.pill('متأخر ' + i.late.length, 'bad') : UI.pill('منتظم', 'blue'); return '<button type="button" class="pp-row" data-i-open="' + esc(c.id) + '"><span class="pp-av">💳</span><span class="pp-rm"><b>' + esc(c.customer) + '</b><small>' + esc(c.item || '') + ' · عقد #' + c.no + '</small><div class="pp-bar2"><i style="width:' + Math.min(100, Math.round(i.paid / Math.max(1, i.total) * 100)) + '%"></i></div></span><span class="pp-re"><b>' + fmt(i.left) + ' ج</b>' + st + '</span></button>'; }).join('') : UI.empty('مفيش عقود لسه. اضغط «عقد تقسيط جديد».'));
  }
  function instNew(){
    const f = I.f; const total = num(f.total), down = num(f.down), n = Math.max(1, Math.floor(num(f.count))); const amt = n ? Math.round((total - down) / n) : 0;
    const custs = [...new Set(SALES().map(s => s.customerName).filter(Boolean))].slice(0, 80);
    return '<button type="button" class="pp-lnk big" data-i-back>→ كل العقود</button>' + UI.hero('➕ عقد تقسيط جديد', 'حدد المبلغ والمقدم وعدد الأقساط', 'linear-gradient(135deg,#1e3a8a,#2563eb 60%,#38bdf8)') +
      UI.card(UI.head('👤', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'العميل والصنف', 'بيانات العقد') + '<datalist id="inst-custs">' + custs.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' + UI.f('اسم العميل', UI.inp('inst-customer', '👤 الاسم', f.customer, 'text', 'list="inst-custs"')) + '<div class="pp-r2">' + UI.f('الهاتف', UI.inp('inst-phone', '📞 رقم الهاتف', f.phone, 'tel')) + UI.f('الصنف / الوصف', UI.inp('inst-item', '📱 مثال: iPhone 13', f.item)) + '</div>') +
      UI.card(UI.head('💰', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'المبالغ والجدول', 'القسط بيتحسب لوحده') + '<div class="pp-r2">' + UI.f('إجمالي المبلغ', UI.inp('inst-total', '💵 0', f.total, 'number', 'min="0" inputmode="decimal"')) + UI.f('المقدم', UI.inp('inst-down', '💵 0', f.down, 'number', 'min="0" inputmode="decimal"')) + '</div><div class="pp-r2">' + UI.f('عدد الأقساط', UI.inp('inst-count', '5', f.count, 'number', 'min="1" max="60" inputmode="numeric"')) + UI.f('تاريخ أول قسط', UI.inp('inst-start', '', f.start || ymd(addDays(new Date(), 30)), 'date')) + '</div>' +
        '<div class="pp-big"><span>القسط الشهري</span><b>' + fmt(amt) + ' ج</b></div><div class="pp-hint">الباقي بعد المقدم: ' + fmt(Math.max(0, total - down)) + ' ج على ' + n + ' قسط</div>' + UI.f('ملاحظات', '<textarea id="inst-note" rows="2" placeholder="📝 ضامن، شروط...">' + esc(f.note) + '</textarea>')) +
      '<div class="pp-acts"><button type="button" class="pp-btn" data-i-back>إلغاء</button><button type="button" class="pp-btn main" data-i-save>💾 حفظ العقد</button></div>';
  }
  function instDetail(){
    const c = U.instList().find(x => x.id === I.id); if (!c) { I.view = 'list'; return instList(); }
    const i = instInfo(c); const t = todayStr();
    return '<button type="button" class="pp-lnk big" data-i-back>→ كل العقود</button>' + UI.hero('💳 ' + esc(c.customer), esc(c.item || '') + ' · عقد #' + c.no, 'linear-gradient(135deg,#1e3a8a,#2563eb 60%,#38bdf8)', [['إجمالي العقد', fmt(i.total)], ['اتدفع', fmt(i.paid)], ['الباقي', fmt(i.left), 'r']]) +
      UI.card('<div class="pp-bar2 big"><i style="width:' + Math.min(100, Math.round(i.paid / Math.max(1, i.total) * 100)) + '%"></i></div><div class="pp-hint c">' + Math.round(i.paid / Math.max(1, i.total) * 100) + '% اتسدد</div>') +
      '<div class="pp-sechd">جدول الأقساط</div>' + (c.schedule || []).map(r => { const paid = num(r.paid) + 0.001 >= num(r.amount); const cls = paid ? 'paid' : r.due < t ? 'late' : r.due === t ? 'due' : 'next'; return '<div class="pp-inst ' + cls + '"><span class="d">' + (paid ? '✓' : r.due < t ? '!' : r.n) + '</span><div><b>' + (r.n === 0 ? 'المقدم' : 'القسط ' + r.n) + (cls === 'late' ? ' · متأخر ' + Math.floor((new Date(t) - new Date(r.due)) / 86400000) + ' يوم' : '') + '</b><small>' + esc(r.due) + (num(r.paid) && !paid ? ' · اتدفع ' + fmt(r.paid) : '') + '</small></div><span class="am">' + fmt(r.amount) + '</span></div>'; }).join('') +
      (i.left > 0 ? UI.card(UI.head('💵', 'linear-gradient(135deg,#059669,#34d399)', 'تسجيل دفعة', 'بتتوزع على أقدم قسط') + '<div class="pp-r2">' + UI.f('المبلغ', UI.inp('inst-pay', '💵 ' + (i.next ? fmt(num(i.next.amount) - num(i.next.paid)) : ''), '', 'number', 'min="0" inputmode="decimal"')) + '<div class="pp-f"><label>&nbsp;</label><button type="button" class="pp-btn main" data-i-pay>تأكيد</button></div></div>') : '') +
      '<div class="pp-acts"><button type="button" class="pp-btn" data-i-wa>💬 تذكير واتساب</button><button type="button" class="pp-btn" data-i-print>🖨️ طباعة العقد</button></div><div class="pp-acts"><button type="button" class="pp-btn danger" data-i-del>🗑️ حذف العقد</button></div>' +
      '<div class="pp-sechd">السجل</div>' + ((c.log || []).length ? (c.log || []).map(l => '<div class="pp-log"><i></i><div>' + esc(l.t) + '<small>' + esc(fmtDT(l.d)) + '</small></div></div>').join('') : UI.empty('لا يوجد سجل.'));
  }
  function instSave(){
    const f = I.f; const total = num(f.total), down = num(f.down), n = Math.floor(num(f.count));
    if (!String(f.customer).trim()) return alert('اكتب اسم العميل.');
    if (total <= 0) return alert('اكتب إجمالي المبلغ.'); if (down < 0 || down >= total) return alert('المقدم لازم يكون أقل من الإجمالي.'); if (n < 1 || n > 60) return alert('عدد الأقساط من 1 إلى 60.');
    const start = f.start || ymd(addDays(new Date(), 30)); const each = Math.floor((total - down) / n); const list = U.instList(); const nowIso = new Date().toISOString();
    const schedule = []; if (down > 0) schedule.push({ n: 0, due: todayStr(), amount: down, paid: down, paidAt: nowIso });
    for (let k = 1; k <= n; k++) schedule.push({ n: k, due: addMonths(start, k - 1), amount: k === n ? (total - down) - each * (n - 1) : each, paid: 0 });
    const c = { id: 'inst_' + Date.now(), no: list.length + 1, customer: String(f.customer).trim(), phone: String(f.phone || '').trim(), item: String(f.item || '').trim(), total, down, count: n, start, note: String(f.note || '').trim(), schedule, createdAt: nowIso, log: [{ t: 'تم إنشاء العقد' + (down > 0 ? ' · مقدم ' + fmt(down) + ' ج' : ''), d: nowIso }] };
    list.unshift(c); if (!saveInst(list)) return; I.view = 'detail'; I.id = c.id; I.f = { customer: '', phone: '', item: '', total: '', down: '', count: 5, start: '', note: '' }; alert('تم حفظ العقد ✅'); window.actProRerender(false);
  }
  reg('inst', {
    title: 'الأقساط', icon: '💳', grad: 'linear-gradient(135deg,#2563eb,#38bdf8)', accent: '#2563eb', parent: 'المزيد',
    open(p) { I.view = 'list'; if (p && p.prefill) { I.view = 'new'; I.f = Object.assign({ customer: '', phone: '', item: '', total: '', down: '', count: 5, start: '', note: '' }, p.prefill); } },
    render() { return I.view === 'new' ? instNew() : I.view === 'detail' ? instDetail() : instList(); },
    input(t) { const m = { 'inst-customer': 'customer', 'inst-phone': 'phone', 'inst-item': 'item', 'inst-total': 'total', 'inst-down': 'down', 'inst-count': 'count', 'inst-start': 'start', 'inst-note': 'note' }; if (m[t.id]) { I.f[m[t.id]] = t.value; if (['inst-total', 'inst-down', 'inst-count'].includes(t.id)) { const total = num(I.f.total), down = num(I.f.down), n = Math.max(1, Math.floor(num(I.f.count))); const big = document.querySelector('#pro-page .pp-big b'); if (big) big.textContent = fmt(Math.round((total - down) / n)) + ' ج'; const hint = document.querySelector('#pro-page .pp-hint'); if (hint) hint.textContent = 'الباقي بعد المقدم: ' + fmt(Math.max(0, total - down)) + ' ج على ' + n + ' قسط'; } } },
    click(t) {
      if (t.closest('[data-i-new]')) { I.view = 'new'; window.actProRerender(false); return; }
      if (t.closest('[data-i-back]')) { I.view = 'list'; window.actProRerender(false); return; }
      const o = t.closest('[data-i-open]'); if (o) { I.view = 'detail'; I.id = o.dataset.iOpen; window.actProRerender(false); return; }
      if (t.closest('[data-i-save]')) { instSave(); return; }
      const list = U.instList(); const c = list.find(x => x.id === I.id);
      if (t.closest('[data-i-pay]')) { const a = num(V('inst-pay')); const i = instInfo(c); if (a <= 0) return alert('اكتب مبلغ صحيح.'); if (a > i.left + 0.001) return alert('المبلغ أكبر من المتبقي (' + fmt(i.left) + ').'); instApply(c, a); saveInst(list); alert('تم تسجيل الدفعة ✅'); window.actProRerender(); return; }
      if (t.closest('[data-i-wa]')) { const i = instInfo(c); if (!c.phone) return alert('مفيش رقم هاتف للعميل.'); const r = i.next; const msg = 'أهلاً ' + c.customer + ' 🌷\nبنفكرك بقسط ' + (c.item || 'جهازك') + (r ? ' قيمته ' + fmt(num(r.amount) - num(r.paid)) + ' جنيه ومعاده ' + r.due : '') + '. الباقي على العقد ' + fmt(i.left) + ' جنيه.\nشكرًا من ' + U.shopName(); window.open(waLink(c.phone, msg), '_blank'); return; }
      if (t.closest('[data-i-print]')) { const P2 = window.actSalesPrint; if (!P2) return; const rows = c.schedule.map(r => '<tr><td>' + (r.n === 0 ? 'المقدم' : r.n) + '</td><td>' + esc(r.due) + '</td><td>' + fmt(r.amount) + '</td><td>' + (num(r.paid) + 0.001 >= num(r.amount) ? 'مدفوع' : '') + '</td></tr>').join(''); P2.printHtml('عقد تقسيط', '<div class="top"><div><div class="brand">' + esc(U.shopName()) + '</div><div class="muted">عقد تقسيط</div></div><div style="text-align:left"><h1>#' + c.no + '</h1><div class="muted">' + esc(dayOf(c.createdAt)) + '</div></div></div><div><b>العميل:</b> ' + esc(c.customer) + ' &nbsp; <b>الهاتف:</b> ' + esc(c.phone) + '</div><div><b>الصنف:</b> ' + esc(c.item) + ' &nbsp; <b>إجمالي العقد:</b> ' + fmt(c.total) + ' &nbsp; <b>المقدم:</b> ' + fmt(c.down) + '</div><table><thead><tr><th>القسط</th><th>تاريخ الاستحقاق</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table><p class="muted">أقر أنا العميل بصحة البيانات والتزامي بسداد الأقساط في مواعيدها.</p><div style="display:flex;justify-content:space-between;margin-top:30px"><span>توقيع العميل: ____________</span><span>توقيع المحل: ____________</span></div>'); return; }
      if (t.closest('[data-i-del]')) { if (!confirm('حذف العقد نهائيًا؟')) return; saveInst(list.filter(x => x.id !== I.id)); I.view = 'list'; window.actProRerender(false); return; }
    }
  });

  /* =====================================================
     3) REMINDERS CENTER
  ===================================================== */
  const R = { edit: '' };
  const remSet = () => Object.assign({ inst: true, late: true, debt: true, warr: true }, rd(K('rem_settings'), {}));
  const remSent = () => rd(K('rem_sent'), {});
  function remItems(){
    const st = remSet(), sent = remSent(), out = [], t = todayStr(), shop = U.shopName();
    const inSoon = ymd(addDays(new Date(), 2));
    U.instList().forEach(c => { const i = instInfo(c); const r = i.next; if (!r || !c.phone) return; const need = num(r.amount) - num(r.paid); if (r.due < t && st.late) out.push({ key: 'late:' + c.id + ':' + r.n, kind: 'late', title: c.customer, tag: 'قسط متأخر', cls: 'bad', phone: c.phone, text: 'أهلاً ' + c.customer + ' 🌷 بنفكرك بقسط ' + (c.item || 'جهازك') + ' قيمته ' + fmt(need) + ' جنيه ومعاده (' + r.due + ') عدّى. تقدر تسدده في أي وقت. شكرًا من ' + shop + '.' }); else if (r.due >= t && r.due <= inSoon && st.inst) out.push({ key: 'soon:' + c.id + ':' + r.n, kind: 'soon', title: c.customer, tag: 'قسط قريب', cls: 'warn', phone: c.phone, text: 'أهلاً ' + c.customer + ' 🌷 بنفكرك إن قسط ' + (c.item || 'جهازك') + ' قيمته ' + fmt(need) + ' جنيه معاده ' + r.due + '. شكرًا من ' + shop + '.' }); });
    if (st.debt) debtorsList().forEach(g => { if (g.phone) out.push({ key: 'debt:' + g.phone, kind: 'debt', title: g.name, tag: 'فلوس عليه', cls: 'warn', phone: g.phone, text: 'أهلاً ' + g.name + ' 🌷 بنفكرك إن متبقي على حضرتك ' + fmt(g.due) + ' جنيه في ' + shop + '. تقدر تسدده في أي وقت يناسبك. شكرًا.' }); });
    if (st.warr) SALES().forEach(s => { if (!num(s.warrantyMonths) || !s.customerPhone) return; const end = ymd(addMonths2(new Date(s.date || s.createdAt), num(s.warrantyMonths))); const days = Math.floor((new Date(end) - new Date(t)) / 86400000); if (days >= 0 && days <= 7) out.push({ key: 'warr:' + s.id, kind: 'warr', title: s.customerName || 'عميل', tag: 'الضمان قرب يخلص', cls: 'blue', phone: s.customerPhone, text: 'أهلاً ' + (s.customerName || '') + ' 🌷 ضمان جهازك من ' + shop + ' هينتهي يوم ' + end + ' (باقي ' + days + ' يوم). لو محتاج فحص أو صيانة تواصل معانا. شكرًا.' }); });
    return out.map(o => Object.assign(o, { sent: sent[o.key] === t }));
  }
  function addMonths2(d, n){ const x = new Date(d); x.setMonth(x.getMonth() + n); return x; }
  function debtorsList(){
    const map = new Map(); const t = Date.now();
    SALES().forEach(s => { if (num(s.due) <= 0) return; if (t - new Date(s.date || s.createdAt).getTime() < 7 * 86400000) return; const k = String(s.customerPhone || '').trim() || norm(s.customerName); if (!k) return; if (!map.has(k)) map.set(k, { name: s.customerName || 'عميل', phone: s.customerPhone || '', due: 0 }); map.get(k).due += num(s.due); });
    return [...map.values()];
  }
  reg('rem', {
    title: 'مركز التذكيرات', icon: '🔔', grad: 'linear-gradient(135deg,#db2777,#fb7185)', accent: '#db2777', parent: 'المزيد',
    render() {
      const st = remSet(); const list = remItems(); const ready = list.filter(x => !x.sent);
      const tg = (k, label) => '<label class="pp-tgl"><span>' + label + '</span><input type="checkbox" data-rem-set="' + k + '"' + (st[k] ? ' checked' : '') + '><i></i></label>';
      return UI.hero('🔔 مركز التذكيرات', 'رسائل واتساب جاهزة لعملائك بضغطة', 'linear-gradient(135deg,#9d174d,#db2777 60%,#fb7185)', [['جاهزة للإرسال', ready.length], ['اتبعت النهارده', list.length - ready.length], ['إجمالي', list.length]]) +
        UI.card(UI.head('⚙️', 'linear-gradient(135deg,#475569,#94a3b8)', 'التذكيرات المفعّلة', 'اختار اللي يناسبك') + tg('inst', '💳 قبل القسط بيومين') + tg('late', '⏰ لما القسط يتأخر') + tg('debt', '💸 فلوس عند العملاء (أكتر من أسبوع)') + tg('warr', '🛡️ قبل انتهاء الضمان بأسبوع')) +
        (ready.length ? '<button type="button" class="pp-addbig" data-rem-next style="background:linear-gradient(135deg,#db2777,#fb7185)">📨 إرسال التالي (' + ready.length + ' متبقي)</button>' : '') +
        (list.length ? list.map((o, i) => UI.card('<div class="pp-ch2"><b>' + esc(o.title) + '</b>' + UI.pill(o.tag, o.cls) + (o.sent ? UI.pill('اتبعت ✓', 'ok') : '') + '</div>' + (R.edit === o.key ? '<textarea id="rem-text" rows="4">' + esc(o.text) + '</textarea>' : '<div class="pp-msg">' + esc(o.text) + '</div>') + '<div class="pp-acts"><button type="button" class="pp-btn" data-rem-edit="' + esc(o.key) + '">✏️ ' + (R.edit === o.key ? 'تم' : 'تعديل') + '</button><button type="button" class="pp-btn main" data-rem-send="' + esc(o.key) + '">💬 إرسال واتساب</button></div>')).join('') : UI.empty('مفيش رسائل جاهزة دلوقتي 🎉'));
    },
    change(t) { if (t.dataset.remSet) { const s = remSet(); s[t.dataset.remSet] = t.checked; wr(K('rem_settings'), s); window.actProRerender(); } },
    click(t) {
      const send = (o, text) => { window.open(waLink(o.phone, text), '_blank'); const s = remSent(); s[o.key] = todayStr(); wr(K('rem_sent'), s); setTimeout(() => window.actProRerender(), 200); };
      const e = t.closest('[data-rem-edit]'); if (e) { R.edit = R.edit === e.dataset.remEdit ? '' : e.dataset.remEdit; window.actProRerender(); return; }
      const s = t.closest('[data-rem-send]'); if (s) { const o = remItems().find(x => x.key === s.dataset.remSend); if (!o) return; const ta = $('rem-text'); send(o, R.edit === o.key && ta ? ta.value : o.text); R.edit = ''; return; }
      if (t.closest('[data-rem-next]')) { const o = remItems().find(x => !x.sent); if (o) send(o, o.text); }
    }
  });

  /* =====================================================
     4) PROFIT REPORT
  ===================================================== */
  const PR = { p: 'week' };
  function range(p){ const t = new Date(); if (p === 'day') return [ymd(t), ymd(t)]; if (p === 'week') return [ymd(addDays(t, -6)), ymd(t)]; if (p === 'month') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(t)]; return [ymd(new Date(t.getFullYear(), 0, 1)), ymd(t)]; }
  reg('profit', {
    title: 'تقرير الأرباح', icon: '📈', grad: 'linear-gradient(135deg,#047857,#34d399)', accent: '#059669', parent: 'المزيد',
    render() {
      const [a, b] = range(PR.p); const st = periodStats(a, b); const names = { day: 'اليوم', week: 'الأسبوع', month: 'الشهر', year: 'السنة' };
      const by = { phone: 0, accessory: 0, other: 0 }; const items = new Map();
      st.list.forEach(s => itemsOf(s).forEach(it => { const q = Math.max(0, num(it.quantity || 1) - num(it.returnedQuantity)); const c = costOf(it); if (c == null) return; const m = q * (unitOf(it) - c); by[it.type === 'phone' ? 'phone' : it.type === 'accessory' ? 'accessory' : 'other'] += m; const k = norm(it.name); const g = items.get(k) || { name: it.name, profit: 0, qty: 0 }; g.profit += m; g.qty += q; items.set(k, g); }));
      const total = Math.max(1, by.phone + by.accessory + by.other);
      const buckets = []; if (PR.p === 'year') { for (let m = 0; m < 12; m++) { const d0 = new Date(new Date().getFullYear(), m, 1), d1 = new Date(new Date().getFullYear(), m + 1, 0); buckets.push([['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'][m], periodStats(ymd(d0), ymd(d1)).profit]); } } else { const days = PR.p === 'day' ? 1 : PR.p === 'week' ? 7 : new Date().getDate(); for (let i = days - 1; i >= 0; i--) { const d = ymd(addDays(new Date(), -i)); buckets.push([d.slice(8), periodStats(d, d).profit]); } }
      const mx = Math.max(1, ...buckets.map(x => Math.abs(x[1])));
      const pop = new Map(); SALES().forEach(s => itemsOf(s).forEach(it => { const k = norm(it.name); const d = dayOf(s.date || s.createdAt); if (d > (pop.get(k) || '')) pop.set(k, d); }));
      const limit = ymd(addDays(new Date(), -45)); const stale = accItems().filter(x => num(x.quantity) > 0 && (pop.get(norm(x.name)) || '0000') < limit).map(x => ({ x, cap: num(x.quantity) * num(x.cost) })).sort((p, q) => q.cap - p.cap);
      const top = [...items.values()].sort((p, q) => q.profit - p.profit).slice(0, 5);
      return UI.hero('📈 تقرير الأرباح', 'ربحك الحقيقي بعد تكلفة البضاعة', 'linear-gradient(135deg,#064e3b,#059669 60%,#34d399)', [['ربح ' + names[PR.p], fmt(st.profit)], ['المبيعات', fmt(st.revenue)], ['الهامش', st.revenue > 0 ? Math.round(st.profit / st.revenue * 100) + '%' : '—']]) +
        UI.chips([['day', 'اليوم'], ['week', 'الأسبوع'], ['month', 'الشهر'], ['year', 'السنة']], PR.p, 'data-pr-p') +
        (st.unknown > 0 ? '<div class="pp-warn">⚠️ ' + fmt(st.unknown) + ' ج مبيعات لأصناف سعر شراءها مش مسجل، مش محسوبة في الربح (التقرير تقديري). الأصناف الجديدة بتسجّل التكلفة تلقائيًا.</div>' : '') +
        UI.card('<b>الربح ' + (PR.p === 'year' ? 'شهر بشهر' : 'يوم بيوم') + '</b><div class="pp-bars">' + buckets.map((b, i) => '<div class="' + (i === buckets.length - 1 ? 'hi' : '') + '"><i class="' + (b[1] < 0 ? 'neg' : '') + '" style="height:' + Math.max(4, Math.round(Math.abs(b[1]) / mx * 100)) + '%"></i><span>' + b[0] + '</span></div>').join('') + '</div>') +
        UI.card('<b>الربح حسب القسم</b>' + [['📱 أجهزة', by.phone, '#2563eb,#38bdf8'], ['🎧 إكسسوارات', by.accessory, '#059669,#34d399'], ['📦 أخرى', by.other, '#ea580c,#fbbf24']].map(r => '<div class="pp-line"><span>' + r[0] + '</span><b>' + Math.round(Math.max(0, r[1]) / total * 100) + '% · ' + fmt(r[1]) + '</b></div><div class="pp-bar2"><i style="width:' + Math.round(Math.max(0, r[1]) / total * 100) + '%;background:linear-gradient(90deg,' + r[2] + ')"></i></div>').join('')) +
        UI.card('<b>🏆 أكتر حاجة ربّحتك</b>' + (top.length ? top.map((g, i) => '<div class="pp-line"><span>' + (i + 1) + '. ' + esc(g.name) + ' · ' + g.qty + ' قطعة</span><b class="okc">+ ' + fmt(g.profit) + '</b></div>').join('') : '<div class="pp-hint">مفيش بيانات كفاية.</div>')) +
        UI.card('<b>🧊 أصناف راكدة</b><div class="pp-hint">مش اتباعت من 45 يوم · رأس مال واقف ' + fmt(stale.reduce((t, s) => t + s.cap, 0)) + ' ج</div>' + stale.slice(0, 6).map(s => '<div class="pp-line"><span>' + esc(s.x.name) + ' · ' + num(s.x.quantity) + ' قطعة</span><b class="wrc">' + fmt(s.cap) + ' ج</b></div>').join(''));
    },
    click(t) { const p = t.closest('[data-pr-p]'); if (p) { PR.p = p.dataset.prP; window.actProRerender(); } }
  });

  /* =====================================================
     5) DEVICE PASSPORT
  ===================================================== */
  const D = { q: '', pick: '' };
  function sellerCount(name, phone){
    const since = ymd(addDays(new Date(), -7)); let n = 0;
    const cards = window.actData ? window.actData.phonePurchaseCards() : [];
    cards.forEach(c => { if (String(c.date || '') >= since && ((phone && String(c.sellerPhone || '') === phone) || (name && norm(c.sellerName || c.supplier) === norm(name)))) n += Math.max(1, num(c.quantity)); });
    try { (window.actCatalog ? window.actCatalog.items('used') : []).forEach(x => { if (String(x.buyDate || '') >= since && ((phone && x.sellerPhone === phone) || (name && norm(x.sellerName) === norm(name)))) n++; }); } catch (_) {}
    return n;
  }
  function passportSearch(q){
    const v = norm(q); if (!v) return [];
    const res = new Map(); const add = (key, o) => { if (!res.has(key)) res.set(key, Object.assign({ key, name: '', imei: '', events: [], flags: [] }, o)); return res.get(key); };
    const match = (name, serial) => (serial && norm(serial).includes(v)) || (name && norm(name).includes(v));
    const cards = window.actData ? window.actData.phonePurchaseCards() : [];
    cards.forEach(c => { const ser = String(c.serial || ''), nm = c.phoneName || c.name || ''; if (!match(nm, ser)) return; const g = add(ser || 'n:' + norm(nm), { name: nm, imei: ser }); g.events.push({ d: c.date || c.createdAt, ic: '🛒', t: 'شراء من ' + (c.sellerName || c.supplier || '—'), s: fmt(c.price) + ' ج' + (c.sellerPhone ? ' · ' + c.sellerPhone : ''), cls: '', cost: num(c.price), seller: { name: c.sellerName || c.supplier, phone: c.sellerPhone }, idKey: c.source === 'independent' ? '' : 'purchase:' + c.id }); });
    try { ['used', 'new'].forEach(k => (window.actCatalog ? window.actCatalog.items(k) : []).forEach(x => { if (!match(x.name, x.imei)) return; const g = add(x.imei || 'n:' + norm(x.name), { name: x.name, imei: x.imei }); g.events.push({ d: x.buyDate || x.createdAt, ic: k === 'used' ? '♻️' : '✨', t: (k === 'used' ? 'جهاز مستعمل' : 'جهاز جديد') + (x.sellerName ? ' من ' + x.sellerName : x.supplierName ? ' من ' + x.supplierName : ''), s: 'شراء ' + fmt(x.buyPrice) + ' · بيع متوقع ' + fmt(x.sellPrice) + (x.grade ? ' · ' + x.grade : ''), cls: 'p', cost: num(x.buyPrice), seller: x.sellerName ? { name: x.sellerName, phone: x.sellerPhone } : null, idKey: k === 'used' ? 'used:' + x.id : '' }); })); } catch (_) {}
    DEV().forEach(d => { const ser = String(d.serialNumber || d.serial || ''), nm = d.phoneName || d.productName || ''; if (!(d.section === 'sale' || d.category === 'sale')) return; if (!match(nm, ser)) return; const g = add(ser || 'n:' + norm(nm), { name: nm, imei: ser }); g.events.push({ d: d.createdAt || d.date, ic: '🏪', t: 'معروض في بيع التلفونات', s: fmt(d.price) + ' ج', cls: 'y', cost: num(d.purchasePrice) > 0 ? num(d.purchasePrice) : undefined }); });
    SALES().forEach(s => itemsOf(s).forEach(it => { if (it.type !== 'phone') return; const ser = String(it.serial || ''); if (!match(it.name, ser)) return; const g = add(ser || 'n:' + norm(it.name), { name: it.name, imei: ser }); const w = num(s.warrantyMonths); const endDate = w ? ymd(addMonths2(new Date(s.date || s.createdAt), w)) : ''; g.events.push({ d: s.date || s.createdAt, ic: '💰', t: 'بيع لـ ' + (s.customerName || 'بدون اسم'), s: fmt(unitOf(it)) + ' ج · فاتورة #' + s.invoiceNumber + (endDate ? ' · ضمان لحد ' + endDate : ''), cls: 'g', sold: true, price: unitOf(it), warrEnd: endDate }); (s.returnHistory || []).forEach(r => { if (norm(r.itemName) === norm(it.name)) g.events.push({ d: r.date, ic: '↩️', t: 'مرتجع ' + (r.working ? '(شغال)' : '(غير صالح)'), s: 'من فاتورة #' + s.invoiceNumber, cls: 'y' }); }); }));
    const insp = rd(K('inspections'), []); insp.forEach(x => { if (!match(x.name, x.imei)) return; const g = add(x.imei || 'n:' + norm(x.name), { name: x.name, imei: x.imei }); g.events.push({ d: x.at, ic: '🔍', t: 'فحص الجهاز', s: x.score + ' / 100 · ' + x.grade + (x.battery ? ' · بطارية ' + x.battery + '%' : ''), cls: 'p' }); });
    const det = rd(K('phonedetails'), {}); // sale/purchase specs for tags
    const out = [...res.values()]; out.forEach(g => {
      g.events.sort((a, b) => String(b.d).localeCompare(String(a.d)));
      const buy = g.events.find(e => e.cost != null && e.cost !== undefined), sold = g.events.find(e => e.sold); const extra = g.events.filter(e => e.ic === '🔧').reduce((t, e) => t + num(e.cost), 0);
      g.buy = buy ? buy.cost : null; g.sold = sold ? sold.price : null; g.profit = (g.buy != null && g.sold != null) ? g.sold - g.buy - extra : null; g.warrEnd = sold && sold.warrEnd; g.status = sold ? 'اتباع' : (g.events.some(e => e.ic === '🏪') ? 'معروض للبيع' : 'في المخزون');
      const sl = g.events.find(e => e.seller && (e.seller.name || e.seller.phone));
      if (sl) { const n = sellerCount(sl.seller.name, sl.seller.phone); if (n >= 3) g.flags.push({ t: 'تنبيه عن البائع', s: (sl.seller.name || sl.seller.phone) + ' باعلك ' + n + ' أجهزة في آخر 7 أيام. راجع بطاقته قبل الشراء الجاي.' }); }
      if (g.imei) { const times = g.events.filter(e => e.sold).length; if (times > 1) g.flags.push({ t: 'IMEI اتباع أكتر من مرة', s: 'الجهاز ده اتباع ' + times + ' مرات. اتأكد إنه اترجع قبل كده.' }); }
    });
    return out.slice(0, 8);
  }
  U.passportSearch = passportSearch;
  reg('passport', {
    title: 'جواز الجهاز', icon: '🪪', grad: 'linear-gradient(135deg,#0ea5e9,#6366f1)', accent: '#6366f1', parent: 'المزيد',
    open(p) { if (p && p.q != null) D.q = p.q; D.pick = ''; },
    render() {
      const res = passportSearch(D.q); const g = res.find(x => x.key === D.pick) || (res.length === 1 ? res[0] : null);
      let h = UI.hero('🪪 جواز الجهاز', 'تاريخ أي جهاز كامل من الـ IMEI', 'linear-gradient(135deg,#1e1b4b,#4f46e5 60%,#38bdf8)') + '<div class="pp-search strong"><span>🔢</span><input id="pass-q" type="search" placeholder="اكتب IMEI أو اسم الجهاز" value="' + esc(D.q) + '"><button type="button" class="pp-cam" data-pass-scan aria-label="مسح بالكاميرا">📷</button></div>';
      if (!D.q.trim()) return h + UI.empty('اكتب أو امسح IMEI عشان تشوف تاريخ الجهاز: اشتريته من مين، اتباع لمين، وفاضل كام يوم ضمان.');
      if (!res.length) return h + UI.empty('مفيش جهاز مطابق. اتأكد من الرقم، أو الجهاز لسه مش متسجل في أي قسم.');
      if (!g) return h + '<div class="pp-sechd">اختار الجهاز</div>' + res.map(r => '<button type="button" class="pp-row" data-pass-pick="' + esc(r.key) + '"><span class="pp-av">📱</span><span class="pp-rm"><b>' + esc(r.name) + '</b><small>IMEI ' + esc(r.imei || '—') + '</small></span><span class="pp-re">' + UI.pill(r.status, r.status === 'اتباع' ? 'ok' : 'blue') + '</span></button>').join('');
      const days = g.warrEnd ? Math.floor((new Date(g.warrEnd) - new Date(todayStr())) / 86400000) : null;
      h += UI.card('<div class="pp-devhead"><span class="pp-av big">📱</span><div><b>' + esc(g.name) + '</b><small>IMEI ' + esc(g.imei || '—') + '</small><div class="pp-pills">' + UI.pill(g.status, g.status === 'اتباع' ? 'ok' : 'blue') + (days != null ? UI.pill(days >= 0 ? 'ضمان باقي ' + days + ' يوم' : 'الضمان انتهى', days >= 0 ? 'ok' : 'bad') : '') + '</div></div></div>' +
        '<div class="pp-tiles c3 dark"><div><span>اشتريته بـ</span><b>' + (g.buy != null ? fmt(g.buy) : '—') + '</b></div><div><span>اتباع بـ</span><b>' + (g.sold != null ? fmt(g.sold) : '—') + '</b></div><div class="' + (g.profit != null && g.profit >= 0 ? 'good' : '') + '"><span>ربحك</span><b>' + (g.profit != null ? (g.profit >= 0 ? '+ ' : '− ') + fmt(Math.abs(g.profit)) : '—') + '</b></div></div>');
      h += '<div class="pp-timeline">' + g.events.map(e => '<div class="pp-ev ' + (e.cls || '') + '"><div class="r"><b>' + e.ic + ' ' + esc(e.t) + '</b>' + (e.idKey ? '<button type="button" class="pp-mini" data-pass-id="' + esc(e.idKey) + '">🪪 البطاقة</button>' : '') + '</div><small>' + esc(dayOf(e.d)) + ' · ' + esc(e.s) + '</small></div>').join('') + '</div>';
      h += g.flags.map(f => '<div class="pp-alert"><span>⚠️</span><div><b>' + esc(f.t) + '</b><small>' + esc(f.s) + '</small></div></div>').join('');
      return h;
    },
    input(t) { if (t.id === 'pass-q') { D.q = t.value; D.pick = ''; window.actProRerender(); } },
    click(t) {
      const p = t.closest('[data-pass-pick]'); if (p) { D.pick = p.dataset.passPick; window.actProRerender(); return; }
      if (t.closest('[data-pass-scan]')) { window.actProScan().then(c => { if (c) { D.q = c; window.actProRerender(); } }); return; }
      const id = t.closest('[data-pass-id]'); if (id) { const bt = document.createElement('button'); bt.className = 'dv-id-btn'; bt.dataset.dvIdkey = id.dataset.passId; bt.style.display = 'none'; document.body.appendChild(bt); bt.click(); bt.remove(); }
    }
  });
})();

/* =====================================================
   ACT PRO — tools part 2: inspection, trade-in, shifts, targets, stocktake & labels, backup, assistant, hooks
===================================================== */
(function () {
  'use strict';
  const U = window.actProUtil; const UI = window.actProUI; if (!U || !UI) return;
  const { $, esc, num, fmt, norm, ymd, todayStr, dayOf, fmtDT, addDays, rd, wr, K, SALES, accItems, saleDevices, itemsOf, unitOf, waLink, costOf, saleProfit, periodStats } = U;
  const reg = window.actProRegister; const V = UI.val;

  /* =====================================================
     6) DEVICE INSPECTION
  ===================================================== */
  const CHECKS = [['screen', '📺 الشاشة', 10], ['camera', '📷 الكاميرا', 8], ['speaker', '🔊 السماعة', 5], ['mic', '🎤 المايك', 5], ['touch', '👆 البصمة / Face ID', 8], ['charge', '🔌 الشحن', 8], ['network', '📶 الشبكة', 8], ['frame', '🖼️ الإطار والخدوش', 6], ['icloud', '🔓 قفل الحساب (iCloud/FRP)', 20], ['opened', '🔨 اتفتح قبل كده', 6], ['water', '💧 تأثر بالمياه', 8]];
  const ST = ['ok', 'warn', 'bad']; const STL = { ok: 'سليم', warn: 'ملاحظة', bad: 'عيب' };
  const N = { name: '', imei: '', storage: '', color: '', battery: '', sell: '', checks: {}, notes: '' };
  const insScore = () => { let pen = 0; CHECKS.forEach(c => { const s = N.checks[c[0]] || 'ok'; pen += s === 'bad' ? c[2] : s === 'warn' ? c[2] / 2 : 0; }); const b = num(N.battery); if (N.battery !== '') pen += b >= 90 ? 0 : b >= 80 ? 3 : b >= 70 ? 7 : 12; return Math.max(0, Math.round(100 - pen)); };
  const insGrade = sc => sc >= 90 ? 'ممتاز' : sc >= 80 ? 'جيد جدًا' : sc >= 65 ? 'جيد' : 'مقبول';
  function suggest(){
    const w = norm(N.name).split(' ').filter(x => x.length > 1).slice(0, 2); if (!w.length) return null;
    const prices = []; SALES().slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach(s => itemsOf(s).forEach(it => { if (it.type === 'phone' && w.every(x => norm(it.name).includes(x))) prices.push(unitOf(it)); }));
    return prices.length ? Math.round(prices.slice(0, 5).reduce((t, v) => t + v, 0) / Math.min(5, prices.length)) : null;
  }
  function insFlags(){ return CHECKS.filter(c => (N.checks[c[0]] || 'ok') !== 'ok').map(c => c[1].replace(/^[^\u0600-\u06FF]+/, '') + (N.checks[c[0]] === 'bad' ? ' (عيب)' : '')); }
  reg('inspect', {
    title: 'فحص الجهاز', icon: '🔍', grad: 'linear-gradient(135deg,#059669,#34d399)', accent: '#059669', parent: 'المزيد',
    open() { },
    render() {
      const sc = insScore(); const sg = suggest(); const sell = N.sell !== '' ? num(N.sell) : (sg || 0); const buyMax = Math.round(sell * 0.85 / 50) * 50;
      return UI.hero('🔍 فحص جهاز مستعمل', 'تقييم من 100 وسعر شراء مقترح وشهادة للطباعة', 'linear-gradient(135deg,#064e3b,#059669 60%,#34d399)') +
        UI.card(UI.head('📱', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'بيانات الجهاز', 'الاسم والسيريال') + UI.f('اسم الجهاز', UI.inp('ins-name', '🔎 iPhone 12', N.name)) + '<div class="pp-f"><label>سيريال / IMEI</label><div class="pp-inline"><input id="ins-imei" placeholder="🔢 IMEI" value="' + esc(N.imei) + '" autocomplete="off"><button type="button" class="pp-cam" data-ins-scan>📷</button></div></div><div class="pp-r2">' + UI.f('السعة', UI.inp('ins-storage', '128GB', N.storage)) + UI.f('اللون', UI.inp('ins-color', '⚫ اللون', N.color)) + '</div>') +
        '<div class="pp-score"><div class="pp-ring" style="--v:' + sc + '"><div><b>' + sc + '</b><small>من 100</small></div></div><div>' + UI.pill('حالة: ' + insGrade(sc), sc >= 80 ? 'ok' : sc >= 65 ? 'warn' : 'bad') + '</div></div>' +
        UI.card(UI.head('✅', 'linear-gradient(135deg,#059669,#34d399)', 'قائمة الفحص', 'اضغط على البند لتغيير حالته') + '<div class="pp-checks">' + CHECKS.map(c => { const s = N.checks[c[0]] || 'ok'; return '<button type="button" class="pp-ck ' + s + '" data-ins-ck="' + c[0] + '"><span>' + c[1] + '</span><b>' + STL[s] + '</b></button>'; }).join('') + '</div>' + UI.f('صحة البطارية %', UI.inp('ins-battery', '🔋 مثال: 88', N.battery, 'number', 'min="0" max="100" inputmode="numeric"')) + UI.f('ملاحظات', '<textarea id="ins-notes" rows="2" placeholder="📝 ملاحظات الفحص">' + esc(N.notes) + '</textarea>')) +
        UI.card(UI.head('💡', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'التسعير المقترح', sg ? 'من متوسط آخر ما بعته لنفس الموديل: ' + fmt(sg) : 'اكتب سعر البيع المتوقع') + '<div class="pp-r2">' + UI.f('سعر البيع المتوقع', UI.inp('ins-sell', '🏷️ ' + (sg || ''), N.sell, 'number', 'min="0" inputmode="decimal"')) + UI.f('اشتريه بحد أقصى', '<div class="pp-in ok">' + (sell ? fmt(buyMax) + ' ج' : '—') + '</div>') + '</div>' + (sell ? '<div class="pp-big good"><span>الربح المتوقع لو اشتريته بالحد الأقصى</span><b>+ ' + fmt(sell - buyMax) + ' ج</b></div>' : '')) +
        '<div class="pp-acts"><button type="button" class="pp-btn" data-ins-print>🖨️ شهادة الفحص</button><button type="button" class="pp-btn main" data-ins-save>💾 حفظ الفحص</button></div><div class="pp-acts"><button type="button" class="pp-btn" data-ins-used>♻️ إضافة للمستعمل</button></div>' + insHistory();
    },
    input(t) { const m = { 'ins-name': 'name', 'ins-imei': 'imei', 'ins-storage': 'storage', 'ins-color': 'color', 'ins-battery': 'battery', 'ins-sell': 'sell', 'ins-notes': 'notes' }; if (m[t.id]) { N[m[t.id]] = t.value; if (['ins-battery', 'ins-sell', 'ins-name'].includes(t.id)) window.actProRerender(); } },
    click(t) {
      const ck = t.closest('[data-ins-ck]'); if (ck) { const k = ck.dataset.insCk; const cur = N.checks[k] || 'ok'; N.checks[k] = ST[(ST.indexOf(cur) + 1) % 3]; window.actProRerender(); return; }
      if (t.closest('[data-ins-scan]')) { window.actProScan().then(c => { if (c) { N.imei = c; window.actProRerender(); } }); return; }
      const rec = () => { const sc = insScore(); return { id: 'ins_' + Date.now(), at: new Date().toISOString(), name: N.name.trim(), imei: N.imei.trim(), storage: N.storage, color: N.color, battery: N.battery, score: sc, grade: insGrade(sc), checks: Object.assign({}, N.checks), notes: N.notes, sell: num(N.sell) || suggest() || 0 }; };
      if (t.closest('[data-ins-save]')) { if (!N.name.trim()) return alert('اكتب اسم الجهاز.'); const l = rd(K('inspections'), []); l.unshift(rec()); if (wr(K('inspections'), l)) { alert('تم حفظ الفحص ✅ (يظهر في جواز الجهاز)'); window.actProRerender(); } return; }
      if (t.closest('[data-ins-print]')) { if (!N.name.trim()) return alert('اكتب اسم الجهاز.'); printCert(rec()); return; }
      if (t.closest('[data-ins-used]')) { if (!N.name.trim()) return alert('اكتب اسم الجهاز.'); const sell = num(N.sell) || suggest() || 0; const pre = { name: N.name.trim(), imei: N.imei.trim(), storage: N.storage, color: N.color, battery: N.battery, grade: insGrade(insScore()), defects: insFlags().join('، '), sellPrice: sell, buyPrice: sell ? Math.round(sell * 0.85 / 50) * 50 : '' }; window.actProClose(); setTimeout(() => window.actCatalog && window.actCatalog.openUsed(pre), 250); return; }
      const h = t.closest('[data-ins-open]'); if (h) { const r = rd(K('inspections'), []).find(x => x.id === h.dataset.insOpen); if (r) printCert(r); }
    }
  });
  function insHistory(){ const l = rd(K('inspections'), []).slice(0, 5); return l.length ? '<div class="pp-sechd">آخر الفحوصات</div>' + l.map(r => '<button type="button" class="pp-row" data-ins-open="' + esc(r.id) + '"><span class="pp-av">🔍</span><span class="pp-rm"><b>' + esc(r.name) + '</b><small>' + esc(dayOf(r.at)) + ' · IMEI ' + esc(r.imei || '—') + '</small></span><span class="pp-re"><b>' + r.score + '</b>' + UI.pill(r.grade, r.score >= 80 ? 'ok' : 'warn') + '</span></button>').join('') : ''; }
  function printCert(r){
    const P = window.actSalesPrint; if (!P) return;
    const rows = CHECKS.map(c => '<tr><th>' + esc(c[1].replace(/^[^\u0600-\u06FF]+/, '')) + '</th><td>' + STL[(r.checks || {})[c[0]] || 'ok'] + '</td></tr>').join('');
    P.printHtml('شهادة فحص جهاز', '<div class="top"><div><div class="brand">' + esc(U.shopName()) + '</div><div class="muted">شهادة فحص جهاز</div></div><div style="text-align:left"><h1>' + r.score + ' / 100</h1><div class="muted">' + esc(r.grade) + '</div></div></div><table><tr><th>الجهاز</th><td>' + esc(r.name) + (r.storage ? ' · ' + esc(r.storage) : '') + '</td><th>IMEI</th><td>' + esc(r.imei) + '</td></tr><tr><th>اللون</th><td>' + esc(r.color) + '</td><th>البطارية</th><td>' + (r.battery ? esc(r.battery) + '%' : '—') + '</td></tr></table><h2>تفاصيل الفحص</h2><table>' + rows + '</table>' + (r.notes ? '<p class="muted">ملاحظات: ' + esc(r.notes) + '</p>' : '') + '<p class="muted">تم الفحص بتاريخ ' + esc(dayOf(r.at)) + ' · توقيع الفني: ____________</p>');
  }

  /* =====================================================
     7) TRADE-IN
  ===================================================== */
  const T = { customer: '', phone: '', name: '', imei: '', storage: '', color: '', value: '', grade: 'جيد جدًا', newKey: '', newPrice: '', warranty: '6' };
  const GR = ['ممتاز', 'جيد جدًا', 'جيد', 'مقبول'];
  reg('trade', {
    title: 'مقايضة', icon: '🔄', grad: 'linear-gradient(135deg,#7c3aed,#c084fc)', accent: '#7c3aed', parent: 'المزيد',
    render() {
      const devs = saleDevices(); const nd = devs.find(d => (d.serialNumber || d.id) === T.newKey); const price = T.newPrice !== '' ? num(T.newPrice) : (nd ? num(nd.price) : 0); const val = num(T.value); const diff = Math.max(0, price - val);
      return UI.hero('🔄 مقايضة', 'بدّل جهاز العميل بجهاز جديد في عملية واحدة', 'linear-gradient(135deg,#4c1d95,#7c3aed 60%,#c084fc)') +
        UI.card(UI.head('👤', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'العميل', 'بياناته بتتسجل في الفاتورة') + '<div class="pp-r2">' + UI.f('الاسم', UI.inp('tr-cust', '👤 اسم العميل', T.customer)) + UI.f('الهاتف', UI.inp('tr-phone', '📞 الهاتف', T.phone, 'tel')) + '</div>') +
        UI.card(UI.head('📥', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'جهاز العميل (اللي هتستلمه)', 'هيتضاف لأجهزة المستعمل') + UI.f('الجهاز', UI.inp('tr-name', '🔎 iPhone 11', T.name)) + '<div class="pp-f"><label>IMEI</label><div class="pp-inline"><input id="tr-imei" placeholder="🔢 IMEI" value="' + esc(T.imei) + '" autocomplete="off"><button type="button" class="pp-cam" data-tr-scan>📷</button></div></div><div class="pp-r2">' + UI.f('السعة', UI.inp('tr-storage', '64GB', T.storage)) + UI.f('اللون', UI.inp('tr-color', '🎨', T.color)) + '</div>' + UI.f('حالة الجهاز', UI.chips(GR.map(g => [g, g]), T.grade, 'data-tr-grade')) + UI.f('سعر استلامه', UI.inp('tr-val', '💵 0', T.value, 'number', 'min="0" inputmode="decimal"'))) +
        UI.card(UI.head('📤', 'linear-gradient(135deg,#2563eb,#38bdf8)', 'الجهاز الجديد (اللي هتبيعه)', 'من بيع التلفونات') + (devs.length ? UI.f('اختار الجهاز', '<select id="tr-new"><option value="">— اختار —</option>' + devs.map(d => '<option value="' + esc(d.serialNumber || d.id) + '"' + ((d.serialNumber || d.id) === T.newKey ? ' selected' : '') + '>' + esc((d.phoneName || 'جهاز') + (d.serialNumber ? ' · ' + d.serialNumber : '') + ' · ' + fmt(d.price) + ' ج') + '</option>').join('') + '</select>') : '<div class="pp-hint">مفيش أجهزة في بيع التلفونات. أضف جهاز الأول.</div>') + '<div class="pp-r2">' + UI.f('سعر البيع', UI.inp('tr-price', '🏷️ ' + (nd ? fmt(nd.price) : '0'), T.newPrice, 'number', 'min="0" inputmode="decimal"')) + UI.f('الضمان', '<select id="tr-warr"><option value="0">بدون</option><option value="3"' + (T.warranty === '3' ? ' selected' : '') + '>3 شهور</option><option value="6"' + (T.warranty === '6' ? ' selected' : '') + '>6 شهور</option><option value="12"' + (T.warranty === '12' ? ' selected' : '') + '>سنة</option></select>') + '</div>') +
        UI.card('<div class="pp-tot"><span>سعر الجهاز الجديد</span><b>' + fmt(price) + '</b></div><div class="pp-tot"><span>− سعر جهاز العميل</span><b class="okc">' + fmt(val) + '</b></div><div class="pp-big warn"><span>الفرق على العميل</span><b>' + fmt(diff) + ' ج</b></div><div class="pp-info">هيحصل تلقائي: فاتورة بيع الجهاز الجديد · جهاز العميل يتضاف للمستعمل ومعروض للبيع · الفرق بس يتحسب كاش في الدرج</div><div class="pp-acts"><button type="button" class="pp-btn main" data-tr-go style="background:linear-gradient(135deg,#7c3aed,#c084fc)">✅ تنفيذ المقايضة</button></div>');
    },
    input(t) { const m = { 'tr-cust': 'customer', 'tr-phone': 'phone', 'tr-name': 'name', 'tr-imei': 'imei', 'tr-storage': 'storage', 'tr-color': 'color', 'tr-val': 'value', 'tr-price': 'newPrice' }; if (m[t.id]) { T[m[t.id]] = t.value; if (t.id === 'tr-val' || t.id === 'tr-price') window.actProRerender(); } },
    change(t) { if (t.id === 'tr-new') { T.newKey = t.value; T.newPrice = ''; window.actProRerender(); } if (t.id === 'tr-warr') T.warranty = t.value; },
    click(t) {
      const g = t.closest('[data-tr-grade]'); if (g) { T.grade = g.dataset.trGrade; window.actProRerender(); return; }
      if (t.closest('[data-tr-scan]')) { window.actProScan().then(c => { if (c) { T.imei = c; window.actProRerender(); } }); return; }
      if (!t.closest('[data-tr-go]')) return;
      const nd = saleDevices().find(d => (d.serialNumber || d.id) === T.newKey); const price = T.newPrice !== '' ? num(T.newPrice) : (nd ? num(nd.price) : 0); const val = num(T.value);
      if (!String(T.customer).trim()) return alert('اكتب اسم العميل.'); if (!T.name.trim()) return alert('اكتب جهاز العميل.'); if (val <= 0) return alert('اكتب سعر استلام جهاز العميل.'); if (!nd) return alert('اختار الجهاز الجديد.'); if (price <= 0) return alert('اكتب سعر البيع.'); if (val > price) return alert('سعر جهاز العميل أكبر من الجهاز الجديد. استخدم الفاتورة العادية.');
      const id = window.actProFillSale({ customer: T.customer, phone: T.phone, items: [{ type: 'phone', name: nd.phoneName || 'جهاز', serial: nd.serialNumber || '', qty: 1, price }], discount: 0, paid: price, method: 'cash', notes: 'مقايضة بجهاز ' + T.name + ' بقيمة ' + fmt(val), extra: { warrantyMonths: num(T.warranty), tradeIn: { value: val, device: T.name, imei: T.imei } } });
      if (!id) return; const s = SALES().find(x => String(x.id) === String(id));
      if (window.actCatalog) window.actCatalog.addUsed({ name: T.name.trim(), imei: T.imei.trim(), storage: T.storage, color: T.color, grade: T.grade, buyPrice: val, sellPrice: Math.round(val * 1.15 / 10) * 10, sellerName: T.customer, sellerPhone: T.phone, buyDate: todayStr(), notes: 'مقايضة - فاتورة #' + (s ? s.invoiceNumber : ''), autoList: true });
      alert('تمت المقايضة ✅ فاتورة #' + (s ? s.invoiceNumber : '') + '\nالفرق المطلوب من العميل: ' + fmt(price - val) + ' ج');
      Object.assign(T, { customer: '', phone: '', name: '', imei: '', storage: '', color: '', value: '', newKey: '', newPrice: '' }); window.actProRerender(false);
    }
  });

  /* =====================================================
     8) SHIFTS
  ===================================================== */
  const SH = { cashier: '', opening: '', expNote: '', expAmt: '', counted: '', note: '', handover: '' };
  const saveShifts = l => wr(K('shifts'), l);
  function shiftBreakdown(sh){
    let cash = 0, count = 0, trade = 0; SALES().forEach(s => { if (String(s.createdAt || s.date) < sh.openedAt) return; count++; if (s.paymentMethod === 'cash' || s.paymentMethod === undefined || s.paymentMethod === 'cash') { cash += num(s.paid) - num(s.tradeIn && s.tradeIn.value); } });
    const exp = (sh.expenses || []).reduce((t, e) => t + num(e.amount), 0); return { cash, count, exp, expected: num(sh.opening) + cash - exp };
  }
  function printShift(sh){
    const P = window.actSalesPrint; if (!P) return; const b = shiftBreakdown(sh);
    P.printHtml('تقرير وردية', '<div class="top"><div><div class="brand">' + esc(U.shopName()) + '</div><div class="muted">تقرير وردية</div></div><div style="text-align:left"><h1>' + esc(sh.cashier) + '</h1><div class="muted">' + esc(fmtDT(sh.openedAt)) + ' ← ' + esc(sh.closedAt ? fmtDT(sh.closedAt) : 'مفتوحة') + '</div></div></div><table class="tot" style="width:100%"><tr><td>رصيد أول الوردية</td><td>' + fmt(sh.opening) + '</td></tr><tr><td>+ مبيعات كاش (' + b.count + ' فاتورة)</td><td>' + fmt(b.cash) + '</td></tr><tr><td>− مصروفات</td><td>' + fmt(b.exp) + '</td></tr><tr><td>المفروض في الدرج</td><td><b>' + fmt(sh.expected != null ? sh.expected : b.expected) + '</b></td></tr>' + (sh.closedAt ? '<tr><td>الفعلي</td><td>' + fmt(sh.counted) + '</td></tr><tr><td>الفرق</td><td class="' + (num(sh.diff) < 0 ? 'due' : 'ok') + '">' + (num(sh.diff) > 0 ? '+' : '') + fmt(sh.diff) + '</td></tr>' : '') + '</table>' + ((sh.expenses || []).length ? '<h2>المصروفات</h2><table>' + sh.expenses.map(e => '<tr><td>' + esc(e.note) + '</td><td>' + fmt(e.amount) + '</td></tr>').join('') + '</table>' : '') + (sh.note ? '<p class="muted">ملاحظة: ' + esc(sh.note) + '</p>' : '') + (sh.handover ? '<p class="muted">تسليم الدرج إلى: ' + esc(sh.handover) + '</p>' : ''));
  }
  reg('shift', {
    title: 'الورديات والدرج', icon: '🕘', grad: 'linear-gradient(135deg,#0891b2,#22d3ee)', accent: '#0891b2', parent: 'المزيد',
    render() {
      const list = shifts_(); const act = list.find(s => !s.closedAt); const emps = (window.actData ? window.actData.employees() : []).map(e => e && (e.name || e.fullName)).filter(Boolean);
      let h;
      if (!act) {
        h = UI.hero('🕘 الورديات وتسليم الدرج', 'عهدة كل موظف واضحة ومحسوبة', 'linear-gradient(135deg,#0e7490,#0891b2 60%,#22d3ee)') +
          UI.card(UI.head('▶️', 'linear-gradient(135deg,#059669,#34d399)', 'فتح وردية جديدة', 'اختار الكاشير والفلوس اللي في الدرج') + '<datalist id="sh-emps">' + emps.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' + UI.f('اسم الكاشير', UI.inp('sh-cashier', '👤 الاسم', SH.cashier, 'text', 'list="sh-emps"')) + UI.f('الرصيد اللي في الدرج دلوقتي', UI.inp('sh-open', '💵 0', SH.opening, 'number', 'min="0" inputmode="decimal"')) + '<div class="pp-acts"><button type="button" class="pp-btn main" data-sh-open style="background:linear-gradient(135deg,#0891b2,#22d3ee)">▶️ فتح الوردية</button></div>');
      } else {
        const b = shiftBreakdown(act); const diff = SH.counted !== '' ? num(SH.counted) - b.expected : null;
        h = UI.hero('🕘 ' + esc(act.cashier), 'وردية مفتوحة منذ ' + esc(fmtDT(act.openedAt)), 'linear-gradient(135deg,#0e7490,#0891b2 60%,#22d3ee)', [['مبيعات كاش', fmt(b.cash)], ['فواتير', b.count], ['مصروفات', fmt(b.exp), 'r']]) +
          UI.card(UI.head('💵', 'linear-gradient(135deg,#059669,#34d399)', 'حساب الدرج', 'بيتحسب لحظة بلحظة') + '<div class="pp-tot"><span>رصيد أول الوردية</span><b>' + fmt(act.opening) + '</b></div><div class="pp-tot"><span>+ مبيعات كاش</span><b class="okc">' + fmt(b.cash) + '</b></div><div class="pp-tot"><span>− مصروفات</span><b class="bdc">' + fmt(b.exp) + '</b></div><div class="pp-big"><span>المفروض في الدرج</span><b>' + fmt(b.expected) + ' ج</b></div>') +
          UI.card(UI.head('🧾', 'linear-gradient(135deg,#ea580c,#fbbf24)', 'مصروفات الوردية', 'سجّل أي فلوس خرجت من الدرج') + ((act.expenses || []).map((e, i) => '<div class="pp-line"><span>' + esc(e.note) + '</span><b>' + fmt(e.amount) + ' <button type="button" class="pp-x" data-sh-delexp="' + i + '">✕</button></b></div>').join('')) + '<div class="pp-r2">' + UI.f('البيان', UI.inp('sh-en', '📝 مثال: عشا', SH.expNote)) + UI.f('المبلغ', UI.inp('sh-ea', '💵', SH.expAmt, 'number', 'min="0"')) + '</div><div class="pp-acts"><button type="button" class="pp-btn" data-sh-addexp>＋ إضافة مصروف</button></div>') +
          UI.card(UI.head('🔒', 'linear-gradient(135deg,#475569,#94a3b8)', 'إقفال الوردية', 'عدّ الفلوس اللي في الدرج') + UI.f('الفلوس الفعلية في الدرج', UI.inp('sh-counted', '💵 0', SH.counted, 'number', 'min="0" inputmode="decimal"')) + (diff != null ? '<div class="pp-alert ' + (Math.abs(diff) < 0.5 ? 'okk' : '') + '"><span>' + (Math.abs(diff) < 0.5 ? '✅' : '⚠️') + '</span><div><b>' + (Math.abs(diff) < 0.5 ? 'الدرج متطابق' : (diff < 0 ? 'عجز ' : 'زيادة ') + fmt(Math.abs(diff)) + ' جنيه') + '</b><small>الفرق بيتسجل باسم ' + esc(act.cashier) + ' في سجل الوردية.</small></div></div>' : '') + UI.f('ملاحظة', UI.inp('sh-note', '📝 سبب الفرق (اختياري)', SH.note)) + UI.f('تسليم الدرج إلى', '<datalist id="sh-emps2">' + emps.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' + UI.inp('sh-hand', '👤 اسم المستلم', SH.handover, 'text', 'list="sh-emps2"')) + '<div class="pp-acts"><button type="button" class="pp-btn" data-sh-print>🖨️ تقرير الوردية</button><button type="button" class="pp-btn main" data-sh-close style="background:linear-gradient(135deg,#0891b2,#22d3ee)">🔒 إقفال وتسليم</button></div>');
      }
      const hist = list.filter(s => s.closedAt).slice(0, 8);
      return h + (hist.length ? '<div class="pp-sechd">سجل الورديات</div>' + hist.map(s => '<button type="button" class="pp-row" data-sh-hist="' + esc(s.id) + '"><span class="pp-av">🕘</span><span class="pp-rm"><b>' + esc(s.cashier) + '</b><small>' + esc(fmtDT(s.openedAt)) + '</small></span><span class="pp-re"><b>' + fmt(s.expected) + ' ج</b>' + UI.pill(Math.abs(num(s.diff)) < 0.5 ? 'متطابق' : (num(s.diff) < 0 ? 'عجز ' : 'زيادة ') + fmt(Math.abs(s.diff)), Math.abs(num(s.diff)) < 0.5 ? 'ok' : 'bad') + '</span></button>').join('') : '');
    },
    input(t) { const m = { 'sh-cashier': 'cashier', 'sh-open': 'opening', 'sh-en': 'expNote', 'sh-ea': 'expAmt', 'sh-note': 'note', 'sh-hand': 'handover' }; if (m[t.id]) SH[m[t.id]] = t.value; if (t.id === 'sh-counted') { SH.counted = t.value; window.actProRerender(); } },
    click(t) {
      const list = shifts_(); const act = list.find(s => !s.closedAt);
      if (t.closest('[data-sh-open]')) { if (!SH.cashier.trim()) return alert('اكتب اسم الكاشير.'); if (SH.opening === '' || num(SH.opening) < 0) return alert('اكتب رصيد الدرج.'); list.unshift({ id: 'sh_' + Date.now(), cashier: SH.cashier.trim(), opening: num(SH.opening), openedAt: new Date().toISOString(), expenses: [] }); if (saveShifts(list)) { SH.cashier = ''; SH.opening = ''; alert('تم فتح الوردية ✅'); window.actProRerender(false); } return; }
      if (!act) { const hh = t.closest('[data-sh-hist]'); if (hh) { const s = list.find(x => x.id === hh.dataset.shHist); if (s) printShift(s); } return; }
      if (t.closest('[data-sh-addexp]')) { if (!SH.expNote.trim() || num(SH.expAmt) <= 0) return alert('اكتب البيان والمبلغ.'); act.expenses = (act.expenses || []).concat({ note: SH.expNote.trim(), amount: num(SH.expAmt), at: new Date().toISOString() }); saveShifts(list); SH.expNote = ''; SH.expAmt = ''; window.actProRerender(); return; }
      const de = t.closest('[data-sh-delexp]'); if (de) { act.expenses.splice(Number(de.dataset.shDelexp), 1); saveShifts(list); window.actProRerender(); return; }
      if (t.closest('[data-sh-print]')) { printShift(Object.assign({}, act, { expected: shiftBreakdown(act).expected })); return; }
      if (t.closest('[data-sh-close]')) { if (SH.counted === '') return alert('اكتب الفلوس الفعلية في الدرج.'); const b = shiftBreakdown(act); act.closedAt = new Date().toISOString(); act.expected = b.expected; act.counted = num(SH.counted); act.diff = num(SH.counted) - b.expected; act.note = SH.note; act.handover = SH.handover; act.cash = b.cash; act.count = b.count; if (saveShifts(list)) { printShift(act); SH.counted = ''; SH.note = ''; SH.handover = ''; alert('تم إقفال الوردية ✅'); window.actProRerender(false); } }
    }
  });
  function shifts_(){ return rd(K('shifts'), []); }

  /* =====================================================
     9) TARGETS & COMMISSIONS
  ===================================================== */
  reg('targets', {
    title: 'الأهداف والعمولات', icon: '🎯', grad: 'linear-gradient(135deg,#ea580c,#fbbf24)', accent: '#ea580c', parent: 'المزيد',
    render() {
      const cfg = rd(K('targets'), {}); const m0 = todayStr().slice(0, 8) + '01'; const sales = U.salesBetween(m0, todayStr());
      const by = new Map(); sales.forEach(s => { const k = s.soldBy || ''; by.set(k, (by.get(k) || 0) + saleProfit(s).revenue); });
      const emps = [...new Set((window.actData ? window.actData.employees() : []).map(e => e && (e.name || e.fullName)).filter(Boolean).concat([...by.keys()].filter(Boolean)))];
      const total = [...by.values()].reduce((t, v) => t + v, 0);
      return UI.hero('🎯 الأهداف والعمولات', 'هدف شهري لكل موظف وعمولة بتتحسب لوحدها', 'linear-gradient(135deg,#c2410c,#ea580c 60%,#fbbf24)', [['مبيعات الشهر', fmt(total)], ['الموظفين', emps.length], ['غير منسوب', fmt(by.get('') || 0)]]) +
        '<div class="pp-info">المبيعات بتتنسب للموظف اللي فاتح الوردية وقت البيع. افتح وردية من «الورديات» عشان النسب تتسجل.</div>' +
        (emps.length ? emps.map(n => { const c = cfg[n] || { target: 0, pct: 0 }; const sold = by.get(n) || 0; const ach = c.target > 0 ? Math.round(sold / c.target * 100) : 0; const com = sold * num(c.pct) / 100; return UI.card('<div class="pp-ch2"><b>👤 ' + esc(n) + '</b>' + UI.pill(c.target > 0 ? ach + '%' : 'بدون هدف', ach >= 100 ? 'ok' : ach >= 60 ? 'warn' : 'blue') + '</div><div class="pp-bar2 big"><i style="width:' + Math.min(100, ach) + '%"></i></div><div class="pp-tiles c3 dark"><div><span>باعه</span><b>' + fmt(sold) + '</b></div><div><span>الهدف</span><b>' + fmt(c.target) + '</b></div><div class="good"><span>عمولته</span><b>' + fmt(com) + '</b></div></div><div class="pp-r2"><div class="pp-f"><label>الهدف الشهري</label><input type="number" data-tg-t="' + esc(n) + '" value="' + (c.target || '') + '" inputmode="decimal" placeholder="0"></div><div class="pp-f"><label>العمولة %</label><input type="number" data-tg-p="' + esc(n) + '" value="' + (c.pct || '') + '" inputmode="decimal" placeholder="0"></div></div>'); }).join('') : UI.empty('مفيش موظفين مسجلين. أضف موظفين من قسم العاملين.'));
    },
    change(t) { const cfg = rd(K('targets'), {}); const n = t.dataset.tgT || t.dataset.tgP; if (!n) return; cfg[n] = cfg[n] || { target: 0, pct: 0 }; if (t.dataset.tgT) cfg[n].target = num(t.value); else cfg[n].pct = num(t.value); wr(K('targets'), cfg); window.actProRerender(); }
  });

  /* =====================================================
     10) STOCKTAKE + PRICE LABELS (Code 128)
  ===================================================== */
  const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
  function code128(text){
    const s = String(text || '').replace(/[^\x20-\x7e]/g, ''); if (!s) return '';
    const codes = [104]; let sum = 104; for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i) - 32; codes.push(v); sum += v * (i + 1); } codes.push(sum % 103); codes.push(106);
    let x = 10, bars = ''; codes.forEach(c => { const p = C128[c]; for (let i = 0; i < p.length; i++) { const w = Number(p[i]); if (i % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="40"/>'; x += w; } });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (x + 10) + ' 40" preserveAspectRatio="none" style="width:100%;height:34px" fill="#000">' + bars + '</svg>';
  }
  window.actProCode128 = code128; window.actProC128Table = C128;
  const SK = { tab: 'count', q: '', counts: {}, sel: {}, copies: 1 };
  function labelItems(){ return accItems().map(a => ({ key: 'a:' + a.id, name: a.name, price: num(a.price), code: a.code || String(a.id).replace(/\D/g, '').slice(-8) || a.id })).concat(saleDevices().map(d => ({ key: 'p:' + (d.serialNumber || d.id), name: d.phoneName || 'جهاز', price: num(d.price), code: String(d.serialNumber || d.id) }))); }
  function showLabel(key){
    const x = labelItems().find(i => i.key === key); if (!x) { alert('الصنف مش موجود.'); return; }
    const old = document.getElementById('pp-bc-modal'); if (old) old.remove();
    const m = document.createElement('div'); m.id = 'pp-bc-modal'; m.className = 'pp-bc-modal';
    m.innerHTML = '<div class="pp-bc-sheet"><button type="button" class="pp-bc-x" data-bc-close aria-label="إغلاق">✕</button><h3>🏷️ باركود الصنف</h3>' +
      '<div class="pp-label big"><b>' + esc(x.name) + '</b><div class="pr">' + fmt(x.price) + ' ج</div>' + code128(x.code) + '<small>' + esc(x.code) + '</small></div>' +
      '<label class="pp-bc-copies">عدد النسخ <input type="number" min="1" max="50" value="1" inputmode="numeric" data-bc-copies></label>' +
      '<div class="pp-bc-acts"><button type="button" class="pp-btn" data-bc-print>🖨️ طباعة الملصق</button><button type="button" class="pp-btn ghost" data-bc-close>إغلاق</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', e => {
      const t = e.target; if (!t || !t.closest) return;
      if (t === m || t.closest('[data-bc-close]')) { m.remove(); return; }
      if (t.closest('[data-bc-print]')) {
        const n = Math.max(1, Math.min(50, Math.floor(num((m.querySelector('[data-bc-copies]') || {}).value)) || 1)); const P = window.actSalesPrint; if (!P) { alert('الطباعة مش جاهزة.'); return; } let cells = '';
        for (let i = 0; i < n; i++) cells += '<div class="lb"><b>' + esc(x.name) + '</b><div class="pr">' + fmt(x.price) + ' ج</div>' + code128(x.code) + '<small>' + esc(x.code) + '</small></div>';
        P.printHtml('ملصق ' + x.name, '<style>.g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.lb{border:1px dashed #999;border-radius:6px;padding:6px;text-align:center;break-inside:avoid}.lb b{display:block;font-size:11px}.lb .pr{font-size:17px;font-weight:900;color:#b91c1c}.lb small{font-size:9px}</style><div class="g">' + cells + '</div>');
      }
    });
  }
  reg('stock', {
    title: 'الجرد وملصقات الأسعار', icon: '📦', grad: 'linear-gradient(135deg,#2563eb,#38bdf8)', accent: '#2563eb', parent: 'المزيد',
    render() {
      const q = norm(SK.q); const list = accItems().filter(a => !q || norm(a.name).includes(q) || norm(a.code || '').includes(q));
      const counted = Object.keys(SK.counts).filter(k => SK.counts[k] !== '').length; const diffs = accItems().filter(a => SK.counts[a.id] !== undefined && SK.counts[a.id] !== '' && num(SK.counts[a.id]) !== num(a.quantity));
      let h = UI.hero('📦 الجرد والملصقات', 'جرد سريع وطباعة ملصق سعر بباركود', 'linear-gradient(135deg,#1e3a8a,#2563eb 60%,#38bdf8)', [['اتجرد', counted + '/' + accItems().length], ['فروقات', diffs.length, diffs.length ? 'r' : ''], ['الأصناف', accItems().length]]) + UI.chips([['count', '⚖️ جرد المخزون'], ['labels', '🏷️ ملصقات الأسعار']], SK.tab, 'data-sk-tab');
      if (SK.tab === 'count') {
        h += '<div class="pp-search"><span>🔎</span><input id="sk-q" type="search" placeholder="ابحث بالاسم أو الكود" value="' + esc(SK.q) + '"><button type="button" class="pp-cam" data-sk-scan>📷</button></div>' +
          (list.length ? list.map(a => { const c = SK.counts[a.id]; const d = (c !== undefined && c !== '') ? num(c) - num(a.quantity) : null; return '<div class="pp-cnt"><div><b>' + esc(a.name) + '</b><small>' + esc(a.code || '') + ' · النظام ' + num(a.quantity) + '</small></div><button type="button" class="pp-bc-btn" data-sk-one="a:' + esc(a.id) + '" aria-label="عرض الباركود">🏷️</button><input type="number" min="0" inputmode="numeric" data-sk-c="' + esc(a.id) + '" value="' + (c === undefined ? '' : c) + '" placeholder="الفعلي">' + (d != null ? '<span class="pp-pill ' + (d === 0 ? 'ok' : d < 0 ? 'bad' : 'warn') + '">' + (d === 0 ? '✓' : (d > 0 ? '+' : '') + d) + '</span>' : '') + '</div>'; }).join('') : UI.empty('مفيش أصناف.')) +
          (diffs.length ? UI.card('<b>⚖️ الفروقات (' + diffs.length + ')</b>' + diffs.map(a => '<div class="pp-line"><span>' + esc(a.name) + '<br><small>النظام ' + num(a.quantity) + ' · الفعلي ' + num(SK.counts[a.id]) + '</small></span><b class="' + (num(SK.counts[a.id]) < num(a.quantity) ? 'bdc' : 'wrc') + '">' + (num(SK.counts[a.id]) < num(a.quantity) ? 'ناقص ' : 'زيادة ') + Math.abs(num(SK.counts[a.id]) - num(a.quantity)) + '</b></div>').join('') + '<div class="pp-acts"><button type="button" class="pp-btn main" data-sk-apply>✅ اعتماد وتسوية المخزون</button></div>') : '');
      } else {
        const items = labelItems().filter(x => !q || norm(x.name).includes(q) || norm(x.code).includes(q)); const picked = items.filter(x => SK.sel[x.key]);
        h += '<div class="pp-search"><span>🔎</span><input id="sk-q" type="search" placeholder="ابحث عن صنف" value="' + esc(SK.q) + '"></div>' + items.slice(0, 40).map(x => '<label class="pp-pick"><input type="checkbox" data-sk-sel="' + esc(x.key) + '"' + (SK.sel[x.key] ? ' checked' : '') + '><div><b>' + esc(x.name) + '</b><small>' + esc(x.code) + '</small></div><button type="button" class="pp-bc-btn" data-sk-one="' + esc(x.key) + '" aria-label="عرض الباركود">🏷️ باركود</button><em>' + fmt(x.price) + ' ج</em></label>').join('') +
          (picked.length ? UI.card('<b>معاينة الملصقات (' + picked.length + ')</b><div class="pp-labels">' + picked.slice(0, 4).map(x => '<div class="pp-label"><b>' + esc(x.name) + '</b><div class="pr">' + fmt(x.price) + ' ج</div>' + code128(x.code) + '<small>' + esc(x.code) + '</small></div>').join('') + '</div>' + UI.f('عدد النسخ لكل ملصق', UI.inp('sk-copies', '1', SK.copies, 'number', 'min="1" max="50"')) + '<div class="pp-acts"><button type="button" class="pp-btn main" data-sk-print>🖨️ طباعة الملصقات</button></div>') : UI.empty('اختار أصناف عشان تطبع ملصقاتها.'));
      }
      return h;
    },
    input(t) { if (t.id === 'sk-q') { SK.q = t.value; window.actProRerender(); } else if (t.id === 'sk-copies') SK.copies = Math.max(1, Math.min(50, Math.floor(num(t.value)) || 1)); else if (t.dataset.skC) { SK.counts[t.dataset.skC] = t.value; } },
    change(t) { if (t.dataset.skC) window.actProRerender(); if (t.dataset.skSel) { SK.sel[t.dataset.skSel] = t.checked; window.actProRerender(); } },
    click(t) {
      const one = t.closest('[data-sk-one]'); if (one) { showLabel(one.dataset.skOne); return; }
      const tb = t.closest('[data-sk-tab]'); if (tb) { SK.tab = tb.dataset.skTab; SK.q = ''; window.actProRerender(); return; }
      if (t.closest('[data-sk-scan]')) { window.actProScan().then(c => { if (!c) return; const a = accItems().find(x => (x.code || '') === c); SK.q = a ? a.name : c; if (a && SK.counts[a.id] === undefined) SK.counts[a.id] = String(num(a.quantity)); window.actProRerender(); }); return; }
      if (t.closest('[data-sk-apply]')) {
        const store = ACC_(); const list = store.read(); const moves = store.readMovements(); let n = 0;
        list.forEach(a => { const c = SK.counts[a.id]; if (c === undefined || c === '' || num(c) === num(a.quantity)) return; const d = num(c) - num(a.quantity); moves.unshift({ id: 'accmove_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), itemId: a.id, name: a.name, kind: d > 0 ? 'stock_in' : 'stock_out', quantity: Math.abs(d), delta: d, date: new Date().toISOString(), note: 'تسوية جرد' }); a.quantity = num(c); n++; });
        if (!n) return; if (!confirm('تسوية ' + n + ' صنف في المخزون؟')) return; if (store.save(list)) { store.saveMovements(moves); SK.counts = {}; alert('تمت تسوية المخزون ✅'); window.actProRerender(); } return;
      }
      if (t.closest('[data-sk-print]')) {
        const picked = labelItems().filter(x => SK.sel[x.key]); const P = window.actSalesPrint; if (!P || !picked.length) return; let cells = '';
        picked.forEach(x => { for (let i = 0; i < SK.copies; i++) cells += '<div class="lb"><b>' + esc(x.name) + '</b><div class="pr">' + fmt(x.price) + ' ج</div>' + code128(x.code) + '<small>' + esc(x.code) + '</small></div>'; });
        P.printHtml('ملصقات الأسعار', '<style>.g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.lb{border:1px dashed #999;border-radius:6px;padding:6px;text-align:center;break-inside:avoid}.lb b{display:block;font-size:11px}.lb .pr{font-size:17px;font-weight:900;color:#b91c1c}.lb small{font-size:9px}</style><div class="g">' + cells + '</div>');
      }
    }
  });
  const ACC_ = () => window.actAccessoryStore;

  /* =====================================================
     11) BACKUP / EXPORT / DAILY SNAPSHOT
  ===================================================== */
  function idb(name, store){ return new Promise((res, rej) => { try { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
  const idbAll = (db, store) => new Promise(res => { const out = {}; try { const c = db.transaction(store).objectStore(store).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); }; c.onerror = () => res(out); } catch (_) { res(out); } });
  const idbPut = (db, store, key, val) => new Promise(res => { try { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(val, key); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (_) { res(false); } });
  function collect(){ const u = U.uid(); const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('actPhoneManager_') && (k.endsWith('_' + u) || /theme|language/.test(k))) data[k] = localStorage.getItem(k); } return data; }
  function download(name, text, type){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const toCsv = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  function exportCsv(kind){
    const d = todayStr(); let rows = [];
    if (kind === 'sales') { rows.push(['فاتورة', 'التاريخ', 'العميل', 'الهاتف', 'الصنف', 'الكمية', 'سعر القطعة', 'إجمالي الفاتورة', 'المدفوع', 'المتبقي', 'طريقة الدفع']); SALES().forEach(s => itemsOf(s).forEach(it => rows.push([s.invoiceNumber, dayOf(s.date || s.createdAt), s.customerName, s.customerPhone, it.name, it.quantity, unitOf(it), s.total, s.paid, s.due, s.paymentMethod]))); }
    else if (kind === 'stock') { rows.push(['النوع', 'الاسم', 'الكود/IMEI', 'القسم', 'الكمية', 'سعر الشراء', 'سعر البيع']); accItems().forEach(a => rows.push(['إكسسوار', a.name, a.code, a.category, a.quantity, a.cost, a.price])); saleDevices().forEach(x => rows.push(['جهاز', x.phoneName, x.serialNumber, '', 1, x.purchasePrice, x.price])); }
    else if (kind === 'customers') { rows.push(['العميل', 'الهاتف', 'عدد الفواتير', 'إجمالي المشتريات', 'المتبقي']); const m = new Map(); SALES().forEach(s => { const k = String(s.customerPhone || '') || norm(s.customerName) || 'x'; if (!m.has(k)) m.set(k, { n: s.customerName, p: s.customerPhone, c: 0, t: 0, d: 0 }); const g = m.get(k); g.c++; g.t += num(s.total); g.d += num(s.due); }); m.forEach(g => rows.push([g.n, g.p, g.c, g.t, g.d])); }
    else { rows.push(['التاريخ', 'المورد', 'الصنف', 'الكمية', 'سعر القطعة', 'الإجمالي', 'المدفوع', 'القسم']); U.PURCH().forEach(r => rows.push([r.date, r.supplier, r.product, r.quantity, r.unitPrice, r.total, r.paid, r.category])); }
    download('ACT-' + kind + '-' + d + '.csv', toCsv(rows), 'text/csv;charset=utf-8'); alert('تم تنزيل الملف. افتحه بـ Excel.');
  }
  async function dailySnapshot(){
    try {
      const db = await idb('act-backups', 'snap'); const all = await idbAll(db, 'snap'); const key = U.uid() + '|' + todayStr(); if (all[key]) return;
      const data = collect(); if (Object.keys(data).length < 2) return; await idbPut(db, 'snap', key, JSON.stringify({ at: new Date().toISOString(), data }));
      Object.keys(all).filter(k => k.startsWith(U.uid() + '|')).sort().reverse().slice(6).forEach(k => { try { db.transaction('snap', 'readwrite').objectStore('snap').delete(k); } catch (_) {} });
    } catch (_) {}
  }
  const BK = { snaps: [], withImages: false };
  async function loadSnaps(){ try { const db = await idb('act-backups', 'snap'); const all = await idbAll(db, 'snap'); BK.snaps = Object.keys(all).filter(k => k.startsWith(U.uid() + '|')).sort().reverse().map(k => ({ key: k, date: k.split('|')[1], size: all[k].length })); window.actProRerender(); } catch (_) {} }
  reg('backup', {
    title: 'نسخة احتياطية وتصدير', icon: '💾', grad: 'linear-gradient(135deg,#059669,#34d399)', accent: '#059669', parent: 'المزيد',
    open() { loadSnaps(); },
    render() {
      const last = U.lastBackup(); const keys = Object.keys(collect()).length;
      return UI.hero('💾 النسخة الاحتياطية والتصدير', 'بياناتك في أمان ومعاك دايمًا', 'linear-gradient(135deg,#064e3b,#059669 60%,#34d399)') +
        UI.card('<div class="pp-devhead"><span class="pp-av big">' + (last ? '✅' : '⚠️') + '</span><div><b>' + (last ? 'آخر نسخة نزّلتها: ' + esc(fmtDT(last)) : 'لسه ماعملتش نسخة احتياطية') + '</b><small>بياناتك أصلًا متزامنة مع حسابك، لكن النسخة اللي بتنزلها ملك إيدك.</small></div></div>') +
        '<div class="pp-mgrid"><button type="button" data-bk="full"><i style="background:linear-gradient(135deg,#2563eb,#38bdf8)">⬇️</i><b>نزّل نسخة كاملة</b><small>ملف تستعيده بعدين</small></button><button type="button" data-bk="restore"><i style="background:linear-gradient(135deg,#ea580c,#fbbf24)">⬆️</i><b>استعادة نسخة</b><small>من ملف قديم</small></button></div>' +
        '<label class="pp-tgl"><span>🖼️ تضمين الصور (الملف بيكبر)</span><input type="checkbox" data-bk-img' + (BK.withImages ? ' checked' : '') + '><i></i></label><input type="file" id="bk-file" accept=".json,application/json" hidden>' +
        UI.card(UI.head('📊', 'linear-gradient(135deg,#059669,#34d399)', 'تصدير إلى Excel', 'ملفات CSV بتفتح في Excel') + '<div class="pp-chips"><button type="button" class="pp-chip" data-bk-csv="sales">🧾 المبيعات</button><button type="button" class="pp-chip" data-bk-csv="stock">📦 المخزون</button><button type="button" class="pp-chip" data-bk-csv="customers">👥 العملاء</button><button type="button" class="pp-chip" data-bk-csv="purchases">📥 المشتريات</button></div>') +
        UI.card(UI.head('⏰', 'linear-gradient(135deg,#7c3aed,#c084fc)', 'نسخ تلقائية على الجهاز', 'بتتاخد مرة كل يوم وبتحتفظ بآخر 7 أيام') + (BK.snaps.length ? BK.snaps.map(s => '<div class="pp-line"><span>📅 ' + esc(s.date) + '<br><small>' + Math.round(s.size / 1024) + ' ك.ب</small></span><b><button type="button" class="pp-mini" data-bk-snap="' + esc(s.key) + '">استعادة</button></b></div>').join('') : '<div class="pp-hint">لسه مفيش نسخ تلقائية. هتتاخد أول نسخة تلقائيًا.</div>') + '<div class="pp-hint">' + keys + ' مجموعة بيانات محفوظة حاليًا.</div>');
    },
    change(t) { if (t.hasAttribute && t.hasAttribute('data-bk-img')) BK.withImages = t.checked; if (t.id === 'bk-file' && t.files && t.files[0]) { const f = t.files[0]; const r = new FileReader(); r.onload = () => restore(String(r.result)); r.readAsText(f); t.value = ''; } },
    click(t) {
      const b = t.closest('[data-bk]'); if (b) { if (b.dataset.bk === 'restore') { $('bk-file').click(); return; } fullBackup(); return; }
      const c = t.closest('[data-bk-csv]'); if (c) { exportCsv(c.dataset.bkCsv); return; }
      const sn = t.closest('[data-bk-snap]'); if (sn) { restoreSnap(sn.dataset.bkSnap); }
    }
  });
  async function fullBackup(){
    const pack = { app: 'ACT', version: 1, at: new Date().toISOString(), uid: U.uid(), data: collect() };
    if (BK.withImages) { try { pack.images = await idbAll(await idb('act-images', 'img'), 'img'); } catch (_) { pack.images = {}; } }
    download('ACT-backup-' + todayStr() + '.json', JSON.stringify(pack)); localStorage.setItem('actProLastBackup_' + U.uid(), String(Date.now())); alert('تم تنزيل النسخة الاحتياطية ✅'); window.actProRerender(); window.actProRefreshHome && window.actProRefreshHome();
  }
  async function restore(text){
    let pack; try { pack = JSON.parse(text); } catch (_) { return alert('الملف مش صالح.'); }
    if (!pack || pack.app !== 'ACT' || !pack.data) return alert('ده مش ملف نسخة احتياطية من ACT.');
    if (!confirm('الاستعادة هتستبدل بيانات المحل الحالية ببيانات النسخة. تكمل؟')) return;
    const keep = collect(); try { await dailySnapshotForce(keep); } catch (_) {}
    Object.keys(pack.data).forEach(k => { try { localStorage.setItem(k, pack.data[k]); if (window.actSaveCloud) window.actSaveCloud(k, pack.data[k]); } catch (_) {} });
    if (pack.images) { try { const db = await idb('act-images', 'img'); for (const k of Object.keys(pack.images)) await idbPut(db, 'img', k, pack.images[k]); } catch (_) {} }
    alert('تمت الاستعادة ✅ هيتعمل تحديث للبرنامج.'); setTimeout(() => location.reload(), 600);
  }
  async function dailySnapshotForce(data){ const db = await idb('act-backups', 'snap'); await idbPut(db, 'snap', U.uid() + '|before-restore-' + Date.now(), JSON.stringify({ at: new Date().toISOString(), data })); }
  async function restoreSnap(key){
    try { const db = await idb('act-backups', 'snap'); const all = await idbAll(db, 'snap'); const s = all[key]; if (!s) return; restore(JSON.stringify({ app: 'ACT', data: JSON.parse(s).data })); } catch (_) { alert('تعذر قراءة النسخة.'); }
  }

  /* =====================================================
     12) ASSISTANT (works on your own data, no internet needed)
  ===================================================== */
  const AS = { msgs: [], busy: false };
  const SUG = ['مين عليه فلوس؟', 'ربحي الأسبوع ده كام؟', 'إيه اللي هيخلص من المخزون؟', 'مبيعات النهارده', 'أكتر صنف بيتباع', 'الأصناف الراكدة', 'الدرج فيه كام؟', 'الأقساط المتأخرة'];
  function period(q){ if (/اسبوع|الاسبوع/.test(q)) return 'week'; if (/شهر/.test(q)) return 'month'; if (/سنه|سنة|عام/.test(q)) return 'year'; if (/اليوم|النهارده|النهاردة|دلوقتي|انهارده/.test(q)) return 'day'; return null; }
  function rng(p){ const t = new Date(); if (p === 'day') return [ymd(t), ymd(t)]; if (p === 'week') return [ymd(addDays(t, -6)), ymd(t)]; if (p === 'month') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(t)]; return [ymd(new Date(t.getFullYear(), 0, 1)), ymd(t)]; }
  const PN = { day: 'النهارده', week: 'الأسبوع ده', month: 'الشهر ده', year: 'السنة دي' };
  function rows(list){ return list.map(r => '<div class="pp-aline"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join(''); }
  function answer(raw){
    const q = norm(raw).replace(/[ًٌٍَُِّْ]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); const p = period(q);
    const sales = SALES(); const out = { html: '', open: null };
    const debt = () => { const m = new Map(); sales.forEach(s => { if (num(s.due) <= 0) return; const k = String(s.customerPhone || '') || norm(s.customerName); if (!m.has(k)) m.set(k, { n: s.customerName || 'بدون اسم', p: s.customerPhone, d: 0 }); m.get(k).d += num(s.due); }); return [...m.values()].sort((a, b) => b.d - a.d); };
    const custHit = sales.map(s => s.customerName).filter(Boolean).find(n => { const nn = norm(n).replace(/ة/g, 'ه'); return nn.length >= 3 && q.includes(nn.split(' ')[0]) && nn.split(' ')[0].length >= 3; });
    if (/قسط|اقساط|تقسيط/.test(q)) { const late = U.instOverdue(); const rem = U.instRemaining(); out.html = 'عندك <b>' + U.instList().length + '</b> عقد تقسيط، المتبقي عند العملاء <b>' + fmt(rem) + ' ج</b>.' + (late.length ? rows(late.slice(0, 5).map(x => [esc(x.c.customer) + ' · قسط ' + x.r.n, '<span class="bdc">' + fmt(num(x.r.amount) - num(x.r.paid)) + '</span>'])) + '<div class="pp-hint">' + late.length + ' قسط متأخر.</div>' : '<div class="pp-hint">مفيش أقساط متأخرة 🎉</div>'); out.open = ['inst', 'افتح الأقساط']; }
    else if (/ناقص|هيخلص|خلص|نواقص|مخزون|هينفد/.test(q)) { const sold = new Map(); const from = ymd(addDays(new Date(), -30)); U.salesBetween(from, todayStr()).forEach(s => itemsOf(s).forEach(it => { if (it.type === 'accessory') sold.set(norm(it.name), (sold.get(norm(it.name)) || 0) + num(it.quantity || 1)); })); const low = accItems().map(a => { const rate = (sold.get(norm(a.name)) || 0) / 30; return { a, left: rate > 0 ? Math.floor(num(a.quantity) / rate) : null, qty: num(a.quantity) }; }).filter(x => x.qty <= (x.a.minStock != null && x.a.minStock !== '' ? num(x.a.minStock) : 3) || (x.left != null && x.left <= 7)).sort((x, y) => (x.left == null ? 999 : x.left) - (y.left == null ? 999 : y.left)); out.html = low.length ? 'الأصناف اللي قربت تخلص:' + rows(low.slice(0, 7).map(x => [esc(x.a.name), x.qty <= 0 ? '<span class="bdc">نفد</span>' : '<span class="wrc">متبقي ' + x.qty + (x.left != null ? ' · يكفي ' + x.left + ' يوم' : '') + '</span>'])) : 'المخزون تمام، مفيش أصناف قربت تخلص ✅'; out.open = ['nav-purchases', 'اعمل عملية شراء']; }
    else if (/راكد|واقف|مش بتتباع/.test(q)) { const last = new Map(); sales.forEach(s => itemsOf(s).forEach(it => { const k = norm(it.name); const d = dayOf(s.date || s.createdAt); if (d > (last.get(k) || '')) last.set(k, d); })); const lim = ymd(addDays(new Date(), -45)); const st = accItems().filter(a => num(a.quantity) > 0 && (last.get(norm(a.name)) || '0') < lim).map(a => ({ a, c: num(a.quantity) * num(a.cost) })).sort((x, y) => y.c - x.c); out.html = st.length ? 'أصناف مش اتباعت من 45 يوم (رأس مال واقف <b>' + fmt(st.reduce((t, x) => t + x.c, 0)) + ' ج</b>):' + rows(st.slice(0, 6).map(x => [esc(x.a.name), fmt(x.c) + ' ج'])) + '<div class="pp-hint">جرّب تعمل عليهم عرض.</div>' : 'مفيش أصناف راكدة 👌'; }
    else if (/درج|خزنه|كاش|ورديه|وردي/.test(q)) { const sh = U.activeShift(); out.html = sh ? 'الوردية المفتوحة: <b>' + esc(sh.cashier) + '</b>. المفروض في الدرج دلوقتي <b>' + fmt(shiftBreakdown(sh).expected) + ' ج</b>.' : 'مفيش وردية مفتوحة دلوقتي. افتح وردية عشان أحسبلك الدرج.'; out.open = ['shift', 'افتح الورديات']; }
    else if (/ربح|مكسب|كسبت|ارباح/.test(q)) { const pp = p || 'week'; const [a, b] = rng(pp); const st = periodStats(a, b); out.html = 'ربحك ' + PN[pp] + ':<div class="pp-abig">' + fmt(st.profit) + ' ج</div>من مبيعات <b>' + fmt(st.revenue) + ' ج</b> (' + st.count + ' فاتورة)' + (st.unknown > 0 ? '<div class="pp-hint">تقديري: ' + fmt(st.unknown) + ' ج مبيعات سعر شراءها مش مسجل.</div>' : ''); out.open = ['profit', 'افتح تقرير الأرباح']; }
    else if (/اكتر|احسن|اعلي|اشهر|الاكثر/.test(q) && /صنف|حاجه|منتج|بيع|بيتباع|مبيع/.test(q)) { const pp = p || 'week'; const [a, b] = rng(pp); const m = new Map(); U.salesBetween(a, b).forEach(s => itemsOf(s).forEach(it => { const k = norm(it.name); const g = m.get(k) || { n: it.name, q: 0 }; g.q += num(it.quantity || 1); m.set(k, g); })); const top = [...m.values()].sort((x, y) => y.q - x.q).slice(0, 5); out.html = top.length ? 'أكتر أصناف بتتباع ' + PN[pp] + ':' + rows(top.map((g, i) => [(i + 1) + '. ' + esc(g.n), g.q + ' قطعة'])) : 'مفيش مبيعات في الفترة دي.'; }
    else if (/مبيعات|بعت|بيعنا/.test(q) && !custHit) { const pp = p || 'day'; const [a, b] = rng(pp); const st = periodStats(a, b); out.html = 'مبيعات ' + PN[pp] + ':<div class="pp-abig">' + fmt(st.revenue) + ' ج</div>' + st.count + ' فاتورة · ربح ' + fmt(st.profit) + ' ج'; }
    else if (/رساله|ذكر|تذكير|ابعت/.test(q) && custHit) { const g = debt().find(x => norm(x.n).startsWith(norm(custHit).split(' ')[0])); const phone = g ? g.p : (sales.find(s => s.customerName === custHit) || {}).customerPhone; const txt = 'أهلاً ' + custHit + ' 🌷 بنفكرك إن متبقي على حضرتك ' + fmt(g ? g.d : 0) + ' جنيه في ' + U.shopName() + '. شكرًا.'; out.html = 'الرسالة جاهزة:<div class="pp-msg">' + esc(txt) + '</div>' + (phone ? '<div class="pp-acts"><button type="button" class="pp-btn main" data-as-wa="' + esc(waLink(phone, txt)) + '">💬 إرسال واتساب</button></div>' : '<div class="pp-hint">مفيش رقم هاتف للعميل ده.</div>'); }
    else if (/عليه|عليهم|مديون|ديون|فلوس|متاخر|متأخر|باقي/.test(q) && !custHit) { const d = debt(); out.html = d.length ? 'أكتر عملاء عليهم فلوس:' + rows(d.slice(0, 5).map(x => [esc(x.n), '<span class="bdc">' + fmt(x.d) + ' ج</span>'])) + 'الإجمالي <b>' + fmt(d.reduce((t, x) => t + x.d, 0)) + ' ج</b>. تحب أكتبلهم رسالة تذكير؟' : 'مفيش حد عليه فلوس 🎉'; out.open = ['rem', 'افتح مركز التذكيرات']; }
    else if (custHit) { const mine = sales.filter(s => s.customerName === custHit); const tot = mine.reduce((t, s) => t + num(s.total), 0), due = mine.reduce((t, s) => t + num(s.due), 0); const last = mine.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; out.html = '<b>' + esc(custHit) + '</b>' + rows([['عدد الفواتير', mine.length], ['إجمالي مشترياته', fmt(tot) + ' ج'], ['عليه', '<span class="' + (due > 0 ? 'bdc' : 'okc') + '">' + fmt(due) + ' ج</span>'], ['آخر فاتورة', last ? '#' + last.invoiceNumber + ' · ' + esc(dayOf(last.date)) : '—']]); }
    else if (/\d{6,}/.test(q)) { const m = q.match(/\d{6,}/)[0]; const r = U.passportSearch ? U.passportSearch(m) : []; out.html = r.length ? '<b>' + esc(r[0].name) + '</b> · ' + esc(r[0].status) + rows([['اشتريته بـ', r[0].buy != null ? fmt(r[0].buy) + ' ج' : '—'], ['اتباع بـ', r[0].sold != null ? fmt(r[0].sold) + ' ج' : '—']]) : 'مفيش جهاز بالـ IMEI ده.'; out.open = ['passport', 'افتح جواز الجهاز']; }
    else out.html = 'أنا مساعد المحل، بجاوب من بياناتك. جرّب تسألني عن:' + '<div class="pp-sugs">' + SUG.map(s => '<button type="button" class="pp-chip" data-as-q="' + esc(s) + '">' + s + '</button>').join('') + '</div>';
    return out;
  }
  function ask(q){ if (!q.trim()) return; AS.msgs.push({ me: true, t: q }); const a = answer(q); AS.msgs.push({ me: false, html: a.html, open: a.open }); window.actProRerender(); const b = document.querySelector('#pro-page .pp-body'); if (b) b.scrollTop = b.scrollHeight; }
  reg('ask', {
    title: 'المساعد الذكي', icon: '🤖', grad: 'linear-gradient(135deg,#7c3aed,#c084fc)', accent: '#7c3aed', parent: 'المزيد',
    open() { if (!AS.msgs.length) AS.msgs.push({ me: false, html: 'أهلاً 👋 أنا مساعد المحل. بجاوب من بياناتك مباشرة (من غير إنترنت). اسألني بالمصري:<div class="pp-sugs">' + SUG.map(s => '<button type="button" class="pp-chip" data-as-q="' + esc(s) + '">' + s + '</button>').join('') + '</div>' }); },
    render() { return UI.hero('🤖 المساعد الذكي', 'اسأل عن محلك زي ما بتكلم محاسب', 'linear-gradient(135deg,#4c1d95,#7c3aed 60%,#c084fc)') + '<div class="pp-chat">' + AS.msgs.map(m => m.me ? '<div class="pp-me">' + esc(m.t) + '</div>' : '<div class="pp-ai">' + m.html + (m.open ? '<div class="pp-acts"><button type="button" class="pp-btn" data-as-open="' + esc(m.open[0]) + '">' + esc(m.open[1]) + ' ›</button></div>' : '') + '</div>').join('') + '</div><div class="pp-inbar"><input id="as-q" placeholder="اكتب سؤالك بالعامية..."><button type="button" class="pp-send" data-as-send>➤</button></div>'; },
    click(t) {
      const q = t.closest('[data-as-q]'); if (q) { ask(q.dataset.asQ); return; }
      if (t.closest('[data-as-send]')) { const i = $('as-q'); ask(i.value); return; }
      const w = t.closest('[data-as-wa]'); if (w) { window.open(w.dataset.asWa, '_blank'); return; }
      const o = t.closest('[data-as-open]'); if (o) { const id = o.dataset.asOpen; if (id.startsWith('nav-')) { window.actProClose(); const el = $(id); if (el) el.click(); } else window.actProOpen(id); }
    },
    after() { const i = $('as-q'); if (i && !i.dataset.bound) { i.dataset.bound = '1'; i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ask(i.value); } }); } }
  });

  /* =====================================================
     HOOKS: costs / seller / warranty on every new sale, QR on invoices, daily snapshot
  ===================================================== */
  window.addEventListener('act-sale-saved', e => {
    const id = e.detail && e.detail.id; const API = window.actPhoneManagerSales; if (!id || !API) return;
    const extra = window.__actProSaleExtra || {}; const sh = U.activeShift();
    try { API.update(id, s => { if (Array.isArray(s.items)) s.items.forEach(it => { if (it.cost == null) { const c = costOf(it); if (c != null) it.cost = c; } }); if (sh && !s.soldBy) s.soldBy = sh.cashier; if (extra.warrantyMonths) s.warrantyMonths = extra.warrantyMonths; if (extra.tradeIn) s.tradeIn = extra.tradeIn; }); } catch (_) {}
  });
  window.actInvoiceQR = function (sale) {
    try {
      if (typeof QRCode === 'undefined') return '';
      const w = num(sale.warrantyMonths); const payload = { n: sale.invoiceNumber, d: dayOf(sale.date || sale.createdAt), t: num(sale.total), p: num(sale.paid), s: U.shopName(), c: String(sale.customerName || '').split(' ')[0], i: itemsOf(sale).filter(x => x.serial).map(x => x.serial).slice(0, 3), w: w ? ymd(new Date(new Date(sale.date || sale.createdAt).setMonth(new Date(sale.date || sale.createdAt).getMonth() + w))) : '' };
      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const url = new URL('verify.html', document.baseURI).href + '#' + b64; const holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(holder);
      new QRCode(holder, { text: url, width: 120, height: 120, correctLevel: QRCode.CorrectLevel.L }); const cv = holder.querySelector('canvas'); const img = holder.querySelector('img'); const data = cv ? cv.toDataURL('image/png') : (img ? img.src : ''); holder.remove(); return data;
    } catch (_) { return ''; }
  };
  setTimeout(dailySnapshot, 6000);
})();
