/* ACT STAFF PRO — عمال اليومية + سجل اليوم الشامل
   يعتمد على act-repair-pro.js (window.ARP) */
(function () {
  'use strict';
  const A = window.ARP; if (!A) return;
  const { K, rd, wr, esc, num, fmt, pad, ymd, fmtDate, fmtTime, COLORS } = A.util;
  const api = () => window.actRepairApi || null;
  const $all = (r, s) => Array.from(r.querySelectorAll(s));

  /* ---------- storage ---------- */
  const workers = () => rd(K('dailyWorkers'), []).filter(w => !w.deleted);
  const allWorkers = () => rd(K('dailyWorkers'), []);
  const saveWorkers = l => wr(K('dailyWorkers'), l);
  const attendance = () => rd(K('staffAttendance'), []);
  const advances = () => rd(K('staffAdvances'), []);
  const ledger = () => rd(K('staffLedger'), []);
  const settlements = () => rd(K('staffSettlements'), []);
  const ROLE_OPS = {
    cashier: ['عملية بيع', 'فاتورة', 'تحصيل قسط'], cleaner: ['تنضيف المحل', 'تنضيف جهاز', 'توصيل طلب'],
    repair: ['صيانة جهاز', 'تغيير شاشة', 'تغيير بطارية', 'سوفت وير'], stock: ['جرد', 'ترتيب مخزن', 'استلام بضاعة'], other: ['عملية']
  };
  async function sha(s) {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('act:' + s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }
    catch (_) { return 'x' + btoa(unescape(encodeURIComponent(s))); }
  }
  const dayEv = (e) => A.logEvent(e);

  /* ---------- absences ---------- */
  function materializeAbsences() {
    const ws = workers(); if (!ws.length) return;
    const att = attendance(); const today = ymd(); let changed = false;
    ws.forEach(w => {
      const start = new Date((w.createdAt || ymd()) + 'T00:00:00'); const cap = new Date(Date.now() - 60 * 864e5);
      for (let d = new Date(Math.max(start.getTime(), cap.getTime())); ymd(d) < today; d = new Date(d.getTime() + 864e5)) {
        const ds = ymd(d); if (att.some(a => a.staffId === w.id && a.date === ds)) continue;
        att.push({ id: 'at_' + Date.now() + Math.random().toString(36).slice(2, 5), staffId: w.id, date: ds, absent: true, auto: true });
        dayEv({ kind: 'staff', icon: '🔴', title: 'غياب: ' + w.name, sub: 'اتسجّل غياب تلقائي — لا يحتسب يومية', date: ds, ts: new Date(ds + 'T23:00:00').getTime(), actor: w.name, ref: { type: 'staff', id: w.id } });
        changed = true;
      }
    });
    if (changed) wr(K('staffAttendance'), att);
  }

  /* ---------- summary ---------- */
  function summary(w) {
    const att = attendance().filter(a => a.staffId === w.id && !a.sid);
    const present = att.filter(a => !a.absent && a.in), absent = att.filter(a => a.absent);
    const led = ledger().filter(l => l.staffId === w.id && !l.sid);
    const adv = advances().filter(a => a.staffId === w.id && !a.sid);
    const wage = present.length * num(w.wage);
    const ops = led.reduce((s, l) => s + num(l.amount), 0);
    const advSum = adv.reduce((s, a) => s + num(a.amount), 0);
    return { present, absent, led, adv, wage, ops, advSum, net: wage + ops - advSum };
  }

  /* ---------- list screen ---------- */
  function openWorkers() {
    materializeAbsences();
    const o = A.overlay('عمال اليومية', ''); renderWorkers(o);
  }
  function renderWorkers(o) {
    const ws = workers(); const today = ymd(); const att = attendance();
    o.querySelector('.rp-body').innerHTML =
      '<div class="rp-hero"><div class="ic">🧑‍💼</div><div><small>DAILY WORKERS</small><b>عمال اليومية</b><span>اليومية والحضور والسلف وحساب كل عامل</span></div></div>' +
      '<button type="button" class="rp-btn" id="rp-w-add">➕ إضافة عامل</button><div style="height:12px"></div>' +
      (ws.length ? ws.map((w, i) => {
        const t = att.find(a => a.staffId === w.id && a.date === today); const s = summary(w);
        const pill = t && t.in && !t.out ? '<span class="rp-pill rp-p-g">● حاضر</span>' : t && t.out ? '<span class="rp-pill rp-p-b">انصرف</span>' : '<span class="rp-pill rp-p-a">لسه ماحضرش</span>';
        return '<div class="rp-li" data-w="' + esc(w.id) + '"><div class="rp-av" style="background:' + COLORS[i % COLORS.length] + '">' + esc((w.name || '؟')[0]) + '</div><div class="m"><b>' + esc(w.name) + ' ' + (w.passHash ? '🔒' : '') + '</b><span>' + esc(A.ROLES[w.role] || '') + ' · يومية ' + fmt(w.wage) + ' ج · المستحق ' + fmt(s.net) + ' ج</span></div>' + pill + '</div>';
      }).join('') : '<div class="rp-empty">مفيش عمال لسه. اضغط «إضافة عامل».</div>');
    o.querySelector('#rp-w-add').addEventListener('click', () => workerForm(o));
    $all(o, '[data-w]').forEach(c => c.addEventListener('click', () => gate(c.dataset.w, () => openWorker(c.dataset.w, o))));
  }
  function workerForm(o) {
    const st = { role: 'repair' };
    const m = A.modal('➕ إضافة عامل', '<label class="rp-lbl">الاسم</label><input class="rp-in" id="wf-name" placeholder="اسم العامل">' +
      '<label class="rp-lbl">بيشتغل إيه؟</label><div class="rp-chips" id="wf-role">' + Object.keys(A.ROLES).map(r => '<div class="rp-chip ' + (r === 'repair' ? 'on' : '') + '" data-r="' + r + '">' + A.ROLES[r] + '</div>').join('') + '</div>' +
      '<div class="rp-row"><div><label class="rp-lbl">اليومية (ج)</label><input class="rp-in" id="wf-wage" type="number" inputmode="decimal" placeholder="200"></div><div><label class="rp-lbl">رقم الموبايل</label><input class="rp-in" id="wf-phone" type="tel" placeholder="01xxxxxxxxx"></div></div>' +
      '<div class="rp-row"><div><label class="rp-lbl">عمولته عن كل عملية بيع (ج)</label><input class="rp-in" id="wf-sfee" type="number" inputmode="decimal" placeholder="0"></div><div><label class="rp-lbl">نسبته من ربح البيع (%)</label><input class="rp-in" id="wf-spct" type="number" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="rp-row"><div><label class="rp-lbl">رقم سري للحضور والانصراف</label><input class="rp-in" id="wf-pin" type="password" inputmode="numeric" placeholder="4 أرقام"></div><div><label class="rp-lbl">كلمة سر لبياناته</label><input class="rp-in" id="wf-pass" type="password" placeholder="اختياري"></div></div>' +
      '<div class="rp-note">الرقم السري بيتطلب عند تسجيل حضوره/انصرافه، وكلمة السر بتتطلب لفتح بياناته.</div><div style="margin-top:12px"><button class="rp-btn g" id="wf-ok" type="button">حفظ العامل</button></div>');
    m.querySelector('#wf-role').addEventListener('click', e => { const c = e.target.closest('.rp-chip'); if (!c) return; st.role = c.dataset.r; $all(m, '#wf-role .rp-chip').forEach(x => x.classList.toggle('on', x === c)); });
    m.querySelector('#wf-ok').addEventListener('click', async () => {
      const name = m.querySelector('#wf-name').value.trim(); if (!name) { alert('اكتب اسم العامل'); return; }
      const w = { id: 'wk_' + Date.now(), name, role: st.role, wage: num(m.querySelector('#wf-wage').value), phone: m.querySelector('#wf-phone').value.trim(), salesFee: num(m.querySelector('#wf-sfee').value), salesPct: num(m.querySelector('#wf-spct').value), pin: m.querySelector('#wf-pin').value.trim(), createdAt: ymd() };
      const pass = m.querySelector('#wf-pass').value; if (pass) w.passHash = await sha(pass);
      const l = allWorkers(); l.push(w); saveWorkers(l);
      dayEv({ kind: 'staff', icon: '🧑‍💼', title: 'إضافة عامل يومية: ' + name, sub: A.ROLES[st.role] + ' · يومية ' + fmt(w.wage) + ' ج', ref: { type: 'staff', id: w.id } });
      m.remove(); renderWorkers(o);
    });
  }
  function gate(id, ok) {
    const w = allWorkers().find(x => x.id === id); if (!w) return;
    if (!w.passHash) { ok(); return; }
    const m = A.modal('🔒 كلمة سر ' + esc(w.name), '<input class="rp-in" id="gt-pass" type="password" placeholder="اكتب كلمة السر" autofocus><div style="margin-top:12px"><button class="rp-btn" id="gt-ok" type="button">فتح</button></div><div class="rp-note" id="gt-err" style="color:#f43f5e"></div>');
    const go = async () => { if ((await sha(m.querySelector('#gt-pass').value)) === w.passHash) { m.remove(); ok(); } else m.querySelector('#gt-err').textContent = 'كلمة السر غلط'; };
    m.querySelector('#gt-ok').addEventListener('click', go); m.querySelector('#gt-pass').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  }

  /* ---------- worker detail ---------- */
  function openWorker(id, parent) {
    const o = A.overlay('حساب عامل', ''); renderWorker(o, id, parent);
  }
  function renderWorker(o, id, parent) {
    const w = allWorkers().find(x => x.id === id); if (!w) { A.closeOverlay(o); return; }
    const today = ymd(); const t = attendance().find(a => a.staffId === id && a.date === today); const s = summary(w);
    const att = attendance().filter(a => a.staffId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    const led = ledger().filter(l => l.staffId === id).sort((a, b) => b.ts - a.ts).slice(0, 25);
    const sets = settlements().filter(x => x.staffId === id).sort((a, b) => b.ts - a.ts).slice(0, 5);
    const row = (a, b, c) => '<div class="rp-sum"><span>' + a + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + b + '</b></div>';
    o.querySelector('.rp-body').innerHTML =
      '<div class="rp-hero"><div class="rp-av" style="background:' + COLORS[0] + ';width:54px;height:54px;font-size:22px">' + esc((w.name || '؟')[0]) + '</div><div><b>' + esc(w.name) + '</b><span>' + esc(A.ROLES[w.role] || '') + ' · يومية ' + fmt(w.wage) + ' ج</span></div></div>' +
      '<div class="rp-card"><h3><i>📆</i>النهارده · ' + esc(fmtDate(today)) + '</h3>' +
      '<div class="rp-sum"><span>الحالة</span><b>' + (t && t.in ? (t.out ? 'انصرف ' + esc(fmtTime(t.out)) : '🟢 حاضر من ' + esc(fmtTime(t.in))) : '⚪ لسه ماسجلش حضور') + '</b></div>' +
      '<div class="rp-row" style="margin-top:8px">' + (!t || !t.in ? '<button class="rp-btn g s" id="wd-in" type="button">✅ تسجيل حضور</button>' : (!t.out ? '<button class="rp-btn r s" id="wd-out" type="button">🚪 تسجيل انصراف</button>' : '<button class="rp-btn n s" disabled>تم اليوم</button>')) +
      '<button class="rp-btn s" id="wd-op" type="button">➕ تسجيل عملية</button></div>' +
      '<div class="rp-row" style="margin-top:8px"><button class="rp-btn n s" id="wd-adv" type="button">💸 سلفة</button><button class="rp-btn n s" id="wd-pass" type="button">🔑 كلمة السر / الرقم السري</button></div></div>' +
      '<div class="rp-card"><h3><i>🧾</i>حساب الفترة الحالية<em>من آخر تسوية</em></h3>' +
      row('📅 أيام الحضور (' + s.present.length + ')', fmt(s.wage) + ' ج') + row('🧰 العمليات والأجهزة (' + s.led.length + ')', '+ ' + fmt(s.ops) + ' ج') + row('💸 السلف (' + s.adv.length + ')', '- ' + fmt(s.advSum) + ' ج', '#f43f5e') +
      (s.absent.length ? row('🔴 أيام الغياب', s.absent.length + ' يوم (بدون يومية)', '#f43f5e') : '') +
      '<div class="rp-tot"><span>المستحق</span><b>' + fmt(s.net) + ' ج</b></div>' +
      '<div style="margin-top:10px"><button class="rp-btn g" id="wd-settle" type="button">✓ تسوية الحساب</button></div></div>' +
      '<div class="rp-card"><h3><i>🗂️</i>العمليات اللي عملها<em>آخر 25</em></h3>' + (led.length ? led.map(l => '<div class="rp-sum"><span>' + esc(l.label) + '<br><small style="color:var(--text-muted)">' + esc(fmtDate(l.date)) + ' · ' + esc(fmtTime(l.ts)) + (l.sid ? ' · اتسوّت' : '') + '</small></span><b>' + (num(l.amount) ? fmt(l.amount) + ' ج' : '—') + '</b></div>').join('') : '<div class="rp-empty">مفيش عمليات.</div>') + '</div>' +
      '<div class="rp-card"><h3><i>📋</i>سجل الأيام<em>حضور / غياب</em></h3>' + (att.length ? att.map(a => '<div class="rp-sum"><span>' + esc(fmtDate(a.date)) + '</span>' + (a.absent ? '<span class="rp-pill rp-p-r">غياب</span>' : '<span class="rp-pill rp-p-g">حاضر ' + esc(fmtTime(a.in)) + (a.out ? ' → ' + esc(fmtTime(a.out)) : '') + '</span>') + '</div>').join('') : '<div class="rp-empty">مفيش سجل.</div>') + '</div>' +
      (sets.length ? '<div class="rp-card"><h3><i>✅</i>آخر التسويات</h3>' + sets.map(x => '<div class="rp-sum"><span>' + esc(fmtDate(x.date)) + '</span><b>' + fmt(x.net) + ' ج</b></div>').join('') + '</div>' : '') +
      '<button type="button" class="rp-btn r s" id="wd-del">🗑 حذف العامل</button>';
    const again = () => renderWorker(o, id, parent);
    const pinOk = (cb) => { if (!w.pin) { cb(); return; } const m = A.modal('🔢 الرقم السري', '<input class="rp-in" id="pn" type="password" inputmode="numeric" placeholder="الرقم السري للحضور"><div style="margin-top:12px"><button class="rp-btn" id="pn-ok" type="button">تأكيد</button></div><div class="rp-note" id="pn-err" style="color:#f43f5e"></div>'); m.querySelector('#pn-ok').addEventListener('click', () => { if (m.querySelector('#pn').value.trim() === w.pin) { m.remove(); cb(); } else m.querySelector('#pn-err').textContent = 'الرقم السري غلط'; }); };
    const q = s => o.querySelector(s);
    q('#wd-in') && q('#wd-in').addEventListener('click', () => pinOk(() => {
      const l = attendance().filter(a => !(a.staffId === id && a.date === today)); l.push({ id: 'at_' + Date.now(), staffId: id, date: today, in: Date.now() }); wr(K('staffAttendance'), l);
      dayEv({ kind: 'staff', icon: '🟢', title: 'حضور: ' + w.name, sub: A.ROLES[w.role] || '', actor: w.name, ref: { type: 'staff', id } }); again();
    }));
    q('#wd-out') && q('#wd-out').addEventListener('click', () => pinOk(() => {
      const l = attendance(); const r = l.find(a => a.staffId === id && a.date === today); if (r) { r.out = Date.now(); wr(K('staffAttendance'), l); }
      dayEv({ kind: 'staff', icon: '🚪', title: 'انصراف: ' + w.name, actor: w.name, ref: { type: 'staff', id } }); again();
    }));
    q('#wd-op').addEventListener('click', () => opForm(w, again));
    q('#wd-adv').addEventListener('click', () => advForm(w, again));
    q('#wd-pass').addEventListener('click', () => credForm(w, again));
    q('#wd-settle').addEventListener('click', () => settle(w, again));
    q('#wd-del').addEventListener('click', () => { if (confirm('حذف العامل ' + w.name + '؟ السجلات القديمة هتفضل محفوظة.')) { const l = allWorkers(); const x = l.find(y => y.id === id); x.deleted = true; saveWorkers(l); A.closeOverlay(o); if (parent) renderWorkers(parent); } });
  }
  function opForm(w, done) {
    const st = { label: '' }; const presets = ROLE_OPS[w.role] || ROLE_OPS.other;
    const m = A.modal('➕ تسجيل عملية — ' + esc(w.name), '<div class="rp-chips" id="op-chips">' + presets.map(p => '<div class="rp-chip" data-l="' + esc(p) + '">' + esc(p) + '</div>').join('') + '</div>' +
      '<label class="rp-lbl">وصف العملية</label><input class="rp-in" id="op-label" placeholder="اكتب أو اختار من فوق"><label class="rp-lbl">المبلغ المستحق له عنها (ج)</label><input class="rp-in" id="op-amt" type="number" inputmode="decimal" placeholder="0"><div style="margin-top:12px"><button class="rp-btn g" id="op-ok" type="button">حفظ في حسابه</button></div>');
    m.querySelector('#op-chips').addEventListener('click', e => { const c = e.target.closest('.rp-chip'); if (!c) return; m.querySelector('#op-label').value = c.dataset.l; $all(m, '#op-chips .rp-chip').forEach(x => x.classList.toggle('on', x === c)); });
    m.querySelector('#op-ok').addEventListener('click', () => {
      const label = m.querySelector('#op-label').value.trim(); if (!label) { alert('اكتب وصف العملية'); return; } const amt = num(m.querySelector('#op-amt').value);
      A.addLedger({ staffId: w.id, staffName: w.name, kind: 'op', label, amount: amt });
      dayEv({ kind: 'staff', icon: '🧰', title: w.name + ': ' + label, sub: amt ? 'اتضاف لحسابه ' + fmt(amt) + ' ج' : '', amount: amt, actor: w.name, ref: { type: 'staff', id: w.id } }); m.remove(); done();
    });
  }
  function advForm(w, done) {
    const m = A.modal('💸 سلفة — ' + esc(w.name), '<label class="rp-lbl">المبلغ (ج)</label><input class="rp-in" id="ad-amt" type="number" inputmode="decimal"><label class="rp-lbl">ملاحظة</label><input class="rp-in" id="ad-note" placeholder="اختياري"><div style="margin-top:12px"><button class="rp-btn" id="ad-ok" type="button">تسجيل السلفة</button></div>');
    m.querySelector('#ad-ok').addEventListener('click', () => {
      const amt = num(m.querySelector('#ad-amt').value); if (amt <= 0) { alert('اكتب مبلغ صحيح'); return; }
      const l = advances(); l.push({ id: 'adv_' + Date.now(), staffId: w.id, date: ymd(), ts: Date.now(), amount: amt, note: m.querySelector('#ad-note').value.trim() }); wr(K('staffAdvances'), l);
      dayEv({ kind: 'staff', icon: '💸', title: 'سلفة ' + w.name, sub: fmt(amt) + ' ج' + (m.querySelector('#ad-note').value ? ' · ' + m.querySelector('#ad-note').value : ''), amount: -amt, actor: w.name, ref: { type: 'staff', id: w.id } }); m.remove(); done();
    });
  }
  function credForm(w, done) {
    const m = A.modal('🔑 بيانات الدخول — ' + esc(w.name), '<label class="rp-lbl">رقم سري جديد للحضور (سيبه فاضي لو مش عايز تغيّره)</label><input class="rp-in" id="cr-pin" type="password" inputmode="numeric" placeholder="' + (w.pin ? '••••' : 'مفيش') + '"><label class="rp-lbl">كلمة سر جديدة لبياناته</label><input class="rp-in" id="cr-pass" type="password" placeholder="' + (w.passHash ? '••••' : 'مفيش') + '">' +
      '<div style="margin-top:12px;display:grid;gap:8px"><button class="rp-btn g" id="cr-ok" type="button">حفظ</button>' + (w.passHash ? '<button class="rp-btn n" id="cr-clear" type="button">إلغاء كلمة السر</button>' : '') + '</div>');
    m.querySelector('#cr-ok').addEventListener('click', async () => {
      const l = allWorkers(); const x = l.find(y => y.id === w.id); const pin = m.querySelector('#cr-pin').value.trim(), pass = m.querySelector('#cr-pass').value;
      if (pin) x.pin = pin; if (pass) x.passHash = await sha(pass); saveWorkers(l); m.remove(); done();
    });
    const c = m.querySelector('#cr-clear'); c && c.addEventListener('click', () => { const l = allWorkers(); delete l.find(y => y.id === w.id).passHash; saveWorkers(l); m.remove(); done(); });
  }
  function settle(w, done) {
    const s = summary(w);
    if (!s.present.length && !s.led.length && !s.adv.length) { alert('مفيش حاجة تتسوّى.'); return; }
    if (!confirm('تسوية حساب ' + w.name + '\nالمستحق: ' + fmt(s.net) + ' ج\nتأكيد؟')) return;
    const sid = 'st_' + Date.now();
    const att = attendance(); att.forEach(a => { if (a.staffId === w.id && !a.sid) a.sid = sid; }); wr(K('staffAttendance'), att);
    const led = ledger(); led.forEach(l => { if (l.staffId === w.id && !l.sid) l.sid = sid; }); wr(K('staffLedger'), led);
    const adv = advances(); adv.forEach(a => { if (a.staffId === w.id && !a.sid) a.sid = sid; }); wr(K('staffAdvances'), adv);
    const sl = settlements(); sl.push({ id: sid, staffId: w.id, date: ymd(), ts: Date.now(), days: s.present.length, wage: s.wage, ops: s.ops, advances: s.advSum, net: s.net }); wr(K('staffSettlements'), sl);
    dayEv({ kind: 'staff', icon: '✅', title: 'تسوية حساب ' + w.name, sub: 'اتدفع ' + fmt(s.net) + ' ج', amount: -s.net, actor: w.name, ref: { type: 'staff', id: w.id } }); done();
  }

  /* ---------- day log ---------- */
  const dOf = v => { const s = String(v || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
  const tsOf = (v, date) => { const t = Date.parse(v || ''); return isFinite(t) ? t : (date ? new Date(date + 'T12:00:00').getTime() : 0); };
  function collect(date) {
    const ev = []; const owners = rd(K('saleOwner'), {});
    let sales = []; try { sales = window.actPhoneManagerSales.getAll() || []; } catch (_) { sales = rd(K('sales'), []); }
    sales.forEach(x => {
      const d = dOf(x.date) || dOf(x.createdAt); if (d !== date) return;
      const items = Array.isArray(x.items) ? x.items.map(i => i.name).filter(Boolean).join('، ') : '';
      const total = num(x.total || x.totalPrice || x.finalPrice || x.price); let profit = 0; try { profit = window.actProUtil.saleProfit(x).profit; } catch (_) { profit = num(x.profit); }
      ev.push({ ts: tsOf(x.createdAt, date), icon: '🛒', kind: 'sale', title: 'فاتورة #' + (x.invoiceNumber || x.id || '') + ' — ' + (x.productName || items || 'بيع'), sub: (x.customerName || 'عميل') + ' · ' + fmt(total) + ' ج' + (profit ? ' · ربح ' + fmt(profit) : '') + (owners[x.id] ? ' · الكاشير ' + owners[x.id] : '') + (num(x.due) > 0 ? ' · متبقي ' + fmt(x.due) : ''), amount: total, profit: profit, raw: x, c: '#fbbf24' });
    });
    const devs = (api() && api().devices()) || [];
    devs.forEach(d => {
      if (d.section === 'maintenance') { if (!(d.repair && d.repair.invoiceNo) && dOf(d.createdAt) === date) ev.push({ ts: tsOf(d.createdAt, date), icon: '🔧', kind: 'repair', title: 'استلام جهاز صيانة: ' + d.phoneName, sub: 'العميل ' + (d.customerName || ''), raw: d, c: '#38bdf8' }); }
      else if (dOf(d.createdAt) === date) ev.push({ ts: tsOf(d.createdAt, date), icon: '📱', kind: 'device', title: 'جهاز اتضاف: ' + (d.phoneName || d.name || ''), sub: (d.status || '') + (d.price ? ' · ' + fmt(d.price) + ' ج' : ''), raw: d, c: '#a78bfa' });
    });
    const pushPur = (list, lbl) => (list || []).forEach(x => { const d = dOf(x.createdAt) || dOf(x.date); if (d !== date) return; const amt = num(x.total || x.totalPrice || x.price || x.purchasePrice || x.amount); ev.push({ ts: tsOf(x.createdAt, date), icon: '📥', kind: 'purchase', title: lbl + ': ' + (x.name || x.productName || x.phoneName || x.supplier || x.supplierName || ''), sub: fmt(amt) + ' ج', amount: -amt, raw: x, c: '#f43f5e' }); });
    try { pushPur(window.actIndependentPurchases.get(), 'مشتريات'); } catch (_) {}
    try { pushPur(window.actData.phonePurchases(), 'شراء جهاز'); } catch (_) {}
    rd(K('installments'), []).forEach(i => {
      if ((dOf(i.createdAt) || dOf(i.date)) === date) ev.push({ ts: tsOf(i.createdAt, date), icon: '💳', kind: 'inst', title: 'قسط جديد — ' + (i.customerName || i.customer || ''), sub: 'المتبقي ' + fmt(i.remaining != null ? i.remaining : i.remainingAmount), raw: i, c: '#a78bfa' });
      (Array.isArray(i.payments) ? i.payments : []).forEach(p => { if ((dOf(p.date) || dOf(p.createdAt)) === date) ev.push({ ts: tsOf(p.createdAt, date), icon: '💳', kind: 'inst', title: 'دفعة قسط — ' + (i.customerName || i.customer || ''), sub: fmt(p.amount) + ' ج', amount: num(p.amount), raw: p, c: '#a78bfa' }); });
    });
    try { (window.actAccessoryStore.readMovements() || []).forEach(m => { if (m.kind === 'sale') return; const d = dOf(m.createdAt) || dOf(m.date); if (d !== date) return; ev.push({ ts: tsOf(m.createdAt, date), icon: '🎧', kind: 'stock', title: 'حركة مخزن: ' + (m.name || '') + ' (' + ({ return: 'مرتجع', add: 'توريد', in: 'توريد', adjust: 'تعديل', out: 'صرف' }[m.kind] || m.kind || '') + ')', sub: 'الكمية ' + fmt(m.quantity), raw: m, c: '#f59e0b' }); }); } catch (_) {}
    rd(K('operations'), []).forEach(o => { if (!o || o.type === 'device-add') return; if ((dOf(o.createdAt)) !== date) return; ev.push({ ts: tsOf(o.createdAt, date), icon: o.icon || '📌', kind: 'op', title: o.title || 'عملية', sub: o.details || '', amount: o.amount, raw: o, c: '#94a3b8' }); });
    rd(K('day_closes'), []).forEach(c => { if ((dOf(c.date) || dOf(c.createdAt)) === date) ev.push({ ts: tsOf(c.createdAt, date), icon: '🔒', kind: 'op', title: 'إقفال اليوم', sub: '', raw: c, c: '#94a3b8' }); });
    rd(K('dayEvents'), []).forEach(e => { if (e.date !== date) return; ev.push({ ts: e.ts, icon: e.icon || '•', kind: e.kind, title: e.title, sub: e.sub, amount: e.amount, raw: e, ref: e.ref, actor: e.actor, c: e.kind === 'whatsapp' ? '#22c55e' : e.kind === 'staff' ? '#34d399' : e.kind === 'stock' ? '#f59e0b' : '#38bdf8' }); });
    return ev.sort((a, b) => a.ts - b.ts);
  }
  const KIND_LABEL = { op: '📌 عملية', sale: '🛒 بيع', repair: '🔧 صيانة', device: '📱 جهاز', purchase: '📥 شراء', inst: '💳 قسط', staff: '👤 موظف', stock: '📦 مخزن', whatsapp: '💬 واتساب' };
  const LABELS = { phoneName: 'الجهاز', customerName: 'العميل', customerPhone: 'موبايل العميل', serialNumber: 'السيريال', receiveDate: 'تاريخ الاستلام', receiveTime: 'وقت الاستلام', problem: 'العطل', changedParts: 'القطع المتغيرة', price: 'السعر', notes: 'ملاحظات', status: 'الحالة', invoiceNumber: 'رقم الفاتورة', total: 'الإجمالي', profit: 'الربح', date: 'التاريخ', createdAt: 'وقت التسجيل', productName: 'المنتج', paymentMethod: 'طريقة الدفع', paid: 'المدفوع', remaining: 'المتبقي', quantity: 'الكمية', title: 'العملية', sub: 'التفاصيل', actor: 'بواسطة', amount: 'المبلغ' };
  const SKIP = new Set(['id', 'photo', 'repair', 'number', 'items', 'ref', 'kind', 'icon', 'ts', 'category', 'section', 'deviceRecords', 'stockMovements', 'repairToken', 'repairTracking']);
  const kvHtml = (obj) => Object.keys(obj).filter(k => !SKIP.has(k) && obj[k] !== '' && obj[k] != null && typeof obj[k] !== 'object').map(k => { let v = obj[k]; if (/At$/.test(k) && Date.parse(v)) v = new Date(v).toLocaleString('ar-EG'); return '<div class="rp-kv"><span>' + esc(LABELS[k] || k) + '</span><span>' + esc(v) + '</span></div>'; }).join('');
  function openEvent(e) {
    let body = '';
    const d = (e.ref && e.ref.type === 'device' && (api().devices() || []).find(x => x.id === e.ref.id)) || (e.kind === 'repair' && e.raw && e.raw.phoneName ? e.raw : null);
    if (d) {
      const R = d.repair || {}; const ql = { ok: '✓ شغال', bad: '✗ عطلان', na: 'لم يُفحص' }; const CK = { charge: 'الشحن', sound: 'الصوت', camera: 'الكاميرا', finger: 'البصمة', touch: 'اللمس', network: 'الشبكة', mic: 'المايك', screen: 'الشاشة' };
      body += '<div class="rp-card"><h3><i>📱</i>' + esc(d.phoneName) + '</h3>' + kvHtml({ customerName: d.customerName, customerPhone: d.customerPhone, serialNumber: d.serialNumber, receiveDate: d.receiveDate, receiveTime: d.receiveTime, status: d.status, problem: d.problem, changedParts: d.changedParts, notes: d.notes }) + '</div>';
      if (R.invoiceNo) {
        body += '<div class="rp-card"><h3><i>🧾</i>تفاصيل الاستلام</h3>' +
          '<div class="rp-kv"><span>رقم الفاتورة</span><span>#' + esc(R.invoiceNo) + '</span></div><div class="rp-kv"><span>استلمه</span><span>' + esc(R.receivedBy && R.receivedBy.name) + '</span></div>' +
          (R.technician ? '<div class="rp-kv"><span>الفني</span><span>' + esc(R.technician.name) + '</span></div>' : '') +
          '<div class="rp-kv"><span>قفل الجهاز</span><span>' + esc(({ none: 'بدون', password: 'باسورد', pin: 'PIN', pattern: 'نمط', fingerprint: 'بصمة' })[R.lock && R.lock.type] || '') + (R.lock && R.lock.secret ? ' — ' + esc(R.lock.secret) : '') + '</span></div>' +
          '<div class="rp-kv"><span>جه معاه</span><span>' + esc((R.accessories || []).join('، ') || 'لا شيء') + '</span></div><div class="rp-kv"><span>حالته عند الاستلام</span><span>' + esc(R.condition || '') + (R.conditionNote ? ' — ' + esc(R.conditionNote) : '') + '</span></div>' +
          '<div class="rp-kv"><span>الفحص السريع</span><span>' + Object.keys(CK).map(k => CK[k] + ' ' + ql[(R.quick || {})[k] || 'na']).join(' · ') + '</span></div>' +
          '<div class="rp-kv"><span>العطل</span><span>' + esc(R.faultsText || '') + '</span></div>' +
          ((R.deducted || []).length ? '<div class="rp-kv"><span>اتخصم من المخزن</span><span>' + esc(R.deducted.map(x => x.name).join('، ')) + '</span></div>' : '') +
          '<div class="rp-kv"><span>حساب القطعة والخدمة</span><span>' + fmt(R.partsPrice) + ' ج</span></div><div class="rp-kv"><span>حساب الفني</span><span>' + fmt(R.techFee) + ' ج</span></div><div class="rp-kv"><span>الإجمالي</span><span><b>' + fmt(R.total) + ' ج</b></span></div><div class="rp-kv"><span>ربح المحل</span><span>' + fmt(R.profit) + ' ج</span></div></div>' +
          '<div class="rp-card"><h3><i>🕒</i>تاريخ الجهاز</h3>' + (R.history || []).map(h => '<div class="rp-kv"><span>' + esc(fmtDate(ymd(new Date(h.ts)))) + ' · ' + esc(fmtTime(h.ts)) + '</span><span>' + (h.type === 'received' ? 'استلام بواسطة ' + esc(h.by) : esc(h.fromName || '') + ' ← ' + esc(h.toName || '')) + '</span></div>').join('') + '</div>' +
          (R.receivedBy ? '<button type="button" class="rp-btn n" data-open-staff="' + esc(R.receivedBy.id) + '">👤 سجل الموظف ' + esc(R.receivedBy.name) + '</button>' : '');
      }
    } else if (e.kind === 'staff' && e.ref && e.ref.type === 'staff') {
      body += '<div class="rp-card">' + kvHtml(Object.assign({}, e.raw)) + '</div><button type="button" class="rp-btn n" data-open-worker="' + esc(e.ref.id) + '">👤 فتح حساب العامل</button>';
    } else if (e.raw) {
      body += '<div class="rp-card">' + kvHtml(e.raw) + '</div>';
      if (Array.isArray(e.raw.items) && e.raw.items.length) body += '<div class="rp-card"><h3><i>🛍️</i>الأصناف</h3>' + e.raw.items.map(i => '<div class="rp-kv"><span>' + esc(i.name) + ' × ' + esc(i.quantity || 1) + '</span><span>' + fmt((i.unitPrice || i.price || 0) * (i.quantity || 1)) + ' ج</span></div>').join('') + '</div>';
    }
    const m = A.modal(esc(e.title || 'تفاصيل'), '<div class="rp-note" style="margin:0 0 8px">🕒 ' + esc(fmtTime(e.ts)) + '</div>' + (body || '<div class="rp-empty">مفيش تفاصيل أكتر.</div>'));
    const so = m.querySelector('[data-open-staff]'); so && so.addEventListener('click', () => { m.remove(); A.openStaffRecord(so.dataset.openStaff); });
    const wo = m.querySelector('[data-open-worker]'); wo && wo.addEventListener('click', () => { m.remove(); gate(wo.dataset.openWorker, () => openWorker(wo.dataset.openWorker, null)); });
  }
  function renderDayLog(root, date, filter) {
    filter = filter || 'all'; root.dataset.date = date; root.dataset.filter = filter; const ev = collect(date);
    const shown = filter === 'all' ? ev : ev.filter(e => (filter === 'repair' ? (e.kind === 'repair' || e.kind === 'whatsapp') : e.kind === filter));
    const sales = ev.filter(e => e.kind === 'sale');
    const salesTotal = sales.reduce((a, e) => a + num(e.amount), 0), profit = sales.reduce((a, e) => a + num(e.profit), 0);
    let repairProfit = 0; try { (api().devices() || []).forEach(d => { if (d.repair && d.repair.deliveredAt && ymd(new Date(d.repair.deliveredAt)) === date) repairProfit += num(d.repair.profit); }); } catch (_) {}
    const tabs = [['all', 'الكل'], ['sale', 'مبيعات'], ['repair', 'صيانة'], ['inst', 'أقساط'], ['staff', 'موظفين'], ['purchase', 'مشتريات'], ['stock', 'مخزن']];
    root.innerHTML = '<div class="rp-hero"><div class="ic">🗓️</div><div><small>DAY LOG</small><b>سجل اليوم الكامل</b><span>ابحث بيوم وشوف كل اللي حصل — واضغط على أي عملية لتفاصيلها</span></div></div>' +
      '<div class="rp-row" style="margin-bottom:10px"><input type="date" class="rp-in" id="dl-date" value="' + date + '" style="flex:2"><button class="rp-btn n s" id="dl-today" type="button" style="flex:1">النهارده</button><button class="rp-btn n s" id="dl-yest" type="button" style="flex:1">أمس</button></div>' +
      '<div class="rp-note" style="margin:0 0 10px;font-weight:700">' + esc(fmtDate(date)) + '</div>' +
      '<div class="rp-stats"><div class="rp-stat" style="background:linear-gradient(135deg,#2563eb,#38bdf8)"><small>المبيعات</small><b>' + fmt(salesTotal) + '</b></div><div class="rp-stat" style="background:linear-gradient(135deg,#059669,#34d399)"><small>الربح</small><b>' + fmt(profit) + '</b></div><div class="rp-stat" style="background:linear-gradient(135deg,#7c3aed,#a78bfa)"><small>العمليات</small><b>' + ev.length + '</b></div></div>' +
      (repairProfit ? '<div class="rp-tile">🔧 ربح الصيانة (اتسلّم النهارده)<b>' + fmt(repairProfit) + ' ج</b></div>' : '') +
      '<div class="rp-tabs">' + tabs.map(t => '<div class="rp-chip ' + (t[0] === filter ? 'on' : '') + '" data-f="' + t[0] + '">' + t[1] + '</div>').join('') + '</div>' +
      (shown.length ? '<div class="rp-tl">' + shown.map((e, i) => '<div class="rp-ev" data-i="' + i + '" style="--c:' + (e.c || '#38bdf8') + '"><div class="h"><span>' + esc(fmtTime(e.ts)) + '</span><span class="rp-pill rp-p-b">' + esc(KIND_LABEL[e.kind] || '•') + '</span></div><b>' + esc(e.icon || '') + ' ' + esc(e.title) + '</b><span class="d">' + esc(e.sub || '') + ' ›</span></div>').join('') + '</div>' : '<div class="rp-empty">مفيش عمليات مسجلة في اليوم ده.</div>');
    const rerender = (d, f) => renderDayLog(root, d, f);
    root.querySelector('#dl-date').addEventListener('change', e => rerender(e.target.value || date, filter));
    root.querySelector('#dl-today').addEventListener('click', () => rerender(ymd(), filter));
    root.querySelector('#dl-yest').addEventListener('click', () => rerender(ymd(new Date(Date.now() - 864e5)), filter));
    $all(root, '[data-f]').forEach(c => c.addEventListener('click', () => rerender(date, c.dataset.f)));
    $all(root, '[data-i]').forEach(c => c.addEventListener('click', () => openEvent(shown[+c.dataset.i])));
  }
  A.renderDayLog = renderDayLog;

  /* ---------- تسجيل عمليات الكاشير تلقائيًا ---------- */
  function activeWorker(role) {
    const today = ymd(); const ws = workers().filter(w => w.role === role); if (!ws.length) return null;
    const cand = attendance().filter(a => a.date === today && a.in && !a.out && !a.absent && ws.some(w => w.id === a.staffId)).sort((a, b) => b.in - a.in)[0];
    return cand ? ws.find(w => w.id === cand.staffId) : null;
  }
  function attributeSales() {
    const API = window.actPhoneManagerSales; if (!API || !API.getAll) return;
    let all = []; try { all = API.getAll() || []; } catch (_) { return; }
    const key = K('attrSeenSales'); const raw = localStorage.getItem(key);
    if (raw == null) { wr(key, all.map(x => x.id)); return; }
    let seen; try { seen = new Set(JSON.parse(raw)); } catch (_) { seen = new Set(); }
    const fresh = all.filter(x => x && x.id && !seen.has(x.id)); if (!fresh.length) return;
    const w = activeWorker('cashier'); const owners = rd(K('saleOwner'), {});
    fresh.forEach(x => {
      seen.add(x.id); if (!w) return;
      let profit = 0; try { profit = window.actProUtil.saleProfit(x).profit; } catch (_) {}
      const fee = num(w.salesFee) + Math.round(Math.max(0, profit) * num(w.salesPct)) / 100;
      const total = num(x.total || x.totalPrice || x.price);
      A.addLedger({ staffId: w.id, staffName: w.name, kind: 'op', label: 'بيع فاتورة #' + (x.invoiceNumber || x.id) + ' (' + fmt(total) + ' ج)', amount: fee, saleId: x.id });
      owners[x.id] = w.name;
      dayEv({ kind: 'staff', icon: '🛒', title: w.name + ' (كاشير) باع فاتورة #' + (x.invoiceNumber || ''), sub: fmt(total) + ' ج' + (fee ? ' · اتضاف لحسابه ' + fmt(fee) + ' ج' : ''), amount: fee, actor: w.name, ref: { type: 'staff', id: w.id } });
    });
    wr(K('saleOwner'), owners); wr(key, Array.from(seen).slice(-4000));
  }

  /* ---------- injection ---------- */
  function ensureMoreCard() {
    if (document.getElementById('more-daily-workers')) return; const ref = document.getElementById('more-maintenance'); if (!ref || !ref.parentNode) return;
    const b = document.createElement('button'); b.id = 'more-daily-workers'; b.className = 'more-card'; b.type = 'button';
    b.innerHTML = '<span class="more-card-icon">🧑‍💼</span><strong>عمال اليومية</strong><small>حضور وسلف وحساب اليومية</small>';
    b.addEventListener('click', openWorkers); ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  function mountDayLog(host, id, where) {
    if (!host || document.getElementById(id)) return;
    const root = document.createElement('div'); root.id = id; root.className = 'rp-daylog'; root.style.cssText = 'margin:14px 0 18px';
    if (where === 'after-date') { const ref = host.querySelector('.dashboard-current-date'); if (ref && ref.parentNode === host) ref.insertAdjacentElement('afterend', root); else host.appendChild(root); }
    else host.insertBefore(root, host.firstChild);
    renderDayLog(root, ymd(), 'all');
  }
  function ensureDayLog() {
    mountDayLog(document.querySelector('.dashboard-history-section'), 'rp-daylog-home', 'after-date');
    mountDayLog(document.getElementById('previous-days-section'), 'rp-daylog', 'first');
  }
  function refreshDayLogs() {
    document.querySelectorAll('.rp-daylog').forEach(root => {
      if (!root.offsetParent || root.contains(document.activeElement)) return;
      if (document.querySelector('.rp-modal,.rp-overlay')) return;
      renderDayLog(root, root.dataset.date || ymd(), root.dataset.filter || 'all');
    });
  }
  function ensureHomeTile() {
    const sales = document.querySelector('#home-section, #home-page, main');
    let host = null; document.querySelectorAll('h2,h3,h4,.section-title,.quick-title').forEach(h => { if (!host && /إجراءات سريعة/.test(h.textContent || '')) host = h; });
    if (!host) return; let tile = document.getElementById('rp-home-tile');
    let profit = 0, cnt = 0; try { const today = ymd(); (api().devices() || []).forEach(d => { if (d.repair && d.repair.deliveredAt && ymd(new Date(d.repair.deliveredAt)) === today) { profit += num(d.repair.profit); cnt++; } }); } catch (_) {}
    if (!tile) { tile = document.createElement('div'); tile.id = 'rp-home-tile'; tile.className = 'rp-tile'; host.parentNode.insertBefore(tile, host); }
    const html = '🔧 ربح الصيانة النهارده <small style="opacity:.7">(' + cnt + ' جهاز اتسلّم)</small><b>' + fmt(profit) + ' ج</b>';
    if (tile.dataset.h !== html) { tile.dataset.h = html; tile.innerHTML = html; }
  }
  let tickT = null;
  function tick() { ensureMoreCard(); ensureDayLog(); ensureHomeTile(); }
  function start() { tick(); new MutationObserver(() => { clearTimeout(tickT); tickT = setTimeout(tick, 400); }).observe(document.body, { childList: true, subtree: true }); setInterval(ensureHomeTile, 8000); setTimeout(attributeSales, 2500); setInterval(attributeSales, 4000); setInterval(refreshDayLogs, 6000); window.addEventListener('act-user-data-ready', refreshDayLogs); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 700)); else setTimeout(start, 700);
})();
