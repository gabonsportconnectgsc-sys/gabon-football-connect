/* gsc-pied.js — pied de page de l'accueil (réseaux sociaux, liens, copyright).
 * Autonome : s'insère APRÈS la vue d'accueil (aucune modification du HTML existant, aucun innerHTML).
 * Visible uniquement quand la vue d'accueil est active (règle CSS sur le frère suivant).
 * En cas d'erreur : silencieux, l'application n'est pas affectée. */
(function () {
  'use strict';
  try {
    var CFG = {"nom":"Gabon Football Connect","desc":"Le réseau du football gabonais : joueurs, clubs, compétitions et actualités au même endroit.","fb":"https://www.facebook.com/share/1CVwsR4QRG/","mailUser":"gabonsportconnectgsc","mailDom":"gmail.com","annee":"2026"};
    var SVGNS = 'http://www.w3.org/2000/svg';

    function el(tag, cls, txt) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt != null) e.textContent = txt;
      return e;
    }
    function svgIcon(children) {
      var s = document.createElementNS(SVGNS, 'svg');
      s.setAttribute('viewBox', '0 0 24 24');
      s.setAttribute('width', '22');
      s.setAttribute('height', '22');
      s.setAttribute('fill', 'none');
      s.setAttribute('stroke', 'currentColor');
      s.setAttribute('stroke-width', '2');
      s.setAttribute('stroke-linecap', 'round');
      s.setAttribute('stroke-linejoin', 'round');
      s.setAttribute('aria-hidden', 'true');
      children.forEach(function (c) {
        var n = document.createElementNS(SVGNS, c[0]);
        Object.keys(c[1]).forEach(function (k) { n.setAttribute(k, c[1][k]); });
        s.appendChild(n);
      });
      return s;
    }

    var ICON_FB = [['path', { d: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z' }]];
    var ICON_MAIL = [
      ['path', { d: 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z' }],
      ['polyline', { points: '22,6 12,13 2,6' }]
    ];

    // Navigation : simule un appui sur l'onglet du bas portant ce libellé (sans effet s'il est introuvable).
    function goTo(label) {
      try {
        window.scrollTo(0, 0);
        var nodes = document.querySelectorAll('nav *, [class*="bottom-nav"] *, [class*="tabbar"] *, [class*="nav-item"], [class*="nav-btn"]');
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          if ((n.textContent || '').trim() === label) {
            var t = (n.closest && n.closest('a,button,[onclick],[data-view],[data-tab],li')) || n;
            t.click();
            return;
          }
        }
      } catch (e) { /* silencieux */ }
    }

    function linkBtn(label) {
      var b = el('button', 'gp-link', label);
      b.type = 'button';
      b.addEventListener('click', function () { goTo(label); });
      return b;
    }
    function group(title, labels) {
      var g = el('div', 'gp-group');
      g.appendChild(el('h3', 'gp-title', title));
      g.appendChild(el('div', 'gp-bar'));
      labels.forEach(function (l) { g.appendChild(linkBtn(l)); });
      return g;
    }
    function social(label, icon, href) {
      var a = el('a', 'gp-ico');
      a.href = href;
      a.setAttribute('aria-label', label);
      a.title = label;
      if (href.indexOf('http') === 0) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      a.appendChild(svgIcon(icon));
      return a;
    }

    function injectCss() {
      if (document.getElementById('gsc-pied-css')) return;
      var css = [
        '#view-dashboard:not(.active) + #gsc-pied{display:none}',
        '#gsc-pied{box-sizing:border-box;margin:18px 14px calc(96px + env(safe-area-inset-bottom,0px));padding:30px 20px 22px;',
        'border-radius:22px;background:linear-gradient(180deg,#0b3f2d,#072b1f);color:#e6f4ec;text-align:center;',
        'font-family:inherit;box-shadow:0 8px 28px rgba(0,0,0,.28)}',
        '#gsc-pied .gp-logo{width:68px;height:68px;border-radius:50%;object-fit:cover;background:#fff;border:2px solid rgba(255,255,255,.35)}',
        '#gsc-pied .gp-name{margin:10px 0 6px;font-size:18px;font-weight:800;letter-spacing:.5px;color:#fff}',
        '#gsc-pied .gp-desc{margin:0 auto 18px;max-width:420px;font-size:14px;line-height:1.5;color:rgba(230,244,236,.82)}',
        '#gsc-pied .gp-social{display:flex;justify-content:center;gap:12px;margin-bottom:22px}',
        '#gsc-pied .gp-ico{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;',
        'color:#e6f4ec;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);text-decoration:none;',
        'transition:background .2s,transform .2s}',
        '#gsc-pied .gp-ico:hover,#gsc-pied .gp-ico:focus-visible{background:var(--green,#009E60);transform:translateY(-2px);outline:none}',
        '#gsc-pied .gp-group{margin:0 0 20px}',
        '#gsc-pied .gp-title{margin:0;font-size:15px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#fff}',
        '#gsc-pied .gp-bar{width:44px;height:3px;border-radius:3px;background:var(--green,#009E60);margin:8px auto 12px}',
        '#gsc-pied .gp-link{display:block;width:100%;min-height:40px;padding:8px 0;border:0;background:none;',
        'color:rgba(230,244,236,.82);font:inherit;font-size:15px;cursor:pointer}',
        '#gsc-pied .gp-link:hover,#gsc-pied .gp-link:focus-visible{color:#fff;outline:none;text-decoration:underline}',
        '#gsc-pied .gp-end{margin-top:6px;padding-top:16px;border-top:1px solid rgba(255,255,255,.14);',
        'font-size:13px;color:rgba(230,244,236,.7);line-height:1.6}',
        '#gsc-pied .gp-end a{color:inherit;text-decoration:underline}'
      ].join('');
      var st = document.createElement('style');
      st.id = 'gsc-pied-css';
      st.textContent = css;
      document.head.appendChild(st);
    }

    function build() {
      var f = el('footer', null);
      f.id = 'gsc-pied';
      f.setAttribute('aria-label', 'Pied de page');

      var logoSrc = null;
      var im = document.querySelector('header img, .header img, .topbar img, .app-header img');
      if (im && im.getAttribute('src')) logoSrc = im.getAttribute('src');
      if (logoSrc) {
        var lg = el('img', 'gp-logo');
        lg.src = logoSrc;
        lg.alt = CFG.nom;
        lg.width = 68; lg.height = 68;
        f.appendChild(lg);
      }
      f.appendChild(el('div', 'gp-name', CFG.nom));
      f.appendChild(el('p', 'gp-desc', CFG.desc));

      var soc = el('div', 'gp-social');
      soc.appendChild(social('Facebook', ICON_FB, CFG.fb));
      soc.appendChild(social('E-mail', ICON_MAIL, 'mailto:' + CFG.mailUser + '@' + CFG.mailDom));
      f.appendChild(soc);

      f.appendChild(group('Liens rapides', ['Accueil', 'Annuaire', 'Calendrier']));
      f.appendChild(group('Nos services', ['Forum', 'Carte', 'Infos']));

      var end = el('div', 'gp-end');
      end.appendChild(document.createTextNode('© ' + CFG.annee + ' ' + CFG.nom + ' — Tous droits réservés.'));
      end.appendChild(document.createElement('br'));
      var cf = el('a', null, 'Confidentialité');
      cf.href = 'confidentialite.html';
      end.appendChild(cf);
      f.appendChild(end);
      return f;
    }

    function init(tries) {
      var sec = document.getElementById('view-dashboard');
      if (!sec) { if (tries < 20) setTimeout(function () { init(tries + 1); }, 250); return; }
      if (document.getElementById('gsc-pied')) return;
      injectCss();
      sec.insertAdjacentElement('afterend', build());
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(0); });
    else init(0);
  } catch (e) { /* le pied de page est facultatif : ne jamais gêner l'application */ }
})();
