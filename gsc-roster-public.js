/**
 * GSC-ROSTER-PUBLIC.JS - Page publique des effectifs d'un club + raccourcis du profil club
 * Lit rosters/{sid}_{saison}_{cat} (listes validees par l'admin uniquement).
 * Expose window.GSCRosterPublic.open(structureId), window.gscOpenMyRosters(), window.gscViewMyRosters()
 *
 * Confidentialite : le lien vers le compte (photo, fiche, QR) n'apparait que si la ligne est liee
 * a un compte inscrit ET autorisee (lienAutorise : adulte, ou mineur avec autorisation parentale).
 */
(function (window) {
  'use strict';
  var S = null;
  var actorCache = {};
  var rowCache = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) {
    if (!u) return '';
    try {
      if (typeof window.sanitizeUrl === 'function') return window.sanitizeUrl(u) || '';
    } catch (e) {}
    return /^(https?:\/\/|data:image\/)/i.test(u) ? u : '';
  }
  function isLogged() {
    return !!(window.userProfile || (window.auth && window.auth.currentUser));
  }

  async function fetchRosters(sid) {
    var out = {}, vis = ['public'];
    if (isLogged()) vis.push('membres');
    for (var i = 0; i < vis.length; i++) {
      try {
        var q = window.query(window.collection(window.db, 'rosters'),
          window.where('structureId', '==', sid),
          window.where('validation', '==', 'validated'),
          window.where('visibility', '==', vis[i]));
        var snap = await window.getDocs(q);
        snap.forEach(function (d) { out[d.id] = d.data(); });
      } catch (e) { /* requete membres refusee hors connexion : on ignore */ }
    }
    return Object.keys(out).map(function (id) { var r = out[id]; r._id = id; return r; });
  }

  async function getActor(uid) {
    if (!uid) return null;
    if (actorCache[uid] !== undefined) return actorCache[uid];
    var a = (window.allActors || []).find(function (x) { return (x.uid || x.id) === uid; }) || null;
    if (!a && window.db) {
      try {
        var d = await window.getDoc(window.doc(window.db, 'users', uid));
        if (d.exists()) { a = d.data(); a.uid = uid; }
      } catch (e) {}
    }
    actorCache[uid] = a;
    return a;
  }
  function photoOf(a) {
    if (!a) return '';
    return safeUrl(a.photoURL || (a.photo && String(a.photo).indexOf('data:') === 0 ? a.photo : ''));
  }
  function qrUrl(uid) {
    try { if (typeof window.buildQrUrl === 'function') return window.buildQrUrl(uid); } catch (e) {}
    return location.origin + location.pathname + '?actor=' + encodeURIComponent(uid);
  }

  /* ---- Rendu ---- */
  function uniq(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }); }

  function rowHtml(kind, x, r) {
    if (!x.photo && r && r.photos && r.photos[x.id]) x.photo = r.photos[x.id];
    var linked = !!(x.gscUid && x.lienAutorise && (kind === 's' || x.anneeNaissance));
    var age = (kind === 'j' && x.anneeNaissance) ? (new Date().getFullYear() - Number(x.anneeNaissance)) + ' ans' : '';
    var a = linked ? actorCache[x.gscUid] : null;
    var ph = (x.photo && x.detailAutorise !== false) ? safeUrl(x.photo) : (linked ? photoOf(a) : '');
    rowCache[x.id] = { x: x, kind: kind, r: r };
    var own = isOwnerOf(r);
    var name = kind === 'j'
      ? [x.prenom, x.nomAffiche].filter(Boolean).join(' ')
      : [x.prenom, x.nom].filter(Boolean).join(' ');
    var sub = kind === 'j'
      ? [age, x.poste, x.statut && x.statut !== 'Actif' ? x.statut : ''].filter(Boolean).join(' · ')
      : (x.role || '');
    var h = '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #8883">';
    if (ph) {
      h += '<img src="' + esc(ph) + '" alt="" data-a="' + (own ? 'setph' : 'photo') + '" data-id="' + esc(x.id) + '" data-u="' + esc(x.gscUid) + '" data-n="' + esc(name) +
        '" style="width:44px;height:44px;border-radius:50%;object-fit:cover;cursor:zoom-in;flex-shrink:0">';
    } else {
      h += '<div' + (own ? ' data-a="setph" data-id="' + esc(x.id) + '" title="Ajouter une photo"' : '') + ' style="width:44px;height:44px;border-radius:50%;background:#8882;display:flex;align-items:center;' + (own ? 'cursor:pointer;outline:2px dashed #009E60;outline-offset:2px;' : '') +
        'justify-content:center;flex-shrink:0;font-weight:700">' + gscAv(kind, x) + '</div>';
    }
    h += '<div style="flex:1;min-width:0">';
    if (kind === 'j' && x.num) h += '<span style="font-weight:700;margin-right:6px">N°' + esc(x.num) + '</span>';
    if (linked) {
      h += '<a href="#" data-a="det" data-id="' + esc(x.id) + '" style="font-weight:600;color:#009E60;text-decoration:none">' +
        esc(name) + '</a>';
    } else {
      h += (kind === 'j' && x.detailAutorise === false) ? '<span style="font-weight:600">' + esc(name) + '</span>' : '<a href="#" data-a="det" data-id="' + esc(x.id) + '" style="font-weight:600;color:inherit;text-decoration:none">' + esc(name) + '</a>';
    }
    if (sub) h += '<div style="font-size:12px;opacity:.75">' + esc(sub) + '</div>';
    h += '</div>';
    if (linked) {
      h += '<canvas data-qr="' + esc(x.gscUid) + '" style="width:56px;height:56px;flex-shrink:0;border-radius:4px"></canvas>';
    }
    return h + '</div>';
  }

  function countOf(c) {
    var r = S.rosters.filter(function (x) { return x.saison === S.saison && x.categorie === c; })[0];
    return r ? (r.joueurs || []).length : 0;
  }
  function isCoach(s) { return /entra[iî]neur/i.test(s.role || ''); }

  function render() {
    var h = '<div style="display:flex;justify-content:space-between;align-items:center">' +
      '<b>📋 Effectifs · ' + esc(S.nom) + '</b><button data-a="close">✕</button></div>';
    if (!S.rosters.length && !(S.allCats && S.allCats.length)) {
      h += '<p style="margin-top:16px">Aucun effectif publié pour le moment.</p>';
      S.box.innerHTML = h; return;
    }
    var saisons = uniq(S.rosters.map(function (r) { return r.saison; })).sort().reverse();
    if (!saisons.length) saisons = [String(new Date().getFullYear())];
    if (saisons.indexOf(S.saison) < 0) S.saison = saisons[0];
    var cats = uniq(S.rosters.filter(function (r) { return r.saison === S.saison; })
      .map(function (r) { return r.categorie; }));
    cats = uniq((S.allCats || []).concat(cats));
    if (cats.indexOf(S.cat) < 0) S.cat = cats[0];
    h += '<div style="margin:10px 0;text-align:center"><label>Saison <select data-k="saison" style="padding:6px">' +
      saisons.map(function (s) { return '<option' + (s === S.saison ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
      '</select></label></div><div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:12px 0">' +
      cats.map(function (c, ci) {
        var col = ['#009E60','#E67E22','#2980B9','#8E44AD','#C0392B','#16A085','#D4A017','#34495E','#E84393'][ci % 9];
        var on = c === S.cat;
        return '<button data-a="cat" data-c="' + esc(c) + '" style="min-width:84px;padding:8px 14px;border-radius:18px;font-weight:600;text-align:center;border:2px solid ' + col + ';' +
          (on ? 'background:' + col + ';color:#fff' : 'background:' + col + '1A;color:' + col) + '">' + esc(c) + ' (' + countOf(c) + ')</button>';
      }).join('') + '</div>';
    var r = S.rosters.filter(function (x) { return x.saison === S.saison && x.categorie === S.cat; })[0];
    if (r) {
      var staff = (r.staff || []).slice().sort(function (a, b) { return (isCoach(b) ? 1 : 0) - (isCoach(a) ? 1 : 0); });
      var jou = (r.joueurs || []).slice().sort(function (a, b) {
        return (parseInt(a.num, 10) || 999) - (parseInt(b.num, 10) || 999);
      });
      if (staff.length) h += '<h4>Encadrement (' + staff.length + ')</h4>' + staff.map(function (x) { return rowHtml('s', x, r); }).join('');
      h += '<h4>Joueurs (' + jou.length + ')</h4>' + (jou.map(function (x) { return rowHtml('j', x, r); }).join('') || '<p>—</p>');
    }
    if (!r) h += '<h4>Joueurs (0)</h4><p>—</p>';
    h += '<p style="font-size:11px;opacity:.7;margin-top:14px">Liste informative : elle ne remplace pas la licence officielle.</p>';
    S.box.innerHTML = h;
    var cv = S.box.querySelectorAll('canvas[data-qr]');
    for (var i = 0; i < cv.length; i++) {
      try { if (typeof window.drawQrOnCanvas === 'function') window.drawQrOnCanvas(cv[i], qrUrl(cv[i].dataset.qr), 112); } catch (e) {}
    }
  }

  function zoomPhoto(src, caption) {
    var z = document.createElement('div');
    z.style.cssText = 'position:fixed;inset:0;background:#000e;z-index:100001;display:flex;flex-direction:column;' +
      'align-items:center;justify-content:center;cursor:zoom-out;padding:16px;box-sizing:border-box';
    z.innerHTML = '<div style="color:#fff;margin-bottom:10px;font-weight:600">' + esc(caption) + '</div>' +
      '<img src="' + esc(src) + '" alt="" style="max-width:100%;max-height:80%;border-radius:8px;object-fit:contain">';
    z.addEventListener('click', function () { z.remove(); });
    document.body.appendChild(z);
  }

  function gscAv(t, x) {
    var r = String((x && x.role) || '').toLowerCase();
    var c = t === 'j' ? 'j'
      : /pr[ée]sident|directeur|direction|dirigeant|secr[ée]taire|tr[ée]sorier|manager|d[ée]l[ée]gu/.test(r) ? 'd'
      : /entra[iî]neur|coach|adjoint|pr[ée]parateur|kin[ée]|m[ée]decin|soigneur|analyste|intendant|technique|gardien|staff/.test(r) ? 's' : 'a';
    var col = { j: '#009E60', s: '#2563eb', d: '#b45309', a: '#64748b' }[c];
    var head = '<circle cx="12" cy="7.5" r="4"/>';
    var body = '<path d="M4 22c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5z"/>';
    var g = c === 'j' ? head + '<path d="M7 14.5l3-1h4l3 1 3 3-2.2 2-1.3-.9V22h-9v-3.4l-1.3.9-2.2-2z"/>'
      : c === 's' ? '<path d="M7.6 7a4.4 4.4 0 0 1 8.8 0z"/><rect x="7" y="6.4" width="11.5" height="1.3" rx=".6"/><circle cx="12" cy="8.6" r="3.4"/>' + body
      : c === 'd' ? head + body + '<path d="M12 15l-1.3 1.4 1.3 5.1 1.3-5.1z" fill="#fff"/>'
      : head + body;
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:62%;height:62%;pointer-events:none;fill:' + col + '">' + g + '</svg>';
  }

  function isOwnerOf(r) {
    var up = window.userProfile || {};
    return !!(r && r._id && r.structureId && up.structureId && up.structureId === r.structureId);
  }
  function note(t) {
    var d = document.createElement('div'); d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:100003;font-size:14px;max-width:90%;text-align:center';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3000);
  }
  async function shrink(file, max) {
    try {
      var url = URL.createObjectURL(file);
      var img = await new Promise(function (ok, ko) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = ko; im.src = url; });
      var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      return (await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.82); })) || file;
    } catch (e) { return file; }
  }
  function pickPhoto(id) {
    var e = rowCache[id]; if (!e || !isOwnerOf(e.r)) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () { if (inp.files && inp.files[0]) savePhoto(e, inp.files[0]); };
    inp.click();
  }
  async function savePhoto(e, file) {
    if (!/^image\//.test(file.type)) return note('Choisis une image.');
    if (file.size > 12 * 1024 * 1024) return note('Photo trop lourde (max 12 Mo).');
    note('Envoi de la photo…');
    try {
      var fd = new FormData(); fd.append('file', await shrink(file, 600), 'photo.jpg'); fd.append('upload_preset', 'gfc_uploads');
      var res = await fetch('https://api.cloudinary.com/v1_1/djvzc3vqp/image/upload', { method: 'POST', body: fd });
      var d = await res.json();
      if (!res.ok || !d.secure_url) throw new Error((d.error && d.error.message) || 'échec de l’envoi');
      var url = d.secure_url, id = e.x.id, rid = e.r._id;
      var pr = window.doc(window.db, 'rostersPrivate', rid), ps = await window.getDoc(pr);
      if (ps.exists()) {
        var pd = ps.data(), set = function (arr) { return (arr || []).map(function (m) { return m && m.id === id ? Object.assign({}, m, { photo: url }) : m; }); };
        await window.updateDoc(pr, { joueurs: set(pd.joueurs), staff: set(pd.staff) });
      }
      var pub = e.x.detailAutorise !== false;
      if (pub) { var up = {}; up['photos.' + id] = url; await window.updateDoc(window.doc(window.db, 'rosters', rid), up); e.r.photos = e.r.photos || {}; e.r.photos[id] = url; }
      e.x.photo = url;
      document.querySelectorAll('[data-a="setph"][data-id="' + id + '"]').forEach(function (n) {
        var im = document.createElement('img'); im.src = url; im.alt = ''; im.dataset.a = 'setph'; im.dataset.id = id;
        im.style.cssText = 'width:44px;height:44px;border-radius:50%;object-fit:cover;flex-shrink:0;cursor:pointer;outline:2px dashed #009E60;outline-offset:2px';
        n.replaceWith(im);
      });
      note(pub ? 'Photo enregistrée et publiée.' : 'Photo enregistrée en privé (mineur sans autorisation).');
    } catch (err) { note('Photo : ' + (err && err.message || err)); }
  }

  function showDetail(id) {
    var e = rowCache[id];
    if (!e) return;
    var x = e.x, kind = e.kind;
    var linked = !!(x.gscUid && x.lienAutorise && (kind === 's' || x.anneeNaissance));
    var ph = x.photo ? safeUrl(x.photo) : (linked ? photoOf(actorCache[x.gscUid]) : '');
    var name = kind === 'j' ? [x.prenom, x.nomAffiche].filter(Boolean).join(' ') : [x.prenom, x.nom].filter(Boolean).join(' ');
    var sub = kind === 'j'
      ? [x.num ? 'N°' + x.num : '', x.poste, x.statut && x.statut !== 'Actif' ? x.statut : ''].filter(Boolean).join(' · ')
      : (x.role || '');
    var h = '<div style="text-align:center">' +
      (ph ? '<img src="' + esc(ph) + '" alt="" style="width:120px;height:120px;border-radius:50%;object-fit:cover">'
          : '<div style="width:120px;height:120px;border-radius:50%;background:#8882;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:700">' + gscAv(kind, x) + '</div>') +
      '<h3 style="margin:10px 0 2px">' + esc(name) + '</h3>' +
      (sub ? '<div style="font-size:13px;opacity:.75">' + esc(sub) + '</div>' : '') + '</div>';
    var st = x.stats;
    if (kind === 'j' && st) {
      var L = [['matchs', 'Matchs'], ['buts', 'Buts'], ['passes', 'Passes'], ['jaunes', 'Cartons J.'], ['rouges', 'Cartons R.']];
      h += '<div style="display:flex;gap:6px;margin:14px 0;text-align:center">' + L.map(function (p) {
        return '<div style="flex:1;background:#8881;border-radius:10px;padding:8px 2px"><div style="font-size:18px;font-weight:700">' +
          (st[p[0]] == null ? '—' : esc(st[p[0]])) + '</div><div style="font-size:10px;opacity:.7">' + p[1] + '</div></div>';
      }).join('') + '</div>';
    }
    if (x.bio) h += '<h4 style="margin:12px 0 4px">Biographie</h4><div style="white-space:pre-wrap;font-size:14px">' + esc(x.bio) + '</div>';
    if (x.palmares) h += '<h4 style="margin:12px 0 4px">Palmarès</h4><div style="white-space:pre-wrap;font-size:14px">' + esc(x.palmares) + '</div>';
    if (linked) h += '<button type="button" data-p="' + esc(x.gscUid) + '" style="width:100%;margin-top:14px;padding:10px;border-radius:10px;border:1px solid #009E60;background:#009E60;color:#fff;font-weight:700">Voir le profil complet</button>';
    h += '<button type="button" data-x="1" style="width:100%;margin-top:8px;padding:10px;border-radius:10px;border:1px solid #8886;background:transparent;color:inherit;font-weight:600">Fermer</button>';
    var z = document.createElement('div');
    z.style.cssText = 'position:fixed;inset:0;background:#000b;z-index:100002;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box';
    z.innerHTML = '<div style="background:#fff;color:#111;border-radius:14px;max-width:420px;width:100%;max-height:90%;overflow:auto;padding:16px;box-sizing:border-box">' + h + '</div>';
    z.addEventListener('click', function (ev) {
      var p = ev.target.closest ? ev.target.closest('[data-p]') : null;
      if (p) {
        var uid = p.dataset.p;
        z.remove();
        if (S) close();
        if (typeof window.showView === 'function') window.showView('annuaire');
        setTimeout(function () { if (typeof window.openActorDetail === 'function') window.openActorDetail(uid); }, 250);
        return;
      }
      if (ev.target === z || (ev.target.closest && ev.target.closest('[data-x]'))) z.remove();
    });
    document.body.appendChild(z);
  }

  function onClick(ev) {
    var el = ev.target.closest ? ev.target.closest('[data-a]') : ev.target;
    var a = el && el.dataset && el.dataset.a;
    if (!a) return;
    if (a === 'close') return close();
    if (a === 'cat') { S.cat = el.dataset.c; return render(); }
    if (a === 'setph') { ev.preventDefault(); return pickPhoto(el.dataset.id); }
    if (a === 'det') { ev.preventDefault(); return showDetail(el.dataset.id); }
    if (a === 'photo') { ev.preventDefault(); return zoomPhoto(el.src, el.dataset.n); }
    if (a === 'fiche') {
      ev.preventDefault();
      var uid = el.dataset.u;
      close();
      if (typeof window.showView === 'function') window.showView('annuaire');
      setTimeout(function () { if (typeof window.openActorDetail === 'function') window.openActorDetail(uid); }, 250);
    }
  }
  function onChange(ev) {
    var el = ev.target;
    if (el.dataset && el.dataset.k === 'saison') { S.saison = el.value; S.cat = ''; render(); }
  }

  function close() {
    var o = document.getElementById('gsc-roster-public-overlay');
    if (o) o.remove();
    S = null;
  }

  async function open(structureId) {
    if (!window.db) { alert('Service indisponible.'); return; }
    close();
    var o = document.createElement('div');
    o.id = 'gsc-roster-public-overlay';
    o.style.cssText = 'position:fixed;inset:0;background:#000a;z-index:99998;display:flex;align-items:flex-start;justify-content:center;overflow:auto';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#111;width:100%;max-width:560px;padding:12px;min-height:100%;box-sizing:border-box';
    o.appendChild(box); document.body.appendChild(o);
    box.addEventListener('click', onClick); box.addEventListener('change', onChange);
    S = { sid: structureId, box: box, nom: '', rosters: [], saison: '', cat: '' };
    box.innerHTML = 'Chargement…';
    try {
      try {
        var sn = await window.getDoc(window.doc(window.db, 'structuresSportives', structureId));
        if (sn.exists()) {
          S.nom = sn.data().nom || '';
          try { if (window.GSCDisciplines && window.GSCDisciplines.getCategories) S.allCats = window.GSCDisciplines.getCategories(sn.data().discipline) || []; } catch (e2) {}
        }
      } catch (e) {}
      S.rosters = await fetchRosters(structureId);
      var uids = [];
      S.rosters.forEach(function (r) {
        (r.joueurs || []).concat(r.staff || []).forEach(function (x) {
          if (x.gscUid && x.lienAutorise && uids.indexOf(x.gscUid) < 0) uids.push(x.gscUid);
        });
      });
      await Promise.all(uids.map(getActor));
      if (!S) return;
      render();
    } catch (e) {
      if (S) box.innerHTML = 'Erreur : ' + esc(e && e.message || e) + ' <button data-a="close">Fermer</button>';
    }
  }

  /* ---- Liaison automatique compte club/association <-> fiche structure ---- */
  var ORG_AUTO = { club: 'Club', association: 'Association' };
  var ensuring = null;

  function ensureMyStructure() {
    if (ensuring) return ensuring;
    ensuring = (async function () {
      var up = window.userProfile;
      var uid = up && (up.uid || up.id);
      if (!up || !uid || !ORG_AUTO[up.role] || !window.db) return null;
      if (up.structureId) return up.structureId;
      var sid = null;
      // 1. une fiche deja liee a ce compte (creee par l'admin ou automatiquement)
      try {
        var snap = await window.getDocs(window.query(window.collection(window.db, 'structuresSportives'),
          window.where('linkedUserId', '==', uid), window.limit(1)));
        snap.forEach(function (d) { sid = d.id; });
      } catch (e) {}
      // 2. sinon creation de la fiche (identifiant fixe : pas de doublon possible)
      if (!sid) {
        sid = 'auto_' + uid;
        var ref = window.doc(window.db, 'structuresSportives', sid);
        var ex = await window.getDoc(ref);
        if (!ex.exists()) {
          var full = [up.prenom, up.nom].filter(Boolean).join(' ');
          await window.setDoc(ref, {
            nom: up.nomOrganisation || full || 'Structure sans nom',
            type: ORG_AUTO[up.role],
            discipline: up.sport || (Array.isArray(up.sports) ? up.sports[0] : '') || 'Football',
            ville: up.ville || '',
            telephone: up.telephone || up.tel || '',
            email: up.email || '',
            status: 'active',
            linkedUserId: uid,
            source: 'auto-compte',
            addedBy: uid,
            createdAt: window.serverTimestamp()
          });
        }
      }
      // 3. rattachement du compte (necessite la regle Firestore mise a jour ; sans elle la fiche reste utilisable)
      try {
        await window.updateDoc(window.doc(window.db, 'users', uid), { structureId: sid });
        up.structureId = sid;
      } catch (e) {}
      return sid;
    })().catch(function (e) { console.warn('[GSC] liaison structure :', e); return null; })
      .then(function (r) { ensuring = null; return r; });
    return ensuring;
  }

  /* ===== Effectifs dépliables (bouton chromé) ===== */
  var GSC_CAT_ORDER = ['Senior', 'U20', 'U17', 'U15', 'U13', 'U11', 'U9', 'U7', 'Vétéran'];
  var GSC_CAT_COL = { 'U7': '#009E60', 'U9': '#E67E22', 'U11': '#2980B9', 'U13': '#8E44AD', 'U15': '#C0392B',
    'U17': '#16A085', 'U20': '#D4A017', 'Senior': '#34495E', 'Vétéran': '#E84393' };

  function injectAccCss() {
    if (document.getElementById('gsc-acc-css')) return;
    var st = document.createElement('style');
    st.id = 'gsc-acc-css';
    st.textContent =
      '.gsc-chrome-btn{display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;' +
      'font-weight:700;color:#1f2937;border:1px solid #6b7480;border-radius:14px;' +
      'background:linear-gradient(160deg,#fdfdfe 0%,#d5dae1 38%,#9aa3af 52%,#e9edf2 78%,#c4cad2 100%);' +
      'box-shadow:inset 0 1px 0 #fff,inset 0 -2px 3px rgba(0,0,0,.18),0 3px 8px rgba(0,0,0,.28);' +
      'text-shadow:0 1px 0 rgba(255,255,255,.8)}' +
      '.gsc-chrome-btn:active{transform:translateY(1px)}' +
      '.gsc-chrome-btn .gsc-chev{display:inline-block;transition:transform .3s;font-size:15px}' +
      '.gsc-chrome-btn.open .gsc-chev{transform:rotate(180deg)}' +
      '.gsc-acc-panel{overflow:hidden;max-height:0;transition:max-height .45s ease}' +
      '.gsc-acc-cat{display:flex;justify-content:space-between;align-items:center;width:100%;margin:6px 0 0;' +
      'padding:11px 16px;border-radius:14px;font-weight:700;font-size:15px;cursor:pointer;text-align:left}';
    document.head.appendChild(st);
  }

  async function resolveSidFor(btn) {
    var sid = btn.dataset.sid;
    if (sid) return sid;
    var uid = btn.dataset.uid;
    if (!uid || !window.db) return null;
    var a = (window.allActors || []).find(function (x) { return (x.uid || x.id) === uid; }) || null;
    sid = a && a.structureId;
    if (!sid) {
      try {
        var snap = await window.getDocs(window.query(window.collection(window.db, 'structuresSportives'),
          window.where('linkedUserId', '==', uid), window.limit(1)));
        snap.forEach(function (d) { sid = d.id; });
      } catch (e) {}
    }
    return sid || null;
  }

  window.gscToggleRosters = async function (btn) {
    injectAccCss();
    var panel = btn._gscPanel;
    if (panel) {
      var op = btn.classList.toggle('open');
      panel.style.maxHeight = op ? '5000px' : '0';
      return;
    }
    if (btn._gscBusy) return;
    btn._gscBusy = true;
    panel = document.createElement('div');
    panel.className = 'gsc-acc-panel';
    btn.insertAdjacentElement('afterend', panel);
    btn._gscPanel = panel;
    panel.innerHTML = '<p style="text-align:center;padding:12px;margin:0">Chargement…</p>';
    btn.classList.add('open');
    panel.style.maxHeight = '5000px';

    var sid = await resolveSidFor(btn);
    if (!sid) {
      panel.innerHTML = '<p style="text-align:center;padding:12px;margin:0">Aucun effectif publié pour le moment.</p>';
      btn._gscBusy = false; return;
    }
    var L = { rosters: [], saison: null, cat: null };
    try { L.rosters = await fetchRosters(sid); } catch (e) {}
    var saisons = uniq(L.rosters.map(function (r) { return r.saison; })).sort().reverse();
    if (!saisons.length) saisons = [String(new Date().getFullYear())];
    L.saison = saisons[0];

    function countIn(c) {
      var r = L.rosters.filter(function (x) { return x.saison === L.saison && x.categorie === c; })[0];
      return r ? (r.joueurs || []).length : 0;
    }
    function catsList() {
      var present = uniq(L.rosters.filter(function (r) { return r.saison === L.saison; })
        .map(function (r) { return r.categorie; }));
      var all = uniq(GSC_CAT_ORDER.concat(present));
      return all.sort(function (a, b) {
        var ia = GSC_CAT_ORDER.indexOf(a), ib = GSC_CAT_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
    }
    function bodyOf(c) {
      var r = L.rosters.filter(function (x) { return x.saison === L.saison && x.categorie === c; })[0];
      if (!r) return '<h4 style="margin:10px 0 4px">Joueurs (0)</h4><p>—</p>';
      var staff = (r.staff || []).slice().sort(function (a, b) { return (isCoach(b) ? 1 : 0) - (isCoach(a) ? 1 : 0); });
      var jou = (r.joueurs || []).slice().sort(function (a, b) {
        return (parseInt(a.num, 10) || 999) - (parseInt(b.num, 10) || 999);
      });
      var h = '';
      if (staff.length) h += '<h4 style="margin:10px 0 4px">Encadrement (' + staff.length + ')</h4>' + staff.map(function (x) { return rowHtml('s', x, r); }).join('');
      h += '<h4 style="margin:10px 0 4px">Joueurs (' + jou.length + ')</h4>' + (jou.map(function (x) { return rowHtml('j', x, r); }).join('') || '<p>—</p>');
      return h;
    }
    function draw() {
      var h = '';
      if (saisons.length > 1) {
        h += '<div style="margin:8px 0;text-align:center"><label>Saison <select data-g="season" style="padding:6px">' +
          saisons.map(function (x) { return '<option' + (x === L.saison ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
          '</select></label></div>';
      }
      catsList().forEach(function (c) {
        var col = GSC_CAT_COL[c] || '#555';
        var on = c === L.cat;
        h += '<button type="button" class="gsc-acc-cat" data-g="cat" data-c="' + esc(c) + '" style="border:2px solid ' + col + ';' +
          (on ? 'background:' + col + ';color:#fff' : 'background:' + col + '1A;color:' + col) + '">' +
          '<span>' + esc(c) + ' (' + countIn(c) + ')</span><span>' + (on ? '▲' : '▼') + '</span></button>';
        if (on) h += '<div style="padding:4px 4px 8px">' + bodyOf(c) + '</div>';
      });
      h += '<p style="font-size:11px;opacity:.7;margin:12px 0 4px">Liste informative : elle ne remplace pas la licence officielle.</p>';
      panel.innerHTML = h;
      var cv = panel.querySelectorAll('canvas[data-qr]');
      for (var i = 0; i < cv.length; i++) {
        try { if (typeof window.drawQrOnCanvas === 'function') window.drawQrOnCanvas(cv[i], qrUrl(cv[i].dataset.qr), 112); } catch (e) {}
      }
    }
    async function warm() {
      var r = L.rosters.filter(function (x) { return x.saison === L.saison && x.categorie === L.cat; })[0];
      if (!r) return;
      var ids = (r.joueurs || []).concat(r.staff || []).map(function (x) { return x.gscUid; }).filter(Boolean);
      try { await Promise.all(ids.map(getActor)); } catch (e) {}
    }

    panel.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t && t.dataset && t.dataset.g === 'season') { L.saison = t.value; L.cat = null; draw(); }
    });
    panel.addEventListener('click', async function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-g],[data-a]') : null;
      if (!el) return;
      if (el.dataset.g === 'cat') {
        L.cat = (L.cat === el.dataset.c) ? null : el.dataset.c;
        await warm(); draw(); return;
      }
      if (el.dataset.a === 'setph') { ev.preventDefault(); pickPhoto(el.dataset.id); return; }
      if (el.dataset.a === 'det') { ev.preventDefault(); showDetail(el.dataset.id); return; }
      if (el.dataset.a === 'photo') { ev.preventDefault(); zoomPhoto(el.src, el.dataset.n); return; }
      if (el.dataset.a === 'fiche') {
        ev.preventDefault();
        var uid = el.dataset.u;
        if (typeof window.showView === 'function') window.showView('annuaire');
        setTimeout(function () { if (typeof window.openActorDetail === 'function') window.openActorDetail(uid); }, 250);
      }
    });
    draw();
    btn._gscBusy = false;
  };

  window.gscOpenActorRoster = async function (uid) {
    if (!uid || !window.db) { alert('Service indisponible.'); return; }
    var a = (window.allActors || []).find(function (x) { return (x.uid || x.id) === uid; }) || null;
    var sid = a && a.structureId;
    if (!sid) {
      try {
        var snap = await window.getDocs(window.query(window.collection(window.db, 'structuresSportives'),
          window.where('linkedUserId', '==', uid), window.limit(1)));
        snap.forEach(function (d) { sid = d.id; });
      } catch (e) {}
    }
    if (!sid) { alert('Aucun effectif publié pour ce club pour le moment.'); return; }
    open(sid);
  };

  window.gscOpenMyRosters = async function () {
    var sid = await ensureMyStructure();
    if (!sid) { alert('Impossible de préparer la fiche de ta structure pour le moment. Réessaie dans un instant.'); return; }
    if (window.GSCRosterManager) window.GSCRosterManager.open(sid);
  };
  window.gscViewMyRosters = async function () {
    var sid = await ensureMyStructure();
    if (!sid) { alert('Impossible de préparer la fiche de ta structure pour le moment. Réessaie dans un instant.'); return; }
    open(sid);
  };
  window.gscEnsureMyStructure = ensureMyStructure;

  window.GSCRosterPublic = { open: open, close: close, ensureMyStructure: ensureMyStructure };
})(window);
