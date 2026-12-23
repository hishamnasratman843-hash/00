/* =====================================================================
   ACT STOLEN — موبايلي مسروق: افحص الـ IMEI قبل ما تشتري الجهاز
   قاعدة بلاغات مشتركة بين المحلات (عن طريق الخدمة السحابية) + سجل محلي.
===================================================================== */
(function () {
  'use strict';
  const M = window.actMaintUtil; if (!M || !window.actProRegister) return;
  const { $, esc, K, rd, wr, rid, today, dayName, niceDT } = M;
  const GOVS = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية', 'الشرقية', 'الغربية', 'المنوفية', 'البحيرة', 'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء'];
  const MINE = () => K('stolen_reports'), CHECKS = () => K('stolen_checks');
  const clean = v => String(v == null ? '' : v).replace(/\D/g, '');
  function luhn(s) { let sum = 0, alt = false; for (let i = s.length - 1; i >= 0; i--) { let d = +s[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; } return sum % 10 === 0; }
  const profile = () => rd(K('account_profile'), {});
  async function token() {
    const fa = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js'); const fp = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js');
    const auth = fa.getAuth(fp.getApp()); if (!auth.currentUser) throw new Error('سجّل الدخول أولًا.'); return auth.currentUser.getIdToken();
  }
  async function api(path, body) {
    const base = String(window.ACT_CONTROL_API_URL || '').replace(/\/+$/, ''); if (!base) throw new Error('الخدمة غير مضبوطة.');
    if (!navigator.onLine) throw new Error('لا يوجد اتصال بالإنترنت.');
    const res = await fetch(base + path, { method: 'POST', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), cache: 'no-store' });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw Object.assign(new Error(data.error || ('فشل الطلب (' + res.status + ')')), { status: res.status }); return data;
  }
  async function check(imei) {
    const n = clean(imei); const local = rd(MINE(), []).filter(r => r.imei === n && r.status !== 'recovered');
    let cloud = null, cloudOk = true, err = '';
    try { cloud = await api('/api/stolen/check', { imei: n }); } catch (e) { cloudOk = false; err = e.message; }
    const reports = (cloud && cloud.reports ? cloud.reports.slice() : []);
    local.forEach(l => { if (!reports.some(r => r.id === l.cloudId)) reports.push({ id: l.id, date: l.date, model: l.model, shop: 'محلك', governorate: l.governorate, policeNo: l.policeNo, note: l.note, mine: true, localOnly: true }); });
    const res = { imei: n, found: reports.length > 0, reports, cloudOk, err, validLuhn: n.length === 15 ? luhn(n) : null, ts: new Date().toISOString() };
    const log = rd(CHECKS(), []); log.unshift({ imei: n, found: res.found, ts: res.ts }); wr(CHECKS(), log.slice(0, 40));
    try { window.actLogEvent && window.actLogEvent('stolen-check', (res.found ? '🚨 فحص موبايل مسروق — بلاغ موجود' : '🔎 فحص موبايل مسروق — سليم'), 'IMEI ' + n, { icon: res.found ? '🚨' : '🔎' }); } catch (_) {}
    return res;
  }
  window.actStolen = { check, clean, luhn };

  /* ---------- الأداة ---------- */
  const S = { tab: 'check', imei: '', res: null, busy: false, msg: '' };
  const tag = (t, c) => '<span class="pill ' + c + '">' + t + '</span>';
  const U = () => window.actProUI;
  window.actProRegister('stolen', {
    title: 'موبايلي مسروق', icon: '🚨', grad: 'linear-gradient(135deg,#991b1b,#dc2626 55%,#fb7185)', accent: '#dc2626', parent: 'المزيد',
    open(p) { S.tab = 'check'; S.res = null; S.msg = ''; if (p && p.imei) { S.imei = p.imei; } },
    render() {
      const u = U(), mine = rd(MINE(), []), checks = rd(CHECKS(), []);
      const hero = u.hero('🚨 موبايلي مسروق', 'افحص سيريال الجهاز قبل ما تشتريه — لو حد بلّغ عنه مسروق هيظهر لك فورًا', 'linear-gradient(135deg,#7f1d1d,#dc2626 55%,#fb7185)', [['بلاغاتك', mine.filter(r => r.status !== 'recovered').length], ['فحوصات', checks.length], ['مسروق اتكشف', checks.filter(c => c.found).length]]);
      const tabs = '<div class="pp-chips">' + [['check', '🔍 فحص جهاز'], ['report', '📢 بلّغ عن جهاز'], ['mine', '📒 بلاغاتك']].map(t => '<button type="button" class="pp-chip' + (S.tab === t[0] ? ' on' : '') + '" data-st-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
      if (S.tab === 'report') {
        const p = profile();
        return hero + tabs + u.card(u.head('📢', 'linear-gradient(135deg,#be123c,#fb7185)', 'بلّغ عن جهاز مسروق', 'البلاغ بيظهر لكل المحلات اللي بتستخدم ACT') + u.f('IMEI (15 رقم)', u.inp('st-imei', '35xxxxxxxxxxxxx', S.imei, 'text', 'inputmode="numeric" dir="ltr"')) + u.f('موديل الجهاز', u.inp('st-model', 'مثال: Samsung Galaxy A54', '')) +
          '<div class="am-two">' + u.f('تاريخ السرقة', u.inp('st-date', '', today(), 'date')) + u.f('المحافظة', '<select id="st-gov" class="am-in">' + GOVS.map(g => '<option' + (g === 'القاهرة' ? ' selected' : '') + '>' + g + '</option>').join('') + '</select>') + '</div>' +
          u.f('رقم المحضر (اختياري)', u.inp('st-police', '', '')) + u.f('ملاحظات تظهر للمحلات (اختياري)', u.inp('st-note', 'مثال: اتسرق في مواصلات', '')) +
          '<div class="am-mini">🔒 بيانات صاحب الجهاز بتفضل عندك ومش بتظهر لأي محل تاني.</div>' + u.f('اسم صاحب الجهاز (خاص)', u.inp('st-oname', '', '')) + u.f('رقم صاحب الجهاز (خاص)', u.inp('st-ophone', '', '', 'tel')) + u.btn('📢 إرسال البلاغ', 'data-st-report')) + (S.msg ? '<div class="am-mini">' + esc(S.msg) + '</div>' : '');
      }
      if (S.tab === 'mine') {
        return hero + tabs + (mine.length ? mine.map(r => u.card('<div class="pp-ch2"><b>' + esc(r.model || 'جهاز') + '</b>' + tag(r.status === 'recovered' ? 'اتلاقى' : 'مُبلَّغ', r.status === 'recovered' ? 'p-ok' : 'p-bad') + '</div><div class="am-mini em" style="direction:ltr;text-align:right">' + esc(r.imei) + '</div><div class="am-mini">' + esc(dayName(r.date)) + ' ' + esc(r.date || '') + ' • ' + esc(r.governorate || '') + (r.policeNo ? ' • محضر ' + esc(r.policeNo) : '') + (r.cloud ? ' • ☁️ مشترك' : ' • 💾 محلي فقط') + '</div>' + (r.status !== 'recovered' ? u.btn('✅ الجهاز اتلاقى (إلغاء البلاغ)', 'data-st-recover="' + esc(r.id) + '"', 'ghost') : ''))).join('') : u.empty('لسه ما بلّغتش عن أي جهاز.'));
      }
      const res = S.res; let out = '';
      if (S.busy) out = u.card('<div class="am-mini" style="text-align:center;padding:20px">⏳ جاري الفحص...</div>');
      else if (res && res.found) out = '<div class="st-bad"><div class="st-ring">⚠️</div><h2>الجهاز ده مُبلَّغ عنه مسروق!</h2><p>ما تشتريهوش — اتبلّغ عنه ' + res.reports.length + (res.reports.length > 1 ? ' بلاغات' : ' بلاغ') + '</p></div>' + res.reports.map(r => u.card('<div class="am-ir"><span>الموديل</span><b>' + esc(r.model || '—') + '</b></div><div class="am-ir"><span>تاريخ السرقة</span><b>' + esc(r.date ? dayName(r.date) + ' ' + r.date : '—') + '</b></div><div class="am-ir"><span>المبلّغ</span><b>' + esc(r.shop || 'محل') + (r.governorate ? ' — ' + esc(r.governorate) : '') + '</b></div>' + (r.policeNo ? '<div class="am-ir"><span>رقم المحضر</span><b>' + esc(r.policeNo) + '</b></div>' : '') + (r.note ? '<div class="am-mini">📝 ' + esc(r.note) + '</div>' : '') + (r.mine ? tag('بلاغك', 'p-b') : ''))).join('');
      else if (res) out = '<div class="st-ok"><div class="st-ring ok">✅</div><h2>مفيش بلاغات على الجهاز</h2><p>الـ IMEI مش مُبلَّغ عنه مسروق في قاعدة ACT.</p>' + (res.cloudOk ? '' : '<div class="am-mini" style="color:#fbbf24">⚠️ تعذر الاتصال بقاعدة البلاغات المشتركة (' + esc(res.err) + ') — النتيجة من سجلك المحلي فقط.</div>') + '<div class="am-mini">ده مش بديل لفحص بطاقة البائع والأوراق.</div></div>' + (res.validLuhn === false ? u.card('<div class="am-mini" style="color:#fbbf24">⚠️ رقم الـ IMEI ده شكله غير صحيح (فشل اختبار التحقق) — اتأكد من الرقم أو الجهاز ممكن يكون مقلّد.</div>') : '');
      return hero + tabs + u.card('<label class="am-lbl">اكتب الـ IMEI (اطلب من البائع *#06#)</label><div class="st-row"><input id="st-q" class="am-in" inputmode="numeric" dir="ltr" maxlength="20" placeholder="35xxxxxxxxxxxxx" value="' + esc(S.imei) + '"><button type="button" class="am-save" data-st-scan style="flex:0 0 auto;padding:12px 16px">📷</button></div>' + u.btn('🔍 افحص الآن', 'data-st-go')) + out +
        (checks.length ? u.card(u.head('🕘', 'linear-gradient(135deg,#475569,#94a3b8)', 'آخر عمليات الفحص', '') + checks.slice(0, 6).map(c => '<div class="am-mini">' + tag(c.found ? 'مسروق' : 'سليم', c.found ? 'p-bad' : 'p-ok') + ' <span class="em" dir="ltr">' + esc(c.imei) + '</span> — ' + esc(niceDT(c.ts)) + '</div>').join('')) : '');
    },
    async click(t) {
      const re = f => window.actProRerender(f === undefined ? false : f); const v = id => (($(id) || {}).value || '');
      const tb = t.closest('[data-st-tab]'); if (tb) { S.tab = tb.dataset.stTab; S.msg = ''; re(); return; }
      if (t.closest('[data-st-scan]')) { const c = window.actProScan ? await window.actProScan() : null; if (c) { S.imei = clean(c); re(); setTimeout(() => { const b = document.querySelector('[data-st-go]'); b && b.click(); }, 150); } return; }
      if (t.closest('[data-st-go]')) { const n = clean(v('st-q')); if (n.length < 14 || n.length > 16) { alert('اكتب IMEI صحيح (من 14 إلى 16 رقم).'); return; } S.imei = n; S.busy = true; S.res = null; re(); S.res = await check(n); S.busy = false; re(); return; }
      const rc = t.closest('[data-st-recover]'); if (rc) { if (!confirm('تأكيد إن الجهاز اتلاقى وإلغاء البلاغ؟')) return; const a = rd(MINE(), []), r = a.find(x => x.id === rc.dataset.stRecover); if (r) { r.status = 'recovered'; wr(MINE(), a); try { if (r.cloudId) await api('/api/stolen/recover', { imei: r.imei, id: r.cloudId }); } catch (_) {} } re(); return; }
      if (t.closest('[data-st-report]')) {
        const imei = clean(v('st-imei')); if (imei.length < 14 || imei.length > 16) { alert('اكتب IMEI صحيح (من 14 إلى 16 رقم).'); return; }
        const rep = { id: rid('sr'), imei, model: v('st-model').trim(), date: v('st-date'), governorate: v('st-gov'), policeNo: v('st-police').trim(), note: v('st-note').trim(), ownerName: v('st-oname').trim(), ownerPhone: v('st-ophone').trim(), status: 'active', cloud: false, ts: new Date().toISOString() };
        try { const r = await api('/api/stolen/report', { ...rep, shop: (window.actProUtil && window.actProUtil.shopName ? window.actProUtil.shopName() : 'محل') }); rep.cloud = true; rep.cloudId = r.id; S.msg = '✅ تم إرسال البلاغ — بيظهر لكل المحلات المشتركة.'; }
        catch (e) { S.msg = (e.status === 409 ? '⚠️ ' : '💾 اتحفظ محليًا فقط: ') + e.message; }
        const a = rd(MINE(), []); a.unshift(rep); wr(MINE(), a); try { window.actLogEvent && window.actLogEvent('stolen-report', '📢 بلاغ جهاز مسروق', 'IMEI ' + imei + ' — ' + (rep.model || '')); } catch (_) {}
        S.tab = 'mine'; re();
      }
    },
    input(t) { if (t.id === 'st-q') S.imei = t.value; }
  });

  /* تحذير تلقائي عند كتابة IMEI في شراء التلفونات / الأجهزة المستعملة */
  const watched = new WeakSet(); let last = '';
  async function warn(el) {
    const n = clean(el.value); if (n.length < 14 || n === last) return; last = n;
    let box = el.parentElement.querySelector('.st-warn'); if (!box) { box = document.createElement('div'); box.className = 'st-warn'; el.after(box); }
    box.textContent = '⏳ بنفحص الجهاز...'; box.dataset.s = 'wait';
    const r = await check(n);
    if (r.found) { box.dataset.s = 'bad'; box.innerHTML = '🚨 <b>تحذير:</b> الجهاز ده مُبلَّغ عنه مسروق (' + r.reports.length + ' بلاغ). ما تشتريهوش! <button type="button" class="am-lnk" data-st-open="' + n + '">التفاصيل</button>'; }
    else { box.dataset.s = 'ok'; box.textContent = '✅ مفيش بلاغات على الـ IMEI ده'; setTimeout(() => { if (box.dataset.s === 'ok') box.remove(); }, 5000); }
  }
  document.addEventListener('change', e => { const t = e.target; if (t && t.matches && (t.id === 'purchase-serial' || t.matches('[data-k="imei"],[data-k="serial"]'))) warn(t); }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-st-open]'); if (b && window.actProOpen) window.actProOpen('stolen', { imei: b.dataset.stOpen }); }, true);
})();
