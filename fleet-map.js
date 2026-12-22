/* Загальна карта флоту UCAA (WET LEASE): де літак зараз і де його база.
   Підключення в pilot-cabinet.html перед </body>:
   <script src="fleet-map.js" defer></script>
   Поруч має лежати fleet-map-airports.json (координати аеропортів). */
(function () {
  'use strict';

  /* Бази з тексту "based in XXXX". Змінилась база або з'явився новий борт - правити тут. */
  var BASES = {
    'UR-LUF': ['UKLL'], 'UR-UCG': ['UKKM'], 'UR-UCH': ['UKLL'], 'UR-OZH': ['UKDE'],
    'UR-UCA': ['UKKK'], 'UR-BUS': ['UKDE'], 'UR-FKR': ['UKHH'], 'UR-CAA': ['UKKM', 'UKLR'],
    'UR-LDC': ['UKHH'], 'UR-CRG': ['UKBB'], 'UR-PAX': ['UKLR'], 'UR-VAN': ['UKCM', 'UKDE'],
    'UR-ECA': ['UKOO'], 'UR-SUN': ['UKOO'], 'UR-SUF': ['UKBB']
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
  var HOME_VIEW = [[44.4, 22.0], [52.4, 40.3]];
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

  /* ---------- силуети за типом, як на карті головної ---------- */
  /* права половина контуру від носа до хвоста; ліва - дзеркально; eng: x, y, ширина, довжина двигуна */
  var SHAPES = {
    narrow: { size: 17, half: [[12, .8], [13.2, 3], [13.3, 8.4], [22.4, 14.6], [22.4, 16.2], [13.3, 13.6], [12.9, 18.6], [16.6, 21.2], [16.6, 22.4], [12.5, 21.6], [12, 23.2]], eng: [[15.6, 8.3, 1.8, 3.4]] },
    wide: { size: 21, half: [[12, .5], [13.6, 2.8], [13.7, 7.8], [23.6, 14.8], [23.6, 16.3], [13.7, 13.4], [13.2, 18.2], [17.5, 21.2], [17.5, 22.5], [12.6, 21.5], [12, 23.5]], eng: [[16, 7.8, 2.3, 4]] },
    tri: { size: 21, half: [[12, .5], [13.6, 2.8], [13.7, 7.8], [23.4, 14.8], [23.4, 16.3], [13.7, 13.4], [13.3, 17.4], [17.6, 20.6], [17.6, 22], [13.4, 21], [13.2, 22.8], [12, 23.5]], eng: [[16, 7.8, 2.3, 4], [11, 17, 2, 5]] },
    rear: { size: 17, half: [[12, .8], [13.3, 3], [13.4, 9.6], [21.8, 14], [21.8, 15.5], [13.4, 13.4], [13, 19.6], [17, 21.6], [17, 22.8], [12.4, 22.4], [12, 23.4]], eng: [[13.9, 14.8, 1.9, 4]] },
    prop: { size: 15, half: [[12, 1.5], [15.4, 1.5], [15.4, 2.5], [12.9, 2.5], [13.5, 7], [23.4, 7.4], [23.4, 10.4], [13.5, 10.8], [12.7, 18.6], [16.8, 19], [16.8, 21.4], [12.5, 21.6], [12, 22.6]], eng: [] }
  };
  function shapeOf(type) {
    if (/MD-?11|DC-?10/i.test(type)) return 'tri';
    if (/Cessna|C208|Caravan/i.test(type)) return 'prop';
    if (/Fokker|F100|CRJ|ERJ|MD-?8|MD-?9|Tu-|Як|Yak/i.test(type)) return 'rear';
    if (/777|747|767|787|A3[0345]\d/i.test(type)) return 'wide';
    return 'narrow';
  }
  function plane(type, size, angle) {
    var sh = SHAPES[shapeOf(type)], ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    var pts = sh.half.concat(sh.half.slice().reverse().map(function (q) { return [24 - q[0], q[1]]; }));
    var d = 'M' + pts.map(function (q) { return q.map(function (v) { return Math.round(v * 10) / 10; }).join(' '); }).join('L') + 'Z';
    sh.eng.forEach(function (e) {
      [e[0], 24 - e[0] - e[2]].forEach(function (x) { d += 'M' + x.toFixed(1) + ' ' + e[1] + 'h' + e[2] + 'v' + e[3] + 'h-' + e[2] + 'z'; });
    });
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '.5'); path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size || sh.size); svg.setAttribute('height', size || sh.size);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ucfm-svg');
    if (angle != null) svg.style.transform = 'rotate(' + Math.round(angle) + 'deg)';
    return svg;
  }

  /* ---------- значок типу рейсу (FREE, SCHEDULE тощо) - точна копія з картки флоту ---------- */
  /* у значку на картці текст записаний двічі (один прихований): FREEFREE -> FREE, 50295029 -> 5029 */
  function once(t) {
    t = t.replace(/\s+/g, ' ').trim();
    var half = t.slice(0, t.length / 2).trim();
    return t.length >= 6 && half + half === t.replace(' ', '') ? half : t;
  }
  function freeze(node) {
    var copy = node.cloneNode(true), src = [node].concat([].slice.call(node.querySelectorAll('*'))), dst = [copy].concat([].slice.call(copy.querySelectorAll('*')));
    src.forEach(function (n, k) {
      var cs = getComputedStyle(n), st = dst[k].style;
      for (var q = 0; q < cs.length; q++) st.setProperty(cs[q], cs.getPropertyValue(cs[q]));
      dst[k].removeAttribute('id');
    });
    copy.style.margin = '0'; copy.style.cursor = 'inherit'; copy.style.flex = 'none';
    return copy;
  }
  function offerLook(card, o) {
    var codes = [].slice.call(card.querySelectorAll('strong,b,span')).filter(function (n) { return !n.children.length && (n.textContent.trim() === o.dep || n.textContent.trim() === o.arr); });
    var dep = codes.filter(function (n) { return n.textContent.trim() === o.dep; }).pop(), n = dep;
    var arr = codes.filter(function (n) { return n.textContent.trim() === o.arr; }).pop();
    function flag(c) { var i = c && c.parentElement.querySelector('img'); return i ? freeze(i) : null; }
    o.flagDep = flag(dep); o.flagArr = flag(arr);
    while (n && n !== card && !n.previousElementSibling) n = n.parentElement;
    var tag = n && n !== card && n.previousElementSibling;
    if (tag && once(tag.textContent) === o.no) o.badge = freeze(tag);
  }
  function badge(o) {
    var w = el('span', 'ucfm-badge');
    w.appendChild(o.badge ? o.badge.cloneNode(true) : el('span', /^\d/.test(o.no) ? 'ucfm-sch' : 'ucfm-free', o.no));
    return w;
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
      /* рейс, який зараз пропонує картка */
      var offer = text.split(/за рейс:/)[1];
      if (offer) {
        var money = text.match(/Гарантована премія\s*(\$\s?\d[\d\s.,]*\d|\$\s?\d)/), gift = text.match(/Гарантована премія[^:]*?\+\s*(\d+)/);
        var f = offer.match(/^\s*(.*?)\s*([A-Z]{4})\s*[-–—→]\s*([A-Z]{4})\s*(?:\(([^)]*)\))?/);
        if (f) a.offer = { no: once(f[1]), dep: f[2], arr: f[3], time: f[4] || '', money: money ? money[1].trim() : '', gift: gift ? gift[1] : '' };
        if (a.offer) offerLook(card, a.offer);
        else a.offerText = offer.split('ТОП наліт')[0].trim();
      }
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
    var bar = el('div', 'ucfm-bar'), col = el('div', 'ucfm-col');
    col.appendChild(bar); col.appendChild(mapEl);
    body.appendChild(col); body.appendChild(list);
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
      map = draw(mapEl, bar, list, fleet, r[1]);
    }).catch(function (e) {
      console.error('fleet-map', e);
      note.textContent = 'Не вдалося завантажити карту. Перевірте з’єднання і спробуйте ще раз.';
    });
  }

  function draw(mapEl, bar, list, fleet, db) {
    var L = window.L, PLANE = '✈\uFE0E';
    var all = [], showBases = false, showOffers = false, picked = null, rows = {};
    var map = L.map(mapEl, { zoomControl: true, worldCopyJump: false, zoomSnap: 0.25 });
    L.tileLayer(tiles || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 12, attribution: '© OpenStreetMap contributors' + (tiles && /carto/.test(tiles) ? ' © CARTO' : '')
    }).addTo(map);
    var layer = L.layerGroup().addTo(map);

    fleet.forEach(function (a) { a.atBase = !a.to && a.bases.indexOf(a.now) >= 0; });
    function nameOf(code) { return NAMES[code] || (db[code] && db[code][2]) || ''; }
    function title(code) {
      var t = el('span', 'ucfm-name');
      if (nameOf(code)) t.appendChild(el('span', '', nameOf(code) + ' '));
      t.appendChild(el('b', '', code));
      return t;
    }

    /* підписи не повинні накладатися: шукаємо найближче вільне місце, далекі з'єднуємо рискою */
    function layout() {
      var size = map.getSize();
      mapEl.classList.toggle('ucfm-small', size.x < 560);
      var used = all.map(function (s) {
        var p = map.latLngToContainerPoint(s.ll);
        return { x: p.x - s.gap, y: p.y - s.gap, w: s.gap * 2, h: s.gap * 2, own: s };
      });
      used.push({ x: 0, y: 0, w: 52, h: 160 });
      function seen(p) { return p.x >= 0 && p.y >= 0 && p.x <= size.x && p.y <= size.y; }
      all.map(function (s) { return { s: s, p: map.latLngToContainerPoint(s.ll), w: s.tag.offsetWidth, h: s.tag.offsetHeight }; })
        .sort(function (a, b) { return seen(b.p) - seen(a.p) || b.h - a.h; }).forEach(function (t) {
          var p = t.p, best = null, min = Infinity, vis = seen(p);
          for (var g = t.s.gap + 3; g < 330 && min > g; g += 10) {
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

    /* Без кнопок видно лише, де літаки зараз. Кнопки додають бази і/або пропоновані рейси.
       Вибраний літак показується сам: де він, його база і рейс */
    function render() {
      var spots = {}, segs = [];
      layer.clearLayers();
      function spot(code) {
        if (!code || !db[code]) return null;
        return spots[code] || (spots[code] = { code: code, ll: db[code].slice(0, 2), rows: [] });
      }
      function put(code, a, cls, icon, text, offer) {
        var s = spot(code);
        if (s) s.rows.push({ a: a, cls: cls, icon: icon, text: text, offer: offer });
      }
      function seg(from, to, style) {
        if (from !== to && spot(from) && spot(to)) segs.push([db[from].slice(0, 2), db[to].slice(0, 2), style]);
      }
      (picked ? [picked] : fleet).forEach(function (a) {
        put(a.now, a, a.atBase ? 'ucfm-h' : 'ucfm-p', null, a.to && !picked ? ' → ' + a.to : '');
        if ((showBases || picked) && !a.atBase) a.bases.forEach(function (b) {
          put(b, a, 'ucfm-e', '⌂', picked ? ' база' : '');
          seg(a.now, b, { color: '#17692c', weight: picked ? 3 : 2, opacity: picked ? .8 : .55, dashArray: '6 6' });
        });
        var o = a.offer;
        if ((showOffers || picked) && o) {
          seg(o.dep, o.arr, { color: '#ff5fa8', weight: picked ? 5 : 3, opacity: picked ? 1 : .75 });
          if (picked) {
            if (spot(o.dep)) spot(o.dep).rows.push({ cls: 'ucfm-r', icon: '↗', plain: 'виліт ', offer: o });
            if (spot(o.arr)) spot(o.arr).rows.push({ cls: 'ucfm-r', icon: '↘', plain: 'приліт ' + o.time });
          } else {
            if (o.dep !== a.now) put(o.dep, a, 'ucfm-r', '↗', '', o);
            put(o.arr, a, 'ucfm-r', '↘', '', o);
          }
        }
      });
      segs.forEach(function (g) {
        g[2].interactive = false;
        L.polyline([g[0], g[1]], g[2]).addTo(layer);
      });
      all = Object.keys(spots).map(function (c) { return spots[c]; });
      all.forEach(function (s) {
        var big = picked && s.code === picked.now;
        if (big) {
          var chip = el('div', 'ucfm-chip ' + (picked.atBase ? 'ucfm-h' : 'ucfm-p')), to = picked.to || (picked.offer && picked.offer.dep === picked.now && picked.offer.arr), ang = 0;
          if (to && db[to]) {
            var p1 = map.project(s.ll, 6), p2 = map.project(db[to].slice(0, 2), 6);
            ang = Math.atan2(p2.x - p1.x, p1.y - p2.y) * 180 / Math.PI;
          }
          chip.appendChild(plane(picked.type, SHAPES[shapeOf(picked.type)].size + 7, ang));
          L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: chip, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 5000 }).addTo(layer);
        }
        s.gap = big ? 19 : 6;
        if (!big) L.circleMarker(s.ll, { radius: 4, weight: 2, color: '#0645ad', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(layer);
        var tag = s.tag = el('div', 'ucfm-tag');
        tag.appendChild(title(s.code));
        var order = ['ucfm-h', 'ucfm-p', 'ucfm-e', 'ucfm-r'];
        s.rows.sort(function (x, y) { return order.indexOf(x.cls) - order.indexOf(y.cls); }).forEach(function (w) {
          var d = el('div', w.cls);
          if (w.icon) d.appendChild(el('span', 'ucfm-i', w.icon + ' '));
          else d.appendChild(plane(w.a.type));
          if (w.plain) d.appendChild(el('span', '', w.plain));
          if (w.offer) d.appendChild(badge(w.offer));
          if (!w.plain) {
            d.appendChild(el('span', 'ucfm-t', shortType(w.a.type) + ' '));
            d.appendChild(el('span', '', w.a.reg + w.text));
            d.classList.add('ucfm-go');
            d.addEventListener('click', function () { if (picked !== w.a) pick(w.a); });
          }
          tag.appendChild(d);
        });
        L.DomEvent.disableClickPropagation(tag);
        s.lead = el('div', 'ucfm-lead');
        L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: s.lead, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -10000 }).addTo(layer);
        L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: tag, iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(layer);
      });
      drawBar();
      map.invalidateSize({ animate: false, pan: false });
    }

    function drawBar() {
      bar.textContent = '';
      var both = showBases && showOffers;
      function btn(on, what, title, apply) {
        on = on && !picked;
        var b = el('button', on ? 'ucfm-on' : '', (on ? 'Сховати ' : 'Показати ') + what), n = bar.childNodes.length;
        b.type = 'button'; b.title = title; b.setAttribute('aria-pressed', on);
        b.onclick = function () {
          var back = !!picked;
          picked = null;
          apply(!on);
          mark(); render();
          if (back) goHome(); else layout();
          bar.childNodes[n].focus();
        };
        bar.appendChild(b);
      }
      btn(both, 'всі', 'Бази і пропоновані рейси всіх літаків', function (v) { showBases = showOffers = v; });
      btn(showBases, 'бази', 'Де базується кожен літак', function (v) { showBases = v; });
      btn(showOffers, 'пропозиції рейсів', 'Рейси, які зараз пропонують картки флоту', function (v) { showOffers = v; });
      var info = el('div', 'ucfm-info');
      bar.appendChild(info);
      if (!picked) {
        info.appendChild(el('span', 'ucfm-h', PLANE + ' на базі'));
        info.appendChild(el('span', 'ucfm-p', PLANE + ' не на базі'));
        if (showBases) info.appendChild(el('span', 'ucfm-e', '⌂ база, літак в іншому місці'));
        if (showOffers) info.appendChild(el('span', 'ucfm-r', '↗ виліт ↘ приліт рейсу'));
        if (!showBases && !showOffers) info.appendChild(el('span', 'ucfm-e', 'Виберіть літак, щоб побачити базу і рейс'));
        return;
      }
      var a = picked, o = a.offer;
      function part(cls, label, nodes) {
        var p = el('span');
        p.appendChild(el('span', cls, label + ' '));
        nodes.forEach(function (n) { p.appendChild(typeof n === 'string' ? document.createTextNode(n) : n); });
        info.appendChild(p);
      }
      info.appendChild(el('b', '', a.reg + ' · ' + a.type));
      if (a.to) part('ucfm-p', PLANE + ' LIVE', [title(a.now), ' → ', title(a.to)]);
      else part(a.atBase ? 'ucfm-h' : 'ucfm-p', a.atBase ? PLANE + ' Зараз на базі' : PLANE + ' Зараз', a.now ? [title(a.now), a.since ? ' з ' + a.since : ''] : ['—']);
      if (!a.atBase) {
        var bs = [];
        a.bases.forEach(function (c, n) { if (n) bs.push(', '); bs.push(title(c)); });
        part('ucfm-h', '⌂ База', bs.length ? bs : ['—']);
      }
      if (o) part('ucfm-r', '💰 Рейс', [badge(o), ' ', title(o.dep), o.flagDep ? o.flagDep.cloneNode(true) : '', ' → ', title(o.arr), o.flagArr ? o.flagArr.cloneNode(true) : '', (o.time ? ' (' + o.time + ')' : '') + (o.money ? ' · ' + o.money : '') + (o.gift ? ' + ' + o.gift + ' 🎁' : '')]);
      else part('ucfm-r', '💰 Рейс', [a.offerText || 'зараз не пропонується']);
      var x = el('button', 'ucfm-un', '✕');
      x.type = 'button'; x.title = 'Зняти вибір'; x.setAttribute('aria-label', x.title);
      x.onclick = function () { pick(null); };
      bar.appendChild(x);
    }

    function fit(arr) {
      if (arr.length) map.fitBounds(L.latLngBounds(arr.map(function (s) { return s.ll; })), { padding: [70, 60], maxZoom: 7, animate: false });
      layout();
    }
    function goHome() {
      var ua = all.filter(function (s) { return /^UK/.test(s.code); });
      if (map.getSize().x < 560) return fit(ua.length ? ua : all);
      map.fitBounds(HOME_VIEW, { animate: false });
      layout();
    }
    function mark() {
      fleet.forEach(function (a) {
        rows[a.reg].classList.toggle('ucfm-sel', a === picked);
        rows[a.reg].setAttribute('aria-pressed', a === picked);
      });
    }
    function pick(a) {
      picked = a;
      mark(); render();
      if (a) fit(all); else goHome();
    }

    var Ctl = L.Control.extend({
      options: { position: 'topleft' },
      onAdd: function () {
        var d = el('div', 'leaflet-bar');
        [['⌂', 'Показати Україну', goHome], ['🌍', 'Показати всі літаки', function () { fit(all); }]].forEach(function (c) {
          var b = el('a', 'ucfm-ctl', c[0]);
          b.href = '#'; b.title = c[1]; b.setAttribute('role', 'button'); b.setAttribute('aria-label', c[1]);
          b.onclick = function (e) { e.preventDefault(); c[2](); };
          d.appendChild(b);
        });
        L.DomEvent.disableClickPropagation(d);
        return d;
      }
    });
    map.addControl(new Ctl());

    /* список праворуч: клік вибирає літак, повторний клік знімає вибір */
    fleet.forEach(function (a) {
      var row = rows[a.reg] = el('button', 'ucfm-row' + (a.atBase ? ' ucfm-ok' : ''));
      row.type = 'button';
      var l1 = el('span', 'ucfm-l1');
      l1.appendChild(el('b', '', a.reg)); l1.appendChild(el('i', '', a.type));
      var l2 = el('span', 'ucfm-l2'), l3 = el('span', 'ucfm-l3'), o = a.offer;
      if (a.atBase) l2.appendChild(el('span', 'ucfm-h', 'на базі ' + a.now));
      else {
        l2.appendChild(el('span', 'ucfm-e', 'база ' + (a.bases.join('/') || '—') + ', '));
        l2.appendChild(el('span', 'ucfm-p', a.to ? 'летить ' + a.now + ' → ' + a.to : 'літак в ' + (a.now || '—')));
      }
      l3.textContent = !o ? a.offerText || 'Пропозиції рейсу немає'
        : 'Пропозиція рейсу ' + (o.dep === a.now ? 'в ' + o.arr : o.dep + ' → ' + o.arr);
      var txt = el('span', 'ucfm-txt'), pic = el('span', 'ucfm-pic');
      if (a.img) {
        var im = el('img');
        im.alt = ''; im.src = a.img;
        im.onerror = function () { im.remove(); };
        pic.appendChild(im);
      }
      txt.appendChild(l1); txt.appendChild(l2); txt.appendChild(l3);
      row.appendChild(pic); row.appendChild(txt);
      row.onclick = function () { pick(picked === a ? null : a); };
      list.appendChild(row);
    });

    map.setView([48.5, 31], 6, { animate: false });
    mark(); render();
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
    '.ucfm-col{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px}' +
    '.ucfm-bar{flex:none;display:flex;flex-wrap:wrap;row-gap:5px;align-items:center;gap:10px;min-height:38px;border:1px solid #777;background:#fdfbe9;padding:4px 6px;font-size:13px;line-height:1.35}' +
    '.ucfm-bar button{flex:none;border:1px solid #222;background:#fff;color:#111;font:700 13px Arial,Helvetica,sans-serif;padding:6px 10px;cursor:pointer}' +
    '.ucfm-bar button:hover{background:#cbeef3}' +
    '.ucfm-bar button.ucfm-on{background:#ffe88a}' +
    '.ucfm-info{flex:1 1 380px;min-width:0;display:flex;flex-wrap:wrap;gap:2px 14px}' +
    '.ucfm-r{color:#8a4b00;font-weight:700}' +
    '.ucfm-go{cursor:pointer}.ucfm-go:hover{text-decoration:underline}' +
    '.ucfm-map{position:relative;flex:1;min-height:0;border:1px solid #777;background:#f7f8f8;z-index:0}' +
    '.ucfm-note{padding:24px;text-align:center}' +
    '.ucfm-list{flex:none;width:360px;overflow:auto;border:1px solid #777;padding:4px}' +
    '.ucfm-row{display:flex;align-items:center;gap:7px;width:100%;margin:0 0 4px;padding:4px 6px 4px 4px;border:1px solid #c9c9b0;background:#fff;color:#111;text-align:left;font:12px/1.35 Arial,Helvetica,sans-serif;cursor:pointer}' +
    '.ucfm-row:hover,.ucfm-row:focus-visible{background:#fff6cf}' +
    '.ucfm-pic{flex:none;width:120px;height:40px;overflow:hidden;border-radius:3px;background:#dfe6e8}' +
    '.ucfm-pic img{display:block;width:100%;height:100%;max-width:none;margin:0;border:0;object-fit:cover}' +
    '.ucfm-txt{flex:1;min-width:0}' +
    '.ucfm-ok{background:#e9f5ea}.ucfm-sel,.ucfm-sel:hover{background:#ffe88a;outline:2px solid #222;outline-offset:-2px}' +
    '.ucfm-l1{display:flex;justify-content:space-between;gap:6px}.ucfm-l2,.ucfm-l3{display:block}.ucfm-l3{color:#444}' +
    '.ucfm-l1 i{color:#444;text-align:right}' +
    '.ucfm-p{color:#9b1b6e;font-weight:700}.ucfm-h{color:#17692c;font-weight:700}' +
    '.ucfm-icon{overflow:visible}' +
    '.ucfm-tag{position:absolute;white-space:nowrap;background:#fff;border:1px solid #333;border-radius:3px;padding:1px 4px;font:11px/13px Arial,Helvetica,sans-serif;pointer-events:auto}' +
    '.ucfm-name{font-weight:700;color:#111}.ucfm-name b{color:#0645ad}.ucfm-i{font-weight:400}.ucfm-l1 b{white-space:nowrap}' +
    '.ucfm-e{color:#666}' +
    '.ucfm-svg{vertical-align:-4px;margin-right:3px}.ucfm-tag .ucfm-h,.ucfm-tag .ucfm-p{line-height:18px}' +
    '.ucfm-chip{position:absolute;left:-19px;top:-19px;width:38px;height:38px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#fff;border:2px solid #777;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.35)}.ucfm-chip svg{margin:0}' +
    '.ucfm-badge{display:inline-block;vertical-align:middle;margin-right:3px}.ucfm-tag .ucfm-badge{zoom:.8}.ucfm-info img{margin-left:3px!important;vertical-align:middle}' +
    '.ucfm-free,.ucfm-sch{display:inline-block;padding:1px 6px;border-radius:5px;border:2px solid #e08a1e;background:#8c8c8c;color:#fff;font:700 12px/15px Arial,Helvetica,sans-serif}.ucfm-sch{background:#4caf50;border-color:#3d9140}' +
    '.ucfm-tag .ucfm-r{line-height:17px}' +
    '.ucfm-lead{position:absolute;left:0;top:0;height:1px;background:#333;transform-origin:0 0}' +
    '.ucfm-small .ucfm-t{display:none}.ucfm-small .ucfm-tag{font-size:10px;line-height:12px;padding:0 3px}' +
    '.leaflet-bar a.ucfm-ctl{font-size:17px;color:#111;text-decoration:none}' +
    '@media(max-width:700px){.ucfm-back{padding:4px}.ucfm-head h2{font-size:14px}.ucfm-body{flex-direction:column;padding:5px}.ucfm-list{width:100%;height:34%}.ucfm-col{gap:5px}.ucfm-bar{font-size:12px;gap:6px}.ucfm-info{gap:0 10px;flex-basis:200px}.ucfm-bar button{padding:5px 7px;font-size:12px}}';
  document.head.appendChild(css);

  var timer;
  new MutationObserver(function () {
    if (!timer) timer = setTimeout(function () { timer = 0; addButton(); }, 200);
  }).observe(document.body, { childList: true, subtree: true });
  addButton();
})();
