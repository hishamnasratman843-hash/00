/* ACT Manager responsive desktop sidebar + mobile navigation layout */
(function () {
  'use strict';
  const KEY = 'actPhoneManager_iconLayout';
  const root = document.documentElement;
  function applyLayout(value) {
    const mode = value === 'classic' ? 'classic' : 'responsive';
    root.dataset.actIconLayout = mode;
    try { localStorage.setItem(KEY, mode); } catch (_) {}
    const picker = document.getElementById('act-settings-icon-layout');
    if (picker && picker.value !== mode) picker.value = mode;
  }
  function addSetting() {
    const grid = document.querySelector('#settings-section .act-settings-grid');
    if (!grid || document.getElementById('act-settings-icon-layout')) return;
    const card = document.createElement('article');
    card.className = 'act-settings-card act-icon-layout-setting';
    card.innerHTML = '<span class="act-settings-icon">🧭</span><div><h3>تغيير مكان الأيقونات</h3><p>تخطيط متجاوب: قائمة يمين اللابتوب وشريط تنقل سفلي للهاتف، أو الشكل القديم.</p></div><select id="act-settings-icon-layout" aria-label="تغيير مكان الأيقونات"><option value="responsive">الشكل الجديد</option><option value="classic">الشكل القديم</option></select>';
    grid.insertBefore(card, grid.firstChild);
    const picker = card.querySelector('select');
    picker.value = root.dataset.actIconLayout || 'responsive';
    picker.addEventListener('change', () => applyLayout(picker.value));
  }
  function buildSidebar() {
    const main = document.getElementById('main-page');
    const nav = document.getElementById('bottom-navigation');
    if (!main || !nav || document.getElementById('act-desktop-sidebar')) return;
    const side = document.createElement('aside');
    side.id = 'act-desktop-sidebar';
    side.setAttribute('aria-label', 'القائمة الرئيسية');
    side.innerHTML = '<div class="act-side-brand"><span class="act-side-brand-mark">ACT</span><span><b>ACT Manager</b><small>إدارة المحل</small></span></div><div class="act-side-account"></div><div class="act-side-links"></div><div class="act-side-footer"><button type="button" class="act-side-theme" aria-label="تغيير المظهر">☾</button><div class="act-side-footer-actions"></div></div>';
    main.appendChild(side);
    const account = side.querySelector('.act-side-account');
    const profile = nav.querySelector('#top-profile');
    if (profile) {
      const profileClone=profile.cloneNode(true); profileClone.removeAttribute('id'); profileClone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      const cloneToggle=profileClone.querySelector('.top-profile-toggle'); const cloneMenu=profileClone.querySelector('.top-profile-dropdown');
      cloneToggle?.addEventListener('click',e=>{e.stopPropagation();profile.querySelector('#top-profile-toggle')?.click();if(cloneMenu)cloneMenu.hidden=profile.querySelector('.top-profile-dropdown')?.hidden!==false;});
      profileClone.querySelectorAll('[data-top-profile-action]').forEach(action=>action.addEventListener('click',e=>{e.stopPropagation();profile.querySelector('[data-top-profile-action="'+action.getAttribute('data-top-profile-action')+'"]')?.click();}));
      account.appendChild(profileClone);
    }
    const links = side.querySelector('.act-side-links');
    const addGroup = (label) => { const h=document.createElement('div');h.className='act-side-group-title';h.textContent=label;links.appendChild(h); };
    addGroup('الرئيسية');
    const originals = Array.from(nav.querySelectorAll('.act-nav-links .bottom-nav-button'));
    originals.forEach((original, i) => {
      if (i === 1) addGroup('البيع والشراء');
      if (i === 3) addGroup('إدارة المحل');
      const clone = original.cloneNode(true);
      clone.removeAttribute('id'); clone.classList.add('act-side-link');
      clone.addEventListener('click', () => original.click());
      links.appendChild(clone);
    });
    const legacy = document.querySelector('.sections-buttons');
    if (legacy) {
      Array.from(legacy.querySelectorAll('.section-button')).forEach((original) => {
        const clone=original.cloneNode(true); clone.className='act-side-link act-side-legacy-link';
        clone.addEventListener('click',()=>original.click()); links.appendChild(clone);
      });
    }
    const moreGrid = document.querySelector('#more-section .more-grid');
    if (moreGrid) {
      addGroup('المخزن والأدوات');
      Array.from(moreGrid.querySelectorAll('.more-card')).forEach(original => {
        const clone=original.cloneNode(true); clone.className='act-side-link act-side-more-link';
        clone.addEventListener('click',()=>original.click()); links.appendChild(clone);
      });
    }
    const notify = nav.querySelector('.notification-wrapper'); // Keep the live notification control in the top bar.
    const syncActive = () => { originals.forEach((original,i)=>{ const clone=links.querySelectorAll('.act-side-link')[i]; if(clone) clone.classList.toggle('active',original.classList.contains('active')); }); };
    const activeObserver = new MutationObserver(syncActive); originals.forEach(button=>activeObserver.observe(button,{attributes:true,attributeFilter:['class']}));
    syncActive();
    const theme = side.querySelector('.act-side-theme');
    theme.addEventListener('click', () => document.getElementById('theme-toggle')?.click());
    const logout = nav.querySelector('#mobile-nav-logout');
    if (logout) { const logoutClone=logout.cloneNode(true); logoutClone.removeAttribute('id'); logoutClone.addEventListener('click',()=>logout.click()); side.querySelector('.act-side-footer-actions').appendChild(logoutClone); }
    // The mobile header retains its controls; desktop uses the right sidebar.
    const menuToggle = nav.querySelector('#mobile-nav-menu-toggle');
    const searchToggle = nav.querySelector('#mobile-search-toggle');
    if (menuToggle) menuToggle.setAttribute('aria-label','فتح قائمة الأقسام');
    if (searchToggle) searchToggle.setAttribute('aria-label','البحث');
  }
  function init() {
    let saved='responsive'; try { saved=localStorage.getItem(KEY)||'responsive'; } catch (_) {}
    applyLayout(saved); addSetting(); buildSidebar();
    const observer = new MutationObserver(() => { addSetting(); });
    const settings = document.getElementById('settings-section');
    if (settings) observer.observe(settings,{childList:true,subtree:true});
    window.addEventListener('resize', () => { root.style.setProperty('--act-viewport-width', window.innerWidth+'px'); }, {passive:true});
    root.style.setProperty('--act-viewport-width', window.innerWidth+'px');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
