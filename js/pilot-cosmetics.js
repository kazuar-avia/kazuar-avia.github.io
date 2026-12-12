/* KAZUAR_PIE_NICK_STYLES_V1 */
/* KAZUAR_PIE_THEME_V33 */
/* KAZUAR_PIE_COSMETICS_V1 */
/* KAZUAR global pilot cosmetics v1. No changes to the shop or account balances. */
(() => {
  'use strict';
  if (window.KazuarPilotCosmetics) return;
  /* kpg-opening-effects-switch-v1 */
  const PROFILE_OPENING_EFFECTS_ENABLED=true;
  const PIE='ps-7069656d61676e6174653031';
  const profileSelections=new WeakMap(); /* kpg-throne-v1 */
  const api='https://kazuar-cabinet-api-production.up.railway.app';
  const idOK=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(id);
  // Only implemented, locally defined renderers are allowed. Extend with the next real products.
  let active=new Map(), pending=false, rerun=false, scheduled=false;
  const tracked=new Map();
  const avatarSelector='img[data-kpg-avatar]';
  /* KAZUAR_VIEWER_COSMETICS_V2 */
  const viewOptions=[['avatar-frames','Рамки аватарок'],['name-fonts','Шрифти ніків'],['name-colors','Кольори ніків'],['profile-themes','Теми профілів і рейсів'],['profile-effects','Ефекти відкриття профілю']];
  const viewPrefix='kazuarCosmeticsView:v1:'; // Legacy local preferences: migrate once, never use as the source of truth.
  /* KAZUAR_GUEST_VIEW_PREFS_V1 */
  const guestViewKey='kazuarCosmeticsView:guest:v1';
  let viewSession=null,viewDialog=null;
  const normalizeView=raw=>Object.fromEntries(viewOptions.map(([key])=>[key,raw?.[key]!==false]));
  function viewerAuth(){try{const token=localStorage.getItem('kazuarCabToken'),id=localStorage.getItem('devCabinetAuth');return token&&idOK(id)?{id,token}:null;}catch{return null;}}
  function currentView(s){const auth=viewerAuth();return !!(s&&s===viewSession&&(s.guest?!auth:(auth?.id===s.id&&auth.token===s.token)));}
  function readGuestView(){try{return normalizeView(JSON.parse(localStorage.getItem(guestViewKey)||'null'));}catch{return normalizeView({});}}
  function legacyView(id){try{const raw=JSON.parse(localStorage.getItem(viewPrefix+id)||'null');return raw&&viewOptions.some(([k])=>typeof raw[k]==='boolean')?normalizeView(raw):null;}catch{return null;}}
  async function viewRequest(s,body){
    if(s.guest)throw Error("Guest preferences are local only");
    const res=await fetch(api+'/profile-shop/view-settings',{method:body?'POST':'GET',cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+s.token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify({pilotId:s.id,...body}):undefined,signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error('HTTP '+res.status);
    const data=await res.json();if(data.pilotId!==s.id||!viewOptions.every(([k])=>typeof data.preferences?.[k]==='boolean'))throw Error('Invalid settings');return data;
  }
  function updateViewSettings(){schedule();if(viewSession&&(!viewSession.loaded||viewSession.prefs['profile-effects']===false)&&!document.querySelector('.kps-profile-preview-bar'))stopPieApocalypse();}
  function notifyView(s){if(currentView(s)){s.reflect?.();updateViewSettings();}}
  async function loadViewPrefs(s){
    if(!currentView(s)||s.busy)return;
    if(s.guest){if(!s.memoryOnly)s.prefs=readGuestView();s.loaded=true;notifyView(s);return;}
    s.busy=true;s.error='';s.reflect?.();
    try{let data=await viewRequest(s);if(!currentView(s))return;
      const legacy=!data.configured&&legacyView(s.id);
      if(legacy){data=await viewRequest(s,{preferences:legacy,ifAbsent:true});if(!currentView(s))return;}
      s.prefs=normalizeView(data.preferences);s.loaded=true;
      try{localStorage.removeItem(viewPrefix+s.id);}catch{}
    }catch{if(currentView(s))s.error='Не вдалося завантажити налаштування. Спробуйте ще раз.';}
    finally{s.busy=false;notifyView(s);}
  }
  async function saveViewPrefs(s,patch){
    if(!currentView(s)||s.busy||!s.loaded)return;
    if(s.guest){
      const next=normalizeView({...s.prefs,...patch});
      s.prefs=next;s.error='';
      try{localStorage.setItem(guestViewKey,JSON.stringify(next));}
      catch{s.error='Браузер не дозволяє зберігати налаштування. Зміни діють до закриття сторінки.';s.memoryOnly=true;}
      notifyView(s);return;
    }
    s.busy=true;s.error='';s.reflect?.();
    try{const data=await viewRequest(s,{preferences:patch});if(!currentView(s))return;s.prefs=normalizeView(data.preferences);}
    catch{if(currentView(s))s.error='Не вдалося зберегти налаштування. Спробуйте ще раз.';}
    finally{s.busy=false;notifyView(s);}
  }
  function syncViewer(){
    const a=viewerAuth();
    if((!a&&viewSession?.guest)||(a&&!viewSession?.guest&&viewSession?.id===a.id&&viewSession.token===a.token))return;
    viewDialog?.close();
    viewSession=a?{...a,guest:false,prefs:normalizeView({}),loaded:false,busy:false,error:'',reflect:null}:{guest:true,prefs:readGuestView(),loaded:true,busy:false,error:'',reflect:null};
    updateViewSettings();if(a)loadViewPrefs(viewSession);
  }
  function refreshViewPrefs(){syncViewer();if(viewSession&&!document.hidden)loadViewPrefs(viewSession);}
  function filterView(selection){if(viewSession&&!viewSession.loaded)return {};return Object.fromEntries(Object.entries(selection||{}).filter(([key])=>viewSession?.prefs[key]!==false));}
  function selectionForProfile(target){const explicit=profileSelections.get(target);return explicit&&document.querySelector('.kps-profile-preview-bar')?explicit:filterView(explicit||active.get(target.dataset.kpgProfileId)||{});}
  window.addEventListener('storage',e=>{
    if(e.key===null||e.key==='devCabinetAuth'||e.key==='kazuarCabToken')syncViewer();
    if((e.key===null||e.key===guestViewKey)&&viewSession?.guest)loadViewPrefs(viewSession);
  });
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-kpg-guest-settings]'))openViewSettings();});
  window.addEventListener('focus',refreshViewPrefs);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshViewPrefs();});
  setInterval(refreshViewPrefs,30000);
  function openViewSettings(){
    syncViewer();const s=viewSession;if(!s||viewDialog?.open)return;
    const trigger=document.activeElement,dialog=document.createElement('dialog');dialog.id='kpg-view-settings';dialog.setAttribute('aria-labelledby','kpg-view-title');
    dialog.innerHTML='<div class="kpg-vs-head"><strong id="kpg-view-title">Налаштування</strong><button type="button" data-close aria-label="Закрити">×</button></div><div class="kpg-vs-body"><div class="kpg-vs-sub">Відображення персоналізації</div><p>Оберіть, яке оформлення пілотів бачити на сайті.</p><label class="kpg-vs-master"><span>Показувати все оформлення</span><input type="checkbox" data-all></label><div class="kpg-vs-options"></div><p class="kpg-vs-note" role="status" hidden></p><button type="button" data-retry hidden>Повторити</button></div><div class="kpg-vs-foot"><button type="button" data-close>Готово</button></div>';
    if(s.guest)dialog.querySelector('.kpg-vs-body > p').textContent='Оберіть, яке оформлення пілотів бачити на сайті. Налаштування зберігаються лише в цьому браузері.';
    const opts=dialog.querySelector('.kpg-vs-options'),master=dialog.querySelector('[data-all]'),note=dialog.querySelector('.kpg-vs-note'),retry=dialog.querySelector('[data-retry]'),inputs=new Map();
    for(const [key,title] of viewOptions){const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input');span.textContent=title;input.type='checkbox';label.append(span,input);opts.append(label);inputs.set(key,input);input.addEventListener('change',()=>{if(!currentView(s)){dialog.close();return;}saveViewPrefs(s,{[key]:input.checked});});}
    function reflect(){const disabled=!s.loaded||s.busy;for(const [key,input] of inputs){input.checked=s.prefs[key]!==false;input.disabled=disabled;}const n=[...inputs.values()].filter(i=>i.checked).length;master.checked=n===inputs.size;master.indeterminate=n>0&&n<inputs.size;master.disabled=disabled;note.textContent=s.error;note.hidden=!s.error;retry.hidden=!s.error||s.busy||s.loaded;}
    master.addEventListener('change',()=>{if(!currentView(s)){dialog.close();return;}saveViewPrefs(s,Object.fromEntries(viewOptions.map(([key])=>[key,master.checked])));});
    retry.onclick=()=>loadViewPrefs(s);
    dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
    dialog.addEventListener('close',()=>{if(viewDialog===dialog)viewDialog=null;if(s.reflect===reflect)s.reflect=null;dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
    s.reflect=reflect;reflect();document.body.append(dialog);viewDialog=dialog;dialog.showModal();if(!s.busy)loadViewPrefs(s);
  }
  const css=document.createElement('style');css.id='kpg-css';css.textContent=`
  #kpg-view-settings{box-sizing:border-box;width:min(390px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:0;border:1px solid #748e95;border-radius:7px;background:white;color:#192b32;font:13px/1.45 Arial,sans-serif;box-shadow:0 12px 40px #0004}
  #kpg-view-settings::backdrop{background:#0006}
  .kpg-main-settings-row{text-align:center;margin:4px auto 12px}
  .kpg-main-settings-row button{display:inline-flex;gap:6px;align-items:center;border:1px solid #9bbac1;border-radius:4px;padding:5px 10px;background:#f5fafb;color:#21383f;font:13px Arial,sans-serif;cursor:pointer}
  .kpg-main-settings-row button:hover{background:#e5f2f4}
  .kpg-main-settings-row button svg{width:15px;height:15px;flex:none}
  #kpg-view-settings .kpg-vs-head{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:#ffeb97;border-bottom:1px solid #c9b76d;font-size:16px}
  #kpg-view-settings button{cursor:pointer;border:1px solid #9baeb3;border-radius:4px;background:#fff;color:#21383f;padding:4px 10px;font:inherit}
  #kpg-view-settings .kpg-vs-head button{font-size:20px;line-height:22px;padding:0 6px}
  #kpg-view-settings .kpg-vs-body{padding:12px}
  #kpg-view-settings .kpg-vs-sub{font-size:14px;font-weight:bold}
  #kpg-view-settings p{margin:6px 0 12px;color:#53636a}
  #kpg-view-settings label{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 10px;cursor:pointer;border-bottom:1px solid #e1e8e9}
  #kpg-view-settings .kpg-vs-master{background:#e5f3f5;border:1px solid #b3d3d8;border-radius:4px;font-weight:bold;margin-bottom:4px}
  #kpg-view-settings input{width:17px;height:17px;flex:none;accent-color:#167d83;cursor:pointer;margin:0}
  #kpg-view-settings .kpg-vs-note{font-size:11px;margin:12px 0 0}
  #kpg-view-settings .kpg-vs-foot{display:flex;justify-content:flex-end;padding:8px 12px;background:#f4f8f9;border-top:1px solid #d6e2e4}
  #kpg-view-settings .kpg-vs-foot button{background:#dff1e2;border-color:#9fc5a5;font-weight:bold}
  .kpg-parent{position:relative!important}
  .kpg-overlay{position:absolute!important;display:block;overflow:hidden;pointer-events:none;z-index:2;isolation:isolate;margin:0!important;padding:0!important;max-width:none!important;max-height:none!important}
  .kpg-overlay[hidden]{display:none!important}
  .kpg-overlay .kpg-x{position:absolute;inset:0 auto auto 0;width:23%;height:100%;animation:kpg-x var(--dx) linear var(--px) infinite alternate}
  .kpg-overlay .kpg-y{display:block;width:100%;height:23%;animation:kpg-y var(--dy) linear var(--py) infinite alternate}
  .kpg-overlay img.kpg-pie{display:block!important;position:static!important;width:100%!important;height:100%!important;min-width:0!important;max-width:none!important;max-height:none!important;object-fit:contain!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;pointer-events:none;animation:kpg-tilt var(--dt) ease-in-out infinite alternate,kpg-spin var(--dr) linear var(--pr) infinite var(--dir);filter:drop-shadow(0 1px 1px #0005)}

  .kpg-overlay.kpg-paused *{animation-play-state:paused!important}
  @keyframes kpg-x{to{transform:translateX(334.7826087%)}}
  @keyframes kpg-y{to{transform:translateY(334.7826087%)}}
  @keyframes kpg-tilt{from{transform:rotate(-10deg) scale(.93)}to{transform:rotate(10deg) scale(.93)}}
  @keyframes kpg-spin{from{rotate:0deg}to{rotate:360deg}}
  @media(prefers-reduced-motion:reduce){.kpg-overlay *{animation:none!important}}
`;document.head.append(css);
  function makePieLayer(){
    const stage=document.createElement('span');stage.className='kpg-overlay';stage.setAttribute('aria-hidden','true');
    for(let i=0;i<4;i++){
      const x=document.createElement('span'),y=document.createElement('span'),img=document.createElement('img');
      x.className='kpg-x';y.className='kpg-y';img.className='kpg-pie';img.src='assets/icons/pyrih.png';img.alt='';img.draggable=false;
      const dx=2.7+Math.random()*2.5,dy=2.4+Math.random()*2.9;
      for(const [key,value] of Object.entries({dx:dx+'s',dy:dy+'s',px:(-Math.random()*2*dx)+'s',py:(-Math.random()*2*dy)+'s',dt:(1.1+Math.random()*1.3)+'s',dr:(2.8+Math.random()*2.4)+'s',pr:(-Math.random()*3)+'s',dir:Math.random()<.5?'reverse':'normal'}))x.style.setProperty('--'+key,value);
      y.append(img);x.append(y);stage.append(x);
    }return stage;
  }
  const profileLayers=new Map();
  const profileObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries){const info=profileLayers.get(e.target);if(info){info.visible=e.isIntersecting;e.target.classList.toggle('kpg-paused',!info.visible||document.hidden);}}}):null;
  function removeProfileLayer(layer){profileObserver?.unobserve(layer);profileLayers.delete(layer);layer.remove();}
  function makeFrameLayer(id){return id===PIE?makePieLayer():null;}
  /* kpg-pie-apocalypse-v2 */
  const pieApocalypseId='ps-70696561706f63616c79707365', pieApocalypseImage=new Image();
  pieApocalypseImage.src='assets/icons/pyrih.png';
  let pieScene=null,pieCurrent=null,pieQueued=false;
  function pieVisible(scope){return !!(scope?.isConnected&&scope.getClientRects().length&&getComputedStyle(scope).visibility!=='hidden'&&!scope.closest('[hidden]'));}
  function stopPieApocalypse(){if(!pieScene)return;cancelAnimationFrame(pieScene.frame);pieScene.canvas.remove();pieScene=null;}
  function playPieApocalypse(scope,onStarted){if(!PROFILE_OPENING_EFFECTS_ENABLED)return;
    stopPieApocalypse();if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches||!pieVisible(scope))return;
    const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.dataset.kpgOpeningEffect='pie-apocalypse';canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;pointer-events:none;display:block;margin:0;padding:0;border:0;max-width:none;max-height:none';
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const scene={canvas,frame:0};pieScene=scene;
    function begin(){
      if(pieScene!==scene||pieRoute()!==pieCurrent?.id||!pieApocalypseImage.naturalWidth){if(pieScene===scene)stopPieApocalypse();return;}
      const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);ctx.scale(dpr,dpr);document.body.append(canvas);
      const rnd=(a,b)=>a+Math.random()*(b-a),size=Math.max(125,Math.min(230,Math.sqrt(w*h)/5.5)),step=size*.25, sprites=[];
      // An overlapping grid fills the viewport, including corners. Use the original sprite unchanged.
      for(let y=-step;y<=h+step;y+=step)for(let x=-step;x<=w+step;x+=step){
        const s=size*rnd(.96,1.15),tx=x+rnd(-step*.06,step*.06),ty=y+rnd(-step*.06,step*.06),angle=rnd(-.75,.75),delay=(1-Math.max(0,Math.min(1,ty/h)))*520+rnd(0,300),dx=tx-w/2,dy=ty-h/2,len=Math.hypot(dx,dy)||1;
        sprites.push({s,tx,ty,angle,delay,fall:rnd(620,900),sx:tx+rnd(-s*2,s*2),sy:-s-rnd(0,h*.55),spin:rnd(-5,5),vx:dx/len*(w+s)*rnd(.8,1.25),vy:dy/len*(h+s)*rnd(.8,1.25)+h*.23,exit:rnd(0,190)});
      }
      // Lower rows settle first; the top rows arrive last, like an accumulating avalanche.
      sprites.sort((a,b)=>b.ty-a.ty);
      const start=performance.now(),clamp=v=>Math.max(0,Math.min(1,v));
      function draw(now){
        if(pieScene!==scene)return;if(document.hidden||pieRoute()!==pieCurrent?.id||innerWidth!==w||innerHeight!==h){stopPieApocalypse();queuePieApocalypse();return;}
        const t=now-start;ctx.clearRect(0,0,w,h);
        for(const p of sprites){
          let u=clamp((t-p.delay)/p.fall);if(u<=0)continue;let e=u*u*(3-2*u),x=p.sx+(p.tx-p.sx)*e,y=p.sy+(p.ty-p.sy)*e,rot=p.angle+p.spin*(1-e),alpha=1;
          if(t>1900+p.exit){let v=clamp((t-1900-p.exit)/950);x+=p.vx*v*v;y+=p.vy*v*v+h*.7*v*v;rot+=p.spin*v;alpha=1-clamp((v-.72)/.28);}
          if(alpha<=0)continue;ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(rot);ctx.drawImage(pieApocalypseImage,-p.s*.5,-p.s*.44,p.s,p.s*1.02);ctx.restore();
        }
        if(t<3050)scene.frame=requestAnimationFrame(draw);else {onStarted?.();stopPieApocalypse();}
      }
      scene.frame=requestAnimationFrame(draw);
    }
    if(pieApocalypseImage.complete)begin();else pieApocalypseImage.decode().then(begin).catch(()=>{if(pieScene===scene)stopPieApocalypse();});
  }
  /* kpg-opening-lifecycle-v4 */
  let piePublicReady=false,piePublicError='',pieStatus='initializing';
  function pieRoute(){try{return decodeURIComponent(location.hash.match(/^#profile\/([^/?#]+)(?:[/?#]|$)/)?.[1]||'');}catch{return '';}}
  function pieTarget(id){return [...document.querySelectorAll('#profileView [data-kpg-profile-id]')].find(el=>el.dataset.kpgProfileId===id&&pieVisible(el.closest('.profile-v2')));}
  function pieState(reason){pieStatus=reason;}
  function pieDiagnostics(){
    const id=pieRoute(),target=pieTarget(id);
    return {version:4,routePresent:!!id,profileVisible:!!target,preview:!!document.querySelector('.kps-profile-preview-bar'),shopOpen:!!document.querySelector('#kazuar-profile-shop[open]'),publicLoaded:piePublicReady,publicError:piePublicError,publicEffect:active.get(id)?.['profile-effects']===pieApocalypseId,localEffect:!!target&&profileSelections.get(target)?.['profile-effects']===pieApocalypseId,viewerSignedIn:!!viewSession,viewerSettingsLoaded:!viewSession||viewSession.loaded,viewerAllowsEffect:viewSession?.prefs['profile-effects']!==false,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,imageLoaded:!!pieApocalypseImage.naturalWidth,documentHidden:document.hidden,playing:!!pieScene,livePlayed:!!pieCurrent?.livePlayed,status:pieStatus};
  }
  function queuePieApocalypse(){
    if(pieQueued)return;pieQueued=true;
    requestAnimationFrame(()=>{
      pieQueued=false;
      const id=pieRoute();
      if(!id){if(pieCurrent){pieCurrent=null;stopPieApocalypse();}pieState('not-profile');return;}
      if(!pieCurrent||pieCurrent.id!==id){stopPieApocalypse();pieCurrent={id,scope:null,preview:false,livePlayed:false,previewPlayed:false};}
      const current=pieCurrent,target=pieTarget(id),scope=target?.closest('.profile-v2');
      if(scope)current.scope=scope;
      const preview=!!document.querySelector('.kps-profile-preview-bar'),shopOpen=!!document.querySelector('#kazuar-profile-shop[open]');
      if(current.preview!==preview){stopPieApocalypse();current.preview=preview;current.previewPlayed=false;}
      if(!PROFILE_OPENING_EFFECTS_ENABLED){stopPieApocalypse();pieState('globally-disabled');return;}
      if(shopOpen||document.hidden){stopPieApocalypse();pieState(shopOpen?'shop-open':'tab-hidden');return;}
      if(!scope){pieState('waiting-profile');return;}
      if(!preview&&viewSession&&!viewSession.loaded){pieState('waiting-viewer-settings');return;}
      if(!preview&&viewSession?.prefs['profile-effects']===false){stopPieApocalypse();pieState('viewer-disabled');return;}
      // Live effect comes from the public equipped inventory, not a stale shop preview/cache.
      const explicit=profileSelections.get(target);
      const selected=preview?explicit:(piePublicReady?active.get(id):explicit);
      if(selected?.['profile-effects']!==pieApocalypseId){stopPieApocalypse();pieState(piePublicReady||preview?'not-equipped':'waiting-public-active');return;}
      const flag=preview?'previewPlayed':'livePlayed';
      if(current[flag]){pieState('played');return;}
      if(pieScene){pieState('playing');return;}
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){pieState('reduced-motion');return;}
      if(pieApocalypseImage.complete&&!pieApocalypseImage.naturalWidth){pieState('image-load-failed');return;}
      pieState('starting');
      playPieApocalypse(scope,()=>{if(pieCurrent===current&&current.preview===preview){current[flag]=true;pieState('played');}});
    });
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPieApocalypse();});
  const pieThemeId='ps-7069652d7468656d652d7633';
  function paintPieFlightRows(){
    const selector='#dashboardView .dashboard-flight-table tbody tr[data-kpg-flight-pilot],#dashboardView tr.kpg-pie-flight';
    for(const row of document.querySelectorAll(selector)){
      const selection=activeFor(row.dataset.kpgFlightPilot);
      row.classList.toggle('kpg-pie-flight',selection['profile-themes']===pieThemeId);
    }
  }
  function paintProfile(target,selection){
    target.closest(".profile-v2")?.classList.toggle("kpg-theme-pie",selection?.["profile-themes"]===pieThemeId);
    queuePieApocalypse();
    const wanted=selection?.['avatar-frames'],old=target.querySelector(':scope > .kps-profile-overlay');
    if(old&&old.dataset.frame!==wanted)removeProfileLayer(old);
    if(old?.isConnected&&old.dataset.frame===wanted)return;
    const layer=makeFrameLayer(wanted);if(!layer)return;
    layer.dataset.frame=wanted;layer.classList.add('kps-profile-overlay');
    Object.assign(layer.style,{left:'-17%',top:'-17%',width:'134%',height:'134%',zIndex:'5'});target.append(layer);
    profileLayers.set(layer,{visible:!profileObserver});profileObserver?.observe(layer);layer.classList.toggle('kpg-paused',!!profileObserver||document.hidden);
  }
  function decorateProfile(target,selection){
    if(!target)return;
    if(selection==null)profileSelections.delete(target);else profileSelections.set(target,selection);
    paintProfile(target,selectionForProfile(target));schedule();
  }
  function activeFor(id){return filterView(active.get(id));}
  const pieNameFontId='ps-7069652d666f6e742d763130', pieNameColorId='ps-7069652d636f6c6f722d7631';
  const pieNameSelector='[data-kpg-name],a[href*="pilot-cabinet.html#profile/"],a[href^="#profile/"],[data-kpg-pie-styled]';
  function pieNamePilotId(element){
    if(element.hasAttribute('data-kpg-name'))return element.dataset.kpgName;
    if(!element.matches('a[href]')||element.matches('[data-picker-pilot]')||element.querySelector('[data-kpg-name],img'))return '';
    try {
      const url=new URL(element.getAttribute('href'),location.href);
      return url.origin===location.origin?decodeURIComponent(url.hash.match(/^#profile\/([^/?#]+)$/)?.[1]||''):'';
    } catch { return ''; }
  }

  function paintPieNames(){
    for(const name of document.querySelectorAll(pieNameSelector)){
      const pilotId=pieNamePilotId(name);
      const anchor=name.closest('.profile-v2')?.querySelector('[data-kpg-profile-id]');
      const selection=anchor&&anchor.dataset.kpgProfileId===pilotId&&profileSelections.has(anchor)
        ? selectionForProfile(anchor) : activeFor(pilotId);
      const font=selection?.['name-fonts']===pieNameFontId;
      const color=selection?.['name-colors']===pieNameColorId;
      name.classList.toggle('kpg-pie-name-font',font);
      name.classList.toggle('kpg-pie-name-color',color);
      name.toggleAttribute('data-kpg-pie-styled',font||color);
    }
  }

  function place(img,entry){
    const r=img.getBoundingClientRect(),p=entry.parent.getBoundingClientRect();
    if(!r.width||!r.height){entry.layer.hidden=true;return;}
    entry.layer.hidden=false;
    // Coordinates in the existing parent; no wrapper, no change to flex/grid or click handlers.
    const sx=p.width/entry.parent.offsetWidth||1,sy=p.height/entry.parent.offsetHeight||1;
    const w=r.width/sx,h=r.height/sy,size=Math.max(w,h)*1.34;
    const x=(r.left-p.left)/sx-entry.parent.clientLeft+entry.parent.scrollLeft+(w-size)/2;
    const y=(r.top-p.top)/sy-entry.parent.clientTop+entry.parent.scrollTop+(h-size)/2;
    for(const [k,v] of Object.entries({left:x,top:y,width:size,height:size})){const value=v.toFixed(2)+'px';if(entry.layer.style[k]!==value)entry.layer.style[k]=value;}
  }
  const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries){const t=tracked.get(e.target);if(t){t.visible=e.isIntersecting;t.layer.classList.toggle('kpg-paused',!t.visible||document.hidden);}}}):null;
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  function remove(img,entry){io?.unobserve(img);ro?.unobserve(img);entry.layer.remove();tracked.delete(img);if(![...tracked.values()].some(e=>e.parent===entry.parent)){ro?.unobserve(entry.parent);if(entry.added)entry.parent.classList.remove('kpg-parent');}}
  function applyAvatar(img){
    const id=img.dataset.kpgAvatar,old=tracked.get(img),frame=activeFor(id)['avatar-frames'],wanted=frame===PIE;
    if(old&&(!wanted||old.parent!==img.parentElement||old.id!==id||old.frame!==frame||!old.layer.isConnected))remove(img,old);
    if(!wanted||!img.parentElement)return;
    let entry=tracked.get(img);
    if(!entry){const parent=img.parentElement;const added=getComputedStyle(parent).position==='static'||parent.classList.contains('kpg-parent');if(added)parent.classList.add('kpg-parent');const layer=makeFrameLayer(frame);entry={parent,layer,id,frame,added,visible:!io};tracked.set(img,entry);parent.append(layer);io?.observe(img);ro?.observe(img);ro?.observe(parent);layer.classList.toggle('kpg-paused',!entry.visible||document.hidden);}
    place(img,entry);
  }
  function scan(){scheduled=false;syncViewer();paintPieNames();paintPieFlightRows();queuePieApocalypse();for(const layer of profileLayers.keys())if(!layer.isConnected)removeProfileLayer(layer);for(const [img,e] of tracked)if(!img.isConnected||!img.matches(avatarSelector))remove(img,e);document.querySelectorAll(avatarSelector).forEach(applyAvatar);document.querySelectorAll('[data-kpg-profile-id]').forEach(target=>paintProfile(target,selectionForProfile(target)));}
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}
  // Watch dynamic table redraws, modal content and profile navigation, never poll every animation frame.
  new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-kpg-name','href','data-kpg-avatar','data-kpg-profile-id','data-kpg-flight-pilot','hidden','open']});
  function pieNavigation(){if(pieCurrent&&pieRoute()!==pieCurrent.id){pieCurrent=null;stopPieApocalypse();}schedule();if(pieRoute())refresh();}
  window.addEventListener('resize',schedule);window.addEventListener('hashchange',pieNavigation);document.addEventListener('visibilitychange',()=>{for(const e of tracked.values())e.layer.classList.toggle('kpg-paused',document.hidden||!e.visible);for(const [layer,e] of profileLayers)layer.classList.toggle('kpg-paused',document.hidden||!e.visible);if(!document.hidden){schedule();refresh();}});
  async function refresh(){
    if(pending){rerun=true;return;}pending=true;
    try{const res=await fetch(api+'/profile-shop/public-active',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();if(!Array.isArray(data.pilots))throw Error('Invalid cosmetics');const next=new Map();for(const row of data.pilots){if(!idOK(row?.id)||!row.active||typeof row.active!=='object')continue;next.set(row.id,row.active);}active=next;piePublicReady=true;piePublicError='';schedule();}catch(e){piePublicError=String(e?.name||'Error');schedule();}finally{pending=false;if(rerun){rerun=false;refresh();}}
  }
  function escaped(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function nameHtml(id,name){return idOK(String(id||''))?`<span data-kpg-name="${escaped(id)}">${escaped(name)}</span>`:escaped(name);}
  function pilotId(p){return String(p?.id||p?._id||p?.pilot_id||p?.pilotId||'');}
  window.KazuarPilotCosmetics=Object.freeze({refresh,nameHtml,pilotId,decorateProfile,makeFrameLayer,openViewSettings,syncViewer,effectStatus:pieDiagnostics});
  syncViewer();schedule();refresh();setInterval(()=>{if(!document.hidden)refresh();},30000);
})();
