/* Загальна карта флоту UCAA (WET LEASE): де літак зараз і де його база.
   Підключення в pilot-cabinet.html перед </body>:
   <script src="fleet-map.js" defer></script>
   Поруч має лежати fleet-map-airports.json (координати аеропортів). */
(function () {
  'use strict';

  /* Бази з тексту "based in XXXX". Змінилась база або з'явився новий борт - правити тут. */
  var BASES = {
    'UR-LUF': ['UKLN'], 'UR-UCG': ['UKKM'], 'UR-UCH': ['UKLL'], 'UR-OZH': ['UKDE'],
    'UR-UCA': ['UKKK'], 'UR-BUS': ['UKDE'], 'UR-FKR': ['UKHH'], 'UR-CAA': ['UKKM', 'UKLR'],
    'UR-LDC': ['UKKM'], 'UR-CRG': ['UKBB'], 'UR-PAX': ['UKLR'], 'UR-VAN': ['UKDE', 'UKCM'],
    'UR-ECA': ['UKOO'], 'UR-SUN': ['UKOO', 'UKLL'], 'UR-SUF': ['UKBB']
  };
  /* Назви - як на карті головної сторінки; для решти береться англійська назва з fleet-map-airports.json */
  var NAMES = {
    UKBB: 'Бориспіль', UKCC: 'Донецьк', UKCM: 'Маріуполь', UKCW: 'Луганськ', UKDD: 'Дніпро', UKDE: 'Запоріжжя',
    UKDR: 'Кривий Ріг', UKFF: 'Сімферополь', UKHH: 'Харків', UKHP: 'Полтава', UKHS: 'Суми', UKKE: 'Черкаси',
    UKKG: 'Кропивницький', UKKK: 'Жуляни', UKKL: 'Чернігів', UKKM: 'Гостомель', UKKV: 'Житомир', UKLC: 'Луцьк',
    UKLH: 'Хмельницький', UKLI: 'Івано-Франківськ', UKLL: 'Львів', UKLN: 'Чернівці', UKLR: 'Рівне', UKLT: 'Тернопіль',
    UKLU: 'Ужгород', UKOH: 'Херсон', UKON: 'Миколаїв', UKOO: 'Одеса', UKWW: 'Вінниця'
  };
  /* Що видно при відкритті карти: [південь, захід], [північ, схід] */
  var HOME_VIEW = [[43.9, 22.0], [52.6, 40.3]];
  var SECTION = 'WET LEASE';
  var CAL = '[aria-label^="Маршрутна сітка"],[title^="Маршрутна сітка"]';
  var LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min';
  var me = document.currentScript;
  var AIRPORTS_URL = new URL('fleet-map-airports.json?v=4', me && me.src || location.href).href;
  var airportsPromise, leafletPromise;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* короткий тип для підпису на карті: "Boeing 737-800 (cargo)" -> "737-800F" */
  function shortType(t) {
    var cargo = /\(cargo\)/i.test(t);
    t = t.replace(/\((cargo|pax)\)/ig, '').replace(/Boeing|Airbus|Embraer/g, '').replace('Cessna ', 'C').replace('Fokker ', 'F').trim();
    if (/^190/.test(t)) t = 'E' + t;
    return cargo && !/F$/.test(t) ? t + 'F' : t;
  }

  /* ---------- дані зі сторінки ---------- */
  function findSortButton() {
    return Array.prototype.find.call(document.querySelectorAll('button'), function (b) {
      if (b.textContent.trim() !== 'AB' || !b.parentElement) return false;
      var h = b.parentElement.parentElement;
      return h && h.textContent.indexOf(SECTION) >= 0 && !h.querySelector(CAL);
    });
  }
  function findSection(ab) {
    var n = ab.parentElement;
    while (n && n !== document.body && !n.querySelector(CAL)) n = n.parentElement;
    return n && n !== document.body ? n : null;
  }
  function readFleet(section) {
    var seen = {}, out = [];
    section.querySelectorAll(CAL).forEach(function (btn) {
      var label = (btn.getAttribute('aria-label') || btn.title).replace(/^Маршрутна сітка:\s*/, '');
      var m = label.match(/UR-[A-Z0-9]+/);
      if (!m || seen[m[0]]) return;
      seen[m[0]] = 1;
      var card = btn;
      while (card.parentElement && card.parentElement.querySelectorAll(CAL).length === 1) card = card.parentElement;
      var text = card.textContent.replace(/\s+/g, ' ');
      var a = { reg: m[0], type: label.replace(/\s*\|?\s*UR-[A-Z0-9]+\s*/, ''), bases: BASES[m[0]] || [], now: null };
      var based = text.match(/based in ((?:[A-Z]{4}\b ?)+)/);
      if (based) a.bases = based[1].trim().split(' ');
      var pin = text.match(/📌\s*UR-[A-Z0-9]+ в .*?([A-Z]{4})(?= з \d|\s*(?:💰|Гарант|$))(?: з (\d\d\.\d\d))?/);
      var live = text.match(/([A-Z]{4})\s*→\s*([A-Z]{4})/);
      if (pin) { a.now = pin[1]; a.since = pin[2]; }
      else if (live) { a.now = live[1]; a.to = live[2]; }
      /* фото з картки: найбільша картинка, щоб не взяти прапорець */
      var big = 0;
      card.querySelectorAll('img').forEach(function (i) {
        var area = i.offsetWidth * i.offsetHeight || 1;
        if ((i.currentSrc || i.src) && area > big) { big = area; a.img = i.currentSrc || i.src; }
      });
      out.push(a);
    });
    return out;
  }

  /* ---------- завантаження ---------- */
  function loadAirports() {
    return airportsPromise || (airportsPromise = fetch(AIRPORTS_URL).then(function (r) {
      if (!r.ok) throw new Error('fleet-map-airports.json: ' + r.status);
      return r.json();
    }).catch(function (e) { airportsPromise = null; throw e; }));
  }
  function loadLeaflet() {
    if (window.L && window.L.map) return Promise.resolve();
    return leafletPromise || (leafletPromise = new Promise(function (ok, fail) {
      var css = el('link'); css.rel = 'stylesheet'; css.href = LEAFLET + '.css';
      document.head.appendChild(css);
      var s = el('script'); s.src = LEAFLET + '.js';
      s.onload = function () { ok(); };
      s.onerror = function () { leafletPromise = null; fail(new Error('Leaflet')); };
      document.head.appendChild(s);
    }));
  }

  /* Підкладка - точно та сама, що й на картах окремих літаків (разом із ключем CARTO, якщо він є в адресі):
     непомітно відкриваємо карту першого літака, беремо адресу плитки і одразу закриваємо. */
  var tiles = null;
  function theirTile() {
    var img = Array.prototype.find.call(document.querySelectorAll('[role="dialog"] img.leaflet-tile,dialog img.leaflet-tile'), function (i) {
      return i.src && !i.closest('.ucfm-back');
    });
    var m = img && img.src.match(/^(https?:.*\/)\d+\/\d+\/\d+((?:@\dx)?(?:\.\w+)?(?:\?.*)?)$/);
    return m ? m[1] + '{z}/{x}/{y}' + m[2] : null;
  }
  function getTiles() {
    if (tiles) return Promise.resolve(tiles);
    var cal = document.querySelector(CAL);
    if (!cal) return Promise.resolve(null);
    var root = document.documentElement;
    root.classList.add('ucfm-probe');
    return new Promise(function (ok) {
      var end = Date.now() + 4000;
      function finish() {
        var d = Array.prototype.find.call(document.querySelectorAll('[role="dialog"],dialog[open]'), function (n) {
          return n.querySelector('.leaflet-container') && !n.closest('.ucfm-back');
        });
        var x = d && Array.prototype.find.call(d.querySelectorAll('button'), function (b) {
          return b.textContent.trim() === '×' || /Закрити/.test(b.getAttribute('aria-label') || b.title);
        });
        if (x) x.click();
        root.classList.remove('ucfm-probe');
        ok(tiles);
      }
      function look() {
        tiles = theirTile();
        if (tiles || Date.now() > end) finish(); else setTimeout(look, 40);
      }
      try { cal.click(); } catch (e) { console.error('fleet-map', e); }
      look();
    });
  }

  /* ---------- вікно ---------- */
  function open(opener) {
    var ab = findSortButton(), section = ab && findSection(ab);
    var fleet = section ? readFleet(section) : [];
    var map = null;
    var back = el('div', 'ucfm-back'), box = el('div', 'ucfm-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Карта флоту UCAA');
    var head = el('div', 'ucfm-head');
    head.appendChild(el('h2', '', 'Карта флоту - UCAA l WET LEASE l де зараз і де база'));
    var x = el('button', 'ucfm-x', '×');
    x.type = 'button'; x.setAttribute('aria-label', 'Закрити');
    head.appendChild(x);
    var body = el('div', 'ucfm-body'), mapEl = el('div', 'ucfm-map'), list = el('div', 'ucfm-list');
    var note = el('div', 'ucfm-note', 'Завантаження…');
    mapEl.appendChild(note);
    body.appendChild(mapEl); body.appendChild(list);
    box.appendChild(head); box.appendChild(body); back.appendChild(box);
    document.body.appendChild(back);
    var overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    x.focus();

    function close() {
      document.removeEventListener('keydown', key, true);
      if (map) map.remove();
      map = null;
      back.remove();
      document.body.style.overflow = overflow;
      if (opener && opener.isConnected) opener.focus();
    }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', key, true);
    x.onclick = close;
    back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });

    if (!fleet.length) { note.textContent = 'Список флоту ще завантажується. Закрийте вікно і спробуйте за кілька секунд.'; return; }
    Promise.all([loadLeaflet(), loadAirports()]).then(function (r) {
      if (!back.isConnected) return;
      note.remove();
      map = draw(mapEl, list, fleet, r[1]);
    }).catch(function (e) {
      console.error('fleet-map', e);
      note.textContent = 'Не вдалося завантажити карту. Перевірте з’єднання і спробуйте ще раз.';
    });
  }

  function draw(mapEl, list, fleet, db) {
    var L = window.L, spots = {}, lines = {};
    var map = L.map(mapEl, { zoomControl: true, worldCopyJump: false, zoomSnap: 0.25 });
    L.tileLayer(tiles || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 12, attribution: '© OpenStreetMap contributors' + (tiles && /carto/.test(tiles) ? ' © CARTO' : '')
    }).addTo(map);

    function spot(code) {
      if (!code || !db[code]) return null;
      return spots[code] || (spots[code] = { code: code, ll: db[code].slice(0, 2), name: NAMES[code] || db[code][2] || '', here: [], home: [] });
    }
    fleet.forEach(function (a) {
      var s = spot(a.now);
      if (s) s.here.push(a);
      a.atBase = !a.to && a.bases.indexOf(a.now) >= 0;
      /* вдома - один значок у місці стоянки; не вдома - ще й позначка на кожній базі */
      if (!a.atBase) a.bases.forEach(function (b) { var h = spot(b); if (h) h.home.push(a); });
      lines[a.reg] = [];
      if (s && !a.atBase) a.bases.forEach(function (b) {
        if (spots[b]) lines[a.reg].push(L.polyline([s.ll, spots[b].ll],
          { color: '#ff5fa8', weight: 2, opacity: .65, dashArray: '6 6', interactive: false }).addTo(map));
      });
    });

    var all = Object.keys(spots).map(function (k) { return spots[k]; });
    all.forEach(function (s) {
      L.circleMarker(s.ll, { radius: 4, weight: 2, color: '#0645ad', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map);
      var tag = el('div', 'ucfm-tag');
      function title() {
        var t = el('div', 'ucfm-name');
        if (s.name) t.appendChild(el('span', '', s.name + ' '));
        t.appendChild(el('b', '', s.code));
        return t;
      }
      tag.appendChild(title());
      function line(a, cls, icon) {
        var d = el('div', cls);
        d.appendChild(el('span', 'ucfm-i', icon + ' '));
        d.appendChild(el('span', 'ucfm-t', shortType(a.type) + ' '));
        d.appendChild(el('span', '', a.reg));
        if (a.to && cls === 'ucfm-p') d.appendChild(el('span', '', ' → ' + a.to));
        tag.appendChild(d);
      }
      s.here.forEach(function (a) { if (a.atBase) line(a, 'ucfm-h', '⌂'); });
      s.here.forEach(function (a) { if (!a.atBase) line(a, 'ucfm-p', '✈\uFE0E'); });
      s.home.forEach(function (a) { line(a, 'ucfm-e', '⌂'); });
      s.lead = el('div', 'ucfm-lead');
      L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: s.lead, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -10000 }).addTo(map);
      s.tag = tag;
      s.marker = L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: tag, iconSize: [0, 0] }), title: '', alt: s.code }).addTo(map);
      var pop = el('div', 'ucfm-pop');
      pop.appendChild(title());
      if (s.here.length) {
        pop.appendChild(el('div', 'ucfm-p', '✈\uFE0E Зараз тут:'));
        s.here.forEach(function (a) {
          pop.appendChild(el('div', '', a.reg + ' · ' + a.type + (a.atBase ? ' · вдома' : '') + (a.to ? ' · LIVE → ' + a.to : a.since ? ' · з ' + a.since : '')));
        });
      }
      if (s.home.length) {
        pop.appendChild(el('div', 'ucfm-h', '⌂ База, літак не вдома:'));
        s.home.forEach(function (a) {
          pop.appendChild(el('div', '', a.reg + ' · ' + a.type + (a.to ? ' · у рейсі ' + a.now + ' → ' + a.to : a.now ? ' · зараз ' + a.now : '')));
        });
      }
      s.marker.bindPopup(pop, { maxHeight: 220, autoPanPadding: [20, 20] });
    });

    /* підписи не повинні накладатися: шукаємо найближче вільне місце, далекі з'єднуємо рискою */
    function layout() {
      var size = map.getSize();
      mapEl.classList.toggle('ucfm-small', size.x < 560);
      var used = all.map(function (s) {
        var p = map.latLngToContainerPoint(s.ll);
        return { x: p.x - 6, y: p.y - 6, w: 12, h: 12, own: s };
      });
      used.push({ x: 0, y: 0, w: 52, h: 160 });
      function seen(p) { return p.x >= 0 && p.y >= 0 && p.x <= size.x && p.y <= size.y; }
      all.map(function (s) { return { s: s, p: map.latLngToContainerPoint(s.ll), w: s.tag.offsetWidth, h: s.tag.offsetHeight }; })
        .sort(function (a, b) { return seen(b.p) - seen(a.p) || b.h - a.h; }).forEach(function (t) {
          var p = t.p, best = null, min = Infinity, vis = seen(p);
          for (var g = 9; g < 330 && min > g; g += 10) {
            for (var k = 0; k < 24; k++) {
              var c = Math.cos(k * Math.PI / 12), n = Math.sin(k * Math.PI / 12);
              var o = [c * (g + t.w / 2) - t.w / 2, n * (g + t.h / 2) - t.h / 2];
              var x = p.x + o[0], y = p.y + o[1], cost = g;
              used.forEach(function (u) {
                if (u.own === t.s) return;
                var ox = Math.min(x + t.w, u.x + u.w) - Math.max(x, u.x) + 3, oy = Math.min(y + t.h, u.y + u.h) - Math.max(y, u.y) + 3;
                if (ox > 0 && oy > 0) cost += 400 + ox * oy;
              });
              if (vis) cost += 20 * (Math.max(0, 3 - x) + Math.max(0, 3 - y) + Math.max(0, x + t.w + 3 - size.x) + Math.max(0, y + t.h + 18 - size.y));
              if (cost < min) { min = cost; best = o; }
            }
          }
          used.push({ x: p.x + best[0], y: p.y + best[1], w: t.w, h: t.h });
          t.s.tag.style.left = Math.round(best[0]) + 'px';
          t.s.tag.style.top = Math.round(best[1]) + 'px';
          var ex = Math.max(best[0], Math.min(0, best[0] + t.w)), ey = Math.max(best[1], Math.min(0, best[1] + t.h));
          t.s.lead.style.width = Math.hypot(ex, ey) + 'px';
          t.s.lead.style.transform = 'rotate(' + Math.atan2(ey, ex) + 'rad)';
        });
    }
    map.on('zoomend resize', layout);

    var homes = all.filter(function (s) { return s.home.length || s.here.some(function (a) { return a.atBase; }); });
    function fit(arr) {
      if (arr.length) map.fitBounds(L.latLngBounds(arr.map(function (s) { return s.ll; })), { padding: [45, 45], maxZoom: 7, animate: false });
      layout();
    }
    function goHome() {
      if (map.getSize().x < 560) return fit(homes.length ? homes : all);
      map.fitBounds(HOME_VIEW, { animate: false });
      layout();
    }
    var Ctl = L.Control.extend({
      options: { position: 'topleft' },
      onAdd: function () {
        var d = el('div', 'leaflet-bar');
        [['⌂', 'Показати Україну', goHome], ['🌍', 'Показати всі літаки', function () { fit(all); }]].forEach(function (c) {
          var b = el('a', 'ucfm-ctl', c[0]);
          b.href = '#'; b.title = c[1]; b.setAttribute('role', 'button'); b.setAttribute('aria-label', c[1]);
          b.onclick = function (e) { e.preventDefault(); map.closePopup(); c[2](); };
          d.appendChild(b);
        });
        L.DomEvent.disableClickPropagation(d);
        return d;
      }
    });
    map.addControl(new Ctl());

    /* список праворуч */
    list.appendChild(el('div', 'ucfm-legend', '⌂ вдома   ✈\uFE0E не вдома'));
    fleet.forEach(function (a) {
      var row = el('button', 'ucfm-row' + (a.atBase ? ' ucfm-ok' : ''));
      row.type = 'button';
      var l1 = el('span', 'ucfm-l1');
      l1.appendChild(el('b', '', a.reg)); l1.appendChild(el('i', '', a.type));
      var l2 = el('span', 'ucfm-l2');
      if (a.atBase) l2.appendChild(el('span', 'ucfm-h', '⌂ ' + a.now + ' вдома'));
      else l2.appendChild(el('span', 'ucfm-p', '✈\uFE0E ' + (a.now || '—') + (a.to ? ' → ' + a.to + ' LIVE' : '')));
      if (!a.atBase) l2.appendChild(el('span', 'ucfm-e', '⌂ ' + (a.bases.join(', ') || '—')));
      var txt = el('span', 'ucfm-txt'), pic = el('span', 'ucfm-pic');
      if (a.img) {
        var im = el('img');
        im.alt = ''; im.src = a.img;
        im.onerror = function () { im.remove(); };
        pic.appendChild(im);
      }
      txt.appendChild(l1); txt.appendChild(l2);
      row.appendChild(pic); row.appendChild(txt);
      function hot(on) {
        lines[a.reg].forEach(function (p) {
          p.setStyle(on ? { weight: 5, opacity: 1, dashArray: null } : { weight: 2, opacity: .65, dashArray: '6 6' });
        });
      }
      row.onmouseenter = row.onfocus = function () { hot(true); };
      row.onmouseleave = row.onblur = function () { hot(false); };
      row.onclick = function () {
        var pts = [a.now].concat(a.bases).map(function (c) { return spots[c]; }).filter(Boolean);
        map.closePopup();
        fit(pts);
        if (spots[a.now]) spots[a.now].marker.openPopup();
      };
      list.appendChild(row);
    });

    goHome();
    return map;
  }

  /* ---------- кнопка в заголовку ---------- */
  function addButton() {
    var ab = findSortButton();
    if (!ab || ab.parentElement.querySelector('.ucfm-open')) return;
    var cal = document.querySelector(CAL);
    if (!cal) return;
    var b = el('button', ab.className.replace(/\S*(active|selected|current)\S*/gi, '') + ' ucfm-open');
    b.type = 'button';
    b.textContent = cal.textContent.trim() || '📅';
    b.title = 'Карта флоту: де літаки зараз і де їхні бази';
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation();
      if (b.disabled) return;
      b.disabled = true;
      getTiles().then(function () { b.disabled = false; open(b); });
    });
    ab.parentElement.insertBefore(b, ab);
  }

  var css = el('style');
  css.textContent =
    'html.ucfm-probe [role="dialog"],html.ucfm-probe dialog{opacity:0!important}' +
    '.ucfm-back{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;color:#111}' +
    '.ucfm-back *{box-sizing:border-box}' +
    '.ucfm-box{width:min(1400px,100%);height:min(860px,100%);background:#fff;border:1px solid #222;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35)}' +
    '.ucfm-head{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#cbeef3;border-bottom:1px solid #222;padding:8px 10px}' +
    '.ucfm-head h2{margin:0;font-size:18px;line-height:1.25;color:#111;text-align:left}' +
    '.ucfm-x{flex:none;width:30px;height:28px;padding:0;border:1px solid #222;background:#fff;color:#111;font-weight:700;font-size:16px;cursor:pointer}' +
    '.ucfm-body{flex:1;min-height:0;display:flex;gap:8px;padding:10px}' +
    '.ucfm-map{position:relative;flex:1;min-width:0;border:1px solid #777;background:#f7f8f8;z-index:0}' +
    '.ucfm-note{padding:24px;text-align:center}' +
    '.ucfm-list{flex:none;width:360px;overflow:auto;border:1px solid #777;padding:4px}' +
    '.ucfm-legend{font-size:12px;text-align:center;padding:3px;white-space:pre}' +
    '.ucfm-row{display:flex;align-items:center;gap:7px;width:100%;margin:0 0 4px;padding:4px 6px 4px 4px;border:1px solid #c9c9b0;background:#fff;color:#111;text-align:left;font:12px/1.35 Arial,Helvetica,sans-serif;cursor:pointer}' +
    '.ucfm-row:hover,.ucfm-row:focus-visible{background:#fff6cf}' +
    '.ucfm-pic{flex:none;width:120px;height:40px;overflow:hidden;border-radius:3px;background:#dfe6e8}' +
    '.ucfm-pic img{display:block;width:100%;height:100%;max-width:none;margin:0;border:0;object-fit:cover}' +
    '.ucfm-txt{flex:1;min-width:0}' +
    '.ucfm-ok{background:#e9f5ea}' +
    '.ucfm-l1,.ucfm-l2{display:flex;justify-content:space-between;gap:6px}' +
    '.ucfm-l1 i{color:#444;text-align:right}' +
    '.ucfm-p{color:#9b1b6e;font-weight:700}.ucfm-h{color:#17692c;font-weight:700}' +
    '.ucfm-icon{overflow:visible}' +
    '.ucfm-tag{position:absolute;white-space:nowrap;background:#fff;border:1px solid #333;border-radius:3px;padding:1px 4px;font:11px/13px Arial,Helvetica,sans-serif;cursor:pointer}' +
    '.ucfm-name{font-weight:700;color:#111}.ucfm-name b{color:#0645ad}.ucfm-i{font-weight:400}.ucfm-l1 b{white-space:nowrap}' +
    '.ucfm-e{color:#666}' +
    '.ucfm-lead{position:absolute;left:0;top:0;height:1px;background:#333;transform-origin:0 0}' +
    '.ucfm-small .ucfm-t{display:none}.ucfm-small .ucfm-tag{font-size:10px;line-height:12px;padding:0 3px}' +
    '.ucfm-pop{font:12px/1.45 Arial,Helvetica,sans-serif}' +
    '.leaflet-bar a.ucfm-ctl{font-size:17px;color:#111;text-decoration:none}' +
    '@media(max-width:700px){.ucfm-back{padding:4px}.ucfm-head h2{font-size:14px}.ucfm-body{flex-direction:column;padding:5px}.ucfm-list{width:100%;height:34%}}';
  document.head.appendChild(css);

  var timer;
  new MutationObserver(function () {
    if (!timer) timer = setTimeout(function () { timer = 0; addButton(); }, 200);
  }).observe(document.body, { childList: true, subtree: true });
  addButton();
})();
