/* =====================================================================
   ACT ACCESS — حسابات الموظفين والصلاحيات
   دخول واحد للمحل (إيميل/جوجل) ثم اختيار: المدير أو موظف (لكل واحد كلمة سر وصلاحيات).
   الأقسام غير المصرّح بيها بتتقفل 🔒.
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil; if (!M) return;
  const { $, esc, K, rd, wr, rid, today } = M;
  const MGR_ONLY = '__manager__';
  const PERMS = [
    ['devices', '📱', 'الأجهزة (بيع / مستعمل / جديد / مشتريات التلفونات)'], ['sales', '🛒', 'المبيعات والفواتير والبيع السريع'], ['purchases', '📥', 'المشتريات والموردين'],
    ['maint', '🔧', 'الصيانة: استلام وتسليم الأجهزة'], ['maint_edit', '✏️', 'الصيانة: تعديل وحذف'], ['inventory', '🎧', 'المخزون: إكسسوارات / قطع غيار / جرد'],
    ['installments', '💳', 'الأقساط والتذكيرات'], ['wallet', '🏦', 'الخزنة والمحفظة والورديات وإقفال اليوم'], ['staff', '👥', 'العاملين والعمّال والأهداف والتدريب'],
    ['profits', '💰', 'الأرباح والتقارير وسجل العمليات'], ['tools', '🤖', 'الأدوات الذكية: جواز / فحص / مقايضة / مساعد'], ['stolen', '🚨', 'موبايلي مسروق'], ['backup', '💾', 'النسخ الاحتياطي']
  ];
  const PRESETS = [
    ['maint', '🔧 فني صيانة', ['maint', 'inventory', 'stolen']], ['sales', '📱 مبيعات وأجهزة', ['devices', 'sales', 'inventory', 'tools', 'stolen']],
    ['store', '📦 أمين مخزن', ['inventory', 'purchases', 'devices']], ['cashier', '🧾 كاشير', ['sales', 'installments']], ['custom', '⚙️ مخصص', []]
  ];
  const NAV_PERM = { 'nav-sales': 'sales', 'nav-purchases': 'purchases', 'nav-devices': 'devices', 'nav-account': MGR_ONLY };
  const ITEM_PERM = [
    ['بيع سريع', 'sales'], ['الورديات', 'wallet'], ['إقفال اليوم', 'wallet'], ['الخزنة والمحفظة', 'wallet'], ['المشتريات والموردين', 'purchases'], ['سجل العمليات', 'profits'],
    ['المساعد الذكي', 'tools'], ['جواز الجهاز', 'tools'], ['فحص الجهاز', 'tools'], ['المقايضة', 'tools'], ['موبايلي مسروق', 'stolen'],
    ['الأقساط', 'installments'], ['تقرير الأرباح', 'profits'], ['مركز التذكيرات', 'installments'], ['تقارير المحل', 'profits'],
    ['العملاء والصيانة', 'maint'], ['سجل الصيانة', 'maint'], ['عمّال اليومية', 'staff'], ['العاملين', 'staff'], ['الأهداف والعمولات', 'staff'], ['مركز التدريب', 'staff'],
    ['الإكسسوارات', 'inventory'], ['قطع الغيار', 'inventory'], ['الجرد وملصقات', 'inventory'], ['نسخة احتياطية', 'backup'], ['الإعدادات', MGR_ONLY], ['الموظفين والصلاحيات', MGR_ONLY], ['حسابي', MGR_ONLY]
  ];
  const TOOL_PERM = { pos: 'sales', inst: 'installments', rem: 'installments', profit: 'profits', passport: 'tools', inspect: 'tools', trade: 'tools', ask: 'tools', shift: 'wallet', targets: 'staff', stock: 'inventory', backup: 'backup', daylog: 'profits', workers: 'staff', mlog: 'maint', stolen: 'stolen', access: MGR_ONLY };
  const labelOf = k => k === MGR_ONLY ? 'المدير فقط' : ((PERMS.find(p => p[0] === k) || [])[2] || k);

  /* ---------- التخزين ---------- */
  const KEY = () => K('access');
  const load = () => Object.assign({ mgr: null, staff: [], requests: [] }, rd(KEY(), {}));
  const save = d => wr(KEY(), d);
  async function hash(pass, salt) {
    const s = salt + '|' + String(pass);
    try { if (window.crypto && crypto.subtle) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''); } } catch (_) {}
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } return 'x' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const session = () => { try { return JSON.parse(sessionStorage.getItem('actAccessSession') || 'null'); } catch (_) { return null; } };
  const setSession = s => { try { if (s) sessionStorage.setItem('actAccessSession', JSON.stringify(s)); else sessionStorage.removeItem('actAccessSession'); } catch (_) {} apply(); };
  const configured = () => { const d = load(); return !!(d.mgr || d.staff.some(s => s.active !== false)); };
  function can(k) {
    const s = session(); if (!configured()) return true; if (!s) return false;
    if (s.type === 'mgr') return true; if (k === MGR_ONLY) return false;
    const d = load(); const st = d.staff.find(x => x.id === s.id); return !!(st && st.active !== false && st.perms && st.perms[k]);
  }
  window.actAccess = { isMgr: () => isMgr(), allowed: k => allowed(k), deny: k => deny(k), can, session, configured, labelOf, photo: () => photo(), mgr: () => load().mgr || {} };

  /* ---------- شاشة القفل ---------- */
  function lockScreen(permKey, what) {
    const old = $('act-lock'); if (old) old.remove();
    const s = session(); const d = document.createElement('div'); d.id = 'act-lock'; d.className = 'ax-lock'; d.setAttribute('dir', 'rtl');
    d.innerHTML = '<div class="ax-lockbox"><div class="ax-ring">🔒</div><h2>القسم ده غير مصرح لك بيه</h2><p>«' + esc(what || labelOf(permKey)) + '» ' + (permKey === MGR_ONLY ? 'متاح للمدير فقط.' : 'مقفول من المدير.<br>اطلب الصلاحية من المدير لو محتاجها.') + '</p><div class="ax-lbtns">' + (s && s.type === 'staff' && permKey !== MGR_ONLY ? '<button type="button" class="ax-btn" data-ax-req>📩 طلب صلاحية من المدير</button>' : '') + '<button type="button" class="ax-btn ghost" data-ax-home>🏠 رجوع للرئيسية</button></div></div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      if (e.target.closest('[data-ax-home]') || e.target === d) { d.remove(); const h = $('nav-home'); if (h) { window.__axBypass = true; h.click(); window.__axBypass = false; } return; }
      if (e.target.closest('[data-ax-req]')) { const a = load(); a.requests.unshift({ id: rid('rq'), staffId: s.id, name: s.name, perm: permKey, label: what || labelOf(permKey), ts: new Date().toISOString() }); a.requests = a.requests.slice(0, 100); save(a); try { window.actLogEvent && window.actLogEvent('access-request', '📩 طلب صلاحية — ' + s.name, what || labelOf(permKey)); } catch (_) {} e.target.closest('button').textContent = '✅ تم إرسال الطلب للمدير'; e.target.closest('button').disabled = true; }
    });
  }

  /* ---------- حراسة الأقسام (التقاط النقرات قبل البرنامج) ---------- */
  function guard(e) {
    if (window.__axBypass || !configured()) return;
    const t = e.target; if (!t || !t.closest) return;
    const nav = t.closest('.bottom-nav-button[id^="nav-"]');
    if (nav && NAV_PERM[nav.id] && !can(NAV_PERM[nav.id])) { e.preventDefault(); e.stopImmediatePropagation(); lockScreen(NAV_PERM[nav.id], nav.textContent.trim()); return; }
    const more = $('more-section'); if (more && more.contains(t)) {
      const card = t.closest('button,a,[role="button"],.pm-card,.more-card'); if (card && more.contains(card)) {
        const txt = card.textContent; const hit = ITEM_PERM.find(i => txt.indexOf(i[0]) >= 0);
        if (hit && !can(hit[1])) { e.preventDefault(); e.stopImmediatePropagation(); lockScreen(hit[1], hit[0]); }
      }
    }
  }
  document.addEventListener('click', guard, true);
  /* قفل مؤكد من أي طريق: الشريط الجديد، الرئيسية، البحث، الأدوات */
  const needOf = key => { if (key.charAt(0) === '#') return NAV_PERM[key.slice(1)]; const h = ITEM_PERM.find(i => key.indexOf(i[0]) >= 0 || i[0].indexOf(key) >= 0); return h && h[1]; };
  const allowed = key => { const n = needOf(key); return !n || !configured() || can(n); };
  const deny = key => lockScreen(needOf(key), key.charAt(0) === '#' ? '' : key);
  window.actToolBlocked = tool => { const n = TOOL_PERM[tool]; if (n && configured() && !can(n)) { lockScreen(n); return true; } return false; };
  const SECTION_PERM = { 'independent-sales-section': 'sales', 'independent-purchases-section': 'purchases', 'devices-main-section': 'devices', 'sale-devices-section': 'devices', 'phone-sale-section': 'devices', 'phone-purchases-section': 'devices', 'account-section': MGR_ONLY, 'settings-section': MGR_ONLY, 'accessories-section': 'inventory', 'customers-section': 'maint', 'safe-overview-section': 'wallet', 'wallet-section': 'wallet', 'day-close-section': 'wallet', 'general-reports-section': 'profits', 'employees-section': 'staff', 'training-section': 'staff' };
  function enforce() {
    if (!configured() || !session()) return;
    for (const id in SECTION_PERM) {
      const el = $(id); if (!el || can(SECTION_PERM[id]) || !el.getClientRects().length) continue;
      el.style.display = 'none';
      const h = $('nav-home'); if (h) { window.__axBypass = true; h.click(); window.__axBypass = false; }
      if (!$('act-lock')) lockScreen(SECTION_PERM[id]);
      break;
    }
  }
  let queued = false; const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; enforce(); }); };
  const watch = () => { const mp = $('main-page'); if (mp) new MutationObserver(later).observe(mp, { subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  setInterval(enforce, 700);
  // أي أداة بتتفتح من أي مكان (الرئيسية / البحث / زراير سريعة)
  const wrapOpen = () => { if (!window.actProOpen || window.actProOpen.__ax) return false; const o = window.actProOpen; const w = function (tool, p) { const need = TOOL_PERM[tool]; if (need && configured() && !can(need)) { lockScreen(need); return; } return o.apply(this, arguments); }; w.__ax = true; window.actProOpen = w; return true; };

  /* ---------- تطبيق الصلاحيات على الواجهة ---------- */
  function apply() {
    const b = document.body; if (!b) return; const s = session(), on = configured();
    b.classList.toggle('ax-on', !!(on && s)); b.dataset.axRole = on && s ? s.type : '';
    b.classList.toggle('ax-noprofit', !!(on && s && !can('profits')));
    b.classList.toggle('ax-nomaintedit', !!(on && s && !can('maint_edit')));
    // قفل أيقونات الشريط
    document.querySelectorAll('.bottom-nav-button[id^="nav-"]').forEach(n => { const need = NAV_PERM[n.id]; n.classList.toggle('ax-locked', !!(need && on && s && !can(need))); });
    decorateMore(); maskProfits(); badge();
  }
  function decorateMore() {
    const more = $('more-section'); if (!more) return;
    more.querySelectorAll('button,a,[role="button"]').forEach(c => {
      const txt = c.textContent; const hit = ITEM_PERM.find(i => txt.indexOf(i[0]) >= 0); if (!hit) return;
      const lock = configured() && session() && !can(hit[1]); c.classList.toggle('ax-locked', !!lock);
      let l = c.querySelector(':scope > .ax-lockbadge'); if (lock && !l) { l = document.createElement('span'); l.className = 'ax-lockbadge'; l.textContent = '🔒'; c.appendChild(l); } else if (!lock && l) l.remove();
    });
  }
  let wasMasked = false;
  function maskProfits() {
    const hidden = document.body.classList.contains('ax-noprofit'); if (!hidden && !wasMasked) return; wasMasked = hidden; const home = $('home-section'), mk = $('act-market-dashboard');
    [home, mk].forEach(root => { if (!root) return; root.querySelectorAll('*').forEach(el => {
      if (el.children.length) return; const t = (el.textContent || '').trim(); if (!t || t.length > 40) return;
      if (!/ربح|الربح|أرباح|صافي/.test(t)) return;
      let c = el; for (let i = 0; i < 5 && c.parentElement && c.parentElement !== root; i++) { const p = c.parentElement; if (p.children.length >= 3 && /grid|kpi|stats|tiles|row/i.test(p.className + ' ' + getComputedStyle(p).display)) break; c = p; }
      if (c && c !== root) c.classList.toggle('ax-hide', hidden);
    }); });
  }
  const ownerName = () => { const t = $('top-profile-name'); if (!t) return ''; return t.dataset.owner !== undefined ? t.dataset.owner : t.textContent.trim(); };
  function badge() {
    let b = $('act-who-badge'); const s = session();
    document.body.classList.toggle('act-not-mgr', !isMgr());
    if (!configured() || !s) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'act-who-badge'; b.className = 'ax-badge'; b.setAttribute('dir', 'rtl'); document.body.appendChild(b); b.addEventListener('click', e => { if (e.target.closest('[data-ax-switch]')) { setSession(null); chooser(); } }); }
    const d = load(), mgr = s.type === 'mgr', o = mgr ? d.mgr || {} : d.staff.find(x => x.id === s.id) || {};
    const name = mgr ? o.name || ownerName() || 'المدير' : o.name || s.name;
    const sig = [s.type, name, (o.photo || '').length, (o.photo || '').slice(-24)].join('|');
    if (b.dataset.sig !== sig) { b.dataset.sig = sig; b.innerHTML = avatar(o.photo, name, 'small') + '<span class="ax-bt"><b>' + esc(name) + '</b><small>' + (mgr ? 'مدير الحساب' : 'موظف') + ' • <em>نشط</em></small></span><button type="button" data-ax-switch>تبديل</button>'; }
    const top = $('top-profile-name');
    if (top) { if (!mgr) { if (top.dataset.owner === undefined) top.dataset.owner = top.textContent.trim(); if (top.textContent !== name) top.textContent = name; } else if (top.dataset.owner !== undefined) { top.textContent = top.dataset.owner; delete top.dataset.owner; } }
  }
  const isMgr = () => { if (!configured()) return true; const s = session(); return !!s && s.type === 'mgr'; };

  /* ---------- الصور ---------- */
  const avatar = (ph, name, cls) => ph && /^data:image\//.test(ph) ? '<img class="ax-av ' + cls + '" src="' + ph + '" alt="">' : '<span class="ax-av ' + cls + '">' + esc(String(name || '؟').charAt(0)) + '</span>';
  function shrink(src, done) {
    const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const m = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, 256, 256); done(c.toDataURL('image/jpeg', .8)); };
    im.onerror = () => alert('الصورة دي مش بتفتح، جرّب صورة تانية.'); im.src = src;
  }
  function pickFile(done) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => shrink(r.result, done); r.readAsDataURL(f); }; i.click();
  }
  async function camera(done) {
    let st; try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); } catch (_) { alert('الكاميرا مش متاحة. اختار صورة من الجهاز.'); pickFile(done); return; }
    const d = document.createElement('div'); d.className = 'ax-cam'; d.dir = 'rtl';
    d.innerHTML = '<div><video autoplay playsinline muted></video><button type="button" data-shot>📸 التقط</button><button type="button" data-no>إلغاء</button></div>';
    document.body.appendChild(d); const v = d.querySelector('video'); v.srcObject = st;
    d.onclick = e => {
      if (e.target.closest('[data-shot]')) { if (!v.videoWidth) return; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); shrink(c.toDataURL('image/jpeg', .9), done); }
      else if (!e.target.closest('[data-no]')) return;
      st.getTracks().forEach(t => t.stop()); d.remove();
    };
  }
  function photoBox(ph, name) { return '<div class="ax-photo">' + avatar(ph, name, 'big') + '<div><button type="button" class="ax-chip" data-ax-cam>📸 صوّر</button><button type="button" class="ax-chip" data-ax-file>🖼 اختار صورة</button></div></div>'; }
  const photo = () => { const x = session(), d = load(); if (!x) return ''; const o = x.type === 'mgr' ? d.mgr : d.staff.find(a => a.id === x.id); return (o && o.photo) || ''; };

  /* ---------- شاشة اختيار الحساب ---------- */
  let chooserOpen = false;
  function chooser() {
    if (chooserOpen || !configured()) return; chooserOpen = true;
    const old = $('act-who'); if (old) old.remove();
    const d = load(); const staff = d.staff.filter(s => s.active !== false); let sel = '', msg = '';
    const el = document.createElement('div'); el.id = 'act-who'; el.className = 'ax-who'; el.setAttribute('dir', 'rtl'); document.body.appendChild(el);
    const roleIcon = r => ({ maint: '🔧', sales: '📱', store: '📦', cashier: '🧾' }[r] || '👤');
    const pwBox = () => '<div class="ax-pwbox"><input id="ax-pw" type="password" autocomplete="off" placeholder="اكتب كلمة السر"><button type="button" class="ax-btn" data-go>دخول</button></div>';
    const paint = () => {
      const all = [{ id: 'mgr', name: (d.mgr && d.mgr.name) || 'المدير', photo: d.mgr && d.mgr.photo, role: 'مدير' }].concat(staff.map(x => ({ id: x.id, name: x.name, photo: x.photo, role: 'موظف', perms: x.perms || {} })));
      const who = all.find(x => x.id === sel);
      const list = who ? (who.id === 'mgr' ? ['كل الأقسام والإعدادات'] : PERMS.filter(p => who.perms[p[0]]).map(p => p[2])) : [];
      el.innerHTML = '<div class="ax-whobox"><div class="ax-logo">ACT</div>' + (who
        ? '<div class="ax-me">' + avatar(who.photo, who.name, 'huge') + '<h1>' + esc(who.name) + '</h1><p class="mut">' + who.role + '</p></div>' + pwBox() + (msg ? '<div class="ax-err">' + esc(msg) + '</div>' : '') + '<p class="mut">الأقسام المفتوحة ليك</p><div class="ax-open">' + (list.length ? list.map(x => '<span>✓ ' + esc(x) + '</span>').join('') : '<span>مفيش أقسام مفتوحة لسه</span>') + '</div><button type="button" class="ax-chip" data-pick="">تغيير الحساب</button>'
        : '<h1>مين اللي هيفتح البرنامج؟</h1><p class="mut">دوس على صورتك</p><div class="ax-grid">' + all.map(x => '<button type="button" class="ax-person" data-pick="' + esc(x.id) + '">' + avatar(x.photo, x.name, 'big') + '<b>' + esc(x.name) + '</b><small>' + x.role + '</small></button>').join('') + '</div>') + '</div>';
      const pw = el.querySelector('#ax-pw'); if (pw) pw.focus();
    };
    el.addEventListener('click', async e => {
      const pick = e.target.closest('[data-pick]'); if (pick) { sel = pick.dataset.pick; msg = ''; paint(); return; }
      if (e.target.closest('[data-go]')) await submit();
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ax-pw') submit(); });
    async function submit() {
      const pw = (el.querySelector('#ax-pw') || {}).value || ''; if (!pw) return; const a = load();
      const lk = 'who:' + sel; if (window.actSec.msg(lk)) { msg = window.actSec.msg(lk); paint(); return; }
      if (sel === 'mgr') { if (!a.mgr || await hash(pw, a.mgr.salt) !== a.mgr.hash) { window.actSec.fail(lk); msg = window.actSec.msg(lk) || 'كلمة سر المدير غير صحيحة.'; paint(); return; } setSession({ type: 'mgr' }); }
      else { const st = a.staff.find(x => x.id === sel); if (!st || await hash(pw, st.salt) !== st.hash) { window.actSec.fail(lk); msg = window.actSec.msg(lk) || 'كلمة السر غير صحيحة.'; paint(); return; } setSession({ type: 'staff', id: st.id, name: st.name }); try { window.actLogEvent && window.actLogEvent('access-login', '🔐 دخول موظف — ' + st.name, '', { by: st.name }); } catch (_) {} }
      window.actSec.ok(lk); el.remove(); chooserOpen = false; const h = $('nav-home'); if (h) { window.__axBypass = true; h.click(); window.__axBypass = false; }
    }
    paint();
  }
  function maybeChooser() {
    if (!configured() || session() || chooserOpen) return;
    const mp = $('main-page'); if (mp && getComputedStyle(mp).display !== 'none' && mp.offsetHeight > 0) chooser();
  }

  /* ---------- أداة: الموظفين والصلاحيات (للمدير فقط) ---------- */
  const S = { sel: '', adding: false, preset: '' };
  const UIh = () => window.actProUI;
  if (window.actProRegister) window.actProRegister('access', {
    title: 'الموظفين والصلاحيات', icon: '🛡️', grad: 'linear-gradient(135deg,#6d28d9,#c084fc)', accent: '#7c3aed', parent: 'المزيد',
    open() { S.sel = ''; S.adding = false; S.preset = ''; S.photo = ''; },
    render() {
      const u = UIh(); const d = load(); const hero = (t, s) => u.hero(t, s, 'linear-gradient(135deg,#4c1d95,#7c3aed 55%,#c084fc)', [['الموظفين', d.staff.length], ['طلبات صلاحيات', d.requests.length], ['نشطين', d.staff.filter(x => x.active !== false).length]]);
      if (!d.mgr) return hero('🛡️ الموظفين والصلاحيات', 'أول خطوة: اعمل كلمة سر للمدير') + u.card(u.head('👑', 'linear-gradient(135deg,#d97706,#fbbf24)', 'كلمة سر المدير', 'بتحمي الأرباح والإعدادات وإدارة الموظفين — المحاسب لو موجود بيستخدمها') + u.f('كلمة السر (4 حروف/أرقام على الأقل)', u.inp('ax-m1', '••••••', '', 'password')) + u.f('تأكيد كلمة السر', u.inp('ax-m2', '••••••', '', 'password')) + u.btn('💾 حفظ كلمة سر المدير', 'data-ax-setmgr'));
      if (S.adding || S.sel) {
        const st = S.sel ? d.staff.find(x => x.id === S.sel) : null;
        const perms = st ? st.perms || {} : {};
        return hero(st ? '👤 ' + esc(st.name) : '➕ موظف جديد', 'حدد الصلاحيات — اللي مش مفعّل بيتقفل 🔒') + u.btn('← كل الموظفين', 'data-ax-back', 'ghost') +
          u.card(photoBox(S.photo || (st && st.photo), st ? st.name : '') + (st ? '' : u.f('اسم الموظف', u.inp('ax-name', 'مثال: أحمد حسن', ''))) + u.f(st ? 'كلمة سر جديدة (اتركها فاضية لو مش هتغيّر)' : 'كلمة سر الموظف', u.inp('ax-pass', '••••••', '', 'password')) +
            '<div class="ax-presets">' + PRESETS.map(p => '<button type="button" class="ax-chip" data-ax-preset="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>') +
          u.card('<div class="ax-perms">' + PERMS.map(p => '<label class="ax-perm"><span>' + p[1] + ' ' + esc(p[2]) + '</span><input type="checkbox" data-ax-perm="' + p[0] + '"' + (perms[p[0]] ? ' checked' : '') + '><i class="ax-tg"></i></label>').join('') + '<div class="ax-perm off"><span>⚙️ الإعدادات • 👤 حسابي • 🛡️ هذه الصفحة</span><em>🔒 للمدير فقط</em></div></div>') +
          '<div class="am-two">' + u.btn('💾 حفظ', 'data-ax-save') + (st ? u.btn(st.active === false ? '▶ تفعيل الحساب' : '⏸ إيقاف الحساب', 'data-ax-toggle', 'ghost') : '') + '</div>' + (st ? u.btn('🗑 حذف الموظف', 'data-ax-del', 'ghost') : '');
      }
      return hero('🛡️ الموظفين والصلاحيات', 'لكل موظف كلمة سر وصلاحيات — والمحل كله بحساب واحد') + u.card('<b>صورتك واسمك</b>' + photoBox(d.mgr.photo, d.mgr.name || 'المدير') + u.f('اسم المدير', u.inp('ax-mname', 'اكتب اسمك', esc(d.mgr.name || ''))) + u.btn('💾 حفظ الاسم', 'data-ax-mname')) + u.btn('➕ إضافة موظف', 'data-ax-add') +
        (d.requests.length ? u.card(u.head('📩', 'linear-gradient(135deg,#d97706,#fbbf24)', 'طلبات الصلاحيات', d.requests.length + ' طلب') + d.requests.slice(0, 5).map(r => '<div class="am-mini">• <b>' + esc(r.name) + '</b> طلب «' + esc(r.label) + '»</div>').join('') + u.btn('مسح الطلبات', 'data-ax-clrreq', 'ghost')) : '') +
        (d.staff.length ? d.staff.map(s => u.card('<div class="pp-ch2">' + avatar(s.photo, s.name, 'small') + '<b>' + esc(s.name) + '</b>' + u.pill(s.active === false ? 'موقوف' : 'نشط', s.active === false ? 'warn' : 'ok') + '</div><div class="am-mini">' + Object.keys(s.perms || {}).filter(k => s.perms[k]).map(k => (PERMS.find(p => p[0] === k) || [0, '', k])[1]).join(' ') + ' — ' + Object.keys(s.perms || {}).filter(k => s.perms[k]).length + ' صلاحية</div>' + u.btn('✏️ تعديل الصلاحيات', 'data-ax-open="' + esc(s.id) + '"'))).join('') : u.empty('لسه مفيش موظفين. اضغط «إضافة موظف».')) +
        u.card(u.head('👑', 'linear-gradient(135deg,#d97706,#fbbf24)', 'كلمة سر المدير', 'تغييرها بيحتاج الكلمة الحالية') + u.f('الكلمة الحالية', u.inp('ax-old', '••••••', '', 'password')) + u.f('الكلمة الجديدة', u.inp('ax-new', '••••••', '', 'password')) + u.btn('🔑 تغيير كلمة سر المدير', 'data-ax-chgmgr', 'ghost'));
    },
    async click(t) {
      if (t.closest('[data-ax-cam],[data-ax-file]')) {
        const inForm = S.adding || S.sel, id = S.sel;
        const keep = () => ['ax-name', 'ax-pass'].map(i => [i, ($(i) || {}).value || '']);
        const perms = () => [...document.querySelectorAll('[data-ax-perm]')].map(c => [c.dataset.axPerm, c.checked]);
        (t.closest('[data-ax-cam]') ? camera : pickFile)(img => {
          const k = keep(), pm = perms(), d = load();
          if (!inForm) d.mgr.photo = img; else if (id) { const st = d.staff.find(x => x.id === id); if (st) st.photo = img; } else S.photo = img;
          if (!inForm || id) { save(d); }
          /* تحديث الصورة بس من غير ما نمسح اللي اتكتب */
          const av = document.querySelector('.ax-photo .ax-av'); if (av) av.outerHTML = avatar(img, '', 'big');
        });
        return;
      }
      if (t.closest('[data-ax-mname]')) { const d = load(); d.mgr.name = (($('ax-mname') || {}).value || '').trim(); save(d); alert('تم الحفظ ✅'); window.actProRerender(false); return; }
      const re = f => window.actProRerender(f === undefined ? false : f); const v = id => (($(id) || {}).value || ''); const g = a => { const e = t.closest('[' + a + ']'); return e ? e.getAttribute(a) : null; };
      let x;
      if (t.closest('[data-ax-setmgr]')) { const a = v('ax-m1'), b = v('ax-m2'); if (a.length < 4) { alert('كلمة السر 4 حروف/أرقام على الأقل.'); return; } if (a !== b) { alert('كلمتا السر غير متطابقتين.'); return; } const d = load(), salt = newSalt(); d.mgr = Object.assign({}, d.mgr, { salt, hash: await hash(a, salt) }); save(d); setSession({ type: 'mgr' }); alert('تم حفظ كلمة سر المدير ✅'); re(); return; }
      if (t.closest('[data-ax-chgmgr]')) { const d = load(); if (window.actSec.msg('who:mgr')) { alert(window.actSec.msg('who:mgr')); return; } if (!d.mgr || await hash(v('ax-old'), d.mgr.salt) !== d.mgr.hash) { window.actSec.fail('who:mgr'); alert(window.actSec.msg('who:mgr') || 'كلمة السر الحالية غير صحيحة.'); return; } window.actSec.ok('who:mgr'); if (v('ax-new').length < 4) { alert('الكلمة الجديدة 4 حروف على الأقل.'); return; } const salt = newSalt(); d.mgr = Object.assign({}, d.mgr, { salt, hash: await hash(v('ax-new'), salt) }); save(d); alert('تم تغيير كلمة سر المدير ✅'); re(); return; }
      if (t.closest('[data-ax-add]') && !(S.photo = '')) { S.adding = true; S.sel = ''; re(); return; }
      if (t.closest('[data-ax-back]')) { S.adding = false; S.sel = ''; re(); return; }
      if ((x = g('data-ax-open'))) { S.sel = x; S.adding = false; re(); return; }
      if ((x = g('data-ax-preset'))) { S.preset = x; const p = PRESETS.find(q => q[0] === x); document.querySelectorAll('[data-ax-perm]').forEach(c => { c.checked = p[2].indexOf(c.dataset.axPerm) >= 0; }); return; }
      if (t.closest('[data-ax-clrreq]')) { const d = load(); d.requests = []; save(d); re(); return; }
      if (t.closest('[data-ax-save]')) {
        const d = load(); const perms = {}; document.querySelectorAll('[data-ax-perm]').forEach(c => { if (c.checked) perms[c.dataset.axPerm] = true; }); const pass = v('ax-pass');
        let st = S.sel ? d.staff.find(z => z.id === S.sel) : null;
        if (!st) { const name = v('ax-name').trim(); if (!name) { alert('اكتب اسم الموظف.'); return; } if (pass.length < 4) { alert('كلمة سر الموظف 4 حروف/أرقام على الأقل.'); return; } st = { id: rid('st'), name, role: S.preset || 'custom', active: true, created: today() }; d.staff.push(st); }
        else if (pass && pass.length < 4) { alert('كلمة السر 4 حروف/أرقام على الأقل.'); return; }
        if (pass) { st.salt = newSalt(); st.hash = await hash(pass, st.salt); }
        if (S.preset) st.role = S.preset; st.perms = perms; if (S.photo) st.photo = S.photo; S.photo = ''; save(d); try { window.actLogEvent && window.actLogEvent('access-save', '🛡️ تحديث صلاحيات — ' + st.name, Object.keys(perms).length + ' صلاحية'); } catch (_) {}
        S.adding = false; S.sel = ''; alert('تم حفظ الموظف ✅'); re(); return;
      }
      if (t.closest('[data-ax-toggle]')) { const d = load(); const st = d.staff.find(z => z.id === S.sel); if (st) { st.active = st.active === false; save(d); } S.sel = ''; re(); return; }
      if (t.closest('[data-ax-del]')) { if (!confirm('حذف الموظف نهائيًا؟')) return; const d = load(); d.staff = d.staff.filter(z => z.id !== S.sel); save(d); S.sel = ''; re(); }
    }
  });

  /* ---------- تشغيل ---------- */
  let n = 0; const iv = setInterval(() => { wrapOpen(); apply(); maybeChooser(); if (++n > 4000) clearInterval(iv); }, 700);
  ['act-user-data-ready'].forEach(ev => window.addEventListener(ev, () => setTimeout(() => { apply(); maybeChooser(); }, 150)));
  document.addEventListener('click', () => setTimeout(apply, 120), true);
})();
