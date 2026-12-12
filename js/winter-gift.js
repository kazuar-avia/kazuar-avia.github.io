(() => {
  'use strict';
  // KAZUAR_GIFT_PROGRESSIVE_V2
  // KAZUAR_WINTER_REWARDS_V1
  const giftImages={"xmas-gift-xs-box": "ISOMETRIC/christmas/clean/xmas-gift-xs-box.png", "xmas-sack-xs-red": "ISOMETRIC/christmas/clean/xmas-sack-xs-red.png", "wall-garland": "ISOMETRIC/custom/wall-garland.png?v=ada412431b52", "xmas-snowman-s": "ISOMETRIC/christmas/clean/xmas-snowman-s.png", "xmas-gifts-s-pile": "ISOMETRIC/christmas/clean/xmas-gifts-s-pile.png", "xmas-gift-shelf-m-half": "ISOMETRIC/christmas/clean/xmas-gift-shelf-m-half.png", "skier-front": "ISOMETRIC/custom/skier-front.png?v=40b4334395cd", "ice-skater-front": "ISOMETRIC/custom/ice-skater-front.png?v=6fbf73adf6fa", "woman-skater-front": "ISOMETRIC/custom/woman-skater-front.png?v=1b0e6980f243", "xmas-gift-shelf-m-stacked": "ISOMETRIC/christmas/clean/xmas-gift-shelf-m-stacked.png", "xmas-tree-s-decorated": "ISOMETRIC/christmas/clean/xmas-tree-s-decorated.png", "new-year-arch": "ISOMETRIC/custom/new-year-arch.png?v=520a684c2fe7", "xmas-market-hut-l-closed": "ISOMETRIC/christmas/clean/xmas-market-hut-l-closed.png", "xmas-sleigh-l-empty-a": "ISOMETRIC/christmas/clean/xmas-sleigh-l-empty-a.png", "xmas-tree-l-decorated": "ISOMETRIC/christmas/clean/xmas-tree-l-decorated.png", "xmas-sleigh-xl-santa-reindeer-c": "ISOMETRIC/christmas/clean/xmas-sleigh-xl-santa-reindeer-c.png", "bukovel-ferris-wheel": "ISOMETRIC/custom/bukovel-ferris-wheel.png?v=c2fd1981454c"};
  if (document.getElementById('kgGiftDialog')) return;
  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  const api = local ? (localStorage.getItem('kazuarApiOverride') || 'http://127.0.0.1:8003') : 'https://kazuar-cabinet-api-production.up.railway.app';
  const dialog = document.createElement('dialog');
  dialog.id = 'kgGiftDialog';
  dialog.setAttribute('aria-labelledby','kgGiftTitle');
  dialog.innerHTML = `<div class="kg-head"><h2 id="kgGiftTitle"><img class="kg-inline-icon" src="ISOMETRIC/christmas/clean/xmas-gift-xs-box.png?v=5b1e1f2e584e" alt="" aria-hidden="true"> Новорічний подарунок</h2><div class="kg-head-actions"><button type="button" class="kg-sound" aria-label="Вимкнути звук" aria-pressed="true" title="Звук увімкнено">🔊</button><button type="button" class="kg-close" aria-label="Закрити">×</button></div></div>
    <div class="kg-body"><div class="kg-stage" data-phase="idle" aria-label="Сцена відкриття подарунка">
      <div class="kg-stars" aria-hidden="true">${Array.from({length:48},(_,i)=>`<i style="--x:${(i*37.71)%100}%;--y:${(i*23.83)%100}%;--s:${1+i%3}px;--d:${-(i%9)*.47}s"></i>`).join('')}</div>
      <div class="kg-floor"></div><div class="kg-aura"></div><div class="kg-rays"></div><div class="kg-ring"></div><div class="kg-ring kg-ring2"></div>
      <button type="button" class="kg-assembly" aria-label="Натисни на подарунок" disabled><svg class="kg-box" viewBox="0 0 320 260" role="img" aria-label="Подарункова коробка з золотим бантом"><defs><linearGradient id="kgFront" x2="1" y2="1"><stop stop-color="#b9253d"/><stop offset="1" stop-color="#651327"/></linearGradient><linearGradient id="kgSide" x2="1" y2="1"><stop stop-color="#8b1934"/><stop offset="1" stop-color="#3c1024"/></linearGradient><linearGradient id="kgGold" x2="1" y2="1"><stop stop-color="#fff1b5"/><stop offset=".3" stop-color="#e6b850"/><stop offset=".65" stop-color="#ac711c"/><stop offset="1" stop-color="#f6d47f"/></linearGradient><pattern id="kgPattern" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M11 5v12M5 11h12M7 7l8 8M15 7l-8 8" stroke="#fff" stroke-opacity=".12" stroke-width=".7"/></pattern></defs><ellipse cx="160" cy="235" rx="112" ry="12" fill="#080e1b" opacity=".4"/><g class="kg-base"><path d="M53 113L167 145 167 234 53 195Z" fill="url(#kgFront)"/><path d="M167 145L265 104 265 192 167 234Z" fill="url(#kgSide)"/><path d="M53 113L167 145 167 234 53 195Z M167 145L265 104 265 192 167 234Z" fill="url(#kgPattern)"/><path d="M102 127L123 133 123 219 102 212Z M213 126L232 118 232 206 213 214Z" fill="url(#kgGold)"/><path d="M53 113L152 73 265 104 167 145Z" class="kg-top" fill="#371320" stroke="#b47d3d" stroke-width="2"/></g><g class="kg-interior"><path d="M53 113L152 73 265 104 167 145Z" fill="#c68c49"/><path d="M65 113L153 80 252 105 167 137Z" fill="#3a151f"/><path d="M65 113L153 80 153 101 91 122Z" fill="#6c2d31"/><path d="M153 80L252 105 227 115 153 101Z" fill="#8c4231"/><path d="M91 122L153 101 227 115 167 137Z" fill="#29141f"/><path d="M53 113L167 145 265 104" fill="none" stroke="#ffcf81" stroke-width="1.4"/></g><g class="kg-lid"><path d="M43 94L151 53 277 87 166 131Z" class="kg-lid-top" fill="#d63a50"/><path d="M43 94L166 131 166 153 43 116Z" fill="url(#kgFront)"/><path d="M166 131L277 87 277 109 166 153Z" fill="url(#kgSide)"/><path d="M92 75L215 111 215 134 235 126 235 103 111 67Z M102 112L209 70 230 76 123 119 123 140 102 134Z" fill="url(#kgGold)"/><path d="M160 94C113 95 91 52 119 37 145 22 162 65 165 86 179 49 214 24 231 48 245 73 204 93 170 93L192 119 175 116 163 98 146 121 129 112Z" fill="url(#kgGold)" stroke="#aa721d" stroke-width="1.5"/><path d="M158 88Q113 77 124 49Q146 48 158 88M172 87Q206 44 220 53Q218 76 172 87" fill="#825216" opacity=".56"/><ellipse cx="165" cy="91" rx="13" ry="9" fill="url(#kgGold)"/></g></svg></button>
      <div class="kg-beam"></div><div class="kg-flash"></div><div class="kg-particles" aria-hidden="true">${Array.from({length:64},(_,i)=>`<i style="--a:${i*137.508}deg;--r:${85+(i*37)%230}px;--d:${(i%9)*18}ms;--s:${3+i%6}px;--spin:${180+i%5*90}deg"></i>`).join('')}</div>
      <div class="kg-scene-label">ЗИМОВА ПОДІЯ UCAA</div><div class="kg-tier" hidden></div><div class="kg-tap-hint" hidden aria-hidden="true"><svg viewBox="0 0 84 84" aria-hidden="true" focusable="false"><g class="kg-hint-pulse" fill="none" stroke="#fff1a9" stroke-width="2.6"><circle cx="24" cy="13" r="12"/><circle cx="24" cy="13" r="18" opacity=".5"/></g><g class="kg-hint-hand"><path d="M24 43V15a6 6 0 0 1 12 0v19a6 6 0 0 1 11 1 6 6 0 0 1 11 3 6 6 0 0 1 10 5v15c0 8-3 13-8 19H37l-8-8-15-20c-4-6 2-12 8-8l6 5" fill="#fffdf7" stroke="#27364a" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 35v13m11-12v12m11-10v12M37 77v-6h23v6" fill="none" stroke="#9ba9b9" stroke-width="1.7" stroke-linecap="round"/><path d="M31 76h31v7H31z" fill="#d9e9ff" stroke="#27364a" stroke-width="2" stroke-linejoin="round"/></g></svg></div><div class="kg-result" hidden><strong></strong><img class="kg-prize-img" hidden alt=""><small></small></div>
    </div><div class="kg-status" role="status" aria-live="polite">Завантаження…</div>
    <div class="kg-company-balance" role="status" style="font-weight:700;margin:6px 0"><img class="kg-inline-icon" src="ISOMETRIC/christmas/clean/xmas-gift-xs-box.png?v=5b1e1f2e584e" alt="" aria-hidden="true"> <span class="kg-balance-text">Подарунків: —</span></div><div class="kg-actions"><button type="button" class="kg-primary" disabled>Відкрити подарунок</button></div>
    <div class="kg-demo" hidden><button type="button" class="kg-preview" disabled>Тестовий подарунок</button></div>
    <p class="kg-note" hidden>Відкриття тестового подарунка не витрачає баланс і не видає призів.</p></div>`;
  document.body.append(dialog);
  const css = document.createElement('style');
  css.textContent = `
    #kgGiftDialog .kg-inline-icon,#kgGiftOdds .kg-inline-icon{display:inline-block;width:1.3em;height:1.3em;object-fit:contain;vertical-align:-.28em;flex:none}
    #kgGiftDialog .kg-price-part{display:inline-flex;align-items:center;gap:.2em;white-space:nowrap;vertical-align:middle}
    #kgGiftOdds .kg-odds-name{display:flex;align-items:center;gap:5px;min-width:0}
    .devlogin .kg-gift-launch .kg-launch-icon{width:22px;height:22px;object-fit:contain;vertical-align:middle;pointer-events:none}
    .devlogin[data-mode^="in:"] .row .kg-gift-launch{flex:0 0 30px;min-width:0;padding:0 3px;background:#fff;border-color:#c8d6da;font-size:17px;line-height:18px;cursor:pointer}
    .devlogin[data-mode^="in:"] .row .kg-gift-launch:hover{background:#fff6d6;border-color:#e0a800}
    .devlogin[data-mode^="in:"] .row .kg-gift-launch:focus-visible{outline:2px solid #0b6f7a;outline-offset:1px}
    #kgGiftDialog{box-sizing:border-box;width:660px;max-width:calc(100vw - 20px);max-height:calc(100dvh - 20px);padding:0;border:1px solid #777;border-radius:4px;background:#fffdf5;color:#222;box-shadow:0 8px 30px #0005;font:14px/1.4 Arial,sans-serif;overflow:auto}
    #kgGiftDialog::backdrop{background:#0007}#kgGiftDialog *{box-sizing:border-box}#kgGiftDialog button,#kgGiftDialog select{font:inherit}
    #kgGiftDialog .kg-head{display:flex;align-items:center;justify-content:space-between;background:var(--cyan,#caeef2);border-bottom:1px solid #777;padding:7px 10px;gap:10px}
    #kgGiftDialog h2{margin:0;font-size:18px}#kgGiftDialog .kg-close{background:#fff;border:1px solid #777;padding:0 10px;font:bold 22px/26px Arial;cursor:pointer}
    #kgGiftDialog .kg-body{padding:8px;text-align:center}#kgGiftDialog .kg-stage{--kg-color:#e6edf5;--kg-power:1;position:relative;isolation:isolate;overflow:hidden;height:350px;border:1px solid #454b55;background:radial-gradient(ellipse at 50% 74%,#304b62 0%,#152b42 35%,#091322 75%);display:grid;place-items:center;perspective:750px}
    #kgGiftDialog .kg-stage>div{pointer-events:none}#kgGiftDialog .kg-scene-label{position:absolute;left:12px;top:10px;font:bold 10px Arial;letter-spacing:2.5px;color:#d1d9e6;opacity:.65;z-index:8}
    #kgGiftDialog .kg-stars{position:absolute;inset:0;z-index:0}#kgGiftDialog .kg-stars i{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);background:#e9f4ff;border-radius:50%;opacity:.45;animation:kgTwinkle 3.6s var(--d) ease-in-out infinite}
    @keyframes kgTwinkle{0%,100%{opacity:.15}50%{opacity:.8}}
    #kgGiftDialog .kg-floor{position:absolute;left:50%;top:77%;width:78%;height:20%;transform:translate(-50%,-50%);background:radial-gradient(ellipse,#b8d5ec44,transparent 70%);border-radius:50%}
    #kgGiftDialog .kg-assembly{position:relative;width:min(310px,78%);height:252px;z-index:4;transform-origin:50% 78%;animation:kgIdle 3.6s ease-in-out infinite}
    #kgGiftDialog .kg-box{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 12px 11px #0007)}#kgGiftDialog .kg-lid{transform-origin:165px 115px;transform-box:view-box}
    @keyframes kgIdle{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
    #kgGiftDialog .kg-aura{position:absolute;width:85%;height:95%;background:radial-gradient(ellipse,color-mix(in srgb,var(--kg-color) 75%,transparent),transparent 67%);opacity:0;z-index:1;transform:scale(.5)}
    #kgGiftDialog .kg-rays{position:absolute;width:130%;aspect-ratio:1;left:50%;top:59%;transform:translate(-50%,-50%) scale(.2);background:repeating-conic-gradient(from 12deg,transparent 0deg 10deg,color-mix(in srgb,var(--kg-color) 55%,transparent) 13deg 17deg,transparent 21deg 33deg);mask-image:radial-gradient(circle,#000 0%,#000 16%,transparent 61%);opacity:0;z-index:1}
    #kgGiftDialog .kg-ring{position:absolute;left:50%;top:62%;width:80px;height:80px;border:2px solid var(--kg-color);box-shadow:0 0 20px var(--kg-color),inset 0 0 12px var(--kg-color);border-radius:50%;opacity:0;z-index:3;transform:translate(-50%,-50%) scale(.1)}
    #kgGiftDialog .kg-beam{position:absolute;left:50%;top:0;width:65%;height:62%;transform:translateX(-50%) scaleX(.12);transform-origin:50% 100%;background:linear-gradient(0deg,#fff 0%,var(--kg-color) 26%,transparent 100%);clip-path:polygon(0 0,100% 0,58% 100%,42% 100%);mix-blend-mode:screen;opacity:0;z-index:3}
    #kgGiftDialog .kg-flash{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 60%,#fff 0%,var(--kg-color) 35%,transparent 95%);z-index:7;opacity:0}
    #kgGiftDialog .kg-particles{position:absolute;inset:0;z-index:6}#kgGiftDialog .kg-particles i{position:absolute;left:50%;top:61%;width:var(--s);height:calc(var(--s)*1.7);background:var(--kg-color);box-shadow:0 0 7px var(--kg-color);border-radius:1px;opacity:0;transform:rotate(var(--a)) translateX(0)}#kgGiftDialog .kg-particles i[hidden]{display:none!important}#kgGiftDialog .kg-particles i:nth-child(3n){background:#fff;box-shadow:0 0 9px #fff;border-radius:50%;height:var(--s)}
    #kgGiftDialog .kg-stage[data-phase="charge"] .kg-assembly{animation:kgCharge 1.65s both}#kgGiftDialog .kg-stage[data-phase="charge"] .kg-aura{animation:kgGather 1.65s both}#kgGiftDialog .kg-stage[data-phase="charge"] .kg-rays{animation:kgChargeRays 1.65s both}
    #kgGiftDialog .kg-stage[data-phase="charge"] .kg-lid{animation:kgCrack 1.65s both}
    @keyframes kgCharge{0%{transform:translateY(0)}15%{transform:translateY(-15px) rotate(-4deg) scale(1.04)}28%{transform:translateY(5px) rotate(4deg) scale(.97,1.04)}40%{transform:translateY(-24px) rotate(-5deg) scale(1.07)}52%{transform:translateY(-8px) rotate(5deg)}64%{transform:translateY(-35px) rotate(-6deg) scale(1.12)}74%{transform:translateY(-20px) rotate(6deg) scale(1.06)}83%{transform:translateY(-42px) rotate(-3deg) scale(1.13)}91%{transform:translateY(-25px) rotate(3deg) scale(1.15)}100%{transform:translateY(-18px) scale(1.18,.94)}}
    @keyframes kgCrack{0%,30%{transform:translateY(0)}44%,58%{transform:translateY(-3px)}74%{transform:translateY(-8px) rotate(-2deg)}100%{transform:translateY(-16px) rotate(2deg)}}
    @keyframes kgGather{0%{opacity:0;transform:scale(.3)}30%{opacity:.28;transform:scale(.62)}55%{opacity:.16}76%{opacity:.65;transform:scale(.9)}100%{opacity:.85;transform:scale(1.08)}}
    @keyframes kgChargeRays{0%{opacity:0;transform:translate(-50%,-50%) rotate(0) scale(.2)}100%{opacity:.33;transform:translate(-50%,-50%) rotate(50deg) scale(1)}}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-assembly,#kgGiftDialog .kg-stage[data-phase="done"] .kg-assembly{animation:kgImpact 1.35s cubic-bezier(.17,.72,.25,1) both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-lid,#kgGiftDialog .kg-stage[data-phase="done"] .kg-lid{animation:kgLidFly .93s cubic-bezier(.15,.7,.3,1) both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-aura,#kgGiftDialog .kg-stage[data-phase="done"] .kg-aura{animation:kgBloom 1.35s both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-rays,#kgGiftDialog .kg-stage[data-phase="done"] .kg-rays{animation:kgSpin 2s both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-beam,#kgGiftDialog .kg-stage[data-phase="done"] .kg-beam{animation:kgBeam 1.6s both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-flash,#kgGiftDialog .kg-stage[data-phase="done"] .kg-flash{animation:kgFlash .65s both}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-ring,#kgGiftDialog .kg-stage[data-phase="done"] .kg-ring{animation:kgShock .9s both}#kgGiftDialog .kg-stage[data-phase="burst"] .kg-ring2,#kgGiftDialog .kg-stage[data-phase="done"] .kg-ring2{animation-delay:.18s}
    #kgGiftDialog .kg-stage[data-phase="burst"] .kg-particles i,#kgGiftDialog .kg-stage[data-phase="done"] .kg-particles i{animation:kgScatter 1.5s var(--d) cubic-bezier(.1,.6,.25,1) both}
    @keyframes kgImpact{0%{transform:translateY(0) scale(1)}12%{transform:translateY(18px) scale(.94,1.1)}35%{transform:translateY(-5px) scale(1.03)}65%,100%{transform:translateY(17px) scale(1)}}
    @keyframes kgLidFly{0%{transform:translateY(0) rotate(0)}45%{opacity:1;transform:translate(30px,-105px) rotate(22deg) scale(.92)}100%{opacity:0;transform:translate(90px,-220px) rotate(50deg) scale(.65)}}
    @keyframes kgBloom{0%{opacity:.15;transform:scale(.55)}20%{opacity:1;transform:scale(1.4)}100%{opacity:.48;transform:scale(1.1)}}
    @keyframes kgSpin{0%{opacity:0;transform:translate(-50%,-50%) rotate(50deg) scale(.5)}20%{opacity:.76;transform:translate(-50%,-50%) rotate(65deg) scale(1.3)}100%{opacity:.26;transform:translate(-50%,-50%) rotate(110deg) scale(1.12)}}
    @keyframes kgBeam{0%{opacity:0;transform:translateX(-50%) scaleX(.12)}12%{opacity:.95;transform:translateX(-50%) scaleX(1)}100%{opacity:.35;transform:translateX(-50%) scaleX(.62)}}
    @keyframes kgFlash{0%{opacity:0}13%{opacity:.83}100%{opacity:0}}
    @keyframes kgShock{0%{opacity:.85;transform:translate(-50%,-50%) scale(.3)}100%{opacity:0;transform:translate(-50%,-50%) scale(6)}}
    @keyframes kgScatter{0%{opacity:0;transform:rotate(var(--a)) translateX(0) scale(.4)}10%{opacity:1}65%{opacity:.85}100%{opacity:0;transform:rotate(var(--a)) translateX(calc(var(--r)*var(--kg-power))) rotate(var(--spin)) scale(.3)}}
    #kgGiftDialog .kg-status{min-height:25px;padding:5px;color:#555;font-size:13px}#kgGiftDialog .kg-actions{padding:2px 0 8px}#kgGiftDialog .kg-primary,#kgGiftDialog .kg-preview{border:1px solid #888;border-radius:2px;padding:6px 13px;background:linear-gradient(#fff,#eee);font-weight:bold;cursor:pointer}#kgGiftDialog .kg-primary{background:#d7f2da;border-color:#93c79a;color:#1f5f2b;min-width:180px}#kgGiftDialog button:disabled{opacity:.55;cursor:default}#kgGiftDialog .kg-preview:not(:disabled):hover{background:#fff7c7}
    #kgGiftDialog .kg-demo{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:7px;padding:8px;background:#f4edda;border:1px solid #c9baa0}#kgGiftDialog select{background:white;border:1px solid #aaa;padding:5px;color:#222;max-width:100%}#kgGiftDialog .kg-note{font-size:11px;color:#666;margin:6px 0 0}
    #kgGiftDialog .kg-assembly{padding:0;border:0;background:none;appearance:none;touch-action:manipulation;user-select:none;-webkit-tap-highlight-color:transparent}
    #kgGiftDialog .kg-assembly:disabled{opacity:1;cursor:default}
    #kgGiftDialog .kg-stage[data-phase="tapping"] .kg-assembly{animation:none;cursor:pointer}
    #kgGiftDialog .kg-assembly:focus-visible{outline:2px solid #e2edf8;outline-offset:4px;border-radius:8px}
    #kgGiftDialog .kg-tap-hint{position:absolute;bottom:12px;left:0;right:0;color:#f4f7fa;font:bold 12px Arial;letter-spacing:1.6px;z-index:8;text-shadow:0 2px 6px #000;animation:kgHint 1.9s ease-in-out infinite}
    @keyframes kgHint{50%{opacity:.65}}
    #kgGiftDialog .kg-result{position:absolute;top:12%;left:6%;right:6%;z-index:9;color:var(--kg-color);text-shadow:0 2px 3px #07101c,0 0 19px var(--kg-color);font-size:clamp(20px,5vw,34px);letter-spacing:1px;animation:kgResult .65s cubic-bezier(.16,1,.3,1) both}
    #kgGiftDialog .kg-result strong{display:block;text-transform:uppercase}#kgGiftDialog .kg-result small{display:block;color:#fff;font-size:12px;letter-spacing:0;text-shadow:0 1px 3px #000;margin-top:5px}
    #kgGiftDialog [hidden]{display:none!important}
    @keyframes kgResult{0%{opacity:0;transform:translateY(30px) scale(.65)}100%{opacity:1;transform:none}}
    @media(max-width:480px){#kgGiftDialog .kg-stage{height:280px}#kgGiftDialog .kg-assembly{height:205px}#kgGiftDialog .kg-demo{gap:5px}}
    @media(prefers-reduced-motion:reduce){#kgGiftDialog .kg-stage *{animation-duration:1ms!important;animation-delay:0ms!important;animation-iteration-count:1!important}#kgGiftDialog .kg-flash{display:none}}

    #kgGiftDialog .kg-head-actions{display:flex;align-items:center;gap:6px}
    #kgGiftDialog .kg-sound{width:31px;height:28px;background:#fff;border:1px solid #777;cursor:pointer;border-radius:3px;padding:0}
    #kgGiftDialog .kg-sound[aria-pressed="false"]{opacity:.7}
    #kgGiftDialog .kg-stage[data-phase="tapping"]{background:radial-gradient(ellipse at 50% 65%,color-mix(in srgb,var(--kg-color) 35%,#142438),#101a2a 72%)}
    #kgGiftDialog .kg-stage[data-phase="tapping"] .kg-aura{opacity:.32;transform:scale(.92)}
    #kgGiftDialog .kg-stage[data-phase="tapping"] .kg-rays{opacity:.17;transform:translate(-50%,-50%) scale(1)}
    #kgGiftDialog .kg-tier{position:absolute;top:13%;left:0;right:0;z-index:8;color:var(--kg-color);font:bold clamp(20px,4vw,30px)/1.1 Arial;letter-spacing:1.5px;text-transform:uppercase;text-shadow:0 2px 4px #000,0 0 12px color-mix(in srgb,var(--kg-color) 65%,transparent)}
    #kgGiftDialog .kg-stage[data-phase="tapping"] .kg-assembly{margin-top:20px;height:230px}
    #kgGiftDialog .kg-tap-hint{animation:none;bottom:10px;display:flex;flex-direction:column;align-items:center;gap:6px}
    #kgGiftDialog .kg-steps{display:none}
    #kgGiftDialog .kg-steps i{width:11px;height:11px;border:1px solid #d9e4ed;border-radius:50%;background:#ffffff22}
    #kgGiftDialog .kg-steps i.is-used{background:var(--kg-color);border-color:var(--kg-color);box-shadow:0 0 6px var(--kg-color)}
    @media(max-width:480px){#kgGiftDialog .kg-stage[data-phase="tapping"] .kg-assembly{height:180px;margin-top:15px}#kgGiftDialog .kg-tier{top:11%}}
  `;
  css.textContent += `#kgGiftDialog [hidden]{display:none!important} #kgGiftDialog .kg-prize-img{display:block;margin:8px auto;max-width:150px;max-height:125px;object-fit:contain;filter:drop-shadow(0 4px 9px #0008)} #kgGiftDialog .kg-result{top:7%;font-size:clamp(16px,4vw,26px)} #kgGiftDialog .kg-result small{font-size:14px}`;
  css.textContent += `
    #kgGiftDialog .kg-odds-button{border:1px solid #8497a0;background:#fff;border-radius:3px;padding:4px 8px;white-space:nowrap;font-weight:700;cursor:pointer}
    #kgGiftDialog .kg-stage[data-phase="idle"] .kg-box,#kgGiftDialog .kg-stage[data-rank="1"][data-phase="tapping"] .kg-box{filter:grayscale(1) drop-shadow(0 12px 11px #0007)}
    #kgGiftDialog .kg-tier{top:9%;font-weight:950;font-size:clamp(25px,5.8vw,42px);letter-spacing:2px;line-height:1.2;text-shadow:0 3px 0 #101625,0 0 14px var(--kg-color),0 0 35px var(--kg-color);-webkit-text-stroke:.5px #ffffff70}
    #kgGiftDialog .kg-stage.kg-prize-visible .kg-assembly,#kgGiftDialog .kg-stage.kg-prize-visible .kg-beam{visibility:hidden}
    #kgGiftDialog .kg-result{inset:24px 12px 16px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:7px;font-size:clamp(19px,4.5vw,30px);line-height:1.15;color:#fff;text-shadow:0 3px 5px #08111d,0 0 18px var(--kg-color);letter-spacing:0}
    #kgGiftDialog .kg-result strong{order:2;text-transform:none;max-width:95%;overflow-wrap:anywhere}
    #kgGiftDialog .kg-prize-img{order:1;width:auto;height:auto;max-width:min(78%,260px);max-height:170px;min-height:0;object-fit:contain;margin:0;filter:drop-shadow(0 0 16px var(--kg-color)) drop-shadow(0 5px 8px #0009)}
    #kgGiftDialog .kg-prize-fallback{order:1;font-size:16px;line-height:1.2}
    #kgGiftDialog .kg-result small{order:3;max-width:90%;color:#eff5ff;margin:0;font-size:13px;line-height:1.35;text-shadow:0 2px 4px #000;letter-spacing:0}
    #kgGiftOdds{box-sizing:border-box;width:540px;max-width:calc(100vw - 28px);max-height:calc(100dvh - 28px);padding:0;border:1px solid #7e929e;border-radius:6px;background:#fffdf5;color:#222;box-shadow:0 12px 44px #0008;overflow:auto;text-align:left}
    #kgGiftOdds::backdrop{background:#07111c99}#kgGiftOdds header{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;background:#caeef2;padding:8px 12px;border-bottom:1px solid #85959b;z-index:2}#kgGiftOdds header button{font-size:24px;line-height:24px;padding:0 8px;background:#fff;border:1px solid #85959b;cursor:pointer}
    #kgGiftOdds .kg-odds-body{padding:10px 14px;font:13px/1.4 Arial,sans-serif}#kgGiftOdds p{margin:0 0 9px;color:#46515b}#kgGiftOdds section{margin:10px 0;border:1px solid #d6dde0;border-radius:4px;overflow:hidden}#kgGiftOdds h3{display:flex;justify-content:space-between;gap:8px;margin:0;padding:7px 10px;border-left:5px solid var(--kg-odds-color);background:#e9edf0;color:#222;font-size:14px}#kgGiftOdds .kg-odds-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 10px;border-top:1px solid #e3e6e9}#kgGiftOdds .kg-odds-row b{white-space:nowrap;font-variant-numeric:tabular-nums}#kgGiftOdds .kg-odds-total{text-align:right;font-weight:bold}
    @media(max-width:480px){#kgGiftDialog h2{font-size:15px}#kgGiftDialog .kg-prize-img{max-height:125px;max-width:76%}#kgGiftDialog .kg-result{gap:5px;inset:20px 8px 10px}#kgGiftDialog .kg-result small{font-size:12px}#kgGiftDialog .kg-tier{font-size:clamp(23px,6vw,32px)}}
`;
  css.textContent += `
    /* KAZUAR_GIFT_LABELS_VOLUME_V1 */
    #kgGiftDialog .kg-tier{left:9%;right:9%;font-size:clamp(18px,4.2vw,31px);letter-spacing:.5px;line-height:1.12;overflow-wrap:normal;text-wrap:balance}
    @media(max-width:480px){#kgGiftDialog .kg-tier{font-size:clamp(16px,4.6vw,23px);letter-spacing:0}}
`;
  css.textContent += `
    /* KAZUAR_GIFT_HAND_HINT_V1 */
    #kgGiftDialog .kg-tap-hint{position:absolute;left:50%;top:60%;right:auto;bottom:auto;width:0;height:0;z-index:9;display:block;pointer-events:none;animation:none;filter:none;}
    #kgGiftDialog .kg-tap-hint[hidden],#kgGiftDialog .kg-stage:not([data-phase="tapping"]) .kg-tap-hint{display:none!important}
    #kgGiftDialog .kg-tap-hint svg{position:absolute;left:-24px;top:-13px;width:84px;height:84px;overflow:visible;pointer-events:none;filter:drop-shadow(0 3px 4px #0009)}
    #kgGiftDialog .kg-hint-hand{animation:kgHandTap 1.4s ease-in-out infinite;transform-origin:24px 13px;}
    #kgGiftDialog .kg-hint-pulse{animation:kgHandPulse 1.4s ease-out infinite;transform-origin:24px 13px;}
    @keyframes kgHandTap{0%,100%{transform:translate(16px,20px) rotate(-8deg)}28%,39%{transform:translate(0,0)}56%{transform:translate(10px,12px)}72%,82%{transform:translate(0,0)}}
    @keyframes kgHandPulse{0%,25%,53%,69%,100%{opacity:0;transform:scale(.3)}29%,73%{opacity:1;transform:scale(.5)}49%,96%{opacity:0;transform:scale(1.8)}}
    @media(prefers-reduced-motion:reduce){#kgGiftDialog .kg-hint-hand,#kgGiftDialog .kg-hint-pulse{animation:none}#kgGiftDialog .kg-hint-pulse{opacity:.85}}
`;
  document.head.append(css);
  const stage=dialog.querySelector('.kg-stage'), status=dialog.querySelector('.kg-status'), preview=dialog.querySelector('.kg-preview'), box=dialog.querySelector('.kg-assembly'), hint=dialog.querySelector('.kg-tap-hint'), result=dialog.querySelector('.kg-result'), aura=dialog.querySelector('.kg-aura');

  // KAZUAR_GIFT_PRESENTATION_V1
  const oddsButton=document.createElement('button');
  oddsButton.type='button';oddsButton.className='kg-odds-button';oddsButton.textContent='Шанси %';oddsButton.disabled=true;oddsButton.title='Шанси випадіння кожної нагороди';
  dialog.querySelector('.kg-head-actions').prepend(oddsButton);
  const oddsDialog=document.createElement('dialog');oddsDialog.id='kgGiftOdds';oddsDialog.setAttribute('aria-labelledby','kgGiftOddsTitle');
  oddsDialog.innerHTML='<header><h2 id="kgGiftOddsTitle">Шанси випадіння</h2><button type="button" aria-label="Закрити">×</button></header><div class="kg-odds-body"></div>';
  dialog.append(oddsDialog);
  oddsDialog.querySelector('button').addEventListener('click',()=>oddsDialog.close());
  oddsDialog.addEventListener('cancel',e=>e.stopPropagation());
  oddsDialog.addEventListener('close',()=>{if(dialog.open)oddsButton.focus({preventScroll:true});});
  dialog.addEventListener('close',()=>{if(oddsDialog.open)oddsDialog.close();});
  oddsButton.addEventListener('click',()=>{if(!oddsButton.disabled&&!oddsDialog.open)oddsDialog.showModal();});
  const fmtGiftNum=n=>Number(n).toLocaleString('uk-UA');
  const giftDescriptions={
    'xmas-gift-xs-box':'Невеликий святковий подарунок для оформлення приміщення.',
    'xmas-sack-xs-red':'Святковий мішок із подарунками.',
    'wall-garland':'Настінна новорічна прикраса для офісу.',
    'xmas-snowman-s':'Зимова декоративна фігура для ділянки біля дому.',
    'xmas-gifts-s-pile':'Композиція з кількох святкових подарунків.',
    'xmas-gift-shelf-m-half':'Полиця, частково заповнена святковими подарунками.',
    'xmas-gift-shelf-m-stacked':'Полиця з великою кількістю подарунків.',
    'skier-front':'Зимовий персонаж на лижах. Чотири ракурси.',
    'ice-skater-front':'Ковзаняр для зимової ділянки. Чотири ракурси.',
    'woman-skater-front':'Ковзанярка для зимової ділянки. Чотири ракурси.',
    'xmas-tree-s-decorated':'Невелика прикрашена новорічна ялинка.',
    'new-year-arch':'Святкова арка для оформлення ділянки біля дому.',
    'xmas-market-hut-l-closed':'Декоративна будка новорічного ярмарку.',
    'xmas-sleigh-l-empty-a':'Декоративні зимові сани.',
    'xmas-tree-l-decorated':'Велика прикрашена новорічна ялинка.',
    'xmas-sleigh-xl-santa-reindeer-c':'Святкова композиція з Дідом Морозом, санями та оленями.',
    'bukovel-ferris-wheel':'Велике колесо огляду з Буковеля для ділянки біля дому.'
  };
  const giftSvg=body=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">'+body+'</svg>');
  const giftIcons={
    pies:'assets/icons/pyrih.png?v=a2f660ddec6d',frozen:'assets/icons/frost_pyrih.png?v=f0d9f92a28b2',
    cash:giftSvg('<g stroke="#164b36" stroke-width="3" stroke-linejoin="round"><path fill="#256744" d="M13 82 111 48 148 78 49 114 13 98Z"/><path fill="#68bd7a" d="M13 70 111 36 148 66 49 102Z"/><path fill="#a7e5a1" d="M29 71 109 44 132 65 51 93Z"/><ellipse fill="#2a8450" cx="80" cy="69" rx="22" ry="16"/><path stroke="#e9ffce" stroke-width="5" fill="none" d="M87 59c-18-7-24 8-8 10s11 15-8 11M80 51v34"/></g>'),
    spins:giftSvg('<circle cx="80" cy="76" r="59" fill="#1f3445" stroke="#f4cd75" stroke-width="7"/><g stroke="#f4cd75" stroke-width="2"><path fill="#b74759" d="M80 76 80 21A55 55 0 0 1 127.6 48.5Z"/><path fill="#268c7f" d="M80 76 127.6 48.5A55 55 0 0 1 127.6 103.5Z"/><path fill="#e9a53e" d="M80 76 127.6 103.5A55 55 0 0 1 80 131Z"/><path fill="#b74759" d="M80 76 80 131A55 55 0 0 1 32.4 103.5Z"/><path fill="#268c7f" d="M80 76 32.4 103.5A55 55 0 0 1 32.4 48.5Z"/><path fill="#e9a53e" d="M80 76 32.4 48.5A55 55 0 0 1 80 21Z"/></g><circle cx="80" cy="76" r="13" fill="#f7d77c" stroke="#73501e" stroke-width="3"/><path fill="#fff0b6" stroke="#98672a" stroke-width="2" d="M67 10H93L80 35Z"/>')
  };
  function giftPrizeInfo(p,range=false){
    // KAZUAR_WHEEL_GIFTS_V1: read the live catalog after all price overrides, no extra API call.
    if(p.type==='item'){
      const item=window.KazuarWinterGiftBridge?.itemInfo?.(p.id);
      const description=giftDescriptions[p.id]||'Предмет для персоналізації дому або офісу.';
      return {title:item?.name||p.name||'Новорічний предмет',description,priceCost:item?.cost??null,image:item?.image||giftImages[p.id]||''};
    }
    const n=fmtGiftNum(p.quantity);
    if(p.type==='cash')return {title:range?'$'+fmtGiftNum(p.min)+' – '+fmtGiftNum(p.max):'$'+n,description:'Грошова нагорода на баланс пілота.',image:giftIcons.cash};
    if(p.type==='pies')return {title:'Звичайні пиріжки ×'+n,description:'Звичайна валюта кабінету пілота.',image:giftIcons.pies};
    if(p.type==='frozen')return {title:'Заморожені пиріжки ×'+n,description:'Валюта для купівлі персоналізації профілю.',image:giftIcons.frozen};
    return {title:'Безкоштовні прокрути ×'+n,description:'Додаткові безкоштовні обертання рулетки.',image:giftIcons.spins};
  }
  function makeGiftCurrencyIcon(type){
    const img=document.createElement('img');
    img.className='kg-inline-icon';img.src=giftIcons[type];
    img.alt=type==='pies'?'звичайних пиріжків':'заморожених пиріжків';
    img.title=type==='pies'?'Звичайні пиріжки':'Заморожені пиріжки';
    return img;
  }
  function appendGiftPrice(target,cost){
    target.append(' Вартість: ');
    if(!cost||!['usd','pies','frozenPies'].every(k=>typeof cost[k]==='number'&&Number.isFinite(cost[k])&&cost[k]>=0)){
      target.append('недоступна');return;
    }
    let count=0;
    for(const [key,type] of [['usd',null],['pies','pies'],['frozenPies','frozen']]){
      const amount=cost[key];if(!amount)continue;
      if(count++)target.append(' + ');
      const part=document.createElement('span');part.className='kg-price-part';
      part.append((key==='usd'?'$':'')+fmtGiftNum(amount));
      if(type)part.append(makeGiftCurrencyIcon(type));
      target.append(part);
    }
    if(!count)target.append('0');
  }
  function clearGiftOdds(){oddsButton.disabled=true;oddsDialog.querySelector('.kg-odds-body').replaceChildren();}
  function buildGiftOdds(data){
    clearGiftOdds();const lots=data.rewards;
    if(!Array.isArray(lots)||!lots.length||lots.some(p=>!p||typeof p.id!=='string'||!tiers.some(t=>t.id===p.rarity)||!Number.isSafeInteger(p.weight)||p.weight<=0||!['cash','pies','frozen','spins','item'].includes(p.type)))return;
    const total=lots.reduce((sum,p)=>sum+p.weight,0);
    if(total!==10000||new Set(lots.map(p=>p.id)).size!==lots.length||tiers.some((t,i)=>lots.filter(p=>p.rarity===t.id).reduce((sum,p)=>sum+p.weight,0)!==Math.round(odds[i]*100)))return;
    const body=oddsDialog.querySelector('.kg-odds-body');
    const intro=document.createElement('p');intro.textContent='Шанс отримати конкретний приз з одного подарунка. Випадає одна нагорода.';body.append(intro);
    const percent=w=>(w/100).toLocaleString('uk-UA',{maximumFractionDigits:2})+'%';
    for(const tier of tiers){
      const section=document.createElement('section');section.style.setProperty('--kg-odds-color',tier.color);
      const heading=document.createElement('h3');heading.textContent=tier.name;const sum=document.createElement('span');sum.textContent=percent(lots.filter(p=>p.rarity===tier.id).reduce((a,p)=>a+p.weight,0));heading.append(sum);section.append(heading);
      for(const lot of lots.filter(p=>p.rarity===tier.id)){
        const row=document.createElement('div');row.className='kg-odds-row';const name=document.createElement('span');name.className='kg-odds-name';if(lot.type==='pies'||lot.type==='frozen')name.append(makeGiftCurrencyIcon(lot.type));name.append(giftPrizeInfo(lot,true).title);const chance=document.createElement('b');chance.textContent=percent(lot.weight);row.append(name,chance);section.append(row);
      }body.append(section);
    }
    const footer=document.createElement('p');footer.className='kg-odds-total';footer.textContent='Усього: '+lots.length+' лотів · 100%';body.append(footer);oddsButton.disabled=false;
  }
  const prizeFallback=document.createElement('span');prizeFallback.className='kg-prize-fallback';prizeFallback.textContent='Зображення недоступне';prizeFallback.hidden=true;result.insertBefore(prizeFallback,result.querySelector('img'));
  const prizeImg=result.querySelector('img');prizeImg.addEventListener('error',()=>{if(!prizeImg.hidden){prizeImg.hidden=true;prizeFallback.hidden=false;}});
  function displayGiftPrize(p){const info=giftPrizeInfo(p);result.querySelector('strong').textContent=info.title;const details=result.querySelector('small');details.textContent=info.description;if(p.type==='item')appendGiftPrice(details,info.priceCost);prizeFallback.hidden=!!info.image;prizeImg.hidden=!info.image;prizeImg.alt=info.title;if(info.image)prizeImg.src=info.image;stage.classList.add('kg-prize-visible');result.hidden=false;}

  const MIN_TAPS=3, MAX_TAPS=6;
  const tierLabel=dialog.querySelector('.kg-tier'), soundButton=dialog.querySelector('.kg-sound');
  const palettes=[['#aeb8c5','#586576','#778698','#344052','#cad2dd','#414b59'],['#50c777','#176d39','#269854','#104326','#76df92','#164b30'],['#5eb2f7','#205aab','#3588dc','#173d78','#91ceff','#173e6a'],['#bd83fa','#6b32af','#924ad8','#421c76','#d6a4ff','#48216e'],['#ff696d','#a9253c','#d64551','#721729','#ff9291','#731c2c'],['#ffdf78','#b7781e','#dea637','#825012','#fff0aa','#795017']];
  const originalPalette=['#b9253d','#651327','#8b1934','#3c1024','#d63a50','#371320'];
  let tiers=[],odds=[],version=0,timers=[],animations=[],selected=null,taps=0,rank=1,stageTaps=0,targetTaps=0,busy=false;
  const primary=dialog.querySelector('.kg-primary'), demo=dialog.querySelector('.kg-demo'), note=dialog.querySelector('.kg-note');
  let reward=null, dry=false, balance=0, admin=false, enabled=false, opening=false, activeToken='', pendingKey='', requestId='';
  const pending=()=>{try{return pendingKey?sessionStorage.getItem(pendingKey):null;}catch{return null;}};
  function controls(){const locked=opening||stage.dataset.phase==='tapping'||stage.dataset.phase==='burst';demo.hidden=note.hidden=!admin;primary.disabled=locked||!enabled||!tiers.length||(!balance&&!pending());preview.disabled=locked||!admin||!tiers.length;oddsButton.disabled=locked||!oddsDialog.querySelector('.kg-odds-row');}
  function balanceText(){dialog.querySelector('.kg-company-balance').textContent='🎁 Подарунків: '+balance;}
  let audio=null,soundOn=true,voices=new Set();
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function initAudio(){if(!soundOn)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audio||audio.state==='closed')audio=new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
  function stopAudio(){for(const o of voices){try{o.stop();}catch{}}voices.clear();}
  function tone(freq,duration,delay=0,volume=.07,endFreq=freq,type='sine'){
    if(!soundOn||!audio||audio.state!=='running')return;
    try{const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(endFreq,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume*1.3,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audio.destination);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+duration+.01);}catch{}
  }
  function tapSound(){tone(180+stageTaps*22+rank*8,.15,0,.09,78,'triangle');tone(460+stageTaps*45+rank*18,.10,.015,.028,260);}
  function upgradeSound(){const f=330*Math.pow(1.17,rank-1);[1,1.25,1.5,2].slice(0,rank>=5?4:3).forEach((m,i)=>tone(f*m,.27,i*.065,.048));}
  function finalSound(){const f=260*Math.pow(1.13,rank-1);tone(110,.38,0,.1,45,'triangle');[1,1.25,1.5,2].forEach((m,i)=>tone(f*m,.43,i*.09,.05));if(rank===6)tone(f*3,.65,.36,.035);}
  soundButton.addEventListener('click',()=>{soundOn=!soundOn;soundButton.textContent=soundOn?'🔊':'🔇';soundButton.setAttribute('aria-pressed',String(soundOn));soundButton.setAttribute('aria-label',soundOn?'Вимкнути звук':'Увімкнути звук');soundButton.title=soundOn?'Звук увімкнено':'Звук вимкнено';if(soundOn)initAudio();else stopAudio();});
  function cancelAnimations(){animations.forEach(a=>a.cancel());animations=[];}
  function cancelEffects(){timers.forEach(clearTimeout);timers=[];cancelAnimations();stopAudio();}
  function palette(p){['kgFront','kgSide'].forEach((id,i)=>{dialog.querySelectorAll('#'+id+' stop').forEach((el,j)=>el.setAttribute('stop-color',p[i*2+j]));});dialog.querySelector('.kg-lid-top').setAttribute('fill',p[4]);dialog.querySelector('.kg-top').setAttribute('fill',p[5]);}
  function paintTier(){const t=tiers[rank-1];stage.dataset.rank=String(rank);stage.style.setProperty('--kg-color',t.color);stage.style.setProperty('--kg-power',String(.7+rank*.07));palette(palettes[rank-1]);tierLabel.textContent=t.name;}
  let giftHintTimer=null;
  function hideGiftHint(){if(giftHintTimer!==null){clearTimeout(giftHintTimer);giftHintTimer=null;}hint.hidden=true;}
  function armGiftHint(){
    hideGiftHint();
    if(!dialog.open||document.hidden||!selected||stage.dataset.phase!=='tapping'||box.disabled)return;
    const showHint=()=>{
      giftHintTimer=null;
      if(!dialog.open||document.hidden||!selected||stage.dataset.phase!=='tapping'||box.disabled)return;
      if(busy){giftHintTimer=setTimeout(showHint,100);return;}
      hint.hidden=false;
    };
    giftHintTimer=setTimeout(showHint,5000);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hideGiftHint();else armGiftHint();});
  function clicksForStage(random=Math.random){return MIN_TAPS+Math.floor(random()*(MAX_TAPS-MIN_TAPS+1));}
  // Conditional promotion preserves the configured final-tier distribution.
  function shouldPromote(weights,currentRank,random=Math.random){const remaining=weights.slice(currentRank-1).reduce((a,b)=>a+b,0);const higher=weights.slice(currentRank).reduce((a,b)=>a+b,0);return currentRank<weights.length&&remaining>0&&random()<higher/remaining;}
  function reset(){hideGiftHint();cancelEffects();selected=null;reward=null;taps=0;rank=1;stageTaps=0;targetTaps=0;busy=false;stage.dataset.phase='idle';stage.style.setProperty('--kg-color','#e6edf5');stage.style.setProperty('--kg-power','1');palette(palettes[0]);stage.dataset.rank="1";stage.classList.remove("kg-prize-visible");prizeFallback.hidden=true;result.hidden=hint.hidden=tierLabel.hidden=true;result.querySelector('strong').textContent='';result.querySelector('small').textContent='';const image=result.querySelector('img');image.hidden=true;image.removeAttribute('src');box.disabled=true;preview.textContent='🧪 Тестовий подарунок';controls();}
  async function startGift(test){if(!tiers.length||opening||stage.dataset.phase==='tapping'||stage.dataset.phase==='burst'||(test&&!admin))return;
    if(!test&&!window.KazuarWinterGiftBridge?.canOpen()){status.textContent='Завершіть редагування кабінету або закрийте рулетку перед відкриттям.';return;}
    const token=localStorage.getItem('kazuarCabToken');if(!token||token!==activeToken)return;
    reset();opening=true;dry=test;if(giftPending){const stale=giftPending;giftPending=null;stale.controller.abort();giftCheckedAt=0;}controls();initAudio();status.textContent='Готуємо подарунок…';const current=version;
    try{
      requestId=test?'':pending()||crypto.randomUUID();
      if(!test&&pendingKey)sessionStorage.setItem(pendingKey,requestId);
      const r=await fetch(api+'/winter-gift/open',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(test?{test:true}:{requestId}),cache:'no-store',signal:AbortSignal.timeout(20000)});
      const data=await r.json();if(!dialog.open||current!==version||token!==localStorage.getItem('kazuarCabToken'))return;
      if(!r.ok){if(!test&&r.status===400&&pendingKey)sessionStorage.removeItem(pendingKey);throw Error(data.error||'HTTP '+r.status);}
      if(!data.prize||!tiers.some(t=>t.id===data.prize.rarity))throw Error('Неправильна нагорода');
      reward=data.prize;if(!test){balance=data.balance;giftCount=balance;giftFailed=false;giftCheckedAt=Date.now();renderGiftBalance();window.KazuarWinterGiftBridge?.apply(data.doc,token);}
      selected=tiers[0];targetTaps=clicksForStage();stage.dataset.phase='tapping';paintTier();box.disabled=false;tierLabel.hidden=true;status.textContent='';box.focus({preventScroll:true});armGiftHint();
    }catch(e){if(dialog.open&&current===version)status.textContent=e.message||'Не вдалося відкрити подарунок. Спробуйте ще раз.';}
    finally{opening=false;if(dialog.open&&current===version)controls();}
  }
  function animateShake(){if(reduced())return;const a=4+rank*.6;animations.push(box.animate([{transform:'none'},{transform:`translateY(-12px) rotate(${-a}deg) scale(1.06)`,offset:.22},{transform:`translateY(-6px) rotate(${a}deg) scale(1.04)`,offset:.48},{transform:`translateY(4px) rotate(${-a*.45}deg) scale(.97,1.03)`,offset:.72},{transform:'none'}],{duration:290,easing:'ease-out'}));}
  function animateUpgrade(){
    tierLabel.hidden=false;
    if(reduced())return;
    animations.push(aura.animate([{opacity:.3,transform:'scale(.6)'},{opacity:1,transform:'scale(1.4)',offset:.3},{opacity:.32,transform:'scale(.92)'}],{duration:900,easing:'ease-out'}));
    animations.push(stage.querySelector('.kg-flash').animate([{opacity:0},{opacity:.65,offset:.14},{opacity:0}],{duration:550}));
    animations.push(tierLabel.animate([{opacity:0,transform:'scale(.45) translateY(12px)'},{opacity:1,transform:'scale(1.16)',offset:.24},{opacity:1,transform:'scale(1)',offset:.75},{opacity:0,transform:'translateY(-15px) scale(.92)'}],{duration:1000,easing:'cubic-bezier(.2,.7,.25,1)'}));
    animations.push(stage.querySelector('.kg-ring').animate([{opacity:.8,transform:'translate(-50%,-50%) scale(.4)'},{opacity:0,transform:'translate(-50%,-50%) scale(5)'}],{duration:850,easing:'ease-out'}));
  }
  function tap(){if(!selected||stage.dataset.phase!=='tapping')return;armGiftHint();if(busy)return;busy=true;initAudio();cancelAnimations();++taps;++stageTaps;tapSound();animateShake();
    timers.push(setTimeout(()=>{if(!dialog.open||!selected)return;
      if(stageTaps<targetTaps){busy=false;return;}
      if(!reward||rank>=tiers.find(t=>t.id===reward.rarity).rank){reveal();return;}
      ++rank;selected=tiers[rank-1];stageTaps=0;targetTaps=clicksForStage();paintTier();upgradeSound();animateUpgrade();status.textContent='Рідкісність підвищено!';
      timers.push(setTimeout(()=>{if(dialog.open&&selected){tierLabel.hidden=true;busy=false;status.textContent='';}},reduced()?300:1000));
    },reduced()?0:290));
  }
  function reveal(){hideGiftHint();cancelAnimations();const tier=selected;box.disabled=true;hint.hidden=tierLabel.hidden=true;status.textContent='';stage.style.setProperty('--kg-color',tier.color);stage.style.setProperty('--kg-power',String(.7+tier.rank*.07));stage.querySelectorAll('.kg-particles i').forEach((p,i)=>p.hidden=i>=22+tier.rank*7);stage.dataset.phase='burst';finalSound();
    timers.push(setTimeout(()=>{if(!dialog.open)return;displayGiftPrize(reward);},reduced()?0:850));
    timers.push(setTimeout(()=>{if(!dialog.open)return;stage.dataset.phase='done';selected=null;busy=false;if(!dry&&pendingKey){try{sessionStorage.removeItem(pendingKey);}catch{}}status.textContent=dry?'Тест завершено. Нагороду не видано.':'Нагороду зараховано!';primary.textContent='Відкрити ще';preview.textContent='🧪 Ще один тест';controls();},reduced()?30:2050));}
  // KAZUAR_GIFT_LAUNCH_FIX_V1
  // KAZUAR_COMPANY_GIFTS_V1
  // KAZUAR_GIFT_HEADER_BALANCE_V1
  const giftBalanceLine=dialog.querySelector('.kg-balance-text');
  const giftLaunchSelector='.devlogin[data-mode^="in:"] .kg-gift-launch';
  const giftPollMs=60000;
  let giftToken=null, giftCount=null, giftSynced=null, giftFailed=false, giftIsAdmin=false, giftCheckedAt=0, giftPending=null;
  function renderGiftBalance(){
    const exact=giftCount===null?'':String(giftCount);
    const label=giftCount===null?'Новорічний подарунок'+(giftFailed?' — баланс недоступний':''):'Новорічний подарунок — подарунків: '+exact;
    const description=label+(giftSynced===false?' (очікує синхронізації)':'');
    const line=giftCount===null?(giftFailed?'Баланс недоступний':'Подарунків: —'):'Подарунків: '+exact+(giftSynced===false?' (очікує синхронізації)':'');
    if(giftBalanceLine.textContent!==line)giftBalanceLine.textContent=line;
    if(dialog.open && activeToken===giftToken){
      balance=giftCount===null?0:giftCount;admin=giftIsAdmin;controls();
    }
    document.querySelectorAll(giftLaunchSelector).forEach(button=>{
      let badge=button.querySelector('.kg-gift-count');
      if(!badge){badge=document.createElement('span');badge.className='kg-gift-count';badge.hidden=true;badge.setAttribute('aria-hidden','true');button.appendChild(badge);}
      const ready=giftCount!==null&&giftCount>0;
      button.classList.toggle('reward-ready',ready);
      badge.hidden=!ready;
      const countText=ready?(giftCount>99?'99+':exact):'';
      if(badge.textContent!==countText)badge.textContent=countText;
      if(button.title!==description)button.title=description;
      if(button.getAttribute('aria-label')!==description)button.setAttribute('aria-label',description);
    });
  }
  function syncGiftSession(){
    const token=localStorage.getItem('kazuarCabToken');
    if(token===giftToken)return;
    if(giftPending)giftPending.controller.abort();
    giftToken=token;giftCount=null;giftSynced=null;giftFailed=false;giftIsAdmin=false;giftCheckedAt=0;giftPending=null;
  }
  async function refreshCompanyGiftBalance(force=false){
    syncGiftSession();renderGiftBalance();
    if(!giftToken||!document.querySelector(giftLaunchSelector))return;
    if(opening||stage.dataset.phase==='tapping'||stage.dataset.phase==='burst')return;
    if(giftPending||(!force&&(document.hidden||Date.now()-giftCheckedAt<giftPollMs)))return;
    const token=giftToken,controller=new AbortController(),request={controller};
    giftPending=request;giftCheckedAt=Date.now();
    const timeout=setTimeout(()=>controller.abort(),15000);
    const isCurrent=()=>giftPending===request&&giftToken===token&&localStorage.getItem('kazuarCabToken')===token;
    try{
      const r=await fetch(api+'/winter-gift/balance',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
      if(!r.ok)throw Error('HTTP '+r.status);
      const data=await r.json();
      if(!isCurrent())return;
      if(!Number.isSafeInteger(data.balance)||data.balance<0)throw Error('Invalid balance');
      giftCount=data.balance;giftSynced=data.synced;giftFailed=false;giftIsAdmin=data.isAdmin===true;
    }catch(e){if(isCurrent()){giftCount=null;giftSynced=null;giftFailed=true;giftIsAdmin=false;}}
    finally{clearTimeout(timeout);if(isCurrent()){giftPending=null;renderGiftBalance();}}
  }
  window.addEventListener('kazuar-wheel-gifts',e=>{
    const count=e.detail?.balance;
    if(!Number.isSafeInteger(count)||count<0||!localStorage.getItem('kazuarCabToken'))return;
    syncGiftSession();
    if(giftPending){const old=giftPending;giftPending=null;old.controller.abort();}
    giftCount=count;giftFailed=false;giftCheckedAt=Date.now();renderGiftBalance();
  });
  // The existing header can be rebuilt by iso-cabinet. Reapply UI without repeated API calls.
  function tickGiftHeader(){refreshCompanyGiftBalance();}
  setInterval(tickGiftHeader,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickGiftHeader();});
  window.addEventListener('storage',e=>{if(e.key==='kazuarCabToken'||e.key===null)tickGiftHeader();});
  window.addEventListener('focus',tickGiftHeader);
  async function show(){if(dialog.open)return;const current=++version;clearGiftOdds();tiers=[];odds=[];balance=0;admin=false;enabled=false;opening=false;activeToken=localStorage.getItem('kazuarCabToken')||'';pendingKey='kazuarGiftPending:'+activeToken.split('.')[0];primary.textContent='Відкрити подарунок';reset();status.textContent='Завантаження…';dialog.showModal();refreshCompanyGiftBalance(true);
    try{const r=await fetch(api+'/winter-gift',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(!dialog.open||current!==version)return;const expected=['common','uncommon','rare','epic','mythic','legendary'];if(!Array.isArray(data.rarities)||data.rarities.length!==6||data.rarities.some((t,i)=>t.id!==expected[i]||t.rank!==i+1||typeof t.name!=='string'||!/^#[0-9a-f]{6}$/i.test(t.color)))throw Error('Invalid configuration');const weights=expected.map(id=>data.odds?.[id]);if(weights.some(w=>!Number.isFinite(w)||w<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-100)>1e-8)throw Error('Invalid odds');tiers=data.rarities.map((t,i)=>({...t,name:['Звичайний подарунок','Незвичайний подарунок','Рідкісний подарунок','Епічний подарунок','Міфічний подарунок','Легендарний подарунок'][i]}));odds=weights;enabled=data.enabled===true;buildGiftOdds(data);reset();status.textContent=enabled?'Відкрий подарунок та отримай одну нагороду.':'Відкриття поки недоступне.';}
    catch(e){if(dialog.open&&current===version)status.textContent='Не вдалося отримати налаштування подарунка.';}}
  document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('.devlogin .kg-gift-launch'))show();});
  const locked=()=>opening||stage.dataset.phase==='tapping'||stage.dataset.phase==='burst';dialog.querySelector('.kg-close').addEventListener('click',()=>{if(!locked())dialog.close();});dialog.addEventListener('cancel',e=>{if(locked())e.preventDefault();});dialog.addEventListener('close',()=>{++version;tiers=[];odds=[];admin=false;enabled=false;reset();});preview.addEventListener('click',()=>startGift(true));primary.addEventListener('click',()=>startGift(false));box.addEventListener('click',tap);
})();
