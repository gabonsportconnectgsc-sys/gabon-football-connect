/* GSC-NF1-CALENDRIER.JS — Calendrier officiel LINAFP « GDJ National Foot 1 » saison 2026-2027 (v6).
   14 clubs, 26 journées, 182 matchs. Coup d'envoi le samedi 28 novembre 2026, dernière journée le samedi 29 mai 2027.
   Les dates peuvent être modifiées par l'administrateur (reports, matchs en retard) depuis le panneau National-Foot. */
(function (w) {
  'use strict';
  var CLUBS = [
    ['CMS', 'AO Centre Mbéri Sportif', 'AO CMS', 'Estuaire', ['AO CMS', 'A.O. CMS', 'A.O. Centre Mbéri Sportif', 'Cercle Mbéri Sportif', 'AO Cercle Mbéri Sportif', 'Centre Mbéri']],
    ['MAN', 'AS Mangasport', 'Mangasport', 'Haut-Ogooué', ['Mangasport', 'A.S. Mangasport']],
    ['ASO', 'ASO Stade Mandji', 'ASO Stade Mandji', 'Ogooué-Maritime', ['A.S.O. Stade Mandji', 'Stade Mandji', 'AS Stade Mandji', 'ASO Mandji']],
    ['CFM', 'CF Mounana', 'CF Mounana', 'Estuaire', ['Mounana', 'C.F. Mounana']],
    ['F105', 'FC 105', 'FC 105', 'Estuaire', ['FC 105 Libreville', 'F.C. 105']],
    ['LAC', 'Lambaréné Athletic Club', 'Lambaréné AC', 'Moyen-Ogooué', ['Lambaréné AC', 'Lambarene AC', 'LAC']],
    ['LOZ', 'Lozosport', 'Lozosport', 'Ogooué-Lolo', ['Lozo Sport', 'Lozo Sports', 'Lozo']],
    ['MIS', 'Missile FC', 'Missile FC', 'Estuaire', ['Missile', 'Missile F.C.']],
    ['OGO', 'Ogooué FC', 'Ogooué FC', 'Haut-Ogooué', ['Ogooue FC', 'Ogooué F.C.']],
    ['OAC', 'Oyem Athletic Club', 'Oyem AC', 'Woleu-Ntem', ['Oyem AC', 'OAC']],
    ['MIG', 'Stade Migovéen', 'Stade Migovéen', 'Moyen-Ogooué', ['Migovéen', 'Migoveen', 'Stade Migoveen']],
    ['USB', 'US Bitam', 'US Bitam', 'Woleu-Ntem', ['Union Sportive de Bitam', 'Bitam']],
    ['USO', 'US Oyem', 'US Oyem', 'Woleu-Ntem', ['Union Sportive d\'Oyem', 'USO']],
    ['VAU', 'Vautour Club', 'Vautour Club', 'Estuaire', ['Vautour', 'Vautour Club de Libreville']]
  ];
  /* [numéro, date, phase, matchs « DOMICILE-EXTÉRIEUR »] */
  var J = [
    [1, '2026-11-28', 'aller', 'CFM-MAN MIG-F105 LOZ-LAC USO-USB MIS-VAU OGO-OAC ASO-CMS'],
    [2, '2026-12-12', 'aller', 'F105-OGO LAC-USO MAN-ASO CMS-MIG OAC-LOZ USB-MIS VAU-CFM'],
    [3, '2026-12-19', 'aller', 'CFM-USB MAN-VAU LOZ-F105 USO-OAC MIS-LAC OGO-CMS ASO-MIG'],
    [4, '2026-12-23', 'aller', 'F105-USO MIG-OGO LAC-CFM CMS-LOZ OAC-MIS USB-MAN VAU-ASO'],
    [5, '2026-12-26', 'aller', 'CFM-OAC MAN-LAC LOZ-MIG USO-CMS MIS-F105 VAU-USB ASO-OGO'],
    [6, '2027-01-02', 'aller', 'F105-CFM MIG-USO LAC-VAU CMS-MIS OAC-MAN OGO-LOZ USB-ASO'],
    [7, '2027-01-06', 'aller', 'CFM-CMS MAN-F105 USO-OGO MIS-MIG USB-LAC VAU-OAC ASO-LOZ'],
    [8, '2027-01-09', 'aller', 'F105-VAU MIG-CFM LAC-ASO LOZ-USO CMS-MAN OAC-USB OGO-MIS'],
    [9, '2027-01-16', 'aller', 'CFM-OGO LAC-OAC MAN-MIG MIS-LOZ USB-F105 VAU-CMS ASO-USO'],
    [10, '2027-01-23', 'aller', 'F105-LAC MIG-VAU LOZ-CFM CMS-USB OAC-ASO USO-MIS OGO-MAN'],
    [11, '2027-01-30', 'aller', 'CFM-USO LAC-CMS MAN-LOZ OAC-F105 USB-MIG VAU-OGO ASO-MIS'],
    [12, '2027-02-06', 'aller', 'F105-ASO MIG-LAC LOZ-VAU CMS-OAC USO-MAN MIS-CFM OGO-USB'],
    [13, '2027-02-13', 'aller', 'F105-CMS LAC-OGO MAN-MIS OAC-MIG USB-LOZ VAU-USO ASO-CFM'],
    [14, '2027-02-27', 'retour', 'CMS-F105 OGO-LAC MIS-MAN MIG-OAC LOZ-USB USO-VAU CFM-ASO'],
    [15, '2027-03-06', 'retour', 'ASO-F105 LAC-MIG VAU-LOZ OAC-CMS MAN-USO CFM-MIS USB-OGO'],
    [16, '2027-03-13', 'retour', 'USO-CFM CMS-LAC LOZ-MAN F105-OAC MIG-USB OGO-VAU MIS-ASO'],
    [17, '2027-03-20', 'retour', 'LAC-F105 VAU-MIG CFM-LOZ USB-CMS ASO-OAC MIS-USO MAN-OGO'],
    [18, '2027-04-03', 'retour', 'OGO-CFM OAC-LAC MIG-MAN LOZ-MIS F105-USB CMS-VAU USO-ASO'],
    [19, '2027-04-10', 'retour', 'VAU-F105 CFM-MIG ASO-LAC USO-LOZ MAN-CMS USB-OAC MIS-OGO'],
    [20, '2027-04-17', 'retour', 'CMS-CFM F105-MAN OGO-USO MIG-MIS LAC-USB OAC-VAU LOZ-ASO'],
    [21, '2027-04-24', 'retour', 'CFM-F105 USO-MIG VAU-LAC MIS-CMS MAN-OAC LOZ-OGO ASO-USB'],
    [22, '2027-05-01', 'retour', 'OAC-CFM LAC-MAN MIG-LOZ CMS-USO F105-MIS USB-VAU OGO-ASO'],
    [23, '2027-05-08', 'retour', 'USO-F105 OGO-MIG CFM-LAC LOZ-CMS MIS-OAC MAN-USB ASO-VAU'],
    [24, '2027-05-15', 'retour', 'USB-CFM VAU-MAN F105-LOZ OAC-USO LAC-MIS CMS-OGO MIG-ASO'],
    [25, '2027-05-22', 'retour', 'OGO-F105 USO-LAC ASO-MAN MIG-CMS LOZ-OAC MIS-USB CFM-VAU'],
    [26, '2027-05-29', 'retour', 'MAN-CFM F105-MIG LAC-LOZ USB-USO VAU-MIS OAC-OGO CMS-ASO']
  ];
  var byCode = {};
  var clubs = CLUBS.map(function (c) { var o = { code: c[0], nom: c[1], court: c[2], province: c[3], alias: c[4] }; byCode[c[0]] = o; return o; });
  var journees = J.map(function (j) {
    return {
      n: j[0], date: j[1], phase: j[2],
      noteDate: j[0] === 1 ? 'Journée jouée les samedis 28 nov. et 5 déc. : date exacte à confirmer' : '',
      matchs: j[3].split(' ').map(function (p) { var q = p.split('-'); return [q[0], q[1]]; })
    };
  });
  w.GSC_NF1 = {
    saison: '2026-2027', nom: 'GDJ National Foot 1', nomLong: 'GDJ National Foot 1 — LINAFP',
    partenaire: 'La Gabonaise des Jeux (GDJ)', organisateur: 'LINAFP — Ligue Nationale de Football Professionnel',
    version: 'v6', debut: '2026-11-28', fin: '2027-05-29', clubs: clubs, journees: journees
  };
})(typeof window !== 'undefined' ? window : globalThis);
