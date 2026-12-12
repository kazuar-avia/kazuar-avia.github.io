/* KAZUAR_PIE_NICK_STYLES_V1 */
/* KAZUAR_PIE_THEME_V33 */
/* KAZUAR_PIE_COSMETICS_V1 */
/* KAZUAR profile shop foundation v3 — separate profile catalog. */
(() => {
  'use strict';
  if (window.KazuarProfileShop) return;
  /* kpg-opening-effects-switch-v1 */
  const PROFILE_OPENING_EFFECTS_ENABLED=true;
  const categories = Object.freeze([
    {id:'nickname', label:'\u041a\u0430\u0441\u0442\u043e\u043c\u0456\u0437\u0430\u0446\u0456\u044f \u043d\u0456\u043a\u0443', detail:'\u0428\u0440\u0438\u0444\u0442\u0438 \u0442\u0430 \u043a\u043e\u043b\u044c\u043e\u0440\u0438', icon:'<path d="M12 48 26 15l14 33M17 36h17M43 36h11a5 5 0 0 1 5 5v7M59 43h-9a5 5 0 0 0 0 10h9"/>'},
    {id:'name-colors', parent:'nickname', label:'\u041a\u043e\u043b\u044c\u043e\u0440\u0438 \u043d\u0456\u043a\u0443', detail:'\u0412\u0438\u0448\u043d\u0435\u0432\u0430 \u043d\u0430\u0447\u0438\u043d\u043a\u0430', icon:'<path d="M32 10a22 22 0 1 0 0 44c7 0 9-6 5-10s-1-7 5-7h5c11 0 9-15 1-21A25 25 0 0 0 32 10Z"/><circle cx="21" cy="25" r="2"/><circle cx="34" cy="21" r="2"/>'},
    {id:'name-fonts', parent:'nickname', label:'\u0428\u0440\u0438\u0444\u0442\u0438 \u043d\u0456\u043a\u0443', detail:'\u0424\u0456\u0440\u043c\u043e\u0432\u0438\u0439 \u043f\u043e\u0447\u0435\u0440\u043a', icon:'<path d="M12 48 26 15l14 33M17 36h17M43 36h11a5 5 0 0 1 5 5v7M59 43h-9a5 5 0 0 0 0 10h9"/>'},
    {id:'avatar-frames', label:'Рамки аватарки', detail:'Звичайні та анімовані рамки', icon:'<circle cx="32" cy="32" r="21"/><circle cx="32" cy="26" r="6"/><path d="M20 43c2-12 22-12 24 0"/>'},
    {id:'profile-themes', label:"\u0422\u0435\u043c\u0438 \u043f\u0440\u043e\u0444\u0456\u043b\u044e", detail:"\u041e\u0444\u043e\u0440\u043c\u043b\u0435\u043d\u043d\u044f \u043a\u0430\u0431\u0456\u043d\u0435\u0442\u0443 \u043f\u0456\u043b\u043e\u0442\u0430", icon:'<rect x="10" y="12" width="44" height="40" rx="5"/><path d="M10 26h44M28 34h18M28 42h13"/><circle cx="19" cy="38" r="5"/>'},
    {id:'profile-effects', label:'Ефекти профілю', detail:'Анімації під час відкриття профілю', icon:'<path d="m32 10 5 16 16 6-16 5-5 17-5-17-16-5 16-6 5-16ZM49 9v12M43 15h12M13 44v12M7 50h12"/>'}
  ].filter(c=>PROFILE_OPENING_EFFECTS_ENABLED||c.id!=='profile-effects'));
  const leafCategories = categories.filter(category=>!categories.some(child=>child.parent===category.id));
  let catalog = [], editing = false, showHidden = false, loaded = false, formItem = null, busy = false, session = 0;
  const style = document.createElement('style');
  style.id = 'kazuar-profile-shop-css';
  style.textContent = `
    #kazuar-profile-shop{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(820px,calc(100% - 24px));height:min(610px,calc(100% - 24px));max-width:none;max-height:none;padding:0;color:#222;background:#fff;border:1px solid #777;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.3);font:13px Arial,sans-serif;overflow:hidden;flex-direction:column}
    #kazuar-profile-shop:not([open]){display:none!important}
    #kazuar-profile-shop[open]{display:flex}
    #kazuar-profile-shop::backdrop{background:rgba(60,60,60,.55)}
    #kazuar-profile-shop *{box-sizing:border-box}
    #kazuar-profile-shop h4{position:relative;flex:none;padding:10px 44px;margin:0;font-size:15px;line-height:1.3;background:#FFEE8C;border-bottom:1px solid #555;text-align:center}
    #kazuar-profile-shop .kps-close{position:absolute;right:7px;top:50%;transform:translateY(-50%);width:30px;height:28px;padding:0;font:22px/1 Arial;border:1px solid #aaa;border-radius:5px;background:white;color:#333;cursor:pointer}
    #kazuar-profile-shop .bar{display:flex;align-items:center;gap:6px;padding:7px 8px;border-bottom:1px solid #eee;flex:none}
    #kazuar-profile-shop select,#kazuar-profile-shop input{min-width:0;flex:1;font:inherit;color:#222;background:white;padding:7px 9px;border:1px solid #aaa;border-radius:5px}
    #kazuar-profile-shop .searchbar button{background:#fff;color:#222;border:1px solid #bbb;border-radius:5px;padding:7px 12px;font:inherit;cursor:pointer}
    #kazuar-profile-shop button:disabled{opacity:.45;cursor:default}
    #kazuar-profile-shop .hint{flex:none;padding:7px 9px;background:#f1f3f5;color:#444;font-size:12px}
    #kazuar-profile-shop .backrow{flex:none;font-size:13px;gap:8px;flex-wrap:wrap}
    #kazuar-profile-shop .backrow button{font:bold 13px Arial,sans-serif;padding:6px 10px;color:#222}
    #kazuar-profile-shop .backrow[hidden]{display:none!important}
    #kazuar-profile-shop .isogrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px;padding:8px;min-height:0;flex:1;overflow:auto;overscroll-behavior:contain}
    #kazuar-profile-shop .isocard{min-width:0;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;padding:5px;font:inherit;color:#222}
    #kazuar-profile-shop .kps-icon{display:grid;place-items:center;height:82px;background:#f8f9fa;border:1px solid #e3e5e7;border-radius:5px;margin-bottom:5px;color:#59646e}
    #kazuar-profile-shop .kps-icon svg{width:58px;height:58px}
    #kazuar-profile-shop .isocard .n{font-weight:bold;padding:3px 2px;font-size:13px;overflow-wrap:anywhere}
    #kazuar-profile-shop .kps-detail{font-size:11px;color:#666;line-height:1.3;padding:1px 2px 5px}
    #kazuar-profile-shop .isocard .p{font-size:12px;color:#666;margin-top:auto;padding:3px}
    #kazuar-profile-shop .kps-empty{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:7px;min-height:180px;border:1px dashed #d5d5d5;border-radius:6px;margin:2px;padding:18px;color:#666;background:#fafafa}
    #kazuar-profile-shop .kps-empty b{font-size:15px;color:#444}
    #kazuar-profile-shop .foot{flex:none}
    #kazuar-profile-shop .testbar{flex:none}
    #kazuar-profile-shop [hidden]{display:none!important}
    #kazuar-profile-shop .testbar input[type=checkbox],#kazuar-profile-shop .kps-form input[type=checkbox]{width:auto;flex:none;margin:0 4px 0 0;vertical-align:middle}
    #kazuar-profile-shop .isocard .n{height:auto;min-height:16px}
    #kazuar-profile-shop .kps-form{grid-column:1/-1;display:grid;gap:9px;align-content:start;padding:10px;border:1px solid #ddd;border-radius:6px;background:#fafafa;text-align:left}
    #kazuar-profile-shop .kps-form label:not(.kps-check){display:grid;gap:4px}
    #kazuar-profile-shop .kps-form input,#kazuar-profile-shop .kps-form select{width:100%}
    #kazuar-profile-shop .kps-form .kps-check input{width:auto}
    #kazuar-profile-shop .kps-form .actions{display:flex;gap:8px;flex-wrap:wrap}
    #kazuar-profile-shop .kps-form button,#kazuar-profile-shop .kps-product button{padding:6px 10px;background:white;color:#222;border:1px solid #bbb;border-radius:5px;cursor:pointer;font:inherit}
    #kazuar-profile-shop .kps-product{cursor:default;gap:5px}
    #kazuar-profile-shop .kps-product.gone{opacity:.65}
    #kazuar-profile-shop .kps-status{color:#555}
    #kazuar-profile-shop .kps-status.error{color:#c92a2a}
    #kazuar-profile-shop .kps-price img{width:1.15em;height:1.15em;vertical-align:middle;object-fit:contain}
    #kazuar-profile-shop button:focus-visible,#kazuar-profile-shop select:focus-visible,#kazuar-profile-shop input:focus-visible{outline:2px solid #3b5bdb;outline-offset:1px}
    @media(max-width:540px){#kazuar-profile-shop{width:calc(100% - 12px);height:calc(100% - 16px);height:calc(100dvh - 16px)}#kazuar-profile-shop .isogrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px;padding:6px}#kazuar-profile-shop .kps-icon{height:82px}#kazuar-profile-shop .kps-icon svg{width:48px;height:48px}}
    /* KAZUAR_SHOP_SQUARE_TILES_V1 */
    #kazuar-profile-shop .isogrid[data-mode="categories"] {
      grid-template-columns:repeat(2,minmax(0,154px))!important;
      grid-template-rows:none;grid-auto-rows:max-content;align-items:start;
      align-content:start;justify-content:center;gap:12px;padding:14px;
    }
    #kazuar-profile-shop .isocard.catcard {
      --tile-ink:#435a79;--tile-color:#e8eef8;
      width:100%;height:auto;min-height:0;aspect-ratio:1;
      display:grid;align-content:center;justify-items:center;gap:10px;
      padding:10px;text-align:center;cursor:pointer;
      color:#26313b;background:#fff;border:1px solid #d9dee5;border-radius:9px;
    }
    #kazuar-profile-shop .catcard[data-cat="nickname"],
    #kazuar-profile-shop .catcard[data-cat="name-fonts"] {--tile-ink:#644c7c;--tile-color:#f0e9f7}
    #kazuar-profile-shop .catcard[data-cat="name-colors"] {--tile-ink:#803448;--tile-color:#fae9ed}
    #kazuar-profile-shop .catcard[data-cat="profile-themes"] {--tile-ink:#3d6a59;--tile-color:#e8f2ec}
    #kazuar-profile-shop .catcard[data-cat="profile-effects"] {--tile-ink:#805522;--tile-color:#fff0d8}
    #kazuar-profile-shop .catcard .kps-icon {
      display:grid;place-items:center;width:48px;height:48px;min-height:0;
      margin:0;border:0;border-radius:10px;color:var(--tile-ink);background:var(--tile-color);
    }
    #kazuar-profile-shop .catcard .kps-icon svg {width:32px;height:32px;stroke-width:2.4}
    #kazuar-profile-shop .isocard.catcard .n {height:auto;min-height:0;padding:0;font-size:14px;line-height:1.2}
    #kazuar-profile-shop .catcard:focus-visible {outline:2px solid var(--tile-ink);outline-offset:-3px}
    @media(hover:hover) {
      #kazuar-profile-shop .catcard:hover {border-color:var(--tile-ink);background:#f9fafc}
    }
    @media(max-width:365px) {
      #kazuar-profile-shop .isogrid[data-mode="categories"] {gap:8px;padding:9px}
      #kazuar-profile-shop .isocard.catcard {gap:7px;padding:7px}
      #kazuar-profile-shop .isocard.catcard .n {font-size:12px}
      #kazuar-profile-shop .catcard .kps-icon {width:40px;height:40px}
      #kazuar-profile-shop .catcard .kps-icon svg {width:27px;height:27px}
    }
  `;
  style.textContent += `
    #kazuar-profile-shop .kps-cart-tools{justify-content:space-between;flex-wrap:wrap;background:#fff}
    #kazuar-profile-shop .kps-cart-tools button{padding:5px 10px;font-weight:bold;white-space:nowrap}
    #kazuar-profile-shop .foot .save{background:#2b8a3e;border-color:#2b8a3e;color:#fff;font-weight:bold}
    #kazuar-profile-shop .foot .save:disabled{background:#aaa;border-color:#aaa}
    #kazuar-profile-shop .foot .kps-cart-warn:empty{display:none}
    #kazuar-profile-shop .kps-product.on{border-color:#3b5bdb;box-shadow:0 0 0 2px #3b5bdb45;background:#f3f6ff}
    #kazuar-profile-shop .kps-product .kps-select{margin-top:4px;font-weight:bold}
    #kazuar-profile-shop .isogrid[data-mode="products"]{align-content:start;grid-auto-rows:max-content}
    .kps-profile-overlay.kps-pie-stage{position:absolute;left:-17%;top:-17%;width:134%;height:134%;margin:0;z-index:5;pointer-events:none;overflow:hidden}
    .kps-profile-preview-bar.isopreview{top:auto;bottom:16px;transform:translateX(-50%);max-width:calc(100% - 20px);z-index:10002}
    .kps-receipt-dialog{padding:0;border:0;border-radius:8px;background:transparent;max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto}
    .kps-receipt-dialog::backdrop{background:rgba(0,0,0,.45)}
    .kps-receipt-dialog .devauth{max-width:100%}
`;
  style.textContent += `
    #kazuar-profile-shop .kps-currency,.kps-receipt-dialog .kps-currency,#kazuar-profile-shop .kps-frozen-wrap{display:inline-block;white-space:nowrap}
    #kazuar-profile-shop .kps-price,.kps-receipt-dialog .sum b{overflow-wrap:normal;white-space:normal}
    #kazuar-profile-shop .isocard.kps-product .p{display:block;align-self:center;font-size:clamp(10px,1.5vw,13px);line-height:1.15}
    #kazuar-profile-shop .isogrid[data-mode="products"] .isocard.kps-product{grid-template-rows:minmax(0,1fr) 30px minmax(20px,auto) 28px}
    #kazuar-profile-shop .kps-editing .isogrid[data-mode="products"] .isocard.kps-product,#kazuar-profile-shop .isogrid.kps-editing[data-mode="products"] .isocard.kps-product{grid-template-rows:minmax(0,1fr) 31px minmax(22px,auto) 25px 29px}
    #kazuar-profile-shop .foot .money{min-width:0;white-space:normal}
    #kazuar-profile-shop .pieic,.kps-receipt-dialog .pieic{width:1.15em;height:1.15em;vertical-align:middle;object-fit:contain}
    #kazuar-profile-shop .kps-frozen-wrap{color:#155a87}
  `;
  document.head.appendChild(style);
  let dialog, context, trigger, current = '', query = '';
  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'kazuar-profile-shop';
    dialog.className = 'isomenu';
    dialog.setAttribute('aria-labelledby','kps-title');
    dialog.innerHTML = `<h4 id="kps-title">Магазин оформлення профілю<button type="button" class="kps-close" aria-label="Закрити магазин" data-act="close">×</button></h4>
      <div class="bar searchbar"><input type="search" id="kps-search" aria-label="Пошук категорій або товарів" placeholder="Пошук категорій або товарів…" autocomplete="off"><button type="button" data-act="clear">Очистити</button></div>
      <div class="hint">Оберіть категорію оформлення вашого профілю.</div>
      <div class="testbar" hidden><label style="cursor:pointer"><input type="checkbox" data-act="test"> 🛠 Редагувати каталог</label><label data-hidden-wrap hidden><input type="checkbox" data-act="hidden"> показати приховані</label><span class="kps-status" role="status"></span></div>
      <div class="backrow" hidden><button type="button" data-act="back">← Назад до категорій</button><b id="kps-section"></b></div>
      <div class="bar kps-cart-tools"><button type="button" class="sw" data-act="cart">🛒 Кошик (0)</button><button type="button" class="sw" data-act="stock">🎒 Куплене (0)</button></div>
      <div class="isogrid" id="kps-grid" aria-live="polite"></div>
      <div class="foot"><span class="money"><span class="kps-wallet-row"><span class="kps-wallet-usd" title="Долари США">Баланс: <b id="kps-usd">Завантаження…</b></span><span id="kps-pies-wrap" class="kps-wallet-part" title="Звичайні пиріжки" hidden><img class="pieic" src="assets/icons/pyrih.png" alt="Звичайні пиріжки"><b id="kps-pies"></b></span><span class="kps-frozen-wrap kps-wallet-part" title="Заморожені пиріжки"><img class="pieic" src="assets/icons/frost_pyrih.png" alt="Заморожені пиріжки"><b id="kps-frozen">…</b></span></span><br><span class="spent">Витрачено: <b id="kps-cart-spent">0</b><small id="kps-cart-after"></small></span></span><span><button type="button" data-act="undo">↶ Відмінити дію</button> <button type="button" data-act="close">Скасувати</button> <button type="button" data-act="preview">👁 Переглянути</button> <button type="button" class="save" data-act="save">💾 Зберегти</button></span><span class="warn kps-cart-warn"></span></div>`;
    dialog.querySelector('[data-act="test"]').addEventListener('change', e => {if (!admin()) return; editing=e.target.checked; showHidden=false; formItem=null; render();});
    dialog.querySelector('[data-act="hidden"]').addEventListener('change', e => {showHidden=admin() && editing && e.target.checked; render();});
    dialog.addEventListener('submit', e => {if(e.target.matches('.kps-form')) {e.preventDefault(); saveItem(e.target);}});
    dialog.querySelector('#kps-search').addEventListener('input', e => { query=e.target.value; render(); });
    dialog.addEventListener('click', e => {
      const button = e.target.closest('button');
      if(busy||receipt)return;
      if(button?.dataset.buy){const item=catalog.find(p=>p.id===button.dataset.buy)||cart.get(button.dataset.buy);if(item)toggleItem(item);}
      else if(button?.dataset.act==='cart'){cartOnly=!cartOnly;stockOnly=false;formItem=null;render();}
      else if(button?.dataset.act==='stock'){stockOnly=!stockOnly;cartOnly=false;formItem=null;render();}
      else if(button?.dataset.act==='undo'){const prev=undoStack.pop();if(prev){cart=prev.cart;draftActive=prev.active;render();}}
      else if(button?.dataset.act==='preview')startPreview();
      else if(button?.dataset.act==='save')showReceipt();
      else if(button?.dataset.cat)choose(button.dataset.cat);
      else if(button?.dataset.act==='back'){if(formItem){formItem=null;render();}else if(cartOnly||stockOnly){cartOnly=false;stockOnly=false;render();}else choose(categories.find(c=>c.id===current)?.parent||'');}
      else if (button?.dataset.edit && admin() && editing && loaded) {const item=catalog.find(p=>p.id===button.dataset.edit);if(item){formItem={...item};render();}}
      else if (button?.dataset.act === 'cancel-edit') {formItem=null;render();}
      else if (button?.dataset.act === 'clear') { query=''; dialog.querySelector('#kps-search').value=''; render(); dialog.querySelector('#kps-search').focus(); }
      else if (button?.dataset.act === 'close') close();
      else if (e.target === dialog) {const r=dialog.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close();}
    });
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(!dialog.open&&!previewing&&context)finishSession();});
    document.body.appendChild(dialog);
  }
  function choose(id) {
    current=categories.some(c=>c.id===id)?id:'';
    formItem=null;cartOnly=false;stockOnly=false; query=''; dialog.querySelector('#kps-search').value=''; render();
    dialog.querySelector('#kps-grid').scrollTop=0;
    (dialog.querySelector('.backrow:not([hidden]) button')||dialog.querySelector('#kps-search')).focus({preventScroll:true});
  }
  function normalize(s) {return String(s||'').toLocaleLowerCase('uk-UA').trim();}
  function matches(...fields) {return normalize(query).split(/\s+/).every(term=>normalize(fields.join(' ')).includes(term));}
  function empty(grid, title, detail) {
    const box=document.createElement('div'); box.className='kps-empty';
    const b=document.createElement('b'); b.textContent=title;
    const p=document.createElement('span'); p.textContent=detail; box.append(b,p); grid.append(box);
  }
  function admin(){return Boolean(context?.isAdmin?.());}
  function status(message, error=false){const el=dialog.querySelector('.kps-status');el.textContent=message;el.classList.toggle('error',error);}
  function renderAdmin(){
    const allowed=admin(), bar=dialog.querySelector('.testbar');
    bar.hidden=!allowed;
    if(!allowed){editing=false;showHidden=false;formItem=null;}
    bar.querySelector('[data-act="test"]').checked=editing;
    bar.querySelector('[data-hidden-wrap]').hidden=!editing;
    bar.querySelector('[data-act="hidden"]').checked=showHidden;
    bar.querySelectorAll('input').forEach(el=>el.disabled=busy);
  }
  /* kps-live-previews:start */
  const kpsLiveStyle = document.createElement('style');
  kpsLiveStyle.id = 'kps-live-previews-css';
  kpsLiveStyle.textContent = `
    #kazuar-profile-shop .catcard .kps-icon.kps-live{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;min-height:104px;height:104px;flex:1;background:linear-gradient(120deg,#222733,#343c50);border:1px solid #30384a;border-radius:6px;padding:9px;color:white;isolation:isolate}
    #kazuar-profile-shop .kps-live .kps-live-row{display:flex;align-items:center;justify-content:center;gap:clamp(6px,2vw,15px);width:100%;min-width:0;height:100%}
    #kazuar-profile-shop .kps-live .kps-live-ava{position:relative;display:grid;place-items:center;flex:none;width:clamp(33px,6vw,60px);height:clamp(33px,6vw,60px);border-radius:50%;background:#525d73;color:#fff;font-size:14px;font-weight:bold}
    #kazuar-profile-shop .kps-live-ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
    #kazuar-profile-shop .kps-live .kps-mini{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;flex:1;min-width:0;max-width:112px;height:min(100%,92px);overflow:hidden;border-radius:7px;background:#eee;color:#243042;box-shadow:0 2px 7px #0004;border:1px solid #ffffff33;padding-bottom:4px}
    #kazuar-profile-shop .kps-live .kps-mini-cover{width:100%;height:35%;flex:none;background:linear-gradient(120deg,#70b6df,#d1f3fc)}
    #kazuar-profile-shop .kps-live .kps-mini .kps-live-ava{width:30px;height:30px;margin-top:-12px;border:2px solid #fff;flex:none;font-size:9px}
    #kazuar-profile-shop .kps-live .kps-mini-name{display:block;font-size:10px;line-height:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:95%;font-weight:bold;margin-top:3px}
    #kazuar-profile-shop .kps-live .kps-mini-line{width:55%;height:3px;background:currentColor;opacity:.28;border-radius:2px;margin-top:3px}
    @media(max-width:540px){#kazuar-profile-shop .catcard .kps-icon.kps-live{padding:5px;min-height:92px}#kazuar-profile-shop .kps-live .kps-live-row{gap:7px}#kazuar-profile-shop .kps-live .kps-mini:nth-child(3){display:none}}
    /* KAZUAR_PIE_THEME_PREVIEW_LAYOUT */
    #kazuar-profile-shop .kps-pie-theme-mini{display:grid;gap:3px;width:100%;max-width:220px;min-width:0;padding:5px;overflow:hidden;border:1px solid #ba905c;border-radius:5px;color:#442711;background:var(--pastry-card,none) center / 150px 90px repeat,#fff1d2}
    #kazuar-profile-shop .kps-pie-theme-mini-head{display:flex;gap:6px;align-items:center;min-width:0}
    #kazuar-profile-shop .kps-pie-theme-mini-head>.kps-live-ava{position:relative;flex:0 0 24px;display:grid;place-items:center;overflow:hidden;width:24px;height:24px;border-radius:50%;background:#805437;color:#fff5da;font-size:10px}
    #kazuar-profile-shop .kps-pie-theme-mini-head>.kps-live-ava>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    #kazuar-profile-shop .kps-pie-theme-mini-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:bold}
    #kazuar-profile-shop .kps-pie-theme-mini-band{padding:3px;border:1px solid #ba905c;font-size:11px;font-weight:bold;text-align:center;background:var(--pastry-row,none) left center / 140px 31px repeat-x,#ffe2a1}
    #kazuar-profile-shop .kps-pie-theme-mini-row{height:10px;border:1px solid #ba905c99;background:var(--pastry-flight,none) left center / 70px 25px repeat-x,#fff6e0}
    #kazuar-profile-shop .kps-pie-theme-mini-row:last-child{background-position-x:35px}
    @media(prefers-reduced-motion:reduce){#kazuar-profile-shop .kps-live *:after{animation:none!important}}
  `;
  document.head.appendChild(kpsLiveStyle);
  function kpsLiveIdentity(){
    const name = String(localStorage.getItem('devCabinetAuthName') || document.querySelector('.devlogin .nm')?.textContent || 'Пілот').trim() || 'Пілот';
    const av = document.querySelector('.devlogin img.ava') || document.querySelector('.profile-v2 .profile-avatar');
    const code = localStorage.getItem('devCabinetAuthAvatar');
    const src = av?.currentSrc || av?.src || (code && code !== 'null' ? 'https://newsky.app/api/pilot/avatar/' + encodeURIComponent(code) : '');
    return {name,src};
  }
  function kpsLiveEl(cls,text){const el=document.createElement('span');el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  function kpsLiveAvatar(identity,cls=''){
    const el=kpsLiveEl('kps-live-ava '+cls,identity.name.split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]||'').join('').toUpperCase());
    if(identity.src){const img=document.createElement('img');img.alt='';img.addEventListener('error',()=>img.remove(),{once:true});img.src=identity.src;el.append(img);}
    return el;
  }
  function kpsLiveMini(identity,cls){const el=kpsLiveEl('kps-mini '+cls);el.append(kpsLiveEl('kps-mini-cover'),kpsLiveAvatar(identity),kpsLiveEl('kps-mini-name',identity.name),kpsLiveEl('kps-mini-line'));return el;}
  function pieNameShopPreview(category){
    const sample=kpsLiveEl('kps-pie-name-sample');
    const available=slot=>catalog.some(item=>item.categoryId===slot&&!item.hidden&&isSupported(item));
    const font=category==='name-fonts'||(category==='nickname'&&available('name-fonts'));
    const color=category==='name-colors'||(category==='nickname'&&available('name-colors'));
    const name=kpsLiveEl([font&&'kpg-pie-name-font',color&&'kpg-pie-name-color'].filter(Boolean).join(' '),kpsLiveIdentity().name);
    sample.append(name);
    return sample;
  }
  /* kps-live-previews:end */
  /* kps-pie-magnate:start */
  const kpsPieId='ps-7069656d61676e6174653031';
  const kpsPieStyle=document.createElement('style');
  kpsPieStyle.textContent=`
    .kps-pie-stage{position:relative;display:block;width:min(100%,92px);aspect-ratio:1;flex:none;isolation:isolate;overflow:hidden;margin:auto}
    .kps-pie-stage .kps-live-ava{position:absolute;left:17%;top:17%;width:66%;height:66%;box-shadow:0 0 0 1px #fff5;border:0}
    .kps-pie-x{position:absolute;left:0;top:0;width:23%;height:100%;z-index:2;pointer-events:none;animation:kpsPieX var(--dx) linear var(--px) infinite alternate;transform:translateX(var(--sx))}
    .kps-pie-y{display:block;width:100%;height:23%;animation:kpsPieY var(--dy) linear var(--py) infinite alternate;transform:translateY(var(--sy))}
    .kps-pie-stage .kps-pie-img{display:block;width:100%;height:100%;max-width:none;max-height:none;object-fit:contain;filter:drop-shadow(0 1px 2px #0007);animation:kpsPieTilt var(--dt) ease-in-out infinite alternate,kpsPieSpin var(--dr) linear var(--spin-delay) infinite var(--spin-direction);pointer-events:none}
    #kazuar-profile-shop .kps-pie-product-preview{display:grid;place-items:center;min-height:158px;background:#282e39;border:1px solid #363e4a;border-radius:7px;padding:7px;margin-bottom:4px;overflow:hidden}
    #kazuar-profile-shop .kps-pie-product-preview .kps-pie-stage{width:min(100%,140px)}
    #kazuar-profile-shop .kps-pie-product-preview .kps-live-ava{display:grid;place-items:center;border-radius:50%;background:#525d73;color:#fff;font-weight:bold;font-size:24px;overflow:hidden}
    #kazuar-profile-shop .kps-pie-product-preview .kps-live-ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
    @keyframes kpsPieX{from{transform:translateX(0)}to{transform:translateX(334.7826087%)}}
    @keyframes kpsPieY{from{transform:translateY(0)}to{transform:translateY(334.7826087%)}}
    @keyframes kpsPieTilt{from{transform:rotate(-10deg) scale(.93)}to{transform:rotate(10deg) scale(.93)}}
    @keyframes kpsPieSpin{from{rotate:0deg}to{rotate:360deg}}
    @media(prefers-reduced-motion:reduce){.kps-pie-x,.kps-pie-y,.kps-pie-img{animation:none!important}}
  `;
  document.head.append(kpsPieStyle);
  function kpsPiePreview(identity){
    const stage=document.createElement('span');stage.className='kps-pie-stage';stage.setAttribute('aria-hidden','true');
    stage.append(kpsLiveAvatar(identity));
    for(let i=0;i<4;i++){
      const x=document.createElement('span'),y=document.createElement('span'),img=document.createElement('img');
      x.className='kps-pie-x';y.className='kps-pie-y';img.className='kps-pie-img';img.src='assets/icons/pyrih.png';img.alt='';img.draggable=false;
      const dx=2.7+Math.random()*2.5,dy=2.4+Math.random()*2.9;
      x.style.setProperty('--dx',dx+'s');x.style.setProperty('--dy',dy+'s');
      x.style.setProperty('--px',(-Math.random()*2*dx)+'s');x.style.setProperty('--py',(-Math.random()*2*dy)+'s');
      x.style.setProperty('--dt',(1.1+Math.random()*1.3)+'s');x.style.setProperty('--dr',(2.8+Math.random()*2.4)+'s');x.style.setProperty('--spin-direction',Math.random()<.5?'reverse':'normal');x.style.setProperty('--spin-delay',(-Math.random()*3)+'s');
      x.style.setProperty('--sx',(Math.random()*334.78)+'%');x.style.setProperty('--sy',(Math.random()*334.78)+'%');
      y.append(img);x.append(y);stage.append(x);
    }
    return stage;
  }
  /* kps-pie-magnate:end */
  const kpsPieEffectId='ps-70696561706f63616c79707365';
  const kpsPieThemeId='ps-7069652d7468656d652d7633';
  const kpsPieFontId='ps-7069652d666f6e742d763130', kpsPieColorId='ps-7069652d636f6c6f722d7631';
  const supportedSlots=new Map([[kpsPieId,'avatar-frames'],[kpsPieEffectId,'profile-effects'],[kpsPieThemeId,'profile-themes'],[kpsPieFontId,'name-fonts'],[kpsPieColorId,'name-colors']]);
  const effectPreviewCss=document.createElement('style');
  effectPreviewCss.textContent='#kazuar-profile-shop .kps-premium-sample{display:grid;place-items:center;min-height:86px;padding:7px;box-sizing:border-box;border-radius:5px;background:#f6f2e9;border:1px solid #cbbda2;width:100%;overflow:hidden}';
  document.head.append(effectPreviewCss);
  /* kps-pie-apocalypse-v2 */
  function pieThemeShopPreview(){
    const sample=kpsLiveEl('kps-pie-theme-swatch');
    sample.append(kpsLiveEl('kps-pie-swatch-band'),kpsLiveEl('kps-pie-swatch-pattern'));
    return sample;
  }
  function pieApocalypseShopPreview(){
    const sample=kpsLiveEl('kps-premium-sample kps-apocalypse-sample'),mini=kpsLiveMini(kpsLiveIdentity(),'sky');
    mini.style.cssText+=';position:relative;width:100%;max-width:180px;min-height:84px;overflow:hidden;';
    for(let j=0;j<4;j++)for(let i=0;i<7;i++){
      const img=document.createElement('img');img.src='assets/icons/pyrih.png';img.alt='';img.style.cssText=`position:absolute;pointer-events:none;width:43px;height:44px;object-fit:contain;left:${i*15-7}%;top:${j*24-12}%;transform:rotate(${((i*37+j*23)%100)-50}deg)`;img.className='kps-apocalypse-particle';img.style.setProperty('--scatter-x',((i-3)*38)+'px');img.style.setProperty('--scatter-y',((j-1.5)*55)+'px');mini.append(img);
    }
    sample.append(mini);return sample;
  }

  let cart=new Map(), ownedFrames=new Set(), savedActive={}, draftActive={}, undoStack=[], previewing=false, stockOnly=false, cartOnly=false, receipt=null, previewBar=null, liveTarget=null, liveActive={};
  function isSupported(item){return (PROFILE_OPENING_EFFECTS_ENABLED||item.categoryId!=='profile-effects')&&supportedSlots.get(item.id)===item.categoryId;}
  /* KAZUAR_FROZEN_CURRENCY_V1 */
  let frozenBalance=null;
  function shopBalance(){const b=context?.balance();return b&&Number.isSafeInteger(frozenBalance)&&frozenBalance>=0?{...b,frozenPies:frozenBalance}:null;}
  function total(){return [...cart.values()].reduce((t,p)=>({usd:t.usd+p.usd,pies:t.pies+p.pies,frozenPies:t.frozenPies+p.frozenPies}),{usd:0,pies:0,frozenPies:0});}
  function affordable(b,t){return !!b&&Number.isFinite(b.usdAmount)&&Number.isFinite(b.pies)&&b.usdAmount>=t.usd&&b.pies>=t.pies&&b.frozenPies>=t.frozenPies;}
  function renderCurrencies(el,usd,pies,frozen,all=false,sep=' · '){
    el.replaceChildren();let count=0;
    const add=(value,src,label)=>{if(count++)el.append(document.createTextNode(sep));const part=document.createElement('span');part.className='kps-currency';part.append(document.createTextNode(Number(value).toLocaleString('uk-UA')+' '));const img=document.createElement('img');img.className='pieic';img.src='assets/icons/'+src;img.alt=label;img.title=label;part.append(img);el.append(part);};
    if(all||usd){el.append(document.createTextNode('$'+Number(usd).toLocaleString('uk-UA')));count++;}
    if(all||pies)add(pies,'pyrih.png','Пиріжки');
    if(all||frozen)add(frozen,'frost_pyrih.png','Заморожені пиріжки');
    if(!count)el.textContent='0';
  }
  function changed(){return cart.size>0||JSON.stringify(savedActive)!==JSON.stringify(draftActive);}
  function purchasePrice(el,usd,pies,frozen,sep=' · '){renderCurrencies(el,usd,pies,frozen,false,sep);}
  function snapshot(){undoStack.push({cart:new Map(cart),active:{...draftActive}});if(undoStack.length>100)undoStack.shift();}
  function toggleItem(item){
    if(!loaded||busy||!isSupported(item)||(item.hidden&&!cart.has(item.id)&&!ownedFrames.has(item.id))||!context?.canOpen())return;
    snapshot();const slot=item.categoryId;
    if(ownedFrames.has(item.id)){
      if(draftActive[slot]===item.id)delete draftActive[slot];else draftActive[slot]=item.id;
    }else if(cart.has(item.id)){
      cart.delete(item.id);
      if(draftActive[slot]===item.id){const other=[...cart.values()].reverse().find(p=>p.categoryId===slot);if(other)draftActive[slot]=other.id;else if(savedActive[slot])draftActive[slot]=savedActive[slot];else delete draftActive[slot];}
    }else{cart.set(item.id,{...item});draftActive[slot]=item.id;}
    render();
  }
  function updateFoot(){
    if(!dialog||!context)return;
    const b=shopBalance(), t=total(), valid=b&&Number.isFinite(b.usdAmount)&&Number.isFinite(b.pies);
    const enough=affordable(b,t);
    const spent=dialog.querySelector('#kps-cart-spent');
    // Avoid rebuilding the currency icon on every profile sync.
    const key=JSON.stringify(t);if(spent.dataset.key!==key){purchasePrice(spent,t.usd,t.pies,t.frozenPies);spent.dataset.key=key;}
    const after=dialog.querySelector('#kps-cart-after');const nextKey=JSON.stringify([valid?b.usdAmount:null,valid?b.pies:null,valid?b.frozenPies:null,t]);
    if(after.dataset.key!==nextKey){after.replaceChildren();if(valid&&cart.size){const remaining=document.createElement('span');renderCurrencies(remaining,b.usdAmount-t.usd,b.pies-t.pies,b.frozenPies-t.frozenPies,true);after.append(document.createTextNode(' (баланс після: '),remaining,document.createTextNode(')'));}after.dataset.key=nextKey;}
    const frost=dialog.querySelector('#kps-frozen');if(frost)frost.textContent=frozenBalance===null?'…':frozenBalance.toLocaleString('uk-UA');
    dialog.querySelector('[data-act="cart"]').textContent='🛒 Кошик ('+cart.size+')';
    dialog.querySelector('[data-act="stock"]').textContent='🎒 Куплене ('+ownedFrames.size+')';
    dialog.querySelector('[data-act="undo"]').disabled=busy||!undoStack.length||Boolean(formItem);
    dialog.querySelector('[data-act="preview"]').disabled=busy||!loaded||Boolean(formItem);
    dialog.querySelector('[data-act="save"]').disabled=busy||!loaded||!enough||!changed()||Boolean(formItem);
    dialog.querySelector('.kps-cart-warn').textContent=valid&&!enough?'Не вистачає '+[b.usdAmount<t.usd?'доларів':'',b.pies<t.pies?'пиріжків':'',b.frozenPies<t.frozenPies?'заморожених пиріжків':''].filter(Boolean).join(' і '):'';
  }
  // Reuse the same pie particles as the shop preview, without replacing the real avatar.
  /* kpg-global-v1 */
  function applyProfile(target,active){window.KazuarPilotCosmetics?.decorateProfile(target,active);}
  function syncProfile(target,active){
    liveTarget=target;liveActive=active;
    applyProfile(target,previewing&&context?.canOpen()?draftActive:liveActive);
  }
  function startPreview(){
    if(!loaded||busy||!context?.canOpen()||!liveTarget?.isConnected)return;
    previewing=true;dialog.close();applyProfile(liveTarget,draftActive);
    previewBar=document.createElement('div');previewBar.className='isopreview kps-profile-preview-bar';
    previewBar.innerHTML='<span>👁 Попередній перегляд — так ваш профіль побачать інші</span><button type="button">Повернутись до редагування</button>';
    previewBar.querySelector('button').onclick=endPreview;document.body.append(previewBar);
    liveTarget.scrollIntoView({block:'nearest'});
  }
  function endPreview(){
    if(!previewing)return;previewing=false;previewBar?.remove();previewBar=null;applyProfile(liveTarget,liveActive);
    if(!context?.canOpen()){finishSession();return;}
    dialog.showModal();render();sync();
  }
  function finishSession(){
    previewing=false;previewBar?.remove();previewBar=null;applyProfile(liveTarget,liveActive);
    receipt?.remove();receipt=null;session++;busy=false;cart.clear();undoStack=[];const old=trigger;trigger=null;context=null;
    if(old?.isConnected&&!old.disabled)old.focus({preventScroll:true});
  }
  function showReceipt(){
    if(busy||receipt||!changed()||!context?.canOpen())return;
    const b=shopBalance(), t=total();if(!affordable(b,t))return;
    // Same receipt classes and layout as the furniture shop. A child dialog sits above the catalog.
    const box=document.createElement('dialog');box.className='kps-receipt-dialog';box.setAttribute('aria-label','Зберегти зміни');
    box.innerHTML=`<form class="devauth receipt"><h3>Зберегти зміни</h3><div class="body"><div class="sec">🛒 Купуєте</div><div class="rows"></div><div class="sum"><span>Баланс зараз:</span><b class="now"></b><span>Витрачено:</span><b class="neg cost"></b><span>Баланс після:</span><b class="after"></b></div><label>Пароль для підтвердження<input type="password" name="password" autocomplete="current-password" placeholder="Пароль" required></label><div class="err" role="alert"></div><div class="row"><button type="button" data-cancel>Скасувати</button><button type="submit" class="ok">💾 Зберегти</button></div></div></form>`;
    const rows=box.querySelector('.rows');for(const p of cart.values()){const r=document.createElement('div');r.className='r';const n=document.createElement('span'),cost=document.createElement('span');n.textContent=p.name;purchasePrice(cost,p.usd,p.pies,p.frozenPies);r.append(n,cost);rows.append(r);}
    if(!cart.size)rows.textContent='Лише зміна оформлення — без покупки.';
    renderCurrencies(box.querySelector('.now'),b.usdAmount,b.pies,b.frozenPies,true);purchasePrice(box.querySelector('.cost'),t.usd,t.pies,t.frozenPies);renderCurrencies(box.querySelector('.after'),b.usdAmount-t.usd,b.pies-t.pies,b.frozenPies-t.frozenPies,true);
    const dismiss=()=>{if(!busy&&receipt===box){box.close();box.remove();receipt=null;dialog.querySelector('[data-act="save"]')?.focus();}};
    box.querySelector('[data-cancel]').onclick=dismiss;box.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
    box.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!context?.canOpen())return;const password=box.querySelector('input').value;if(!password)return;
      const ctx=context,stamp=session,items=[...cart.values()].map(({id,usd,pies,frozenPies})=>({id,usd,pies,frozenPies})),active={...draftActive};
      busy=true;box.querySelectorAll('button,input').forEach(x=>x.disabled=true);updateFoot();
      try{const res=await ctx.purchaseCart(items,active,password);if(stamp!==session||receipt!==box)return;if(!res.ok)throw Error(res.error||'Помилка збереження.');
        ownedFrames=new Set(res.data.owned);savedActive={...(res.data.active||{})};draftActive={...savedActive};cart.clear();undoStack=[];busy=false;dismiss();close(true);
      }catch(err){if(stamp===session&&receipt===box){busy=false;box.querySelector('.err').textContent=err.message;box.querySelectorAll('button,input').forEach(x=>x.disabled=false);updateFoot();}}
    });
    receipt=box;document.body.append(box);box.showModal();box.querySelector('input').focus();
  }
  /* KAZUAR_SHOP_CATEGORY_ICONS_V3 — independent vector category illustrations */
  const categoryIcons=Object.freeze({
    'nickname': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-nickname" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8c62e9"/><stop offset="1" stop-color="#5033a4"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#eee6ff"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#5033a4" stroke-opacity=".12"/><rect x="14" y="22" width="68" height="55" rx="11" fill="url(#kps-icon-gradient-nickname)"/><rect x="17" y="25" width="62" height="49" rx="9" fill="none" stroke="#fff" stroke-opacity=".5"/><path d="M23 62 36 34h5l13 28h-7l-3-7H32l-3 7zm11-12h8l-4-10z" fill="white"/><path d="M55 49q8-6 16-1v14h-5v-2q-7 5-12 0-5-7 3-10l9-1q-1-4-11 0zm4 5q-4 3 1 5 4 1 6-3v-3z" fill="#e9dcff"/><path d="m78 10 3.4 9.6L91 23l-9.6 3.4L78 36l-3.4-9.6L65 23l9.6-3.4Z" fill="#ffca6b" stroke="#fff" stroke-width="1.6"/></svg>',
    'avatar-frames': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-avatar-frames" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7cc69"/><stop offset="1" stop-color="#c77b24"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#fff1d5"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#c77b24" stroke-opacity=".12"/><rect x="19" y="19" width="66" height="66" rx="8" fill="#a46a32" opacity=".15" transform="translate(0 3)"/><rect x="17" y="15" width="70" height="70" rx="8" fill="url(#kps-icon-gradient-avatar-frames)" stroke="#a76321" stroke-width="1"/><rect x="23" y="21" width="58" height="58" rx="4" fill="#fff6dd" stroke="#ffedab" stroke-width="2"/><rect x="29" y="27" width="46" height="46" rx="3" fill="#d2e6f3"/><circle cx="52" cy="43" r="10" fill="#6c8ea9"/><path d="M34 70V65q0-12 18-12t18 12v5" fill="#6c8ea9"/><path d="M17 32V15h17M70 15h17v17M87 68v17H70M34 85H17V68" fill="none" stroke="#fff2ac" stroke-width="4" stroke-linecap="round"/><path d="m83 7 2.5 7.5L93 17l-7.5 2.5L83 27l-2.5-7.5L73 17l7.5-2.5Z" fill="#ffe894" stroke="#fff" stroke-width="1.3"/></svg>',
    'profile-themes': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-profile-themes" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#53bca9"/><stop offset="1" stop-color="#237d86"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#e0f7f1"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#237d86" stroke-opacity=".12"/><rect x="13" y="23" width="63" height="56" rx="7" fill="#9cc8c4" transform="rotate(-11 44 51)"/><rect x="23" y="16" width="64" height="65" rx="8" fill="url(#kps-icon-gradient-profile-themes)" stroke="#267e80"/><rect x="28" y="21" width="54" height="55" rx="4" fill="#f0fdfb"/><path d="M28 25q0-4 4-4h46q4 0 4 4v9H28Z" fill="#3e9d9a"/><circle cx="35" cy="27" r="1.7" fill="#fff"/><circle cx="40" cy="27" r="1.7" fill="#fff"/><circle cx="45" cy="27" r="1.7" fill="#fff"/><rect x="33" y="39" width="17" height="31" rx="3" fill="#addfd0"/><rect x="54" y="39" width="23" height="13" rx="3" fill="#f4cf7d"/><rect x="54" y="56" width="23" height="14" rx="3" fill="#93c3ec"/><path d="m87 7 2.6 8.4L98 18l-8.4 2.6L87 29l-2.6-8.4L76 18l8.4-2.6Z" fill="#ffdc88" stroke="#fff" stroke-width="1.2"/></svg>',
    'profile-effects': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-profile-effects" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#68a7ff"/><stop offset="1" stop-color="#5947cd"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#e9e9ff"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#5947cd" stroke-opacity=".12"/><path d="M13 75Q41 69 56 38L72 23Q63 56 40 75 26 86 13 75Z" fill="url(#kps-icon-gradient-profile-effects)" opacity=".87"/><path d="M23 81Q53 77 70 54" fill="none" stroke="#b499f7" stroke-width="5" stroke-linecap="round"/><path d="m68 9 6 18 18 6-18 6-6 18-6-18-18-6 18-6Z" fill="url(#kps-icon-gradient-profile-effects)" stroke="#fff" stroke-width="1.6"/><path d="m68 18 3.6 11.4L83 33l-11.4 3.6L68 48l-3.6-11.4L53 33l11.4-3.6Z" fill="#dcd8ff"/><path d="m27 13 3.6 10.4L41 27l-10.4 3.6L27 41l-3.6-10.4L13 27l10.4-3.6Z" fill="#f7bc59"/><path d="m83 63 3.1 8.9L95 75l-8.9 3.1L83 87l-3.1-8.9L71 75l8.9-3.1Z" fill="#f7bc59"/><circle cx="47" cy="14" r="2.5" fill="#8a75d9"/></svg>',
    'name-colors': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-name-colors" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f28b90"/><stop offset="1" stop-color="#bd486b"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#ffe8ef"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#bd486b" stroke-opacity=".12"/><path d="M51 15c-22 0-39 15-39 35 0 21 18 35 39 35 9 0 14-6 10-13-4-7 2-11 9-8 10 4 19-4 19-15 0-20-17-34-38-34Z" fill="url(#kps-icon-gradient-name-colors)" stroke="#b54965"/><path d="M50 20c-19 0-33 13-33 30 0 18 15 30 34 30 5 0 8-3 6-7-5-11 4-16 15-13 7 2 12-3 12-11 0-17-15-29-34-29Z" fill="#fff4e8"/><circle cx="33" cy="36" r="7" fill="#ed687a"/><circle cx="50" cy="29" r="7" fill="#f2bd55"/><circle cx="68" cy="37" r="7" fill="#58b8a3"/><circle cx="27" cy="54" r="7" fill="#70a4e5"/><circle cx="40" cy="68" r="7" fill="#a079d7"/><ellipse cx="70" cy="53" rx="6" ry="4.5" fill="#d18691"/><path d="m84 13 5 5-23 32-7 4 1-8z" fill="#8a552e" stroke="#fff" stroke-width="1.2"/><path d="m59 45-5 7-1 8 9-4 4-6Z" fill="#bd486b"/></svg>',
    'name-fonts': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104" aria-hidden="true" focusable="false"><defs><linearGradient id="kps-icon-gradient-name-fonts" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7b8fbb"/><stop offset="1" stop-color="#3b4f81"/></linearGradient></defs><rect x="4" y="4" width="96" height="96" rx="24" fill="#e9eef9"/><rect x="4.5" y="4.5" width="95" height="95" rx="23.5" fill="none" stroke="#3b4f81" stroke-opacity=".12"/><rect x="16" y="17" width="68" height="66" rx="9" fill="url(#kps-icon-gradient-name-fonts)" stroke="#3f5585"/><rect x="21" y="22" width="58" height="56" rx="5" fill="#f9faff"/><path d="M29 32h37v12h-4l-2-7h-9v29l6 2v4H38v-4l6-2V37h-9l-2 7h-4Z" fill="#405687"/><path d="M63 60q6-4 11 0v12h-4v-2q-8 5-9-2-1-5 9-6-1-3-7 0zm7 5q-6 0-5 3 1 2 5-1Z" fill="#8999bb"/><path d="M13 13h10v10H13zm66 0h10v10H79zM13 77h10v10H13zm66 0h10v10H79z" fill="#fff" stroke="#627cab" stroke-width="2"/></svg>'
  });
  function categoryCard(grid,category){
    const button=document.createElement('button');
    button.type='button';
    button.className='isocard catcard';
    button.dataset.cat=category.id;
    const art=kpsLiveEl('kps-category-art');art.setAttribute('aria-hidden','true');
    art.innerHTML=categoryIcons[category.id]||'';
    const title=kpsLiveEl('n');button.append(art,title);
    button.querySelector('.n').textContent=category.label;
    grid.append(button);
  }
  function renderForm(grid){
    const item=formItem, form=document.createElement('form');form.className='kps-form';
    form.innerHTML=`<b></b><label>Категорія<select name="categoryId" required></select></label><label>Назва<input name="name" required maxlength="80"></label><input type="hidden" name="description"><label>Ціна в $<input name="usd" type="number" min="0" max="1000000000" step="1" required></label><label>Ціна в пиріжках <input name="pies" type="number" min="0" max="1000000" step="1" required></label><label>Ціна в заморожених пиріжках <input name="frozenPies" type="number" min="0" max="1000000" step="1" required></label><small>0 — валюта не використовується. Ненульові ціни додаються.</small><label class="kps-check"><input name="hidden" type="checkbox"> Приховати з каталогу</label><div class="actions"><button type="submit">💾 Зберегти</button><button type="button" data-act="cancel-edit">Скасувати</button></div><span role="status" class="kps-form-error"></span>`;
    form.querySelector('b').textContent=item.id?'Редагувати товар':'Додати товар';
    const f=form.elements;leafCategories.forEach(c=>f.categoryId.add(new Option(c.label,c.id)));
    f.categoryId.value=item.categoryId;f.name.value=item.name||'';f.description.value=item.description||'';f.usd.value=item.usd||0;f.pies.value=item.pies||0;f.frozenPies.value=item.frozenPies||0;f.hidden.checked=Boolean(item.hidden);
    grid.append(form);
  }
  function productCard(grid,item){
    const card=document.createElement('div');card.className='isocard kps-product'+(item.hidden?' gone':'');card.dataset.category=item.categoryId;
    card.innerHTML='<div class="n"></div><div class="p kps-price"></div>';
    card.querySelector('.n').textContent=item.name+(item.hidden?' (приховано)':'');card.querySelector('.n').title=item.name;
    const price=card.querySelector('.p');purchasePrice(price,item.usd,item.pies,item.frozenPies,' + ');
    if(!item.usd&&!item.pies&&!item.frozenPies)price.textContent='Безкоштовно';
    if(admin()&&editing){const btn=document.createElement('button');btn.type='button';btn.dataset.edit=item.id;btn.textContent='Редагувати';card.append(btn);}
    if(item.id===kpsPieId && item.categoryId==='avatar-frames'){const preview=document.createElement('div');preview.className='kps-pie-product-preview';preview.append(kpsPiePreview(kpsLiveIdentity()));card.prepend(preview);}
    if(item.id===kpsPieThemeId&&isSupported(item))card.prepend(pieThemeShopPreview());
    if(item.id===kpsPieEffectId&&isSupported(item))card.prepend(pieApocalypseShopPreview());
    if((item.id===kpsPieFontId||item.id===kpsPieColorId)&&isSupported(item))card.prepend(pieNameShopPreview(item.categoryId));
    const visual=card.firstElementChild;
    const art=kpsLiveEl('kps-product-art');art.setAttribute('aria-hidden','true');
    if(visual&&!visual.classList.contains('n'))art.append(visual);
    card.prepend(art);
    if(isSupported(item)&&(!item.hidden||cart.has(item.id)||ownedFrames.has(item.id))){
      const selected=draftActive[item.categoryId]===item.id, inCart=cart.has(item.id), owned=ownedFrames.has(item.id);
      card.classList.toggle('on',selected||inCart);
      const buy=document.createElement('button');buy.type='button';buy.className='kps-select';buy.dataset.buy=item.id;
      buy.textContent=owned?(selected?'✓ Використовується — зняти':'🎒 Використати'):(inCart?'✓ У кошику — прибрати':'🛒 Додати в кошик');buy.disabled=!loaded||busy||!context?.purchaseCart;card.append(buy);
      if(!editing&&!buy.disabled){card.style.cursor='pointer';card.addEventListener('click',e=>{if(!e.target.closest('button')&&!busy)buy.click();});}
    }
    grid.append(card);
  }
  function render() {
    renderAdmin();updateFoot();
    const cat=categories.find(c=>c.id===current), grid=dialog.querySelector('#kps-grid');
    dialog.querySelector('.backrow').hidden=!cat&&!formItem&&!cartOnly&&!stockOnly;
    dialog.querySelector('#kps-section').textContent=formItem?'Редагування каталогу':cartOnly?'Кошик':stockOnly?'Куплене':cat?.label||'';
    dialog.querySelector('[data-act="back"]').textContent=formItem?'← Назад':'← Назад до категорій';
    dialog.querySelector('.searchbar').hidden=Boolean(formItem);
    dialog.querySelector('[data-act="clear"]').disabled=!query;
    grid.replaceChildren();grid.dataset.mode='products';
    grid.classList.toggle('kps-editing',admin()&&editing);
    if(formItem&&admin()&&editing){grid.dataset.mode='form';renderForm(grid);return;}
    if(cartOnly||stockOnly){const items=cartOnly?[...cart.values()]:catalog.filter(p=>ownedFrames.has(p.id));for(const p of items.filter(p=>matches(p.name,p.description)))productCard(grid,p);if(!grid.children.length)empty(grid,cartOnly?'Кошик порожній':'Нічого не придбано','Оберіть товар у каталозі.');return;}
    const items=catalog.filter(p=>!p.hidden||(admin()&&editing&&showHidden));
    if (!cat||cat.id==='nickname') {
      const visible=categories.filter(c=>(cat?c.parent===cat.id:!c.parent)&&matches(c.label,c.detail));
      grid.dataset.mode='categories';
      for(const c of visible) categoryCard(grid,c);
      if(!visible.length)empty(grid,'Нічого не знайдено','Спробуйте інший пошуковий запит.');
    } else {
      const visible=items.filter(p=>p.categoryId===cat.id&&matches(p.name,p.description));
      for(const item of visible)productCard(grid,item);
      if(!visible.length)empty(grid,!loaded?'Каталог завантажується або недоступний':query.trim()?'Нічого не знайдено':'Товарів поки немає',!loaded?'Відкрийте магазин повторно.':query.trim()?'Змініть пошуковий запит.':'Ця категорія поки порожня.');
    }
  }
  async function loadCatalog(){
    const stamp=session, ctx=context;
    try {const res=await ctx.catalogApi('/profile-shop/catalog');if(stamp!==session||!dialog.open)return;
      if(!res.ok||!Array.isArray(res.data.items))throw Error(res.error||'Каталог недоступний');
      if(!Number.isSafeInteger(res.data.frozenBalance)||res.data.frozenBalance<0||res.data.items.some(i=>!Number.isSafeInteger(i.frozenPies)||i.frozenPies<0))throw Error('Оновіть сервер магазину.');
      frozenBalance=res.data.frozenBalance;catalog=res.data.items.filter(isSupported);ownedFrames=new Set((res.data.owned||[]).filter(id=>supportedSlots.has(id)));savedActive=Object.fromEntries(Object.entries(res.data.active||{}).filter(([slot,id])=>supportedSlots.get(id)===slot));draftActive={...savedActive};loaded=true;status('');render();
    }catch(e){if(stamp===session&&dialog.open){status(e.message,true);render();}}
  }
  async function saveItem(form){
    if(busy||!loaded||!admin()||!editing||!formItem)return;
    const f=form.elements, item={id:formItem.id||'',categoryId:f.categoryId.value,name:f.name.value.trim(),description:f.description.value.trim(),usd:Number(f.usd.value),pies:Number(f.pies.value),frozenPies:Number(f.frozenPies.value),hidden:f.hidden.checked};
    const stamp=session,ctx=context;busy=true;form.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);renderAdmin();
    try {const res=await ctx.catalogApi('/profile-shop/item',{item});if(stamp!==session||!dialog.open)return;
      if(!res.ok||!Array.isArray(res.data.items))throw Error(res.error||'Не вдалося зберегти');
      catalog=res.data.items.filter(isSupported);formItem=null;current=item.categoryId;query='';dialog.querySelector('#kps-search').value='';status('✓ збережено на сервері — бачать усі');
      busy=false;render();
    } catch(e){if(stamp===session&&dialog.open){form.querySelector('.kps-form-error').textContent=e.message;form.querySelectorAll('input,select,button').forEach(el=>el.disabled=false);busy=false;renderAdmin();}}
  }
  function close(force=false){if(!context||busy&&!force)return;if(!force&&changed()&&!window.confirm('Скасувати незбережені зміни профілю?'))return;if(dialog.open)dialog.close();finishSession();}
  function sync() {
    if(!context)return;
    if(!context.canOpen()){close(true);return;}
    if(previewing){applyProfile(liveTarget,draftActive);return;}
    if(!dialog?.open)return;
    if(!admin() && editing){editing=false;showHidden=false;formItem=null;render();} else renderAdmin();
    const next=context.balance();
    const usd=dialog.querySelector('#kps-usd'), pies=dialog.querySelector('#kps-pies');
    const wrap=dialog.querySelector('#kps-pies-wrap');
    const usdText=next ? next.usd : 'Завантаження…';
    const piesText=next ? String(next.pies) : '';
    if(usd.textContent!==usdText) usd.textContent=usdText;
    if(pies.textContent!==piesText) pies.textContent=piesText;
    wrap.hidden=!next;updateFoot();
  }
  function open(options, button) {
    if (!options.canOpen()) return;
    ensureDialog(); if(dialog.open||previewing) return;
    context=options; trigger=button; session++; frozenBalance=null; cart=new Map();savedActive={};draftActive={};undoStack=[];cartOnly=false;stockOnly=false;ownedFrames=new Set();catalog=[];loaded=false;editing=false;showHidden=false;formItem=null;busy=false;status('');current=''; query=''; dialog.querySelector('#kps-search').value='';
    const pid=localStorage.getItem('devCabinetAuth');if(pid){localStorage.removeItem('kazuarProfileOwned:'+pid);localStorage.removeItem('kazuarProfileSpentPies:'+pid);}
    render(); dialog.querySelector('#kps-grid').scrollTop=0; dialog.showModal(); sync(); loadCatalog();
  }
  const polishStyle=document.createElement('style');polishStyle.id='kazuar-shop-polish-v2';polishStyle.textContent=`
    /* KAZUAR_SHOP_POLISH_V2 — scoped to the profile shop only */
    #kazuar-profile-shop{background:#fff;color:#202831}
    #kazuar-profile-shop h4{font-size:16px;letter-spacing:.05px}
    #kazuar-profile-shop .hint{display:none}
    #kazuar-profile-shop .searchbar{background:#f7f8fa;padding:8px 10px}
    #kazuar-profile-shop .backrow{align-items:center;min-height:42px;padding:6px 10px}
    #kazuar-profile-shop .backrow b{flex:1;min-width:0;line-height:1.25}
    #kazuar-profile-shop .kps-cart-tools{padding:7px 10px}
    #kazuar-profile-shop .isogrid[data-mode="categories"]{display:grid;grid-template-columns:repeat(2,minmax(0,158px))!important;justify-content:center;align-content:safe center;align-items:start;gap:12px;padding:12px;overflow:auto}
    #kazuar-profile-shop .isogrid[data-mode="products"]{display:grid;grid-template-columns:repeat(3,minmax(0,212px))!important;justify-content:start;align-content:start;align-items:start;gap:10px;padding:12px}
    #kazuar-profile-shop .isogrid[data-mode="form"]{grid-template-columns:minmax(0,1fr)!important;align-content:start}
    #kazuar-profile-shop .isocard.catcard,#kazuar-profile-shop .isocard.kps-product{box-sizing:border-box;min-width:0;width:100%;aspect-ratio:1;height:auto;min-height:0;margin:0;float:none;border:1px solid #d6dce3;border-radius:9px;background:#fff;box-shadow:0 2px 5px #2233440a;overflow:hidden;text-align:center}
    #kazuar-profile-shop .isocard.catcard{display:grid;grid-template-rows:minmax(0,1fr) 34px;align-content:stretch;align-items:center;justify-items:stretch;gap:7px;padding:8px;cursor:pointer}
    #kazuar-profile-shop .catcard .n,#kazuar-profile-shop .kps-product .n{display:flex;justify-content:center;align-items:center;text-align:center;white-space:normal;overflow-wrap:anywhere;line-height:1.18;padding:0 2px;margin:0;min-height:0;height:auto;font-size:13px;font-weight:700;color:#25303b;overflow:hidden}
    #kazuar-profile-shop .kps-category-art,#kazuar-profile-shop .kps-product-art{display:grid;place-items:center;min-height:0;min-width:0;width:100%;height:100%;overflow:hidden;border:1px solid #e4d7c0;border-radius:6px;background:linear-gradient(145deg,#fff9ed,#f4e8ce);padding:5px}
    #kazuar-profile-shop .isocard.kps-product{display:grid;grid-template-rows:minmax(0,1fr) 30px 20px 28px;gap:4px;padding:7px;align-items:stretch;justify-content:stretch}
    #kazuar-profile-shop .kps-product .p{display:flex;justify-content:center;align-items:center;gap:3px;font-size:13px;font-weight:700;color:#704517;margin:0;padding:0;line-height:1.15;min-height:0}
    #kazuar-profile-shop .kps-price img{width:16px;height:16px;flex:none;object-fit:contain}
    #kazuar-profile-shop .kps-product button{display:block;width:100%;height:100%;min-height:0;margin:0!important;padding:3px 4px;font-size:11px;font-weight:700;line-height:1.1;white-space:normal;background:#f7f8fa;border:1px solid #c7cfd8;color:#25303b;border-radius:5px}
    #kazuar-profile-shop .kps-product.on{border-color:#30804b;background:#f3fbf5;box-shadow:inset 0 0 0 1px #30804b}
    #kazuar-profile-shop .kps-product.on .kps-select{background:#e7f5e9;color:#24613a;border-color:#a3c9ac}
    #kazuar-profile-shop .kps-editing .kps-product{grid-template-rows:minmax(0,1fr) 31px 22px 25px 29px;gap:3px}
    #kazuar-profile-shop .kps-product.gone{opacity:.65;border-style:dashed}
    #kazuar-profile-shop .kps-product-art>.kps-pie-product-preview,#kazuar-profile-shop .kps-category-art>.kps-premium-sample,#kazuar-profile-shop .kps-product-art>.kps-premium-sample{display:grid;place-items:center;width:100%;height:100%;min-height:0;padding:0;margin:0;border:0;border-radius:0;background:transparent;overflow:hidden}
    #kazuar-profile-shop :is(.kps-category-art,.kps-product-art) .kps-pie-stage{width:auto;max-width:100%;height:100%;max-height:110px;aspect-ratio:1}
    #kazuar-profile-shop .kps-category-art .kps-pie-stage{max-height:95px}
    #kazuar-profile-shop .kps-pie-stage .kps-live-ava,#kazuar-profile-shop .kps-pie-stage .kps-live-ava img{border-radius:0!important;object-fit:cover}
    #kazuar-profile-shop .kps-pie-stage .kps-live-ava{display:grid;place-items:center;background:#52677e;color:white;overflow:hidden;box-shadow:0 0 0 1px #9b825c}
    #kazuar-profile-shop .kps-pie-stage .kps-live-ava img{position:absolute;inset:0;width:100%;height:100%}
    #kazuar-profile-shop :is(.kps-category-art,.kps-product-art) .kps-pie-name-sample{height:100%;width:100%;min-height:0;border:0;padding:3px;background:none;border-radius:0;font-size:clamp(13px,2.2vw,21px);line-height:1.1;place-items:center}
    #kazuar-profile-shop .kps-category-art .kps-pie-name-sample{font-size:16px}
    #kazuar-profile-shop .kps-pie-name-sample>span{white-space:normal;overflow-wrap:anywhere;max-height:2.3em;overflow:hidden;text-align:center}
    #kazuar-profile-shop :is(.kps-category-art,.kps-product-art) .kps-pie-theme-mini{width:100%;max-width:160px;height:auto;min-height:0;max-height:100%;gap:2px;padding:4px;border-radius:3px}
    #kazuar-profile-shop .kps-pie-theme-mini-head>.kps-live-ava,#kazuar-profile-shop .kps-pie-theme-mini-head>.kps-live-ava img{border-radius:0}
    #kazuar-profile-shop .kps-pie-theme-mini-head>.kps-live-ava{width:20px;height:20px;flex-basis:20px}
    #kazuar-profile-shop .kps-pie-theme-mini-name{font-size:10px}
    #kazuar-profile-shop .kps-pie-theme-mini-band{font-size:8px;padding:2px}
    #kazuar-profile-shop .kps-pie-theme-mini-row{height:8px}
    #kazuar-profile-shop .kps-shop-mini-charts{display:flex;align-items:center;justify-content:space-around;height:22px;border:1px solid #ba905c99;background:#fff8e688}
    #kazuar-profile-shop .kps-shop-chart{width:17px;height:17px;border-radius:50%;background:conic-gradient(#80bf79 0 75%,#69b6d9 75%)}
    #kazuar-profile-shop .kps-shop-chart.second{background:conic-gradient(#5586c4 0 45%,#6aa866 45% 85%,#e8a83b 85%)}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-mini{height:100%;min-height:0!important;max-width:160px!important;background:#fff6e5;border:1px solid #cdb68c;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-mini-cover{position:absolute;inset:0 0 auto;height:25%;background:#f3cf8a}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-live-ava{position:relative;width:30px;height:30px;display:grid;place-items:center;background:#52677e;color:white;overflow:hidden}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-live-ava img{border-radius:0}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-mini-name{font-size:10px;font-weight:700;max-width:94%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #kazuar-profile-shop .kps-apocalypse-sample .kps-mini-line{width:70%;height:4px;background:#d8bb81}
    #kazuar-profile-shop .kps-apocalypse-particle{animation:kps-shop-pie-reveal 6s ease-in-out infinite;z-index:3}
    @keyframes kps-shop-pie-reveal{0%,24%{translate:0 0;opacity:1}50%,78%{translate:var(--scatter-x) var(--scatter-y);opacity:0}100%{translate:0 0;opacity:1}}
    @media(hover:hover){#kazuar-profile-shop .isocard.catcard:hover,#kazuar-profile-shop .kps-product:not(.on):hover{border-color:#bb985d;background:#fffcf6;box-shadow:0 2px 7px #6d4b1718}#kazuar-profile-shop .kps-select:not(:disabled):hover{background:#fff1ce;border-color:#c8a35e}}
    @media(max-width:540px){#kazuar-profile-shop .isogrid[data-mode="products"]{grid-template-columns:repeat(2,minmax(0,1fr))!important;padding:8px;gap:8px}#kazuar-profile-shop .isogrid[data-mode="categories"]{grid-template-columns:repeat(2,minmax(0,158px))!important;align-content:start;padding:8px;gap:8px}#kazuar-profile-shop .isocard.kps-product{grid-template-rows:minmax(0,1fr) 29px 20px 28px;padding:5px;gap:3px}#kazuar-profile-shop .kps-editing .kps-product{aspect-ratio:auto;min-height:180px;grid-template-rows:minmax(45px,1fr) 29px 20px 25px 28px}#kazuar-profile-shop .kps-product .n{font-size:12px}#kazuar-profile-shop .kps-product button{font-size:10px}}
    @media(max-width:365px){#kazuar-profile-shop .isogrid[data-mode="products"]{grid-template-columns:repeat(1,minmax(0,212px))!important;justify-content:center}}
    @media(max-height:650px){#kazuar-profile-shop .isogrid[data-mode="categories"]{align-content:start}}
    @media(prefers-reduced-motion:reduce){#kazuar-profile-shop .kps-apocalypse-particle{animation:none!important}}

    /* Category icon cards: no product previews, no product animations. */
    #kazuar-profile-shop .isocard.catcard{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) 34px;gap:4px;padding:10px;background:linear-gradient(180deg,#fff,#fbfcfd);border-color:#dce2e9;align-items:center;justify-items:center}
    #kazuar-profile-shop .catcard .kps-category-art{width:100%;height:100%;padding:0;border:0;background:none;border-radius:0;overflow:visible;display:grid;place-items:center}
    #kazuar-profile-shop .kps-category-art svg{display:block;width:94px;height:94px;max-width:100%;max-height:100%;filter:drop-shadow(0 4px 5px #27334b17);transition:transform .18s ease}
    #kazuar-profile-shop .isocard.catcard .n{width:100%;height:34px;min-height:0;margin:0;padding:0 2px;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.18;font-size:13px;font-weight:700;color:#25303b}
    @media(hover:hover){#kazuar-profile-shop .isocard.catcard:hover{background:#fff;border-color:#9daec4;box-shadow:0 3px 12px #27334b14}#kazuar-profile-shop .catcard:hover .kps-category-art svg{transform:translateY(-2px)}}
    @media(prefers-reduced-motion:reduce){#kazuar-profile-shop .kps-category-art svg{transition:none!important;transform:none!important}}

    /* KAZUAR_PIE_SWATCH_V5 — product preview only */
    #kazuar-profile-shop .kps-product-art:has(.kps-pie-theme-swatch){padding:8px;background:#fff8eb;border-color:#e4d7c0}
    #kazuar-profile-shop .kps-pie-theme-swatch{box-sizing:border-box;display:grid;grid-template-rows:19% minmax(0,1fr);width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;border:1px solid #ba905c;border-radius:5px;box-shadow:0 2px 5px #9a602326;background:#fff3db}
    #kazuar-profile-shop .kps-pie-swatch-band{background:var(--pastry-row,none) center/170px 38px repeat-x,linear-gradient(100deg,#f5c57c,#ffdf9c 24%,#fff0c4 52%,#eeb76c);border-bottom:1px solid #ba905c;box-shadow:inset 0 1px #fff5db}
    #kazuar-profile-shop .kps-pie-swatch-pattern{min-height:0;background:var(--pastry-wall,none) center/150px 94px repeat,var(--pastry-flight-fill,linear-gradient(120deg,#fff0cd,#fff9eb 50%,#ffe4ac))}

    /* KAZUAR_SHOP_BALANCE_LAYOUT_V1 — wallet only */
    #kazuar-profile-shop .foot .money{min-width:0;max-width:100%;line-height:1.4}
    #kazuar-profile-shop .foot .kps-wallet-row{display:flex;flex-wrap:wrap;align-items:center;column-gap:8px;row-gap:4px;min-height:24px;max-width:100%;margin-bottom:2px}
    #kazuar-profile-shop .foot .kps-wallet-usd{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;min-height:24px}
    #kazuar-profile-shop .foot .kps-wallet-part{display:inline-flex;align-items:center;gap:4px;min-height:24px;white-space:nowrap;padding-left:8px;border-left:1px solid #a3bba8;flex:0 0 auto}
    #kazuar-profile-shop .foot .kps-wallet-part[hidden]{display:none!important}
    #kazuar-profile-shop .foot .kps-wallet-part .pieic{display:block;width:24px;height:24px;min-width:24px;max-width:none;min-height:24px;max-height:none;object-fit:contain;flex:0 0 24px;margin:0;padding:0;vertical-align:middle}
    #kazuar-profile-shop .foot .kps-wallet-row b{font-variant-numeric:tabular-nums;line-height:1.15}
    #kazuar-profile-shop .foot .kps-wallet-row .kps-frozen-wrap{color:#155a87}
    #kazuar-profile-shop .foot .kps-wallet-row+br{display:none}
    #kazuar-profile-shop .foot .money>.spent{display:block}
`;document.head.append(polishStyle);
  window.KazuarProfileShop=Object.freeze({open,close,sync,syncProfile});
})();
