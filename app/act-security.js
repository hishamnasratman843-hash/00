/* حماية تسجيل الدخول: 3 محاولات غلط = قفل ساعة (لكل حساب على الجهاز) */
(function () {
  'use strict';
  const MAX = 3, LOCK = 60 * 60 * 1000, KEY = 'act_login_guard';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
  const write = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) {} };
  const id = k => String(k || '').trim().toLowerCase();
  const msg = k => { const r = read()[id(k)]; const m = r && r.until ? Math.ceil((r.until - Date.now()) / 60000) : 0; return m > 0 ? 'محاولات غلط كتير. حاول تاني بعد ' + m + ' دقيقة.' : ''; };
  function fail(k) { const d = read(); let r = d[id(k)] || { n: 0 }; if (r.until && r.until < Date.now()) r = { n: 0 }; r.n++; if (r.n >= MAX) r.until = Date.now() + LOCK; d[id(k)] = r; write(d); }
  function ok(k) { const d = read(); delete d[id(k)]; write(d); }
  const WRONG = /invalid-credential|wrong-password|user-not-found|invalid-login/;
  async function signIn(key, run) {
    const locked = msg(key);
    if (locked) { alert(locked); throw Object.assign(new Error(locked), { code: 'act/locked' }); }
    try { const r = await run(); ok(key); return r; }
    catch (e) { if (WRONG.test(e && e.code)) { fail(key); if (msg(key)) alert(msg(key)); } throw e; }
  }
  window.actSec = { msg, fail, ok, signIn };
})();
