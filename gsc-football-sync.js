/* GSC-FOOTBALL-SYNC.JS v1 — National-Foot 1 : clubs, résultats, classement calculé.
   Admin seulement (compte gabonsportconnectgsc@gmail.com). Rien n'est enregistré avant « Appliquer ».
   Collections : d1Clubs, d1Matchs (lecture publique, écriture réservée à cet e-mail : voir d1-rules.txt). */
(function (w) {
  'use strict';
  var ADMIN_EMAIL = 'gabonsportconnectgsc@gmail.com', SAISON = '2026-2027', C_CLUBS = 'd1Clubs', C_MATCHS = 'd1Matchs';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function slug(s) { return norm(s).replace(/ /g, '-'); }

  /* ── Droits : e-mail de l'administrateur ── */
  function userEmail() {
    var u = null;
    try { u = w.auth && w.auth.currentUser; } catch (e) { /* ignoré */ }
    try { if (!u && w.firebase && w.firebase.auth) u = w.firebase.auth().currentUser; } catch (e) { /* ignoré */ }
    var m = (u && u.email) || (w.userProfile && w.userProfile.email) || '';
    return String(m).toLowerCase();
  }
  function isAdmin() { return userEmail() === ADMIN_EMAIL && !!(w.userProfile ? w.userProfile.role === 'admin' : true); }

  /* ── Accès Firestore (SDK modulaire ou compat) ── */
  function modular() { return !!(w.db && typeof w.doc === 'function' && typeof w.setDoc === 'function'); }
  async function auth() { if (typeof w.ensureFirebaseAuthViaSupabase === 'function') await w.ensureFirebaseAuthViaSupabase(); }
  async function put(col, id, data) {
    if (modular()) return w.setDoc(w.doc(w.db, col, id), data);
    var d = (w.db && typeof w.db.collection === 'function') ? w.db : w.firebase.firestore();
    return d.collection(col).doc(id).set(data);
  }
  async function list(col) {
    if (modular() && typeof w.getDocs === 'function' && typeof w.query === 'function' && typeof w.where === 'function') {
      var s = await w.getDocs(w.query(w.collection(w.db, col), w.where('saison', '==', SAISON)));
      return s.docs.map(function (x) { return x.data(); });
    }
    var d = (w.db && typeof w.db.collection === 'function') ? w.db : w.firebase.firestore();
    var r = await d.collection(col).where('saison', '==', SAISON).get();
    return r.docs.map(function (x) { return x.data(); });
  }

  /* ── Analyse des clubs : « Nom | Ville | alias1, alias2 » ── */
  function parseClubs(text) {
    var out = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (l) {
      l = l.trim(); if (!l) return;
      var p = l.split('|').map(function (x) { return x.trim(); });
      if (!p[0]) return;
      var id = slug(p[0]); if (seen[id]) return; seen[id] = true;
      out.push({ id: id, nom: p[0], ville: p[1] || '', alias: (p[2] || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) });
    });
    return out;
  }

  /* ── Rapprochement d'un nom de club : exact, alias, ou fragment unique ; sinon erreur ── */
  function findClub(name, clubs) {
    var n = norm(name), exact = [], part = [];
    if (!n) return { err: 'nom vide' };
    clubs.forEach(function (c) {
      var names = [c.nom].concat(c.alias || []).map(norm);
      if (names.indexOf(n) >= 0) exact.push(c);
      else if (names.some(function (x) { return x.indexOf(n) >= 0 || n.indexOf(x) >= 0; })) part.push(c);
    });
    if (exact.length === 1) return { club: exact[0] };
    if (exact.length > 1) return { err: '« ' + name + ' » est ambigu' };
    if (part.length === 1) return { club: part[0] };
    if (part.length > 1) return { err: '« ' + name + ' » est ambigu (' + part.map(function (c) { return c.nom; }).join(', ') + ')' };
    return { err: '« ' + name + ' » est inconnu dans la liste des clubs' };
  }

  /* ── Analyse des résultats : lignes « J3 » puis « Club A 2-1 Club B » ── */
  function parseMatchs(text, clubs) {
    var matchs = [], errors = [], j = 0, seen = {};
    String(text || '').split(/\r?\n/).forEach(function (raw, i) {
      var l = raw.trim(); if (!l) return;
      var h = /^(?:j|journ[ée]e)\s*(\d+)\s*(.*)$/i.exec(l);
      if (h) { j = parseInt(h[1], 10); l = h[2].trim(); if (!l) return; }
      var m = /^(.*?)\s+(\d{1,2})\s*[-–:]\s*(\d{1,2})\s+(.+)$/.exec(l);
      if (!m) { errors.push('Ligne ' + (i + 1) + ' illisible : ' + raw.trim()); return; }
      if (!j) { errors.push('Ligne ' + (i + 1) + ' : précise d\u2019abord la journée (ex. J1)'); return; }
      var a = findClub(m[1], clubs), b = findClub(m[4], clubs);
      if (a.err) { errors.push('Ligne ' + (i + 1) + ' : ' + a.err); return; }
      if (b.err) { errors.push('Ligne ' + (i + 1) + ' : ' + b.err); return; }
      if (a.club.id === b.club.id) { errors.push('Ligne ' + (i + 1) + ' : même club des deux côtés'); return; }
      var id = SAISON + '-J' + j + '-' + a.club.id + '-' + b.club.id;
      if (seen[id]) { errors.push('Ligne ' + (i + 1) + ' : match en double'); return; }
      seen[id] = true;
      matchs.push({ id: id, saison: SAISON, journee: j, domicile: a.club.nom, domicileId: a.club.id, exterieur: b.club.nom, exterieurId: b.club.id, scoreD: parseInt(m[2], 10), scoreE: parseInt(m[3], 10) });
    });
    return { matchs: matchs, errors: errors };
  }

  /* ── Classement calculé : points, différence de buts, buts marqués, nom ── */
  function classement(clubs, matchs) {
    var t = {};
    clubs.forEach(function (c) { t[c.id] = { id: c.id, nom: c.nom, J: 0, V: 0, N: 0, D: 0, BP: 0, BC: 0, Pts: 0 }; });
    matchs.forEach(function (m) {
      var a = t[m.domicileId], b = t[m.exterieurId]; if (!a || !b) return;
      a.J++; b.J++; a.BP += m.scoreD; a.BC += m.scoreE; b.BP += m.scoreE; b.BC += m.scoreD;
      if (m.scoreD > m.scoreE) { a.V++; a.Pts += 3; b.D++; }
      else if (m.scoreD < m.scoreE) { b.V++; b.Pts += 3; a.D++; }
      else { a.N++; b.N++; a.Pts++; b.Pts++; }
    });
    return Object.keys(t).map(function (k) { t[k].Diff = t[k].BP - t[k].BC; return t[k]; }).sort(function (x, y) {
      return (y.Pts - x.Pts) || (y.Diff - x.Diff) || (y.BP - x.BP) || x.nom.localeCompare(y.nom);
    });
  }

  function tableHtml(rows) {
    return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="text-align:left;color:#555"><th>#</th><th>Club</th><th>J</th><th>V</th><th>N</th><th>D</th><th>BP</th><th>BC</th><th>Diff</th><th>Pts</th></tr>' +
      rows.map(function (r, i) {
        return '<tr style="border-top:1px solid #e5e7eb"><td>' + (i + 1) + '</td><td><b>' + esc(r.nom) + '</b></td><td>' + r.J + '</td><td>' + r.V + '</td><td>' + r.N + '</td><td>' + r.D + '</td><td>' + r.BP + '</td><td>' + r.BC + '</td><td>' + r.Diff + '</td><td><b>' + r.Pts + '</b></td></tr>';
      }).join('') + '</table></div>';
  }

  /* ── Affichage public (caché tant qu'aucune donnée n'est enregistrée) ── */
  async function renderPublic() {
    var host = document.getElementById('d1-public');
    if (!host) return;
    try {
      var cl = await list(C_CLUBS), ms = await list(C_MATCHS);
      if (!cl.length || !ms.length) { host.style.display = 'none'; return; }
      var last = ms.reduce(function (a, m) { return Math.max(a, m.journee || 0); }, 0);
      var lm = ms.filter(function (m) { return m.journee === last; });
      host.style.display = '';
      host.innerHTML = '<h3 style="margin:0 0 8px">⚽ National-Foot 1 — saison ' + SAISON + '</h3>' + tableHtml(classement(cl, ms)) +
        '<h4 style="margin:14px 0 6px">Journée ' + last + '</h4>' +
        lm.map(function (m) { return '<div style="padding:4px 0">' + esc(m.domicile) + ' <b>' + m.scoreD + ' - ' + m.scoreE + '</b> ' + esc(m.exterieur) + '</div>'; }).join('') +
        '<p style="font-size:11px;color:#666;margin-top:10px">Résultats saisis par l\u2019administration à partir des communiqués officiels de la Linafp et de la presse. Classement calculé (points, différence de buts, buts marqués) : il peut différer du classement officiel.</p>';
    } catch (e) { host.style.display = 'none'; }
  }

  /* ── Panneau administrateur ── */
  function open() {
    if (!isAdmin()) return;
    if (document.getElementById('d1-panel')) return;
    var o = document.createElement('div');
    o.id = 'd1-panel';
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);overflow:auto;padding:12px';
    o.innerHTML = '<div style="background:#fff;color:#111;max-width:640px;margin:0 auto;border-radius:14px;padding:16px;font-size:13px">' +
      '<h3 style="margin:0 0 6px">⚽ National-Foot 1 — saison ' + SAISON + '</h3>' +
      '<p style="margin:0 0 10px;color:#555">Colle les informations officielles (Linafp, communiqués, presse). Rien n\u2019est enregistré avant « Appliquer ».</p>' +
      '<b>1. Clubs</b> <span style="color:#666">(un par ligne : Nom | Ville | alias facultatifs)</span>' +
      '<textarea id="d1-clubs" rows="9" style="width:100%;box-sizing:border-box;font-size:12px"></textarea>' +
      '<b>2. Résultats</b> <span style="color:#666">(J1 puis une ligne par match : Mangasport 3-1 Mounana)</span>' +
      '<textarea id="d1-res" rows="9" style="width:100%;box-sizing:border-box;font-size:12px"></textarea>' +
      '<div style="display:flex;gap:8px;margin:10px 0"><button id="d1-prev" type="button">🔍 Aperçu</button><button id="d1-apply" type="button" disabled>✅ Appliquer</button><button id="d1-close" type="button" style="margin-left:auto">Fermer</button></div>' +
      '<div id="d1-out" style="font-size:12px"></div></div>';
    document.body.appendChild(o);
    var $ = function (s) { return o.querySelector(s); };
    var state = null;
    $('#d1-close').onclick = function () { o.remove(); };

    (async function prefill() {
      try {
        var cl = await list(C_CLUBS), ms = await list(C_MATCHS);
        if (cl.length) {
          $('#d1-clubs').value = cl.map(function (c) { return c.nom + ' | ' + (c.ville || '') + (c.alias && c.alias.length ? ' | ' + c.alias.join(', ') : ''); }).join('\n');
        } else {
          var d = w.GSC_GABON_SPORTS_DATA && w.GSC_GABON_SPORTS_DATA.CLUBS_D1_FOOTBALL_2025_2026;
          if (d) $('#d1-clubs').value = d.map(function (c) { return c.nom + ' | ' + (c.ville || ''); }).join('\n');
          $('#d1-out').innerHTML = '<div style="color:#b45309">⚠️ Liste préremplie avec la saison 2025-2026 : corrige-la (clubs relégués ou promus) avant d\u2019appliquer.</div>';
        }
        if (ms.length) {
          ms.sort(function (a, b) { return (a.journee - b.journee) || a.id.localeCompare(b.id); });
          var jj = 0, ls = [];
          ms.forEach(function (m) { if (m.journee !== jj) { jj = m.journee; ls.push('J' + jj); } ls.push(m.domicile + ' ' + m.scoreD + '-' + m.scoreE + ' ' + m.exterieur); });
          $('#d1-res').value = ls.join('\n');
        }
      } catch (e) { /* base indisponible : saisie manuelle possible */ }
    })();

    $('#d1-prev').onclick = function () {
      var clubs = parseClubs($('#d1-clubs').value), r = parseMatchs($('#d1-res').value, clubs), h = '';
      if (clubs.length !== 14) h += '<div style="color:#b45309">⚠️ ' + clubs.length + ' club(s) dans la liste (le championnat en compte 14).</div>';
      if (r.errors.length) h += '<div style="color:#b91c1c"><b>À corriger :</b><br>' + r.errors.map(esc).join('<br>') + '</div>';
      h += '<div style="margin:6px 0">' + clubs.length + ' club(s), ' + r.matchs.length + ' match(s) lu(s).</div>';
      if (clubs.length) h += tableHtml(classement(clubs, r.matchs));
      $('#d1-out').innerHTML = h;
      state = (!r.errors.length && clubs.length) ? { clubs: clubs, matchs: r.matchs } : null;
      $('#d1-apply').disabled = !state;
    };
    $('#d1-apply').onclick = async function () {
      if (!state || !isAdmin()) return;
      this.disabled = true; $('#d1-out').insertAdjacentHTML('afterbegin', '<div>⏳ Enregistrement…</div>');
      try {
        await auth();
        var stamp = new Date(), src = 'Saisie admin (Linafp / presse)';
        var jobs = state.clubs.map(function (c) { return put(C_CLUBS, SAISON + '-' + c.id, { id: c.id, saison: SAISON, nom: c.nom, ville: c.ville, alias: c.alias, source: src, updatedAt: stamp }); })
          .concat(state.matchs.map(function (m) { var d = {}; Object.keys(m).forEach(function (k) { d[k] = m[k]; }); d.source = src; d.updatedAt = stamp; return put(C_MATCHS, m.id, d); }));
        var res = await Promise.allSettled(jobs), ko = res.filter(function (x) { return x.status === 'rejected'; });
        $('#d1-out').innerHTML = ko.length ? '<div style="color:#b91c1c">⛔ ' + ko.length + ' écriture(s) refusée(s) : vérifie que les règles Firestore sont publiées et que tu es connecté avec le compte administrateur.</div>' : '<div style="color:#15803d">✅ ' + res.length + ' enregistrement(s) effectué(s).</div>';
        renderPublic();
      } catch (e) { $('#d1-out').innerHTML = '<div style="color:#b91c1c">⚠️ ' + esc((e && e.message) || e) + '</div>'; }
    };
  }

  /* ── Boutons : accueil et onglet du tableau de bord (visibles seulement pour l'administrateur) ── */
  function mount() {
    var show = isAdmin();
    var home = document.getElementById('d1-home-wrap');
    if (!home) {
      var prev = document.getElementById('latest-news-preview'), card = prev && prev.closest ? prev.closest('.card') : null;
      if (card) {
        home = document.createElement('div'); home.id = 'd1-home-wrap'; home.style.cssText = 'display:none;margin:0 0 16px';
        home.innerHTML = '<button type="button" style="width:100%;padding:14px 16px;border:none;border-radius:12px;background:#009E60;color:#fff;font-weight:800;font-size:15px;cursor:pointer">⚽ Mettre à jour le championnat (National-Foot 1)</button>';
        home.firstChild.onclick = open;
        var after = document.getElementById('news-sync-wrap') || card;
        after.insertAdjacentElement('afterend', home);
      }
    }
    if (home) home.style.display = show ? '' : 'none';
    var tabs = document.querySelector('.admin-tabs'), tab = document.getElementById('d1-admin-tab');
    if (tabs && !tab) {
      tab = document.createElement('button'); tab.id = 'd1-admin-tab'; tab.className = 'admin-tab'; tab.type = 'button'; tab.style.display = 'none';
      tab.textContent = '⚽ National-Foot'; tab.onclick = open; tabs.appendChild(tab);
    }
    if (tab) tab.style.display = show ? '' : 'none';
    var cal = document.getElementById('view-calendrier');
    if (cal && !document.getElementById('d1-public')) {
      var p = document.createElement('div'); p.id = 'd1-public'; p.className = 'card'; p.style.cssText = 'display:none;margin:12px;padding:14px';
      cal.appendChild(p); renderPublic();
    }
  }

  w.GSCFootballD1 = { open: open, renderPublic: renderPublic, _t: { parseClubs: parseClubs, parseMatchs: parseMatchs, classement: classement, findClub: findClub } };
  if (typeof document !== 'undefined') {
    var go = function () { mount(); setInterval(mount, 1500); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})(typeof window !== 'undefined' ? window : globalThis);
