/* ACT TRAINING PLUS — إضافات مركز التدريب: كورسات، طلاب، دفعات، حضور، شهادات */
(function () {
  'use strict';
  const M = window.actMaintUtil; if (!M) return;
  const { $, esc, num, fmt, K, rd, wr, rid, today, dayName } = M;
  const KEY = () => K('training_plus');
  const load = () => Object.assign({ courses: [], students: [], pays: [], trainers: [], payouts: [] }, rd(KEY(), {}));
  const save = d => wr(KEY(), d);
  const T = { tab: 'home', add: '', q: '' };
  const boss = () => !window.actAccess || !window.actAccess.isMgr || window.actAccess.isMgr();
  const MONEY = ['pays'];
  const COLORS = { trainers: '#2563eb,#38bdf8', courses: '#7c3aed,#c084fc', students: '#059669,#34d399', att: '#ea580c,#fbbf24', pays: '#be123c,#fb7185', login: '#0f766e,#2dd4bf' };
  const tiles = () => '<div class="tp-go">' + TABS.slice(1).map(t => { const lock = MONEY.includes(t[0]) && !boss(); return btn('<i style="background:linear-gradient(135deg,' + COLORS[t[0]] + ')">' + (lock ? '🔒' : t[1]) + '</i><span>' + t[2] + '</span>', 'data-tp-tab="' + t[0] + '"'); }).join('') + '</div>';
  const TABS = [['home', '🏠', 'الرئيسية'], ['trainers', '👨‍🏫', 'المدربين'], ['courses', '📚', 'الكورسات'], ['students', '🧑‍🎓', 'الطلاب'], ['att', '🗓️', 'الحضور والدرجات'], ['pays', '👛', 'محفظة القسم'], ['login', '🔐', 'دخول المدربين']];
  const sum = a => a.reduce((t, p) => t + num(p.amount), 0);
  const left = s => Math.max(0, num(s.total) - num(s.paid));
  const inp = (id, ph, type) => '<input class="tp-in" id="' + id + '" placeholder="' + ph + '"' + (type ? ' type="' + type + '"' : '') + '>';
  const btn = (label, attr, cls) => '<button type="button" class="tp-b ' + (cls || '') + '" ' + attr + '>' + label + '</button>';
  const card = h => '<div class="tp-card">' + h + '</div>';
  const none = t => card('<div class="tp-m">' + t + '</div>');
  const form = (key, label, fields, attr) => T.add === key ? card('<b>' + label + '</b><div class="tp-form">' + fields + '</div>' + btn('💾 حفظ', attr) + btn('إلغاء', 'data-tp-add=""', 'g')) : btn('➕ ' + label, 'data-tp-add="' + key + '"', 'wide');
  function stats(d, tr) {
    const cs = d.courses.filter(c => (c.trainer || '').trim() === tr.name), ids = cs.map(c => c.id), st = d.students.filter(s => ids.includes(s.courseId)), sids = st.map(s => s.id);
    const got = sum(d.pays.filter(p => sids.includes(p.studentId))), due = Math.round(got * num(tr.pct) / 100), paid = sum(d.payouts.filter(p => p.trainerId === tr.id));
    return { cs, st, got, due, paid, rest: Math.max(0, due - paid) };
  }
  function body(d) {
    const cname = id => (d.courses.find(c => c.id === id) || { name: '—' }).name;
    if (T.tab === 'home') {
      const came = d.students.filter(s => (s.att || {})[today()]).length;
      const kp = [['المدربين', d.trainers.length], ['الطلاب', d.students.length], ['الكورسات', d.courses.length], ['حضور النهارده', came], ['إيراد الشهر', fmt(sum(d.pays.filter(p => String(p.date).slice(0, 7) === today().slice(0, 7)))) + ' ج'], ['متبقي على الطلاب', fmt(d.students.reduce((t, s) => t + left(s), 0)) + ' ج']].slice(0, boss() ? 6 : 4);
      return tiles() + '<div class="tp-k">' + kp.map(k => '<div><small>' + k[0] + '</small><b>' + k[1] + '</b></div>').join('') + '</div>' +
        '<h3>جدول الكورسات</h3>' + (d.courses.map(c => card('<b>' + esc(c.name) + '</b><div class="tp-m">' + esc(c.schedule || 'من غير ميعاد') + ' • ' + esc(c.trainer || 'من غير مدرب') + '</div>')).join('') || none('ابدأ بإضافة مدرب، وبعدين كورس، وبعدين الطلاب.'));
    }
    if (T.tab === 'trainers') return form('trainer', 'مدرب جديد', inp('tp-tn', 'اسم المدرب') + inp('tp-tp', 'رقم الواتساب', 'tel') + inp('tp-ts', 'التخصص') + inp('tp-tc', 'نسبته من المحصل %', 'number'), 'data-tp-addt') +
      (d.trainers.map(tr => { const x = stats(d, tr); return card('<div class="tp-row"><span class="tp-av">' + esc(tr.name.charAt(0)) + '</span><b class="tp-gr">' + esc(tr.name) + '<small>' + esc(tr.spec || '') + '</small></b></div><div class="tp-m">كورساته: ' + (x.cs.map(c => esc(c.name)).join('، ') || 'لسه') + '</div>' + (boss() ? '<div class="tp-m">الطلاب ' + x.st.length + ' • المحصل ' + fmt(x.got) + ' ج • نسبته ' + num(tr.pct) + '% • اتدفع ' + fmt(x.paid) + ' ج</div><div class="tp-row"><b class="tp-gr">ليه: ' + fmt(x.rest) + ' ج</b>' + (x.rest ? btn('💵 دفع مستحقاته', 'data-tp-out="' + esc(tr.id) + '"', 'ok') : '') + (tr.phone ? btn('📲 واتساب', 'data-tp-twa="' + esc(tr.id) + '"', 'g') : '') + btn('🗑', 'data-tp-delt="' + esc(tr.id) + '"', 'bad') + '</div>' : '<div class="tp-m">الطلاب ' + x.st.length + '</div>')); }).join('') || none('لسه مفيش مدربين.'));
    if (T.tab === 'courses') return form('course', 'كورس جديد', inp('tp-cn', 'اسم الكورس') + '<select class="tp-in" id="tp-ct"><option value="">اختار المدرب</option>' + d.trainers.map(t => '<option>' + esc(t.name) + '</option>').join('') + '</select>' + inp('tp-cs', 'المواعيد: السبت والثلاثاء 6م') + inp('tp-cm', 'عدد المقاعد', 'number') + inp('tp-cp', 'سعر الكورس', 'number'), 'data-tp-addc') +
      (d.courses.map(c => { const n = d.students.filter(s => s.courseId === c.id).length, seats = num(c.seats); return card('<div class="tp-row"><b class="tp-gr">' + esc(c.name) + '</b><span>' + fmt(c.price) + ' ج</span>' + btn('🗑', 'data-tp-delc="' + esc(c.id) + '"', 'bad') + '</div><div class="tp-m">' + esc(c.trainer || '—') + ' • ' + esc(c.schedule || '—') + ' • ' + n + (seats ? ' من ' + seats : '') + ' طالب</div>'); }).join('') || none('لسه مفيش كورسات.'));
    if (T.tab === 'students') return form('student', 'طالب جديد', inp('tp-sn', 'اسم الطالب') + inp('tp-sp', 'رقم الواتساب', 'tel') + '<select class="tp-in" id="tp-sc"><option value="">اختار الكورس</option>' + d.courses.map(c => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('') + '</select>' + inp('tp-sd', 'المدفوع مقدمًا', 'number'), 'data-tp-adds') +
      '<input class="tp-in" id="tp-q" placeholder="🔎 ابحث باسم الطالب" value="' + esc(T.q) + '">' +
      (d.students.map(s => card('<div class="tp-row"><b class="tp-gr">' + esc(s.name) + '<small>' + esc(cname(s.courseId)) + '</small></b><span class="tp-m">دفع ' + fmt(s.paid) + ' من ' + fmt(s.total) + ' ج</span></div><div class="tp-row"><input class="tp-in tp-gr" type="number" placeholder="دفعة جديدة" data-tp-pay-in="' + esc(s.id) + '">' + btn('💵 دفع', 'data-tp-pay="' + esc(s.id) + '"', 'ok') + (left(s) && s.phone ? btn('📲 تذكير', 'data-tp-wa="' + esc(s.id) + '"', 'g') : '') + btn('🏅 شهادة', 'data-tp-cert="' + esc(s.id) + '"', 'g') + btn('🗑', 'data-tp-dels="' + esc(s.id) + '"', 'bad') + '</div>').replace('class="tp-card"', 'class="tp-card" data-name="' + esc(s.name) + '"')).join('') || none('لسه مفيش طلاب.'));
    if (T.tab === 'att') return '<h3>' + esc(dayName(today())) + ' ' + today() + '</h3>' + (d.students.map(s => card('<div class="tp-row"><b class="tp-gr">' + esc(s.name) + '<small>' + esc(cname(s.courseId)) + ' • حضر ' + Object.keys(s.att || {}).length + ' حصة</small></b>' + btn((s.att || {})[today()] ? '✅ حاضر' : 'تسجيل حضور', 'data-tp-att="' + esc(s.id) + '"', (s.att || {})[today()] ? 'ok' : 'g') + '</div><div class="tp-row"><input class="tp-in tp-gr" placeholder="الدرجة أو ملاحظة" data-tp-note="' + esc(s.id) + '" value="' + esc(s.note || '') + '">' + btn('حفظ', 'data-tp-savenote="' + esc(s.id) + '"', 'g') + '</div>')).join('') || none('سجّل طلاب الأول.'));
    if (T.tab === 'pays') { const all = d.pays.map(p => [p.date, '⬇️ ' + ((d.students.find(x => x.id === p.studentId) || {}).name || 'طالب'), p.amount]).concat(d.payouts.map(p => [p.date, '⬆️ ' + ((d.trainers.find(x => x.id === p.trainerId) || {}).name || 'مدرب'), p.amount])).sort((a, b) => String(b[0]).localeCompare(String(a[0]))).slice(0, 80);
      return '<div class="tp-k"><div><small>محصل من الطلاب</small><b>' + fmt(sum(d.pays)) + ' ج</b></div><div><small>مدفوع للمدربين</small><b>' + fmt(sum(d.payouts)) + ' ج</b></div></div>' + (all.map(a => card('<div class="tp-row"><b class="tp-gr">' + esc(a[1]) + '</b><span>' + fmt(a[2]) + ' ج</span><span class="tp-m">' + esc(a[0]) + '</span></div>')).join('') || none('مفيش حركات لسه.')); }
    return '';
  }
  let last = '';
  function paint() {
    const sec = $('training-section'); if (!sec) return; let box = $('act-tp');
    if (!box) { box = document.createElement('div'); box.id = 'act-tp'; box.className = 'tp'; const h = sec.querySelector('.act-module-heading'); if (h) h.after(box); else sec.appendChild(box);
      box.addEventListener('click', onClick); box.addEventListener('input', e => { if (e.target.id === 'tp-q') { T.q = e.target.value.trim(); filter(box); } }); last = ''; }
    if (MONEY.includes(T.tab) && !boss()) T.tab = 'home';
    const d = load(), cur = TABS.find(t => t[0] === T.tab);
    const h = (T.tab === 'home' ? '' : '<div class="tp-head">' + btn('→ أقسام التدريب', 'data-tp-tab="home"', 'g') + '<b>' + cur[1] + ' ' + cur[2] + '</b></div>') + body(d);
    /* إعادة الرسم بس لما حاجة تتغير، علشان الضغطة والكتابة متضيعش */
    if (h !== last) { last = h; box.innerHTML = h; filter(box); }
    [...sec.children].forEach(c => { if (c === box || c.classList.contains('act-extra-back') || c.classList.contains('act-module-heading')) return; const v = T.tab === 'login' ? '' : 'none'; if (c.style.display !== v) c.style.display = v; });
  }
  function filter(box) { box.querySelectorAll('[data-name]').forEach(c => { c.hidden = !!T.q && c.dataset.name.indexOf(T.q) < 0; }); }
  function onClick(e) {
    const t = e.target.closest('button'); if (!t) return; const d = load(); const v = id => (($(id) || {}).value || '').trim(); const ds = t.dataset;
    if (!boss() && (ds.tpOut || ds.tpPay || ds.tpDelt || ds.tpDels || ds.tpDelc)) { alert('العملية دي للمدير بس 🔒'); return; }
    const done = () => { save(d); T.add = ''; last = ''; paint(); };
    if (ds.tpTab) { if (MONEY.includes(ds.tpTab) && !boss()) { alert('محفظة القسم للمدير بس 🔒'); return; } T.tab = ds.tpTab; T.add = ''; paint(); return; }
    if (ds.tpAdd !== undefined) { T.add = ds.tpAdd; paint(); return; }
    if (t.hasAttribute('data-tp-addt')) { const name = v('tp-tn'); if (!name) { alert('اكتب اسم المدرب.'); return; } if (d.trainers.some(x => x.name === name)) { alert('المدرب ده متسجل قبل كده.'); return; } d.trainers.push({ id: rid('tr'), name, phone: v('tp-tp'), spec: v('tp-ts'), pct: Math.min(100, Math.max(0, num(v('tp-tc')))) }); done(); return; }
    if (ds.tpDelt) { if (confirm('حذف المدرب؟')) { d.trainers = d.trainers.filter(x => x.id !== ds.tpDelt); done(); } return; }
    if (ds.tpOut) { const tr = d.trainers.find(x => x.id === ds.tpOut), x = stats(d, tr); if (x.rest && confirm('تسجيل دفع ' + fmt(x.rest) + ' ج لـ ' + tr.name + '؟')) { d.payouts.push({ id: rid('out'), trainerId: tr.id, amount: x.rest, date: today() }); done(); } return; }
    if (ds.tpTwa) { const tr = d.trainers.find(x => x.id === ds.tpTwa); window.actMaintOpenWA && window.actMaintOpenWA(tr.phone, 'أهلًا ' + tr.name + ' 👋'); return; }
    if (t.hasAttribute('data-tp-addc')) { if (!v('tp-cn')) { alert('اكتب اسم الكورس.'); return; } d.courses.push({ id: rid('co'), name: v('tp-cn'), trainer: v('tp-ct'), schedule: v('tp-cs'), seats: num(v('tp-cm')), price: num(v('tp-cp')) }); done(); return; }
    if (ds.tpDelc) { if (confirm('حذف الكورس؟')) { d.courses = d.courses.filter(c => c.id !== ds.tpDelc); done(); } return; }
    if (t.hasAttribute('data-tp-adds')) { const c = d.courses.find(x => x.id === v('tp-sc')); if (!v('tp-sn')) { alert('اكتب اسم الطالب.'); return; } if (!c) { alert('اختار الكورس.'); return; } const s = { id: rid('stu'), name: v('tp-sn'), phone: v('tp-sp'), courseId: c.id, total: num(c.price), paid: 0, joined: today(), att: {} }; const first = num(v('tp-sd')); if (first > 0) { s.paid = first; d.pays.push({ id: rid('pay'), studentId: s.id, amount: first, date: today() }); } d.students.push(s); done(); return; }
    if (ds.tpPay) { const a = num((document.querySelector('[data-tp-pay-in="' + CSS.escape(ds.tpPay) + '"]') || {}).value); if (a <= 0) { alert('اكتب مبلغ الدفعة.'); return; } const s = d.students.find(x => x.id === ds.tpPay); s.paid = num(s.paid) + a; d.pays.push({ id: rid('pay'), studentId: s.id, amount: a, date: today() }); try { window.actLogEvent && window.actLogEvent('training-pay', '💵 دفعة طالب — ' + s.name, fmt(a) + ' ج', { amount: a }); } catch (_) {} done(); return; }
    if (ds.tpSavenote) { const s = d.students.find(x => x.id === ds.tpSavenote); s.note = (document.querySelector('[data-tp-note="' + CSS.escape(s.id) + '"]') || {}).value || ''; done(); return; }
    if (ds.tpWa) { const s = d.students.find(x => x.id === ds.tpWa); window.actMaintOpenWA && window.actMaintOpenWA(s.phone, 'مرحبًا ' + s.name + ' 👋\nتذكير بمتبقي رسوم الكورس: ' + fmt(left(s)) + ' ج.\nشكرًا لك 🙏'); return; }
    if (ds.tpCert) { const s = d.students.find(x => x.id === ds.tpCert), c = d.courses.find(x => x.id === s.courseId) || {}; const w = window.open('', '_blank'); if (!w) { alert('اسمح بالنوافذ المنبثقة.'); return; } w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>شهادة</title><style>body{font-family:Tahoma,Arial;text-align:center;padding:60px;border:12px double #2563eb;margin:20px}h1{color:#1d4ed8;font-size:42px}h2{font-size:34px;margin:30px}p{font-size:20px}</style></head><body><h1>شهادة إتمام كورس</h1><p>تشهد إدارة مركز التدريب بأن</p><h2>' + esc(s.name) + '</h2><p>قد أتم بنجاح كورس</p><h2>' + esc(c.name || '') + '</h2><p>' + today() + '</p><p style="margin-top:60px">التوقيع: ______________</p><script>setTimeout(function(){print()},400)<\/script></body></html>'); w.document.close(); return; }
    if (ds.tpDels) { if (confirm('حذف الطالب وسجله؟')) { d.students = d.students.filter(s => s.id !== ds.tpDels); done(); } return; }
    if (ds.tpAtt) { const s = d.students.find(x => x.id === ds.tpAtt); s.att = s.att || {}; if (s.att[today()]) delete s.att[today()]; else s.att[today()] = true; done(); }
  }
  /* محفظة المدرب الأصلية: للمدير بس */
  ['click', 'submit'].forEach(ev => document.addEventListener(ev, e => {
    if (boss() || !e.target.closest || !e.target.closest('#act-training-toggle-finance,#act-training-finance-panel,#act-training-finance-list')) return;
    e.preventDefault(); e.stopImmediatePropagation(); alert('محفظة القسم للمدير بس 🔒');
  }, true));
  setInterval(() => { const s = $('training-section'); if (!s || getComputedStyle(s).display === 'none') return; const a = document.activeElement; if (a && s.contains(a) && /INPUT|SELECT/.test(a.tagName)) return; if (!T.add) paint(); }, 700);
})();
