/* GSC / GFC — panneau « Choisissez ce que vous recevez » (interrupteurs par type) */
(function(){
  'use strict';
  if(window.__gscNotifPanel)return;window.__gscNotifPanel=1;
  var KEY='gsc_notif_types',bypass=false;
  var TYPES=[
    ['validation','✅','Validations','Profil, documents et rattachement validés ou refusés'],
    ['club','🏟️','Clubs & intégrations','Demandes d\'intégration et réponses'],
    ['agenda','📅','Agenda & rappels','Matchs, compétitions et événements suivis'],
    ['actus','📰','Actualités','Actualités officielles du sport'],
    ['forum','💬','Messages & forum','Réponses et mentions'],
    ['autres','🔔','Autres informations','Tout ce qui ne rentre pas ailleurs']
  ];
  var RE=[
    ['validation',/valid|refus|approuv|rejet|non retenu|document/i],
    ['agenda',/agenda|calendrier|match|comp[ée]tition|rappel|[ée]v[ée]nement/i],
    ['actus',/actualit|news|article/i],
    ['forum',/forum|message|r[ée]ponse|mention/i],
    ['club',/club|int[ée]gration|rattach|effectif|staff|agent/i]
  ];
  function typeDe(s){s=String(s||'');for(var i=0;i<RE.length;i++){if(RE[i][1].test(s))return RE[i][0];}return 'autres';}
  function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){return{};}}
  function save(o){try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}}
  function on(t){return load()[t]!==false;}
  window.GSCNotifPrefs={isOn:on,typeOf:typeDe};

  /* filtre : une notification affichée par la page est ignorée si son type est désactivé */
  try{
    if(window.ServiceWorkerRegistration){
      var P=ServiceWorkerRegistration.prototype,orig=P.showNotification;
      P.showNotification=function(t,opt){
        if(!on(typeDe(String(t||'')+' '+String((opt&&opt.body)||''))))return Promise.resolve();
        return orig.apply(this,arguments);
      };
    }
  }catch(e){}

  function css(){
    if(document.getElementById('gnpCss'))return;
    var s=document.createElement('style');s.id='gnpCss';
    s.textContent='#gnpPanel{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}'
    +'#gnpPanel .b{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#0f1a2b;color:#fff;border-radius:22px 22px 0 0;padding:18px 14px calc(18px + env(safe-area-inset-bottom,0px))}'
    +'#gnpPanel h3{margin:0 0 12px;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#9fb3c8}'
    +'#gnpPanel .r{display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:9px;border:1px solid #1f3350;border-radius:14px;background:#16253b}'
    +'#gnpPanel .r.on{border-color:#009E60;background:#0d2f2a}'
    +'#gnpPanel .i{font-size:24px;width:42px;height:42px;display:flex;align-items:center;justify-content:center;background:#1c2f4a;border-radius:12px;flex:none}'
    +'#gnpPanel .t{flex:1}#gnpPanel .t b{display:block;font-size:15px}#gnpPanel .t span{font-size:12px;color:#9fb3c8}'
    +'#gnpPanel .w{position:relative;width:50px;height:28px;flex:none}#gnpPanel .w input{opacity:0;width:100%;height:100%;margin:0;position:absolute;z-index:2}'
    +'#gnpPanel .w i{position:absolute;inset:0;background:#33445c;border-radius:20px;transition:.2s}'
    +'#gnpPanel .w i:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;background:#fff;border-radius:50%;transition:.2s}'
    +'#gnpPanel .w input:checked+i{background:#009E60}#gnpPanel .w input:checked+i:after{left:25px}'
    +'#gnpPanel .go{width:100%;margin-top:6px;padding:15px;border:none;border-radius:16px;background:linear-gradient(90deg,#009E60,#FCD116);color:#0b1626;font-weight:800;font-size:16px}'
    +'#gnpPanel .la{display:block;width:100%;margin-top:10px;background:none;border:none;color:#9fb3c8;font-size:14px;padding:8px}'
    +'#gnpPanel .wn{font-size:12px;color:#ffb4a8;margin:0 0 10px}'
    +'#gnpGear{background:none;border:none;font-size:20px;line-height:1;padding:6px 8px;cursor:pointer}';
    document.head.appendChild(s);
  }
  function fermer(){var p=document.getElementById('gnpPanel');if(p)p.remove();}
  function perm(){return ('Notification' in window)?Notification.permission:'unsupported';}
  function activer(){
    fermer();
    if(perm()!=='default')return;
    try{
      if(typeof window.togglePushNotifications==='function')window.togglePushNotifications();
      else if(window.GSCNotif&&typeof window.GSCNotif.togglePush==='function')window.GSCNotif.togglePush({checked:true});
      else Notification.requestPermission();
    }catch(e){}
  }
  function ouvrir(){
    fermer();css();
    var o=load(),p=perm();
    var h='<div class="b"><h3>Choisissez ce que vous recevez</h3>';
    if(p==='denied')h+='<p class="wn">Les notifications sont bloquées dans les réglages du navigateur. Autorisez-les pour ce site.</p>';
    if(p==='unsupported')h+='<p class="wn">Les notifications ne sont pas supportées sur ce navigateur.</p>';
    TYPES.forEach(function(t){var c=o[t[0]]!==false;
      h+='<label class="r'+(c?' on':'')+'"><div class="i">'+t[1]+'</div><div class="t"><b>'+t[2]+'</b><span>'+t[3]+'</span></div>'
      +'<span class="w"><input type="checkbox" data-t="'+t[0]+'"'+(c?' checked':'')+'><i></i></span></label>';});
    if(document.querySelector('.notif-bell-btn'))h+='<button type="button" class="la" id="gnpInbox">📥 Voir mes notifications</button>';
    h+='<button type="button" class="go" id="gnpGo">'+(p==='granted'?'✅ Enregistrer':'🔔 Activer mes notifications')+'</button>'
      +'<button type="button" class="la" id="gnpLater">Plus tard — ne pas activer</button></div>';
    var d=document.createElement('div');d.id='gnpPanel';d.innerHTML=h;document.body.appendChild(d);
    d.addEventListener('click',function(e){if(e.target===d)fermer();});
    d.addEventListener('change',function(e){var t=e.target.getAttribute&&e.target.getAttribute('data-t');if(!t)return;
      var s=load();s[t]=e.target.checked;save(s);e.target.closest('.r').classList.toggle('on',e.target.checked);});
    d.querySelector('#gnpLater').onclick=fermer;
    var ib=d.querySelector('#gnpInbox');if(ib)ib.onclick=function(){fermer();var b=document.querySelector('.notif-bell-btn');if(b){bypass=true;b.click();setTimeout(function(){bypass=false;},50);}};
    d.querySelector('#gnpGo').onclick=function(){p==='granted'?fermer():activer();};
  }
  window.GSCNotifPanel={ouvrir:ouvrir};

  /* index.html : le lien « Activer les notifications » du menu ouvre le panneau */
  document.addEventListener('click',function(e){
    if(!e.target.closest||e.target.closest('#gnpPanel'))return;
    if(bypass)return;
    if(e.target.closest('#side-menu-notif')||e.target.closest('.notif-bell-btn')){e.preventDefault();e.stopImmediatePropagation();ouvrir();}
  },true);

  /* pages sans menu latéral (admin) : petit bouton ⚙️ à côté de la cloche, qui reste la boîte de réception */
  var n=0,iv=setInterval(function(){
    if(document.getElementById('side-menu-notif')||document.getElementById('gnpGear')){clearInterval(iv);return;}
    var bell=document.querySelector('.notif-bell-wrap')||document.getElementById('gsc-notif-bell');
    if(bell&&bell.parentNode){
      css();var g=document.createElement('button');g.id='gnpGear';g.type='button';g.title='Réglages des notifications';g.textContent='⚙️';
      g.onclick=ouvrir;bell.parentNode.insertBefore(g,bell);clearInterval(iv);
    }
    if(++n>40)clearInterval(iv);
  },700);
})();
