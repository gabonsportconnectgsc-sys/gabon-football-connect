/* GSC-FOOTBALL-SYNC.JS v2 — GDJ National Foot 1 : calendrier officiel LINAFP, résultats, classement calculé.
   Admin seulement (compte gabonsportconnectgsc@gmail.com). Rien n'est enregistré sans action de l'administrateur.
   Collections : d1Clubs, d1Matchs (lecture publique, écriture réservée à cet e-mail). Données du calendrier : gsc-nf1-calendrier.js. */
(function (w) {
  'use strict';
  var ADMIN_EMAIL = 'gabonsportconnectgsc@gmail.com', SAISON = '2026-2027', C_CLUBS = 'd1Clubs', C_MATCHS = 'd1Matchs', ARCH = 'archive-' + SAISON;
  var NOM = 'GDJ National Foot 1';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function slug(s) { return norm(s).replace(/ /g, '-'); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isPlayed(m) { return isNum(m.scoreD) && isNum(m.scoreE); }
  function fd(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return '';
    try { return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return d; }
  }
  function todayIso() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }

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
  async function runOps(ops, progress) {
    var ko = 0;
    for (var i = 0; i < ops.length; i += 20) {
      var res = await Promise.allSettled(ops.slice(i, i + 20).map(function (op) { return put(op.col, op.id, op.data); }));
      ko += res.filter(function (x) { return x.status === 'rejected'; }).length;
      if (progress) progress(Math.min(i + 20, ops.length), ops.length);
    }
    return ko;
  }

  /* ── Calendrier officiel LINAFP (gsc-nf1-calendrier.js) ── */
  function buildOfficial() {
    var cal = w.GSC_NF1; if (!cal) return null;
    var clubs = cal.clubs.map(function (c) { return { id: slug(c.nom), code: c.code, nom: c.nom, court: c.court, province: c.province, ville: '', alias: c.alias || [] }; });
    var by = {}; clubs.forEach(function (c) { by[c.code] = c; });
    var matchs = [];
    cal.journees.forEach(function (j) {
      j.matchs.forEach(function (p) {
        var d = by[p[0]], e = by[p[1]];
        matchs.push({ id: SAISON + '-J' + j.n + '-' + d.id + '-' + e.id, saison: SAISON, journee: j.n, phase: j.phase, domicile: d.nom, domicileId: d.id, exterieur: e.nom, exterieurId: e.id,
          date: j.date, dateInitiale: j.date, heure: '', statut: 'prevu', scoreD: null, scoreE: null, note: j.noteDate || '', manuel: false });
      });
    });
    return { clubs: clubs, matchs: matchs };
  }

  /* Plan de synchronisation : crée les clubs et matchs manquants, conserve dates/scores déjà saisis,
     reprend les scores de l'ancien essai (v1) en corrigeant le côté domicile, archive le reste (jamais de suppression). */
  function syncPlan(exClubs, exMatchs) {
    var off = buildOfficial(); if (!off) return null;
    var ops = [], stamp = new Date(), src = 'Calendrier officiel LINAFP (v6) — ' + NOM, offM = {}, offC = {}, exById = {};
    exMatchs.forEach(function (m) { exById[m.id] = m; });
    var legacy = exMatchs.filter(function (m) { return m.date === undefined && isPlayed(m); });
    off.clubs.forEach(function (c) {
      offC[c.id] = 1;
      ops.push({ col: C_CLUBS, id: SAISON + '-' + c.id, data: { id: c.id, saison: SAISON, nom: c.nom, court: c.court, province: c.province, ville: '', alias: c.alias, source: src, updatedAt: stamp } });
    });
    off.matchs.forEach(function (fx) {
      offM[fx.id] = 1;
      var d = Object.assign({}, fx), ex = exById[fx.id];
      if (ex && ex.date !== undefined) {
        ['date', 'heure', 'statut', 'scoreD', 'scoreE', 'note', 'dateInitiale'].forEach(function (k) { if (ex[k] !== undefined) d[k] = ex[k]; });
      } else {
        legacy.forEach(function (l) {
          if (l.domicileId === fx.domicileId && l.exterieurId === fx.exterieurId) { d.scoreD = l.scoreD; d.scoreE = l.scoreE; d.statut = 'joue'; d.note = ''; }
          else if (l.domicileId === fx.exterieurId && l.exterieurId === fx.domicileId) { d.scoreD = l.scoreE; d.scoreE = l.scoreD; d.statut = 'joue'; d.note = ''; }
        });
      }
      d.source = src; d.updatedAt = stamp;
      ops.push({ col: C_MATCHS, id: d.id, data: d });
    });
    exMatchs.forEach(function (m) { if (!offM[m.id] && m.manuel !== true) ops.push({ col: C_MATCHS, id: m.id, data: Object.assign({}, m, { saison: ARCH, archivedAt: stamp }) }); });
    exClubs.forEach(function (c) { if (!offC[c.id]) ops.push({ col: C_CLUBS, id: SAISON + '-' + c.id, data: Object.assign({}, c, { saison: ARCH, archivedAt: stamp }) }); });
    return { ops: ops, nbClubs: off.clubs.length, nbMatchs: off.matchs.length };
  }

  /* ── Rapprochement d'un nom de club : exact, alias, ou fragment unique ; sinon erreur ── */
  function findClub(name, clubs) {
    var n = norm(name), exact = [], part = [];
    if (!n) return { err: 'nom vide' };
    clubs.forEach(function (c) {
      var names = [c.nom, c.court].concat(c.alias || []).map(norm).filter(Boolean);
      if (names.indexOf(n) >= 0) exact.push(c);
      else if (names.some(function (x) { return x.indexOf(n) >= 0 || n.indexOf(x) >= 0; })) part.push(c);
    });
    if (exact.length === 1) return { club: exact[0] };
    if (exact.length > 1) return { err: '« ' + name + ' » est ambigu' };
    if (part.length === 1) return { club: part[0] };
    if (part.length > 1) return { err: '« ' + name + ' » est ambigu (' + part.map(function (c) { return c.nom; }).join(', ') + ')' };
    return { err: '« ' + name + ' » est inconnu dans la liste des clubs' };
  }

  /* ── Résultats collés : « J3 » puis « Club A 2-1 Club B » → mis sur le match prévu (dans un sens ou l'autre) ── */
  function parseResults(text, clubs, matchs) {
    var res = [], errors = [], warns = [], j = 0, seen = {};
    String(text || '').split(/\r?\n/).forEach(function (raw, i) {
      var l = raw.trim(); if (!l) return;
      var h = /^(?:j|journ[ée]e)\s*(\d+)\s*(.*)$/i.exec(l);
      if (h) { j = parseInt(h[1], 10); l = h[2].trim(); if (!l) return; }
      var m = /^(.*?)\s+(\d{1,2})\s*[-–:]\s*(\d{1,2})\s+(.+)$/.exec(l), n = 'Ligne ' + (i + 1) + ' : ';
      if (!m) { errors.push('Ligne ' + (i + 1) + ' illisible : ' + raw.trim()); return; }
      var a = findClub(m[1], clubs), b = findClub(m[4], clubs);
      if (a.err) { errors.push(n + a.err); return; }
      if (b.err) { errors.push(n + b.err); return; }
      if (a.club.id === b.club.id) { errors.push(n + 'même club des deux côtés'); return; }
      if (!j) { errors.push(n + 'précise d\u2019abord la journée (ex. J3)'); return; }
      var cands = matchs.filter(function (x) { return (x.domicileId === a.club.id && x.exterieurId === b.club.id) || (x.domicileId === b.club.id && x.exterieurId === a.club.id); });
      var fx = cands.filter(function (x) { return x.journee === j; })[0] || cands.filter(function (x) { return !isPlayed(x); })[0];
      if (!fx) { errors.push(n + 'aucun match à saisir entre ' + a.club.nom + ' et ' + b.club.nom + ' (utilise « Ajouter un match »)'); return; }
      var sw = fx.domicileId !== a.club.id;
      if (seen[fx.id]) { errors.push(n + 'match en double'); return; }
      seen[fx.id] = 1;
      if (fx.journee !== j) warns.push(n + 'ce match est prévu en J' + fx.journee + ' (tu as écrit J' + j + ') : enregistré en J' + fx.journee);
      var sa = parseInt(m[2], 10), sb = parseInt(m[3], 10);
      res.push({ fx: fx, scoreD: sw ? sb : sa, scoreE: sw ? sa : sb });
    });
    return { results: res, errors: errors, warns: warns };
  }

  /* ── Classement calculé : points, différence de buts, buts marqués, nom (seuls les matchs joués comptent) ── */
  function classement(clubs, matchs) {
    var t = {};
    clubs.forEach(function (c) { t[c.id] = { id: c.id, nom: c.nom, J: 0, V: 0, N: 0, D: 0, BP: 0, BC: 0, Pts: 0 }; });
    matchs.forEach(function (m) {
      if (!isPlayed(m)) return;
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

  function sortM(ms) { return ms.sort(function (a, b) { return (a.journee - b.journee) || String(a.date || '').localeCompare(String(b.date || '')) || a.id.localeCompare(b.id); }); }
  function journeesOf(ms) {
    var js = {};
    ms.forEach(function (m) { var d = js[m.journee]; if (!d) d = js[m.journee] = { n: m.journee, date: '' }; if (m.date && (!d.date || m.date < d.date)) d.date = m.date; });
    return Object.keys(js).map(function (k) { return js[k]; }).sort(function (a, b) { return a.n - b.n; });
  }
  function currentJournee(ms) {
    var js = journeesOf(ms), t = todayIso(), cur = js.length ? js[0].n : 1;
    js.forEach(function (j) { if (j.date && j.date <= t) cur = j.n; });
    return cur;
  }
  function shortName(id, fallback, clubs) {
    for (var i = 0; i < clubs.length; i++) if (clubs[i].id === id) return clubs[i].court || clubs[i].nom;
    return fallback;
  }
  function dateInfo(m) {
    if (m.statut === 'reporte') return '<span style="color:#b45309">⏸ Reporté — date à fixer</span>';
    var s = fd(m.date) + (m.heure ? ' · ' + esc(m.heure) : '');
    if (m.dateInitiale && m.date && m.date !== m.dateInitiale) s += ' <span style="color:#b45309">(déplacé, initialement ' + fd(m.dateInitiale) + ')</span>';
    if (m.note) s += ' <span style="color:#6b7280">· ' + esc(m.note) + '</span>';
    return s || 'Date à fixer';
  }

  /* ── Affichage public (caché tant qu'aucune donnée n'est enregistrée) ── */
  var PUB = null;
  function drawPublic(host) {
    var js = journeesOf(PUB.ms), idx = 0;
    js.forEach(function (j, i) { if (j.n === PUB.j) idx = i; });
    var jn = js[idx].n, list = PUB.ms.filter(function (m) { return m.journee === jn; });
    var first = list.reduce(function (a, m) { return (m.date && (!a || m.date < a)) ? m.date : a; }, '');
    host.innerHTML = '<h3 style="margin:0 0 2px">⚽ ' + NOM + ' — saison ' + SAISON + '</h3>' +
      '<div style="font-size:11px;color:#6b7280;margin-bottom:8px">Championnat de 1re division · LINAFP · Partenaire titre : La Gabonaise des Jeux (GDJ)</div>' +
      tableHtml(classement(PUB.cl, PUB.ms)) +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin:14px 0 6px"><button type="button" data-pj="-1" style="padding:6px 12px"' + (idx === 0 ? ' disabled' : '') + '>◀</button>' +
      '<div style="text-align:center"><h4 style="margin:0">Journée ' + jn + ' / ' + js[js.length - 1].n + '</h4><div style="font-size:11px;color:#6b7280">' + esc(fd(first)) + '</div></div>' +
      '<button type="button" data-pj="1" style="padding:6px 12px"' + (idx === js.length - 1 ? ' disabled' : '') + '>▶</button></div>' +
      list.map(function (m) {
        var mid = isPlayed(m) ? '<b>' + m.scoreD + ' - ' + m.scoreE + '</b>' : '<span style="color:#6b7280">vs</span>';
        return '<div style="padding:6px 0;border-top:1px solid #f1f5f9"><div style="display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center"><div style="text-align:right">' + esc(shortName(m.domicileId, m.domicile, PUB.cl)) + '</div><div>' + mid + '</div><div>' + esc(shortName(m.exterieurId, m.exterieur, PUB.cl)) + '</div></div>' +
          '<div style="text-align:center;font-size:11px;color:#6b7280;margin-top:2px">' + dateInfo(m) + '</div></div>';
      }).join('') +
      '<p style="font-size:11px;color:#666;margin-top:10px">Calendrier officiel de la LINAFP ; dates susceptibles d\u2019évoluer (reports, matchs en retard) et résultats saisis par l\u2019administration à partir des communiqués officiels et de la presse. Classement calculé (points, différence de buts, buts marqués) : il peut différer du classement officiel.</p>';
    if (!host._d1b) {
      host._d1b = 1;
      host.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-pj]'); if (!b || !PUB) return;
        var js2 = journeesOf(PUB.ms), k = 0; js2.forEach(function (j, i) { if (j.n === PUB.j) k = i; });
        k = Math.max(0, Math.min(js2.length - 1, k + parseInt(b.getAttribute('data-pj'), 10)));
        PUB.j = js2[k].n; drawPublic(host);
      });
    }
  }
  async function renderPublic() {
    var host = document.getElementById('d1-public');
    if (!host) return;
    try {
      var cl = await list(C_CLUBS), ms = sortM(await list(C_MATCHS));
      if (!cl.length || !ms.length) { host.style.display = 'none'; return; }
      host.style.display = '';
      PUB = { cl: cl, ms: ms, j: currentJournee(ms) };
      drawPublic(host);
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
      '<div style="display:flex;gap:8px;align-items:flex-start"><h3 style="margin:0 0 6px;flex:1">⚽ ' + NOM + ' — saison ' + SAISON + '</h3><button id="d1-close" type="button">Fermer</button></div>' +
      '<div id="d1-state" style="margin:4px 0 8px;color:#374151"></div>' +
      '<button id="d1-load" type="button" style="width:100%;padding:10px;border:none;border-radius:10px;background:#009E60;color:#fff;font-weight:700">📥 Charger / compléter le calendrier officiel LINAFP</button>' +
      '<div id="d1-out" style="font-size:12px;margin:8px 0"></div>' +
      '<div id="d1-jwrap" style="display:none"><div style="display:flex;gap:6px;align-items:center;margin:8px 0"><button id="d1-prev" type="button" style="padding:6px 12px">◀</button><select id="d1-jsel" style="flex:1;padding:6px"></select><button id="d1-next" type="button" style="padding:6px 12px">▶</button></div>' +
      '<div id="d1-list"></div></div>' +
      '<details id="d1-addbox" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">➕ Ajouter un match manuellement</summary>' +
      '<div style="display:grid;gap:6px;margin-top:8px"><label>Journée <input id="d1-aj" type="number" min="1" max="99" style="width:60px"></label>' +
      '<label>Domicile <select id="d1-ad" style="width:100%"></select></label><label>Extérieur <select id="d1-ae" style="width:100%"></select></label>' +
      '<div style="display:flex;gap:6px"><input id="d1-adate" type="date" style="flex:1"><input id="d1-aheure" type="time"></div><input id="d1-anote" placeholder="Note (ex. match en retard de la J2)" maxlength="80">' +
      '<button id="d1-add" type="button" style="padding:8px">Ajouter</button></div></details>' +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">📋 Coller des résultats (J3 puis une ligne par match)</summary>' +
      '<textarea id="d1-res" rows="7" placeholder="J3&#10;CF Mounana 2-0 US Bitam" style="width:100%;box-sizing:border-box;font-size:12px;margin-top:8px"></textarea>' +
      '<div style="display:flex;gap:8px;margin:8px 0"><button id="d1-rprev" type="button">🔍 Aperçu</button><button id="d1-rapply" type="button" disabled>✅ Appliquer</button></div><div id="d1-rout" style="font-size:12px"></div></details></div>';
    document.body.appendChild(o);
    var $ = function (s) { return o.querySelector(s); };
    var S = { clubs: [], matchs: [], j: 1 }, R = null;
    function msg(h, c) { $('#d1-out').innerHTML = h ? '<div style="color:' + (c || '#374151') + '">' + h + '</div>' : ''; }
    function opt(sel, items, cur) { sel.innerHTML = items.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(cur) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }

    function draw() {
      var played = S.matchs.filter(isPlayed).length, full = S.clubs.length === 14 && S.matchs.length >= 182 && !S.matchs.some(function (m) { return m.date === undefined; });
      $('#d1-state').innerHTML = S.matchs.length ? S.clubs.length + ' club(s) · ' + S.matchs.length + ' match(s) · ' + played + ' joué(s)' + (full ? '' : '<div style="color:#b45309;margin-top:4px">⚠️ Calendrier officiel incomplet ou ancien : touche « Charger / compléter ».</div>') : '<div style="color:#b45309">⚠️ Aucun calendrier enregistré : touche « Charger / compléter le calendrier officiel ».</div>';
      var js = journeesOf(S.matchs);
      $('#d1-jwrap').style.display = js.length ? '' : 'none';
      if (!js.length) return;
      if (!js.some(function (j) { return j.n === S.j; })) S.j = currentJournee(S.matchs);
      opt($('#d1-jsel'), js.map(function (j) { return [j.n, 'J' + j.n + (j.date ? ' — ' + fd(j.date) : '')]; }), S.j);
      var cname = function (id) { return shortName(id, id, S.clubs); };
      $('#d1-list').innerHTML = S.matchs.filter(function (m) { return m.journee === S.j; }).map(function (m) {
        var st = m.statut || (isPlayed(m) ? 'joue' : 'prevu'), num = 'style="width:44px;text-align:center" type="number" min="0" max="99"';
        return '<div data-mid="' + esc(m.id) + '" style="border:1px solid #e5e7eb;border-radius:10px;padding:8px;margin:6px 0">' +
          '<div style="display:grid;grid-template-columns:1fr auto auto auto 1fr;gap:6px;align-items:center"><b style="text-align:right">' + esc(cname(m.domicileId)) + '</b>' +
          '<input class="sd" ' + num + ' value="' + (isNum(m.scoreD) ? m.scoreD : '') + '"><span>-</span><input class="se" ' + num + ' value="' + (isNum(m.scoreE) ? m.scoreE : '') + '"><b>' + esc(cname(m.exterieurId)) + '</b></div>' +
          '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input class="dt" type="date" value="' + esc(m.date || '') + '"><input class="hr" type="time" value="' + esc(m.heure || '') + '">' +
          '<select class="st"><option value="prevu"' + (st === 'prevu' ? ' selected' : '') + '>À jouer</option><option value="joue"' + (st === 'joue' ? ' selected' : '') + '>Joué</option><option value="reporte"' + (st === 'reporte' ? ' selected' : '') + '>Reporté (date à fixer)</option></select></div>' +
          '<input class="nt" placeholder="Note (ex. déplacé pour raison de stade)" maxlength="80" value="' + esc(m.note || '') + '" style="width:100%;box-sizing:border-box;margin-top:6px">' +
          '<div style="display:flex;gap:8px;margin-top:6px;align-items:center"><button type="button" data-act="save" data-id="' + esc(m.id) + '">💾 Enregistrer</button>' +
          (m.manuel ? '<button type="button" data-act="del" data-id="' + esc(m.id) + '">🗑 Retirer</button><span style="color:#6b7280;font-size:11px">ajouté manuellement</span>' : '') + '</div></div>';
      }).join('');
      var cs = S.clubs.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); }).map(function (c) { return [c.id, c.nom]; });
      var keepD = $('#d1-ad').value, keepE = $('#d1-ae').value;
      opt($('#d1-ad'), cs, keepD); opt($('#d1-ae'), cs, keepE || (cs[1] && cs[1][0]));
      if (!$('#d1-aj').value) $('#d1-aj').value = S.j;
    }
    async function reload() { S.clubs = await list(C_CLUBS); S.matchs = sortM(await list(C_MATCHS)); draw(); }

    $('#d1-close').onclick = function () { o.remove(); };
    $('#d1-prev').onclick = function () { S.j = Math.max(1, S.j - 1); draw(); };
    $('#d1-next').onclick = function () { S.j = S.j + 1; draw(); };
    $('#d1-jsel').onchange = function () { S.j = parseInt(this.value, 10); draw(); };

    $('#d1-load').onclick = async function () {
      if (!isAdmin()) return;
      var plan = syncPlan(S.clubs, S.matchs);
      if (!plan) { msg('⛔ Données du calendrier introuvables (gsc-nf1-calendrier.js).', '#b91c1c'); return; }
      if (!confirm('Charger le calendrier officiel LINAFP (' + plan.nbClubs + ' clubs, ' + plan.nbMatchs + ' matchs) ?\n\nLes dates, scores et reports déjà saisis, ainsi que les matchs ajoutés à la main, sont conservés.')) return;
      this.disabled = true;
      try {
        await auth();
        var ko = await runOps(plan.ops, function (a, b) { msg('⏳ Enregistrement… ' + a + ' / ' + b); });
        await reload(); renderPublic();
        msg(ko ? '⛔ ' + ko + ' écriture(s) refusée(s) : vérifie que les règles Firestore sont publiées et que tu es connecté avec le compte administrateur.' : '✅ Calendrier officiel enregistré (' + plan.ops.length + ' enregistrements).', ko ? '#b91c1c' : '#15803d');
      } catch (e) { msg('⚠️ ' + esc((e && e.message) || e), '#b91c1c'); }
      this.disabled = false;
    };

    o.addEventListener('click', async function (e) {
      var b = e.target.closest && e.target.closest('[data-act]'); if (!b || !isAdmin()) return;
      var id = b.getAttribute('data-id'), m = S.matchs.filter(function (x) { return x.id === id; })[0]; if (!m) return;
      var card = b.closest('[data-mid]');
      try {
        if (b.getAttribute('data-act') === 'save') {
          var sd = card.querySelector('.sd').value.trim(), se = card.querySelector('.se').value.trim(), st = card.querySelector('.st').value;
          if ((sd === '') !== (se === '')) { msg('⚠️ Saisis les deux scores, ou aucun.', '#b45309'); return; }
          if (sd !== '' && (!/^\d{1,2}$/.test(sd) || !/^\d{1,2}$/.test(se))) { msg('⚠️ Score invalide (0 à 99).', '#b45309'); return; }
          if (sd !== '' && st === 'reporte') { msg('⚠️ Un match reporté n\u2019a pas de score : efface les deux scores.', '#b45309'); return; }
          if (sd !== '') st = 'joue'; else if (st === 'joue') { msg('⚠️ Statut « Joué » : saisis le score, ou choisis « À jouer » / « Reporté ».', '#b45309'); return; }
          var d = Object.assign({}, m, { scoreD: sd === '' ? null : parseInt(sd, 10), scoreE: se === '' ? null : parseInt(se, 10), date: card.querySelector('.dt').value, heure: card.querySelector('.hr').value, statut: st, note: card.querySelector('.nt').value.trim(), source: 'Saisie admin', updatedAt: new Date() });
          if (st === 'reporte' && !d.dateInitiale) d.dateInitiale = m.date || '';
          await auth(); await put(C_MATCHS, m.id, d);
          S.matchs[S.matchs.indexOf(m)] = d; draw(); renderPublic(); msg('✅ Match enregistré.', '#15803d');
        } else if (b.getAttribute('data-act') === 'del') {
          if (!m.manuel) return;
          if (!confirm('Retirer ce match ajouté manuellement ?')) return;
          await auth(); await put(C_MATCHS, m.id, Object.assign({}, m, { saison: ARCH, archivedAt: new Date() }));
          await reload(); renderPublic(); msg('✅ Match retiré.', '#15803d');
        }
      } catch (er) { msg('⛔ ' + esc((er && er.message) || er) + ' — vérifie ta connexion et tes droits.', '#b91c1c'); }
    });

    $('#d1-add').onclick = async function () {
      if (!isAdmin()) return;
      var j = parseInt($('#d1-aj').value, 10), dm = $('#d1-ad').value, ex = $('#d1-ae').value;
      if (!(j >= 1 && j <= 99)) { msg('⚠️ Indique le numéro de journée.', '#b45309'); return; }
      if (!dm || !ex || dm === ex) { msg('⚠️ Choisis deux clubs différents.', '#b45309'); return; }
      var id = SAISON + '-J' + j + '-' + dm + '-' + ex;
      if (S.matchs.some(function (x) { return x.id === id; })) { msg('⚠️ Ce match existe déjà en J' + j + ' : modifie-le dans la liste.', '#b45309'); return; }
      var dup = S.matchs.filter(function (x) { return x.domicileId === dm && x.exterieurId === ex; })[0];
      if (dup && !confirm('Ce match existe déjà en J' + dup.journee + ' (un match déplacé se modifie plutôt dans sa journée). L\u2019ajouter quand même ?')) return;
      var cn = function (cid) { return S.clubs.filter(function (c) { return c.id === cid; })[0].nom; }, date = $('#d1-adate').value;
      var d = { id: id, saison: SAISON, journee: j, phase: '', domicile: cn(dm), domicileId: dm, exterieur: cn(ex), exterieurId: ex, date: date, dateInitiale: date, heure: $('#d1-aheure').value, statut: 'prevu', scoreD: null, scoreE: null, note: $('#d1-anote').value.trim(), manuel: true, source: 'Ajout manuel admin', updatedAt: new Date() };
      try { await auth(); await put(C_MATCHS, id, d); S.matchs = sortM(S.matchs.concat([d])); S.j = j; draw(); renderPublic(); msg('✅ Match ajouté en J' + j + '.', '#15803d'); } catch (er) { msg('⛔ ' + esc((er && er.message) || er), '#b91c1c'); }
    };

    $('#d1-rprev').onclick = function () {
      R = parseResults($('#d1-res').value, S.clubs, S.matchs);
      var h = '';
      if (R.errors.length) h += '<div style="color:#b91c1c"><b>À corriger :</b><br>' + R.errors.map(esc).join('<br>') + '</div>';
      if (R.warns.length) h += '<div style="color:#b45309">' + R.warns.map(esc).join('<br>') + '</div>';
      h += '<div style="margin:6px 0">' + R.results.length + ' résultat(s) lu(s).</div>';
      if (R.results.length) {
        var by = {}; R.results.forEach(function (x) { by[x.fx.id] = x; });
        h += tableHtml(classement(S.clubs, S.matchs.map(function (m) { return by[m.id] ? Object.assign({}, m, { scoreD: by[m.id].scoreD, scoreE: by[m.id].scoreE }) : m; })));
      }
      $('#d1-rout').innerHTML = h;
      $('#d1-rapply').disabled = !!R.errors.length || !R.results.length;
    };
    $('#d1-rapply').onclick = async function () {
      if (!R || R.errors.length || !isAdmin()) return;
      this.disabled = true; $('#d1-rout').insertAdjacentHTML('afterbegin', '<div>⏳ Enregistrement…</div>');
      try {
        await auth();
        var stamp = new Date(), ops = R.results.map(function (x) { return { col: C_MATCHS, id: x.fx.id, data: Object.assign({}, x.fx, { scoreD: x.scoreD, scoreE: x.scoreE, statut: 'joue', note: '', source: 'Saisie admin (Linafp / presse)', updatedAt: stamp }) }; });
        var ko = await runOps(ops);
        await reload(); renderPublic();
        $('#d1-rout').innerHTML = ko ? '<div style="color:#b91c1c">⛔ ' + ko + ' écriture(s) refusée(s).</div>' : '<div style="color:#15803d">✅ ' + ops.length + ' résultat(s) enregistré(s).</div>';
      } catch (e) { $('#d1-rout').innerHTML = '<div style="color:#b91c1c">⚠️ ' + esc((e && e.message) || e) + '</div>'; }
    };

    (async function init() { try { await reload(); S.j = currentJournee(S.matchs); draw(); } catch (e) { msg('⚠️ Base indisponible pour le moment.', '#b45309'); draw(); } })();
  }

  /* ── Boutons : accueil et onglet du tableau de bord (visibles seulement pour l'administrateur) ── */
  function mount() {
    var show = isAdmin();
    var home = document.getElementById('d1-home-wrap');
    if (!home) {
      var prev = document.getElementById('latest-news-preview'), card = prev && prev.closest ? prev.closest('.card') : null;
      if (card) {
        home = document.createElement('div'); home.id = 'd1-home-wrap'; home.style.cssText = 'display:none;margin:0 0 16px';
        home.innerHTML = '<button type="button" style="width:100%;padding:14px 16px;border:none;border-radius:12px;background:#009E60;color:#fff;font-weight:800;font-size:15px;cursor:pointer">⚽ Mettre à jour le championnat (' + NOM + ')</button>';
        home.firstChild.onclick = open;
        var after = document.getElementById('news-sync-wrap') || card;
        after.insertAdjacentElement('afterend', home);
      }
    }
    if (home) home.style.display = show ? '' : 'none';
    var tabs = document.querySelector('.admin-tabs'), tab = document.getElementById('d1-admin-tab');
    if (tabs && !tab) {
      tab = document.createElement('button'); tab.id = 'd1-admin-tab'; tab.className = 'admin-tab'; tab.type = 'button'; tab.style.display = 'none';
      tab.textContent = '⚽ ' + NOM; tab.onclick = open; tabs.appendChild(tab);
    }
    if (tab) tab.style.display = show ? '' : 'none';
    var cal = document.getElementById('view-calendrier');
    if (cal && !document.getElementById('d1-public')) {
      var p = document.createElement('div'); p.id = 'd1-public'; p.className = 'card'; p.style.cssText = 'display:none;margin:12px;padding:14px';
      cal.appendChild(p); renderPublic();
    }
  }

  w.GSCFootballD1 = { open: open, renderPublic: renderPublic, _t: { buildOfficial: buildOfficial, syncPlan: syncPlan, parseResults: parseResults, classement: classement, findClub: findClub } };
  if (typeof document !== 'undefined') {
    var go = function () { mount(); setInterval(mount, 1500); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})(typeof window !== 'undefined' ? window : globalThis);
