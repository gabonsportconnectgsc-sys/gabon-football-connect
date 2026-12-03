/* gsc-ui-fix.js v2 — pied de page (liens, icônes), Forum -> Communauté, guide « Comment ça marche » (mise en forme, verrou admin) */
(function () {
  'use strict';
  var ADMIN_EMAIL = 'gabonsportconnectgsc@gmail.com';
  var MAP = { accueil: 'dashboard', annuaire: 'annuaire', calendrier: 'calendrier', forum: 'actualites', carte: 'stades', infos: 'legal' };
  var COLORS = ['#2563eb', '#0a7d3b', '#ea580c', '#7c3aed'];
  var FB = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="#1877F2" d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1C16.5 3.1 15.5 3 14.4 3c-2.4 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.8V21h3.2z"/></svg>';
  var MAIL = '<svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true"><path fill="#4caf50" d="M45 16.2l-5 2.75-5 4.75L35 40h7c1.657 0 3-1.343 3-3V16.2z"/><path fill="#1e88e5" d="M3 16.2l3.614 1.71L13 23.7V40H6c-1.657 0-3-1.343-3-3V16.2z"/><polygon fill="#e53935" points="35,11.2 24,19.45 13,11.2 12,17 13,23.7 24,31.95 35,23.7 36,17"/><path fill="#c62828" d="M3 12.298V16.2l10 7.5V11.2L9.876 8.859C9.132 8.301 8.228 8 7.298 8 4.924 8 3 9.924 3 12.298z"/><path fill="#fbc02d" d="M45 12.298V16.2l-10 7.5V11.2l3.124-2.341C38.868 8.301 39.772 8 40.702 8 43.076 8 45 9.924 45 12.298z"/></svg>';

  var CSS = [
    '#gsc-pied .gp-social > *{background:#fff!important;border:2px solid #fff!important;display:flex!important;align-items:center;justify-content:center}',
    '#gsc-pied .gp-social svg{width:26px!important;height:26px!important}',
    '.gw-body p,.gw-intro{text-align:center!important;text-justify:auto!important;hyphens:none!important;-webkit-hyphens:none!important;word-spacing:normal!important}',
    '.gw-body h4,.gw-card h4{text-align:center!important}',
    '.gw-body li,.gw-card li{text-align:left!important}',
    '.gw-box{background:rgba(255,255,255,.94)!important}',
    '.gw-lock{text-align:center;padding:28px 12px;font-size:15px;color:#1b1b1b}.gw-lock b{display:block;font-size:34px;margin-bottom:8px}',
    '.gw-modal{background:rgba(0,0,0,.35)!important;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);padding:10px!important}',
    '.gw-card{--gw-c:#2563eb;background:rgba(255,255,255,.94)!important;color:#1b1b1b!important;max-width:520px!important;max-height:90vh!important;border:1px solid rgba(255,255,255,.55)!important;border-radius:16px!important;padding:0!important;box-shadow:0 10px 40px rgba(0,0,0,.35);font:14px/1.45 system-ui,sans-serif}',
    '.gw-card h3{position:sticky;top:0;z-index:2;margin:0!important;padding:14px 52px 14px 14px!important;background:var(--gw-c)!important;color:#fff!important;font-size:17px!important;text-align:left!important}',
    '.gw-card h3 .gw-x{float:none!important;position:absolute;right:10px;top:50%;transform:translateY(-50%);background:rgba(255,255,255,.25)!important}',
    '.gw-card .gw-tabs{display:grid!important;grid-template-columns:1fr 1fr;gap:8px;padding:12px;margin:0!important;border-bottom:1px solid rgba(0,0,0,.08)}',
    '.gw-card .gw-tab{height:52px;border:1.5px solid var(--c)!important;background:rgba(255,255,255,.45)!important;color:var(--c)!important;border-radius:12px!important;font-weight:700;font-size:14px!important;padding:4px!important}',
    '.gw-card .gw-tab.on{background:var(--c)!important;color:#fff!important;box-shadow:0 3px 10px rgba(0,0,0,.2)}',
    '.gw-card .gw-tab:nth-child(1){--c:#2563eb}.gw-card .gw-tab:nth-child(2){--c:#0a7d3b}.gw-card .gw-tab:nth-child(3){--c:#ea580c}.gw-card .gw-tab:nth-child(4){--c:#7c3aed}',
    '.gw-card .gw-body{padding:12px 14px}',
    '.gw-card h4{color:var(--gw-c)!important;font-size:15px!important;margin:14px 0 4px!important}',
    '.gw-card ol{padding-left:22px;color:#1b1b1b!important}',
    '.gw-card .gw-intro{color:#334155!important;font-style:italic}'
  ].join('');

  function injectCss() {
    if (document.getElementById('gsc-ui-fix-css')) return;
    var s = document.createElement('style'); s.id = 'gsc-ui-fix-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ───── Forum -> onglet Communauté ───── */
  var forumNav = false, tm = null;
  function mark() { forumNav = true; clearTimeout(tm); tm = setTimeout(function () { forumNav = false; }, 1500); }
  function nk(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, ''); }
  function forceCommunity(n) {
    var tab = document.getElementById('gsc-tab-community');
    if (tab) { if (!tab.classList.contains('active')) tab.click(); return; }
    if (n < 20) setTimeout(function () { forceCommunity(n + 1); }, 150);
  }
  function wrapShowView() {
    if (typeof window.showView !== 'function') return false;
    if (window.showView.__gf) return true;
    var o = window.showView;
    var f = function (name) {
      var r = o.apply(this, arguments);
      if (name === 'actualites' && forumNav) { forumNav = false; forceCommunity(0); }
      return r;
    };
    f.__gf = true; window.showView = f; return true;
  }
  (function p(n) { if (wrapShowView() || n > 60) return; setTimeout(function () { p(n + 1); }, 250); })(0);
  window.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('#bnav-actualites')) { mark(); return; }
    var mi = t.closest('.side-menu-item');
    if (mi && /^forum/.test(nk(mi.textContent).replace(/^[^a-z]*/, ''))) mark();
  }, true);

  /* ───── Pied de page : liens ───── */
  function goView(name) {
    try { if (typeof window.closeMenu === 'function') window.closeMenu(); } catch (x) {}
    if (typeof window.showView === 'function') window.showView(name);
    else { var b = document.getElementById('bnav-' + name); if (b) b.click(); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var f = t.closest('#gsc-pied'); if (!f) return;
    var el = t;
    while (el && el !== f) {
      var k = nk(el.textContent);
      if (MAP[k]) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (k === 'forum') mark(); goView(MAP[k]); return; }
      el = el.parentNode;
    }
  }, true);

  /* ───── Pied de page : icônes ───── */
  function fixIcons() {
    var soc = document.querySelector('#gsc-pied .gp-social');
    if (!soc || !soc.children.length) return false;
    for (var i = 0; i < soc.children.length; i++) {
      var c = soc.children[i];
      if (c.getAttribute('data-gfix')) continue;
      var id = ((c.getAttribute('href') || '') + (c.getAttribute('aria-label') || '') + (c.getAttribute('title') || '')).toLowerCase();
      c.innerHTML = /mail/.test(id) ? MAIL : FB;
      c.setAttribute('data-gfix', '1');
    }
    return true;
  }
  (function poll(n) { if (fixIcons() || n > 40) return; setTimeout(function () { poll(n + 1); }, 500); })(0);

  /* ───── Admin ───── */
  var adminFlag = false;
  function eml(e) { return !!e && String(e).toLowerCase() === ADMIN_EMAIL; }
  function authEmail() {
    try { var u = (window.auth && window.auth.currentUser) || (window.firebase && window.firebase.auth && window.firebase.auth().currentUser); if (u && u.email) return u.email; } catch (e) {}
    try { if (typeof auth !== 'undefined' && auth && auth.currentUser && auth.currentUser.email) return auth.currentUser.email; } catch (e) {}
    try { if (typeof currentUser !== 'undefined' && currentUser && currentUser.email) return currentUser.email; } catch (e) {}
    try { if (typeof userProfile !== 'undefined' && userProfile && userProfile.email) return userProfile.email; } catch (e) {}
    return null;
  }
  function scanIdb() {
    try {
      var req = indexedDB.open('firebaseLocalStorageDb');
      req.onsuccess = function () {
        try {
          var db = req.result;
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return; }
          var all = db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll();
          all.onsuccess = function () { adminFlag = (all.result || []).some(function (r) { return r && r.value && eml(r.value.email); }); db.close(); };
        } catch (e) {}
      };
    } catch (e) {}
  }
  function isAdminUser() { return /admin/i.test(location.pathname) || adminFlag || eml(authEmail()); }

  var lastSeen = null;
  setInterval(function () {
    var em = authEmail();
    if (window.GuideWidget && typeof window.GuideWidget.setUser === 'function') {
      if (em) { window.GuideWidget.setUser(em); lastSeen = em; }
      else if (lastSeen) { window.GuideWidget.setUser(''); lastSeen = null; }
    }
  }, 2000);

  /* ───── Guide GFC : habillage GSC + verrou Admin ───── */
  function enhance() {
    injectCss();
    var card = document.querySelector('.gw-modal.on .gw-card');
    if (!card) return;
    var x = card.querySelector('.gw-x'), h = card.querySelector('h3');
    if (x && h && x.parentNode !== h) h.appendChild(x);
    var tabs = card.querySelectorAll('.gw-tab'), idx = 0;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].classList.contains('on')) idx = i;
    card.style.setProperty('--gw-c', COLORS[idx] || COLORS[0]);
    if (!isAdminUser()) {
      var tab = card.querySelector('.gw-tab[data-r="admin"]');
      if (tab && tab.textContent.indexOf('\uD83D\uDD12') < 0) tab.textContent = '\uD83D\uDD12 ' + tab.textContent.replace(/^[^A-Za-z\u00C0-\u00FF]+/, '');
      if (tab && tab.classList.contains('on')) {
        var body = card.querySelector('.gw-body');
        if (body && !body.querySelector('.gw-lock')) body.innerHTML = '<div class="gw-lock"><b>\uD83D\uDD12</b><span>Cet espace guide est réservé à l’administrateur.</span></div>';
      }
    }
  }
  document.addEventListener('click', function () { scanIdb(); setTimeout(enhance, 60); setTimeout(enhance, 350); }, true);
  scanIdb();
  injectCss();
})();
