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
    'UR-LDC': ['UKHH'], 'UR-CRG': ['UKBB'], 'UR-PAX': ['UKLR'], 'UR-VAN': ['UKCM'],
    'UR-ECA': ['UKOO'], 'UR-SUN': ['UKOO'], 'UR-SUF': ['UKBB'], 'UR-AVR': ['UKLN']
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
  var AIRPORTS_URL = new URL('fleet-map-airports.json?v=5', me && me.src || location.href).href;
  var airportsPromise, leafletPromise;

  /* прапор за кодом ICAO (префікси - як у js/pilot-cabinet.js) */
  var CC = {};
  'ae:OM;af:OA;ag:TA;ai:TQ;al:LA ZA;am:UD;ao:FN;ar:SA;at:LOW LO;au:Y;aw:TNCA;az:UB;ba:LQ;bb:TB;bd:VG;be:EB;bf:DF;bg:LB;bh:OB;bi:HB;bj:DB;bm:TX;bo:SL;bq:TNCB TNCE TNCS;br:SB SD SI SJ SN SS SW;bs:MY;bt:VQ;bw:FB;by:UM;bz:MZ;ca:CY C CZ;cd:FZ;cf:FE;cg:FC;ch:LS;ci:DI;ck:NC;cl:SC;cm:FK;cn:ZB ZG ZS ZH ZJ ZL ZP ZU ZW ZY;co:SK;cr:MR;cu:MU;cv:GV;cw:TNCC;cy:LC;cz:LK;de:ED ET;dj:HD;dk:EK;dm:TD;do:MD;dz:DA;ec:SE;ee:EE;eg:HE;eh:GS;er:HH;es:LE GC GE;et:HA;fi:EF;fj:NF;fk:SF;fm:PT;fr:LF;ga:FO;gb:EG;gd:TG;ge:UG;gf:SO;gh:DG;gi:LX;gl:BG;gm:GB;gn:GU;gq:FG;gr:LG;gt:MG;gu:PG;gw:GG;gy:SY;hk:VH;hn:MH;hr:LD;ht:MT;hu:LH;id:WA WI W WN WR;ie:EI;il:LL;in:VI VA VE VO;io:FJ;iq:OR;ir:OI;is:BI TF;it:LI;jm:MK;jo:OJ;jp:RJ RO;ke:HK;kg:UC;kh:VD;ki:NG PL;kn:TK;kp:ZK;kr:RK;kw:OK;ky:MW;kz:UA;la:VL;lb:OL;lc:TL;lk:VC;lr:GL;ls:FX;lt:EY;lu:EL;lv:EV;ly:HL;ma:GM;md:LU;me:LYPG LYTV LYBR;mg:FM;mh:PK;mk:LW;ml:GA;mm:VY;mn:ZM;mo:VM;mr:GQ;ms:TR;mt:LM;mu:FI;mv:VR;mw:FW;mx:MM;my:WB WM;mz:FQ;na:FY;nc:NW;ne:DR;ng:DN;ni:MN;nl:EH;no:EN;np:VN;nr:AN;nu:NI;nz:NZ;om:OO;pa:MP;pe:SP;pf:NT;pg:AY;ph:RP;pk:OP;pl:EP;pr:TJ;pt:LP;pw:PW;py:SG;qa:OT;ro:LR;rs:LY;ru:UU UW;rw:HR;sa:OE;sb:AG;sc:FS;sd:HS;se:ES;sg:WS;sh:FH;si:LJ;sk:LZ;sl:GF;sn:GO;so:HC;sr:SM;ss:HJ;st:FP;sv:MS;sx:TN TNCM;sy:OS;sz:FD;tc:MB;td:FT;tg:DX;th:VT;tj:UTD;tl:WP;tm:UTA UTB;tn:DT;tr:LT;tt:TT;tw:RC;tz:HT;ua:UK UR;ug:HU;us:KJ K PA PH WN00 PB PF PJ PM;uy:SU;uz:UT UZ UTK UTN UTS UTT;vc:TV;ve:SV;vg:TU;vi:TI;vn:VV;vu:NV;wf:NL;ws:NS;xk:BK;ye:OY;za:FA;zm:FL;zw:FV'.split(';').forEach(function (g) {
    var p = g.split(':');
    p[1].split(' ').forEach(function (k) { CC[k] = p[0]; });
  });
  function flagOf(code) {
    var cc = CC[code] || CC[code.slice(0, 3)] || CC[code.slice(0, 2)] || CC[code.slice(0, 1)];
    if (!cc) return document.createTextNode('');
    var i = el('img', 'ucfm-flag');
    i.src = 'https://flagcdn.com/w40/' + cc + '.png'; i.alt = '';
    return i;
  }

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

  /* ---------- пропонований рейс із картки ----------
     Усередині значка на картці схована підказка з іншими номерами й маршрутами, тому
     беремо лише перший напис значка, а маршрут - з двох кодів ICAO, виділених жирним. */
  function readOffer(card, text) {
    var codes = [].slice.call(card.querySelectorAll('strong,b')).filter(function (n) { return /^[A-Z]{4}$/.test(n.textContent.trim()); }).slice(-2);
    if (codes.length < 2) return null;
    var n = codes[0], word = '';
    while (n && n !== card && !n.previousElementSibling) n = n.parentElement;
    if (n && n !== card) {
      var walk = document.createTreeWalker(n.previousElementSibling, NodeFilter.SHOW_TEXT);
      while (!word && walk.nextNode()) word = walk.currentNode.nodeValue.trim();
    }
    var no = (word.match(/^(FREE|\d{1,5}(?!\d))/) || (text.split(/за рейс:/)[1] || '').trim().match(/^(FREE|\d{1,4})/) || ['', ''])[1];
    var time = (text.split('ТОП наліт')[0].match(/\(~[^)]*\)/g) || []).pop();
    var money = text.match(/Гарантована премія\s*(\$\s?\d[\d\s.,]*\d|\$\s?\d)/), gift = text.match(/Гарантована премія[^:]*?\+\s*(\d+)/);
    function flag(c) {
      var i = c.parentElement.querySelector('img');
      if (!i || !(i.currentSrc || i.src)) return null;
      var f = el('img', 'ucfm-flag'); f.src = i.currentSrc || i.src; f.alt = i.alt;
      return f;
    }
    return {
      no: no, dep: codes[0].textContent.trim(), arr: codes[1].textContent.trim(), time: time ? time.slice(1, -1) : '',
      money: money ? money[1].trim() : '', gift: gift ? gift[1] : '', flagDep: flag(codes[0]), flagArr: flag(codes[1])
    };
  }
  /* FREE - сірий з оранжевою рамкою, номер SCHEDULE - білий на зеленому */
  function badge(o) {
    var w = el('span', 'ucfm-badge');
    if (o.no) w.appendChild(el('span', /^\d/.test(o.no) ? 'ucfm-sch' : 'ucfm-free', o.no));
    return w;
  }

  /* ---------- чи виконується LIVE-рейс онлайн (VATSIM / IVAO) ----------
     Збіг: той самий виліт і прибуття з позивним UKL+номер, або той самий виліт і той самий пілот (VATSIM).
     VATSIM_LINKS - копія VATSIM_PILOT_LINKS з index.html (пілоти під іншими позивними) */
  var VATSIM_LINKS = { 1956880: 'Bond Matvii', 1858940: 'Nazar Pilot', 1792397: 'Kazuar Avia', 1944473: 'Alex Zaugarov', 1502219: 'Volodymyr Kotliarskyi' };
  function words(s) { return String(s || '').toLowerCase().split(/[^a-zа-яіїєґ]+/).filter(function (t) { return t.length >= 3; }); }
  function alike(x, y) {
    var b = words(y);
    return words(x).filter(function (t) { return b.indexOf(t) >= 0; }).length >= 2;
  }
  function findOnline(live, pilots, net) {
    function flight(p) {
      var sign = String(p.callsign || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      var plan = p.flight_plan || p.flightPlan || {};
      var dep = plan.departure || plan.departureId, arr = plan.arrival || plan.arrivalId;
      if (dep !== live.dep) return false;
      if (arr === live.arr && live.no && sign === 'UKL' + live.no) return true;
      if (net !== 'VATSIM' || !live.pilot) return false;
      return String(VATSIM_LINKS[p.cid] || '').toLowerCase() === live.pilot.toLowerCase() || alike(p.name, live.pilot);
    }
    var hit = (pilots || []).filter(flight)[0];
    return hit ? { net: net, id: String(hit.cid || hit.userId || '') } : null;
  }
  function loadOnline(fleet) {
    var flying = fleet.filter(function (a) { return a.live; });
    if (!flying.length) return Promise.resolve(false);
    function get(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    return Promise.all([get('https://data.vatsim.net/v3/vatsim-data.json'), get('https://api.ivao.aero/v2/tracker/whazzup')]).then(function (d) {
      var found = false;
      flying.forEach(function (a) {
        a.live.online = findOnline(a.live, d[0] && d[0].pilots, 'VATSIM') || findOnline(a.live, d[1] && d[1].clients && d[1].clients.pilots, 'IVAO');
        if (a.live.online) found = true;
      });
      return found;
    });
  }
  /* « ● VATSIM 1234567» після ніка пілота */
  function onlineMark(live) {
    var w = el('span', 'ucfm-net');
    if (live.online) {
      w.appendChild(el('span', 'ucfm-livew', ' ● '));
      w.appendChild(document.createTextNode(live.online.net + ' ' + live.online.id));
    }
    return w;
  }

  /* ---------- погода в аеропортах рейсу - так само, як на головній (index.html) ----------
     Україна (METAR там нема): зведення з моделі Open-Meteo, запасна MET.NO, смуга - з data/newsky-airports.txt.
     Решта світу: справжній METAR з VATSIM */
  var weather = {}, runwaysPromise = null;
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function runways() {
    return runwaysPromise || (runwaysPromise = fetch('data/newsky-airports.txt').then(function (r) { return r.ok ? r.text() : ''; }).then(function (text) {
      var out = {};
      text.split(/\r?\n/).forEach(function (line) {
        if (line.indexOf('"UK') < 0) return;
        try {
          var a = JSON.parse(line.trim().replace(/,$/, ''));
          var open = (a.runways || []).filter(function (r) { return !r.closed; });
          var hard = open.filter(function (r) { return /ASPH|CONC|BIT|PEM|PAVED/.test(String(r.surface || '').toUpperCase()); });
          var list = hard.length ? hard : open;
          if (a.icao !== 'UKBB') list = list.slice().sort(function (x, y) { return Number(y.length || 0) - Number(x.length || 0); }).slice(0, 1);
          var ends = [];
          list.forEach(function (r) {
            [r.le, r.he].forEach(function (e) { if (e && e.ident && isFinite(Number(e.hdg))) ends.push({ id: e.ident, hdg: Number(e.hdg) }); });
          });
          out[a.icao] = ends;
        } catch (e) {}
      });
      return out;
    }).catch(function () { return {}; }));
  }
  function openMeteo(ll) {
    return getJson('https://api.open-meteo.com/v1/forecast?latitude=' + ll[0] + '&longitude=' + ll[1] + '&wind_speed_unit=ms&timezone=GMT&forecast_days=1&current=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility')
      .then(function (d) { var c = d.current || {}; c.source = 'OPEN-MET'; return c; });
  }
  function metNo(ll) {
    return getJson('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + ll[0] + '&lon=' + ll[1]).then(function (d) {
      var item = d.properties.timeseries[0], x = item.data.instant.details, rain = Number(((item.data.next_1_hours || {}).details || {}).precipitation_amount || 0);
      return { source: 'MET.NO', time: item.time, temperature_2m: x.air_temperature, relative_humidity_2m: x.relative_humidity, precipitation: rain,
        weather_code: rain >= .3 ? 61 : 0, cloud_cover: x.cloud_area_fraction, cloud_cover_low: x.cloud_area_fraction_low, cloud_cover_mid: x.cloud_area_fraction_medium,
        pressure_msl: x.air_pressure_at_sea_level, wind_speed_10m: x.wind_speed, wind_direction_10m: x.wind_from_direction, wind_gusts_10m: x.wind_speed_of_gust,
        visibility: x.fog_area_fraction >= 50 ? 800 : 10000 };
    });
  }
  function two(v, n) { return String(Math.round(v)).padStart(n || 2, '0'); }
  function temp(v) { v = Math.round(v); return (v < 0 ? 'M' : '') + two(Math.abs(v)); }
  function cover(v) { v = Number(v || 0); return v < 12.5 ? '' : v < 37.5 ? 'FEW' : v < 62.5 ? 'SCT' : v < 87.5 ? 'BKN' : 'OVC'; }
  function phenomena(c, dew) {
    var rain = Math.max(Number(c.rain || 0), Number(c.precipitation || 0)), showers = Number(c.showers || 0), snow = Number(c.snowfall || 0);
    var vis = Number(c.visibility || 0), t = Number(c.temperature_2m || 0), code = Number(c.weather_code), ts = code >= 95;
    function power(x, light, heavy) { return x >= heavy ? '+' : x > 0 && x <= light ? '-' : ''; }
    var fall = snow > 0 ? power(snow, .5, 2.5) + 'SN' : showers > 0 ? power(showers, .5, 2.5) + (ts ? 'TSRA' : 'SHRA')
      : rain > 0 && rain < .3 && vis >= 10000 ? '' : rain >= .3 ? power(rain, .5, 7.5) + (ts ? 'TSRA' : t <= 0 ? 'FZRA' : 'RA') : ts ? 'TS' : '';
    var wet = rain > 0 || showers > 0 || snow > 0, mist = '';
    if (vis > 0 && vis < 1000) mist = t - dew <= 2 || c.relative_humidity_2m >= 95 ? (t <= 0 ? 'FZFG' : 'FG') : wet ? '' : 'HZ';
    else if (vis >= 1000 && vis <= 6000) mist = t - dew <= 3 || c.relative_humidity_2m >= 80 ? 'BR' : wet ? '' : 'HZ';
    var coded = { 45: 'FG', 48: 'FZFG', 51: '-DZ', 53: 'DZ', 55: '+DZ', 56: '-FZDZ', 57: 'FZDZ', 61: '-RA', 63: 'RA', 65: '+RA', 66: '-FZRA', 67: 'FZRA', 71: '-SN', 73: 'SN', 75: '+SN', 77: 'SG', 80: '-SHRA', 81: 'SHRA', 82: '+SHRA', 85: '-SHSN', 86: 'SHSN', 95: 'TS', 96: 'TSRA', 99: '+TSRA' }[code] || '';
    if (fall && (/(RA|SN|DZ)$/.test(coded) || (coded === 'TS' && fall.indexOf('TSRA') >= 0))) coded = '';
    if (mist && /^(FG|FZFG|BR|HZ)$/.test(coded)) coded = '';
    return [fall, mist, coded].filter(function (x, i, all) { return x && all.indexOf(x) === i; }).join(' ');
  }
  function report(c, ends) {
    var dir = Math.round(Number(c.wind_direction_10m || 0) / 10) * 10 % 360 || (c.wind_direction_10m ? 360 : 0);
    var kt = Math.ceil(Number(c.wind_speed_10m || 0) * 1.943844), gust = Math.ceil(Number(c.wind_gusts_10m || 0) * 1.943844), spread = gust - kt;
    if (c.source === 'OPEN-MET' && spread > 0 && spread < 14) kt = Math.round(kt + spread / 4);
    var t = Number(c.temperature_2m || 0), dew = Number(c.dew_point_2m);
    if (c.dew_point_2m == null) {
      var g = 17.27 * t / (237.7 + t) + Math.log(Math.max(1, c.relative_humidity_2m || 0) / 100);
      dew = 237.7 * g / (17.27 - g);
    }
    var vis = c.visibility == null || c.visibility >= 10000 ? '9999' : two(Math.max(0, c.visibility), 4);
    var low = cover(c.cloud_cover_low), clouds = low ? low + '020*' : (cover(c.cloud_cover_mid) || cover(c.cloud_cover)) ? (cover(c.cloud_cover_mid) || cover(c.cloud_cover)) + '080*' : '';
    var from = Number(c.wind_direction_10m || 0), best = null, top = -2;
    (ends || []).forEach(function (e) {
      var score = Math.cos((from - e.hdg) * Math.PI / 180);
      if (score > top) { top = score; best = e.hdg; }
    });
    var rw = best == null ? '' : ' (RW' + ends.filter(function (e) { return Math.abs(e.hdg - best) <= 2; }).map(function (e) { return e.id; }).join('/') + ')';
    var wx = phenomena(c, dew), qnh = c.pressure_msl != null ? c.pressure_msl : c.surface_pressure;
    return [(String(c.time || '').split('T')[1] || '').slice(0, 5) + 'z ' + c.source,
      two(dir, 3) + '° ' + two(kt) + (spread >= 14 ? 'G' + two(gust) : '') + 'KT' + rw,
      (vis === '9999' && !clouds ? 'CAVOK' : (vis + ' ' + clouds).trim()) + ' ' + temp(t) + '/' + temp(dew) + ' Q' + two(qnh || 0, 4) + (wx ? ' ' + wx : '')];
  }
  /* рядки погоди для аеропорту; запам'ятовуються на 10 хв */
  function loadWeather(code, ll) {
    var w = weather[code];
    if (w && Date.now() - w.at < 600000) return w.promise;
    var promise = /^UK/.test(code)
      ? Promise.all([openMeteo(ll).catch(function () { return metNo(ll); }), runways()]).then(function (r) { return report(r[0], r[1][code]); })
      : getJson('https://metar.vatsim.net/' + code + '?format=json').then(function (d) {
        var item = Array.isArray(d) ? d[0] : d, raw = String(item && item.metar || '').trim();
        return raw ? [raw.indexOf(code) === 0 ? raw.slice(code.length).trim() : raw] : ['METAR не знайдено'];
      });
    weather[code] = { at: Date.now(), promise: promise.catch(function () { delete weather[code]; return ['Погода не завантажилась']; }) };
    return weather[code].promise;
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
  /* картки без реєстрації в назві: як цей борт зветься в NewSky */
  var NO_REG = [[/Укрпошта \| BAe146/, 'UR-UPS']];
  function regOf(text) {
    var m = text.match(/UR-[A-Z0-9]+/);
    if (m) return m[0];
    var extra = NO_REG.filter(function (p) { return p[0].test(text); })[0];
    return extra ? extra[1] : null;
  }
  function readFleet(section) {
    var seen = {}, out = [];
    section.querySelectorAll(CAL).forEach(function (btn) {
      var label = (btn.getAttribute('aria-label') || btn.title).replace(/^Маршрутна сітка:\s*/, '');
      var id = regOf(label);
      if (!id || seen[id]) return;
      seen[id] = 1;
      var card = btn;
      while (card.parentElement && card.parentElement.querySelectorAll(CAL).length === 1) card = card.parentElement;
      var text = card.textContent.replace(/\s+/g, ' ');
      var a = { reg: id, type: label.replace(/\s*\|?\s*UR-[A-Z0-9]+\s*/, ''), bases: BASES[id] || [], now: null };
      var based = text.match(/based in ((?:[A-Z]{4}\b ?)+)/);
      if (based) a.bases = based[1].trim().split(' ');
      var pin = text.match(/📌\s*(?:UR-[A-Z0-9]+ )?в .*?([A-Z]{4})(?= з \d|\s*(?:💰|Гарант|$))(?: з (\d\d\.\d\d))?/);
      var live = text.match(/([A-Z]{4})\s*→\s*([A-Z]{4})/);
      if (pin) { a.now = pin[1]; a.since = pin[2]; }
      else if (live) { a.now = live[1]; a.to = live[2]; }
      /* рейс, який зараз пропонує картка */
      a.offer = readOffer(card, text);
      if (!a.offer) a.offerText = (text.split(/за рейс:/)[1] || '').split('ТОП наліт')[0].trim();
      /* борт зараз у польоті (LIVE на картці): маршрут, пілот і чи піде йому премія */
      var lv = card.classList.contains('company-livery-live') && card.querySelector('.company-livery-status-live');
      var way = lv && lv.textContent.match(/([A-Z]{4})\s*→\s*([A-Z]{4})/);
      if (way) {
        var pil = card.querySelector('.company-livery-live-pilot'), pay = card.querySelector('.company-livery-status-offer');
        var num = lv.textContent.slice(0, way.index).match(/\d{1,5}[A-Z]{0,2}/);
        a.live = { dep: way[1], arr: way[2], no: num ? num[0] : '', pilot: pil ? pil.textContent.trim() : '', paid: !!pay && !pay.classList.contains('company-livery-status-offer-muted') };
        a.now = way[1]; a.to = way[2]; a.offer = null; a.offerText = '';
      }
      /* фото з картки: найбільша картинка, щоб не взяти прапорець */
      var big = 0;
      card.querySelectorAll('img').forEach(function (i) {
        var area = i.offsetWidth * i.offsetHeight || 1;
        if ((i.currentSrc || i.src) && area > big) { big = area; a.img = i.currentSrc || i.src; }
      });
      a.card = card;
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

  /* Підкладка - та сама, що й на картах окремих літаків (адреса з js/pilot-cabinet.js) */
  var TILES = 'https://{s}.basemaps.cartocdn.com/rastertiles/light_nolabels/{z}/{x}/{y}{r}.png?key=cb1_3ru0_1_a901fffcbed84bfbb252eede';

  /* ---------- «Забронювати рейс» ----------
     NewSky приймає дані з посилання: FREE - тип, авіакомпанія, виліт і прибуття; регулярний - список розкладу.
     Заповнити сторінку повністю з нашого сайту не можна, а за прямим посиланням на рейс вона рахує нуль вантажу.
     Вбудувати NewSky у наше вікно теж не можна (там не видно входу пілота), тому відкриваємо окреме віконце,
     а над ним на нашій сторінці лишається смужка з інструкцією */
  var bookWindow = null, bookBar = null, bookTimer = null;
  var PHONE = '(max-width:700px),(max-height:500px) and (pointer:coarse)';
  function copyText(text) { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {}); }
  function bookUrl(a) {
    var o = a.offer;
    return 'https://newsky.app/pilot/flights/add?type=' + (/\(cargo\)|\d{3}F\b/i.test(a.type) || /^UR-(NPB|UPS)$/.test(a.reg) ? 'cargo' : 'pax') + '&airline=695810be3dc76275ba8befa9' +
      (/^\d/.test(o.no) ? '&scheduleFilter=1' : '&dep=' + o.dep + '&arr=' + o.arr + '&award=');
  }
  function bookLink(a, cls, label) {
    var link = el('a', cls, label);
    link.href = bookUrl(a);
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('data-no', a.offer.no);
    link.setAttribute('data-reg', a.reg);
    return link;
  }
  /* клік по «BOOK» на картці або по кнопці на карті */
  function openBooking(link, e) {
    var no = link.getAttribute('data-no'), reg = link.getAttribute('data-reg');
    var a = { reg: reg, offer: { no: no } }, schedule = /^\d/.test(no);
    var dlg = link.closest('dialog');
    if (dlg && dlg.open) dlg.close();
    copyText(schedule ? no : reg);
    /* телефон: віконця там нема, NewSky відкриється вкладкою - тому інструкція спершу, а перехід кнопкою з неї */
    if (window.matchMedia(PHONE).matches) { e.preventDefault(); showPhoneGuide(a, schedule, link.href); return; }
    /* спершу смужка: віконце стає рівно під нею і між жовтими полями з боків. Висоту беремо із запасом
       на шапку самого віконця, інакше браузер, щоб воно влізло на екран, посуне його вгору - на смужку */
    showBookBar(a, schedule);
    var view = document.documentElement.clientWidth;
    /* віконце не ширше 1000 - ширше NewSky розтягує форму; решту займають жовті поля */
    var side = view < 900 ? 0 : Math.max(100, Math.round((view - 1012) / 2));
    var top = window.screenY + (window.outerHeight - window.innerHeight) + bookBar.firstChild.offsetHeight;
    var width = view - side * 2 - (side ? 12 : 0), left = window.screenX + (window.outerWidth - window.innerWidth) / 2 + side;
    var height = Math.max(400, (window.screen.availTop || 0) + window.screen.availHeight - top - 75);
    if (bookWindow && !bookWindow.closed) bookWindow.close();
    bookWindow = window.open('about:blank', '_blank', 'popup,width=' + Math.round(width) + ',height=' + Math.round(height) + ',left=' + Math.round(left) + ',top=' + Math.round(top));
    if (!bookWindow) return;
    e.preventDefault();
    bookWindow.opener = null;
    bookWindow.location.href = link.href;
    watchBookWindow();
    if (side) showBookSides(side);
  }
  function showPhoneGuide(a, schedule, url) {
    closeBookBar();
    bookBar = el('div', 'ucaa-phone');
    var box = el('div', 'ucaa-phone-box');
    bookBar.appendChild(box);
    function line(parts) {
      var d = el('p', '');
      parts.forEach(function (p, i) { d.appendChild(i % 2 ? el('b', '', p) : document.createTextNode(p)); });
      box.appendChild(d);
    }
    if (schedule) {
      line(['1. У пошуку рейсу затисніть пальцем поле, виберіть «Вставити» (', a.offer.no, ') і натисніть на цей рейс.']);
      line(['2. У полі Aircraft виберіть ', a.reg, ' і натисніть Book flight!']);
    } else {
      line(['1. У полі Aircraft затисніть пальцем, виберіть «Вставити» і оберіть ', a.reg, '.']);
      line(['2. Натисніть Book flight!']);
    }
    var go = el('a', 'ucaa-ok ucaa-go', 'Відкрити NewSky');
    go.href = url;
    go.target = '_blank';
    go.rel = 'noopener';
    go.addEventListener('click', function () {
      copyText(schedule ? a.offer.no : a.reg);
      setTimeout(closeBookBar, 0);
    });
    box.appendChild(go);
    var x = el('button', 'ucaa-x', '✕');
    x.type = 'button';
    x.title = 'Закрити підказку';
    x.onclick = closeBookBar;
    box.appendChild(x);
    bookBar.addEventListener('click', function (e) { if (e.target === bookBar) closeBookBar(); });
    document.body.appendChild(bookBar);
  }
  function closeBookBar() {
    clearInterval(bookTimer);
    if (bookBar) bookBar.remove();
    bookBar = null;
  }
  function showBookBar(a, schedule) {
    closeBookBar();
    bookBar = el('div', 'ucaa-guide');
    var bar = el('div', 'ucaa-bar');
    bookBar.appendChild(bar);
    /* клік по жовтому прибирає підказку */
    bookBar.addEventListener('click', closeBookBar);
    function chip(value) { return el('b', 'ucaa-chip', value); }
    function line(parts) {
      var d = el('div', '');
      parts.forEach(function (p) { d.appendChild(typeof p === 'string' ? document.createTextNode(p) : p); });
      bar.appendChild(d);
    }
    if (schedule) {
      line(['1. У пошук рейсу вставте (натисніть Ctrl+V): ', chip(a.offer.no), ' і клікніть на цей рейс.']);
      line(['2. У полі Aircraft виберіть ', chip(a.reg), ' і натисніть Book flight!']);
    } else {
      line(['У полі Aircraft вставте (натисніть Ctrl+V) і виберіть ', chip(a.reg), ', далі Book flight!']);
    }
    var done = el('button', 'ucaa-ok', 'Готово');
    done.type = 'button';
    bar.lastChild.appendChild(done);
    var x = el('button', 'ucaa-x', '✕');
    x.type = 'button';
    x.title = 'Закрити підказку';
    bar.appendChild(x);
    document.body.appendChild(bookBar);
  }
  /* жовті поля з боків віконця: стрілки плавно біжать у його бік */
  function showBookSides(width) {
    bookBar.classList.add('ucaa-full');
    ['ucaa-l', 'ucaa-r'].forEach(function (name) {
      var side = el('div', 'ucaa-side ' + name), arrow = el('span', 'ucaa-arrow');
      side.style.top = bookBar.firstChild.offsetHeight + 'px';
      side.style.width = width + 'px';
      arrow.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) arrow.appendChild(el('i', ''));
      side.appendChild(arrow);
      bookBar.appendChild(side);
    });
  }
  /* віконце закрили - смужка теж більше не потрібна */
  function watchBookWindow() {
    clearInterval(bookTimer);
    bookTimer = setInterval(function () { if (bookWindow.closed) closeBookBar(); }, 1000);
  }
  /* клікнули щось на сайті (посилання, кнопку, поле, картку, карту) - підказка більше не заважає;
     клік по порожньому місцю її лишає. Перехоплюємо першими, щоб кнопка іншого рейсу показала свою */
  document.addEventListener('click', function (e) {
    if (!bookBar || bookBar.contains(e.target) || !e.target.closest) return;
    if (e.target.closest('a,button,input,select,textarea,label,img,summary,[role="button"],[onclick],.company-livery-card,.ucfm-box')) closeBookBar();
  }, true);
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[data-no][data-reg]');
    if (!link) return;
    e.stopPropagation();
    openBooking(link, e);
  }, true);
  /* кнопка на картках флоту, де є пропозиція рейсу (LIVE - без кнопки) */
  function cardButtons() {
    var view = document.getElementById('companyView');
    if (!view) return;
    view.querySelectorAll(CAL).forEach(function (cal) {
      if (cal.closest('.ucfm-back')) return;
      var label = (cal.getAttribute('aria-label') || cal.title).replace(/^Маршрутна сітка:\s*/, '');
      var reg = regOf(label);
      if (!reg) return;
      var card = cal;
      while (card.parentElement && card.parentElement.querySelectorAll(CAL).length === 1) card = card.parentElement;
      var old = card.querySelector('.ucaa-book');
      /* поки картка вантажиться - та сама кнопка на своєму місці, щоб сторінка потім не смикалась */
      var wait = card.querySelector('.company-livery-status-loading .company-livery-offer-route');
      if (wait) { if (!old) wait.appendChild(el('span', 'ucaa-book', 'BOOK')); return; }
      var offer = !card.classList.contains('company-livery-live') && readOffer(card, card.textContent.replace(/\s+/g, ' '));
      if (!offer) { if (old) old.remove(); return; }
      var a = { reg: reg, type: label, offer: offer }, key = bookUrl(a) + offer.no + reg;
      /* статус на картці дописується пізніше, тому стежимо, щоб кнопка була в кінці рядка маршруту */
      var line = card.querySelector('.company-livery-offer-route') || card.querySelector('.company-livery-status-offer') || card;
      var same = old && old.getAttribute('data-key') === key;
      if (same && old.parentElement === line && !old.nextElementSibling) return;
      var link = same ? old : bookLink(a, 'ucaa-book', 'BOOK');
      link.setAttribute('data-key', key);
      link.title = 'Забронювати у NewSky';
      if (old && old !== link) old.remove();
      line.appendChild(link);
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
    col.appendChild(mapEl);
    body.appendChild(col); body.appendChild(list);
    box.appendChild(head); box.appendChild(body); back.appendChild(box);
    /* вікно всередині #companyView, щоб картка борта мала ті самі стилі, що й у списку флоту */
    (document.getElementById('companyView') || document.body).appendChild(back);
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
      map = draw(mapEl, bar, list, fleet, r[1], close);
    }).catch(function (e) {
      console.error('fleet-map', e);
      note.textContent = 'Не вдалося завантажити карту. Перевірте з’єднання і спробуйте ще раз.';
    });
  }

  /* міні-картка борта лише про пропозицію: назва, фото, місце і рейс; без журналу, сітки, нальоту й ТОП */
  function cardCopy(card) {
    var copy = card.cloneNode(true);
    ['data-livery-title', 'data-aircraft-id', 'data-livery-ready', 'data-live-offer'].forEach(function (k) { copy.removeAttribute(k); });
    copy.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    var from = card.querySelectorAll('img'), to = copy.querySelectorAll('img');
    for (var i = 0; i < to.length; i++) if (from[i].currentSrc) to[i].src = from[i].currentSrc;
    copy.querySelectorAll('.company-livery-map-button,.company-livery-download-overlay,.company-livery-aircraft-stats,.company-livery-details,.company-livery-status-top').forEach(function (n) { n.remove(); });
    copy.querySelectorAll('[tabindex]').forEach(function (n) { n.removeAttribute('tabindex'); n.removeAttribute('title'); n.classList.remove('company-aircraft-link'); });
    copy.querySelectorAll('.company-livery-image-downloadable').forEach(function (n) { n.classList.remove('company-livery-image-downloadable'); });
    copy.addEventListener('click', function (e) { e.stopPropagation(); });
    return copy;
  }

  /* side - панель збоку у вікні борта: той самий вибраний літак, а картка не поверх карти, а під нею */
  function draw(mapEl, bar, list, fleet, db, close, side) {
    var L = window.L, PLANE = '✈\uFE0E';
    var all = [], routes = [], showBases = false, showOffers = false, onlyBases = false, showLive = true, picked = null, rows = {};
    var map = L.map(mapEl, { zoomControl: true, worldCopyJump: false, zoomSnap: 0.25 });
    var cardBox = el('div', 'ucfm-card');
    (side ? side.host : mapEl).appendChild(cardBox);
    L.DomEvent.disableClickPropagation(cardBox);
    L.DomEvent.disableScrollPropagation(cardBox);
    ['mousedown', 'touchstart', 'dblclick'].forEach(function (n) { cardBox.addEventListener(n, function (e) { e.stopPropagation(); }); });
    function cardWidth() { return picked && !side ? cardBox.offsetWidth : 0; }
    /* кнопки й легенда - поверх карти, праворуч від «+» */
    mapEl.appendChild(bar);
    L.DomEvent.disableClickPropagation(bar);
    ['mousedown', 'touchstart', 'dblclick'].forEach(function (n) { bar.addEventListener(n, function (e) { e.stopPropagation(); }); });
    /* прямокутники кнопок і легенди в координатах карти */
    function barRects() {
      var m = mapEl.getBoundingClientRect();
      return [].map.call(bar.children, function (n) {
        var b = n.getBoundingClientRect();
        return { x: b.left - m.left, y: b.top - m.top, w: b.width, h: b.height };
      }).filter(function (b) { return b.w && b.h; });
    }
    /* на вузькій карті картка борта опускається під кнопки */
    function placeCard() {
      if (!picked || side) return;
      var left = mapEl.clientWidth - cardBox.offsetWidth - 8, top = 8;
      barRects().forEach(function (b) { if (b.x + b.w + 6 > left) top = Math.max(top, b.y + b.h + 6); });
      cardBox.style.top = Math.round(top) + 'px';
      cardBox.style.maxHeight = Math.max(120, mapEl.clientHeight - top - 22) + 'px';
    }
    L.tileLayer(TILES, {
      maxZoom: 12, attribution: '© OpenStreetMap contributors © CARTO'
    }).addTo(map);
    var layer = L.layerGroup().addTo(map);

    fleet.forEach(function (a) { a.atBase = !a.to && a.bases.indexOf(a.now) >= 0; });
    function nameOf(code) { return NAMES[code] || (db[code] && db[code][2]) || ''; }
    function title(code) {
      var t = el('span', 'ucfm-name');
      if (nameOf(code)) t.appendChild(el('span', '', nameOf(code) + ' '));
      t.appendChild(el('b', '', code));
      t.appendChild(flagOf(code));
      return t;
    }

    /* підписи не повинні накладатися: шукаємо найближче вільне місце, далекі з'єднуємо рискою */
    var GAP = 12; /* найменший відступ таблички від точки на карті */
    function layout() {
      var size = map.getSize();
      mapEl.classList.toggle('ucfm-small', size.x < 560);
      var used = all.map(function (s) {
        var p = map.latLngToContainerPoint(s.ll);
        var r = Math.max(s.gap, GAP);
        return { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2, own: s };
      });
      used.push({ x: 0, y: 0, w: 52, h: 160 });
      placeCard();
      used = used.concat(barRects());
      if (picked && !side) used.push({ x: size.x - cardWidth() - 8, y: cardBox.offsetTop, w: cardWidth() + 8, h: cardBox.offsetHeight + 8 });
      /* вільне місце в куті з того боку, де літак: зліва знизу, справа знизу або справа зверху, не біля краю */
      function corner(p, w, h) {
        var left = p.x < size.x / 2, down = left || p.y > size.y / 2, first = null;
        for (var j = 0; j < 3; j++) {
          for (var k = 0; k < 6; k++) {
            var x = left ? 46 + j * (w + 12) : size.x - w - 46 - j * (w + 12);
            var y = down ? Math.round(size.y * 0.78) - h - k * (h + 8) : 56 + k * (h + 8);
            var free = y > 0 && y + h < size.y && used.every(function (u) {
              return x + w < u.x || x > u.x + u.w || y + h < u.y || y > u.y + u.h;
            });
            if (!first) first = [x - p.x, y - p.y];
            if (free) return [x - p.x, y - p.y];
          }
        }
        return first;
      }
      /* відрізки ліній маршрутів на екрані - таблички мають їх обходити */
      var lines = routes.map(function (g) { return [map.latLngToContainerPoint(g[0]), map.latLngToContainerPoint(g[1])]; });
      function crosses(l, x, y, w, h) {
        var a = l[0], dx = l[1].x - a.x, dy = l[1].y - a.y, t0 = 0, t1 = 1;
        return [[-dx, a.x - x], [dx, x + w - a.x], [-dy, a.y - y], [dy, y + h - a.y]].every(function (e) {
          if (!e[0]) return e[1] >= 0;
          var t = e[1] / e[0];
          if (e[0] < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
          return t0 <= t1;
        });
      }
      function seen(p) { return p.x >= 0 && p.y >= 0 && p.x <= size.x && p.y <= size.y; }
      all.map(function (s) { return { s: s, p: map.latLngToContainerPoint(s.ll), w: s.tag.offsetWidth, h: s.tag.offsetHeight }; })
        .sort(function (a, b) { return seen(b.p) - seen(a.p) || b.h - a.h; }).forEach(function (t) {
          var p = t.p, best = null, min = Infinity, vis = seen(p);
          /* в кути тягнемо лише борти за кордоном; українські поза екраном просто не показуємо */
          var away = !vis && t.s.ua;
          t.s.tag.style.visibility = t.s.lead.style.visibility = away ? 'hidden' : '';
          if (away) return;
          if (!vis) best = corner(p, t.w, t.h);
          t.s.lead.classList.toggle('ucfm-far', !vis);
          var near = Math.max(GAP, t.s.gap + 3);
          for (var g = near; vis && g < 330 && min > g; g += 10) {
            for (var k = 0; k < 24; k++) {
              var c = Math.cos(k * Math.PI / 12), n = Math.sin(k * Math.PI / 12);
              var o = [c * (g + t.w / 2) - t.w / 2, n * (g + t.h / 2) - t.h / 2];
              var x = p.x + o[0], y = p.y + o[1], cost = g;
              /* навскоси табличка могла б наїхати на власну точку - такі місця пропускаємо */
              if (Math.hypot(Math.max(o[0], 0, -o[0] - t.w), Math.max(o[1], 0, -o[1] - t.h)) < near - .5) continue;
              used.forEach(function (u) {
                if (u.own === t.s) return;
                var ox = Math.min(x + t.w, u.x + u.w) - Math.max(x, u.x) + 3, oy = Math.min(y + t.h, u.y + u.h) - Math.max(y, u.y) + 3;
                if (ox > 0 && oy > 0) cost += 400 + ox * oy;
              });
              lines.forEach(function (l) { if (crosses(l, x - 5, y - 5, t.w + 10, t.h + 10)) cost += 350; });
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
    map.on('moveend resize', layout);

    /* Без кнопок видно лише, де літаки зараз. Кнопки додають бази і/або пропоновані рейси.
       Вибраний літак показується сам: де він, його база і рейс */
    function render() {
      var spots = {}, segs = [], ends = [];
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
      /* «тільки бази»: кожен літак стоїть на своїй базі, без місцеположення, рейсів і LIVE */
      var baseOnly = onlyBases && !picked;
      if (baseOnly) fleet.forEach(function (a) {
        a.bases.forEach(function (b) { put(b, a, a.bases.length > 1 ? 'ucfm-multi' : 'ucfm-base', null, ''); });
      });
      (baseOnly ? [] : picked ? [picked] : fleet.filter(function (a) { return showLive || !a.live; })).forEach(function (a) {
        var lv = a.live && db[a.live.dep] && db[a.live.arr] ? a.live : null;
        if (lv) {
          var from = db[lv.dep].slice(0, 2), to = db[lv.arr].slice(0, 2);
          var mid = map.unproject(map.project(from, 6).add(map.project(to, 6)).divideBy(2), 6);
          spots['live:' + a.reg] = { code: 'live:' + a.reg, live: a, ll: [mid.lat, mid.lng], rows: [{ a: a, cls: 'ucfm-live', text: '' }] };
          segs.push([from, to, { color: '#d40000', weight: picked ? 2.5 : 1.5, opacity: picked ? .9 : .7 }]);
          if (picked) {
            if (spot(lv.dep)) spot(lv.dep).rows.push({ cls: 'ucfm-r', icon: '↗', plain: 'виліт' });
            if (spot(lv.arr)) spot(lv.arr).rows.push({ cls: 'ucfm-r', icon: '↘', plain: 'приліт' });
          } else ends.push(from, to);
        } else put(a.now, a, a.atBase ? 'ucfm-h' : 'ucfm-p', null, a.to && !picked ? ' → ' + a.to : '');
        if ((showBases || picked) && !a.atBase) a.bases.forEach(function (b) {
          put(b, a, 'ucfm-e', '🏠', picked ? ' база' : '');
          if (!lv) seg(a.now, b, { color: '#17692c', weight: picked ? 3 : 2, opacity: picked ? .8 : .55, dashArray: '6 6' });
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
      routes = segs;
      segs.forEach(function (g) {
        g[2].interactive = false;
        L.polyline([g[0], g[1]], g[2]).addTo(layer);
      });
      ends.forEach(function (p) { L.circleMarker(p, { radius: 3, weight: 2, color: '#d40000', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(layer); });
      all = Object.keys(spots).map(function (c) { return spots[c]; });
      /* «українські» мітки: за краєм карти їх не тягнемо в кути */
      all.forEach(function (s) { s.ua = s.live ? /^UK/.test(s.live.live.dep) && /^UK/.test(s.live.live.arr) : /^UK/.test(s.code); });
      mapEl.classList.toggle('ucfm-one', !!picked);
      all.forEach(function (s) {
        var big = picked && (s.live || (!picked.live && s.code === picked.now));
        if (big) {
          var chip = el('div', 'ucfm-chip ' + (picked.live ? 'ucfm-live' : picked.atBase ? 'ucfm-h' : 'ucfm-p')), to = picked.to || (picked.offer && picked.offer.dep === picked.now && picked.offer.arr), ang = 0;
          if (to && db[to]) {
            var p1 = map.project(picked.live ? db[picked.live.dep].slice(0, 2) : s.ll, 6), p2 = map.project(db[to].slice(0, 2), 6);
            ang = Math.atan2(p2.x - p1.x, p1.y - p2.y) * 180 / Math.PI;
          }
          chip.appendChild(plane(picked.type, SHAPES[shapeOf(picked.type)].size + 7, ang));
          L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: chip, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 5000 }).addTo(layer);
        }
        s.gap = big ? 19 : 6;
        if (!big) L.circleMarker(s.ll, { radius: 4, weight: 2, color: s.live ? '#d40000' : '#0645ad', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(layer);
        var tag = s.tag = el('div', 'ucfm-tag');
        if (s.live) {
          var head = el('span', 'ucfm-name');
          head.appendChild(el('span', 'ucfm-livew', '● LIVE '));
          head.appendChild(el('b', '', s.live.live.dep));
          head.appendChild(flagOf(s.live.live.dep));
          head.appendChild(document.createTextNode(' - '));
          head.appendChild(el('b', '', s.live.live.arr));
          head.appendChild(flagOf(s.live.live.arr));
          tag.appendChild(head);
        } else tag.appendChild(title(s.code));
        var order = ['ucfm-base', 'ucfm-h', 'ucfm-p', 'ucfm-multi', 'ucfm-e', 'ucfm-r'];
        s.rows.sort(function (x, y) { return order.indexOf(x.cls) - order.indexOf(y.cls); }).forEach(function (w) {
          var d = el('div', w.cls);
          if (w.icon) d.appendChild(el('span', 'ucfm-i', w.icon + ' '));
          else d.appendChild(plane(w.a.type));
          if (w.plain) d.appendChild(el('span', '', w.plain));
          if (w.offer) d.appendChild(badge(w.offer));
          if (!w.plain) {
            d.appendChild(el('span', 'ucfm-t', shortType(w.a.type) + ' '));
            d.appendChild(el('span', '', w.a.reg + w.text));
            var cargo = /\(cargo\)/i.test(w.a.type), kind = el('span', 'ucfm-kind', cargo ? '📦' : '👨‍💼');
            kind.title = cargo ? 'Карго' : 'Пасажирський';
            d.appendChild(kind);
            d.classList.add('ucfm-go');
            d.addEventListener('click', function () { if (picked !== w.a) pick(w.a); });
          }
          tag.appendChild(d);
        });
        if (s.live && s.live.live.pilot) {
          var who = el('div', 'ucfm-who', '👨‍✈️ ' + s.live.live.pilot);
          who.appendChild(onlineMark(s.live.live));
          tag.appendChild(who);
        }
        /* вибраний літак: під аеропортами його рейсу - погода */
        var trip = picked && (picked.live || picked.offer);
        if (trip && (s.code === trip.dep || s.code === trip.arr)) {
          var wx = el('div', 'ucfm-wx', 'погода…');
          tag.appendChild(wx);
          loadWeather(s.code, s.ll).then(function (lines) {
            if (!wx.isConnected) return;
            wx.textContent = '';
            lines.forEach(function (t) { wx.appendChild(el('div', '', t)); });
            layout();
          });
        }
        L.DomEvent.disableClickPropagation(tag);
        s.lead = el('div', 'ucfm-lead');
        L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: s.lead, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -10000 }).addTo(layer);
        L.marker(s.ll, { icon: L.divIcon({ className: 'ucfm-icon', html: tag, iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(layer);
      });
      drawCard();
      drawBar();
      map.invalidateSize({ animate: false, pan: false });
    }

    function drawBar() {
      bar.textContent = '';
      function btn(label, title, bases, offers, only) {
        var on = !picked && showBases === bases && showOffers === offers && onlyBases === !!only;
        var b = el('button', on ? 'ucfm-on' : '', label), n = bar.childNodes.length;
        b.type = 'button'; b.title = title; b.setAttribute('aria-pressed', on);
        b.onclick = function () {
          var back = !!picked;
          picked = null;
          showBases = bases; showOffers = offers; onlyBases = !!only;
          mark(); render();
          if (back) goHome(); else layout();
          bar.childNodes[n].focus();
        };
        bar.appendChild(b);
      }
      btn('Показати де зараз', 'Де зараз кожен літак', false, false);
      btn('Показати ще бази', 'Де зараз літаки і де вони базуються', true, false);
      btn('Показати тільки бази', 'Тільки де базується кожен літак', false, false, true);
      var lb = el('button', '', showLive ? 'Приховати LIVE' : 'Показати LIVE');
      lb.type = 'button'; lb.title = 'Рейси, які летять зараз';
      lb.onclick = function () {
        showLive = !showLive;
        if (picked && picked.live) pick(null); else { render(); layout(); }
        bar.childNodes[3].focus();
      };
      bar.appendChild(lb);
      if (!picked) {
        var info = el('div', 'ucfm-info');
        bar.appendChild(info);
        if (onlyBases) {
          info.appendChild(el('span', 'ucfm-base', '🏠 де базується кожен літак'));
          if (fleet.some(function (a) { return a.bases.length > 1; })) info.appendChild(el('span', 'ucfm-multi', PLANE + ' дві бази або більше'));
          return;
        }
        info.appendChild(el('span', 'ucfm-h', PLANE + ' на базі'));
        info.appendChild(el('span', 'ucfm-p', PLANE + ' не на базі'));
        if (showLive && fleet.some(function (a) { return a.live; })) info.appendChild(el('span', 'ucfm-livew', '● LIVE летить зараз'));
        if (showBases) info.appendChild(el('span', 'ucfm-e', '🏠 база, літак в іншому місці'));
        if (!showBases && !showOffers) info.appendChild(el('span', 'ucfm-e', 'Виберіть літак, щоб побачити базу і рейс'));
      }
    }

    /* картка вибраного борта поверх карти, справа зверху */
    function drawCard() {
      cardBox.textContent = '';
      cardBox.style.display = picked ? '' : 'none';
      if (!picked) return;
      var x = el('button', 'ucfm-un', '✕');
      x.type = 'button'; x.title = 'Зняти вибір'; x.setAttribute('aria-label', x.title);
      x.onclick = function () { pick(null); };
      cardBox.appendChild(x);
      var copy = cardCopy(picked.card), loc = copy.querySelector('.company-livery-status-location');
      if (loc && picked.now) (picked.live ? [picked.live.dep, picked.live.arr] : [picked.now]).forEach(function (code) {
        var walk = document.createTreeWalker(loc, NodeFilter.SHOW_TEXT), hit = null;
        while (walk.nextNode()) if (walk.currentNode.nodeValue.indexOf(code) >= 0) hit = walk.currentNode;
        if (!hit) return;
        var rest = hit.splitText(hit.nodeValue.lastIndexOf(code) + code.length);
        hit.parentNode.insertBefore(flagOf(code), rest);
      });
      if (picked.live) {
        var pay = copy.querySelector('.company-livery-status-offer');
        if (pay && !picked.live.paid) {
          pay.textContent = '';
          pay.classList.remove('company-livery-status-offer-muted');
          pay.appendChild(el('div', '', '👨\u200D✈️ Пілот: ' + (picked.live.pilot || 'уточнюється')));
          pay.appendChild(el('div', '', '💰 Гарантованої премії за цей рейс не отримає'));
        }
        copy.querySelectorAll('.company-livery-status a').forEach(function (n) { n.replaceWith(document.createTextNode(n.textContent)); });
      }
      if (picked.live && picked.live.online) {
        var box = copy.querySelector('.company-livery-status-offer');
        if (box) box.appendChild(el('div', '', '')).appendChild(onlineMark(picked.live));
      }
      copy.querySelectorAll('.ucaa-book').forEach(function (n) { n.remove(); });
      cardBox.appendChild(copy);
      if (picked.offer && !picked.live) bookBlock(picked);
    }

    function bookBlock(a) {
      var link = bookLink(a, 'ucfm-book', 'Забронювати рейс (Book flight)');
      var hint = el('div', 'ucfm-hint');
      /* номер рейсу і бортовий - жирним */
      (/^\d/.test(a.offer.no)
        ? ['1. У пошук рейсу вставте (натисніть Ctrl+V): ', a.offer.no, ' і клікніть на цей рейс.\n2. У полі Aircraft виберіть ', a.reg, ' і натисніть Book flight!']
        : ['У полі Aircraft вставте (натисніть Ctrl+V) і виберіть ', a.reg, ', далі Book flight!']
      ).forEach(function (part, i) { hint.appendChild(i % 2 ? el('b', '', part) : document.createTextNode(part)); });
      cardBox.appendChild(link);
      cardBox.appendChild(hint);
    }

    function fit(arr) {
      if (arr.length) {
        var bounds = L.latLngBounds(arr.map(function (s) { return s.ll; }));
        var go = function (top, right) {
          map.fitBounds(bounds, { paddingTopLeft: [70, top], paddingBottomRight: [right, 60], maxZoom: 7, animate: false });
        };
        go(80, 70);
        if (picked && !side && map.getSize().x > 560) {
          /* картка займає лише свій кут: відсуваємо карту, тільки якщо точка опинилась під нею */
          placeCard();
          var w = cardWidth() + 30, h = cardBox.offsetTop + cardBox.offsetHeight + 24, width = map.getSize().x;
          var hidden = arr.some(function (s) {
            var p = map.latLngToContainerPoint(s.ll);
            return p.x > width - w && p.y < h;
          });
          if (hidden) {
            /* або під карткою, або ліворуч від неї - де вийде крупніше */
            go(h, 70);
            var below = map.getZoom();
            go(80, cardWidth() + 80);
            if (below > map.getZoom()) go(h, 70);
          }
        }
      }
      layout();
    }
    function goHome() {
      var ua = all.filter(function (s) { return s.ua; });
      if (map.getSize().x < 560) return fit(ua.length ? ua : all);
      map.fitBounds(HOME_VIEW, { animate: false });
      layout();
    }
    function mark() {
      fleet.forEach(function (a) {
        rows[a.reg].classList.toggle('ucfm-sel', a === picked);
        rows[a.reg].setAttribute('aria-pressed', a === picked);
        if (a === picked) {
          /* прокрутити список, щоб вибраний борт було видно */
          var r = rows[a.reg].getBoundingClientRect(), b = list.getBoundingClientRect();
          if (r.top < b.top || r.bottom > b.bottom) list.scrollTop += r.top - b.top - (list.clientHeight - r.height) / 2;
        }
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
    /* LIVE-борти - на самому верху списку, решта у звичному порядку */
    fleet.filter(function (a) { return a.live; }).concat(fleet.filter(function (a) { return !a.live; })).forEach(function (a) {
      var row = rows[a.reg] = el('button', 'ucfm-row' + (a.atBase ? ' ucfm-ok' : ''));
      row.type = 'button';
      var l1 = el('span', 'ucfm-l1');
      l1.appendChild(el('b', '', a.reg)); l1.appendChild(el('i', '', a.type));
      var l2 = el('span', 'ucfm-l2'), l3 = el('span', 'ucfm-l3'), o = a.offer;
      /* текст із прапором після кожного коду ICAO */
      function codes(node, parts) {
        parts.forEach(function (s) {
          String(s).split(/\b([A-Z]{4})\b/).forEach(function (t, n) {
            if (t) node.appendChild(document.createTextNode(t));
            if (n % 2) node.appendChild(flagOf(t));
          });
        });
        return node;
      }
      if (a.live) {
        l2.appendChild(el('span', 'ucfm-livew', '● LIVE '));
        codes(l2, [a.live.dep + ' - ' + a.live.arr]);
      } else if (a.atBase) l2.appendChild(codes(el('span', 'ucfm-h'), ['на базі ' + a.now]));
      else {
        l2.appendChild(el('span', 'ucfm-e', 'база ' + (a.bases.join('/') || '—') + ', '));
        l2.appendChild(codes(el('span', 'ucfm-p'), [a.to ? 'летить ' + a.now + ' → ' + a.to : 'літак в ' + (a.now || '—')]));
      }
      if (a.live) {
        l3.appendChild(document.createTextNode('Пілот: ' + (a.live.pilot || 'уточнюється')));
        a.liveLine = l3;
      }
      else codes(l3, [!o ? a.offerText || 'Пропозиції рейсу немає'
        : o.dep !== a.now ? 'Пропозиція рейсу ' + o.dep + ' → ' + o.arr
          : a.bases.indexOf(o.arr) >= 0 ? 'Пропонується рейс на базу ' + o.arr : 'Пропозиція рейсу в ' + o.arr]);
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
    loadOnline(fleet).then(function (found) {
      if (!found || !mapEl.isConnected) return;
      fleet.forEach(function (a) { if (a.liveLine && a.live.online) a.liveLine.appendChild(onlineMark(a.live)); });
      render(); layout();
    });
    mark(); render();
    goHome();
    if (side) pick(side.plane);
    return map;
  }

  /* ---------- вікно борта (клік по фото на картці): праворуч - його карта і пропозиція ---------- */
  var sideMap = null, sideStyled = false;
  function dropSide() { if (sideMap) sideMap.remove(); sideMap = null; }
  /* стилі картки прив'язані до #companyView, а вікно поза ним - повторюємо їх для панелі */
  function sideStyles() {
    if (sideStyled) return;
    sideStyled = true;
    var rules = [];
    [].forEach.call(document.styleSheets, function (sheet) {
      try {
        [].forEach.call(sheet.cssRules, function (r) {
          if (r.selectorText && /#companyView[^,]*(company-livery|flight-number|airport-flag|company-flight|company-route-block)/.test(r.selectorText)) {
            rules.push(r.cssText.replace(/#companyView/g, '.ucfm-side-card'));
          }
        });
      } catch (e) { /* чужий стиль читати не можна */ }
    });
    var st = el('style');
    st.textContent = rules.join('\n');
    document.head.insertBefore(st, css);
  }
  function side(dialog, card) {
    dropSide();
    var body = dialog.querySelector('#liveryInfoBody');
    var reg = regOf((card.querySelector('.company-livery-title') || card).textContent);
    if (!body || !reg || window.matchMedia('(max-width:900px)').matches) return;
    /* розділ, де лежить борт: WET LEASE, SUB-LEASE або FUN-LEASE (у вкладках зверху - копії карток) */
    var section = Array.prototype.find.call(document.querySelectorAll('#companyView .wetlease-section, #companyView .sublease-section, #companyView .fictional-section'), function (s) {
      return Array.prototype.some.call(s.querySelectorAll(CAL), function (b) { return regOf(b.getAttribute('aria-label') || b.title) === reg; });
    });
    if (!section) return;
    var fleet = readFleet(section), plane = fleet.filter(function (a) { return a.reg === reg; })[0];
    if (!plane) return;
    sideStyles();
    var split = el('div', 'ucfm-split'), main = el('div', 'ucfm-split-main'), aside = el('div', 'ucfm-side');
    var mapEl = el('div', 'ucfm-map'), note = el('div', 'ucfm-note', 'Завантаження карти…'), host = el('div', 'ucfm-side-card');
    while (body.firstChild) main.appendChild(body.firstChild);
    if (plane.offer && !plane.live) aside.appendChild(el('div', 'ucfm-side-label', 'Запропонований рейс на сьогодні:'));
    mapEl.appendChild(note); aside.appendChild(host); aside.appendChild(mapEl);
    split.appendChild(main); split.appendChild(aside); body.appendChild(split);
    fitMission(main);
    if (!dialog.getAttribute('data-ucfm')) {
      dialog.setAttribute('data-ucfm', '1');
      dialog.addEventListener('close', dropSide);
    }
    Promise.all([loadLeaflet(), loadAirports()]).then(function (r) {
      if (!aside.isConnected) return;
      note.remove();
      dropSide();
      sideMap = draw(mapEl, el('div', 'ucfm-bar'), el('div'), fleet, r[1], null, { plane: plane, host: host });
    }).catch(function (e) {
      console.error('fleet-map', e);
      note.textContent = 'Не вдалося завантажити карту.';
    });
  }
  /* вікна всіх бортів однакові: під опис - стале місце, довший текст стає трохи дрібнішим */
  function fitMission(main) {
    var box = main.querySelector('.company-livery-mission'), copy = box && box.querySelector('.company-livery-mission-copy');
    if (!copy) return;
    /* блок без картинки ширший, тому шрифт може бути трохи більшим */
    for (var size = box.classList.contains('company-livery-mission-text') ? 15.5 : 13; size > 9; size -= .25) {
      copy.style.fontSize = size + 'px';
      if (copy.scrollHeight <= box.clientHeight - 16) break;
    }
  }
  window.UCAAFleetMap = { side: side };

  /* ---------- кнопка в заголовку ---------- */
  function addButton() {
    var ab = findSortButton();
    if (!ab || ab.parentElement.querySelector('.ucfm-open')) return;
    var b = el('button', ab.className.replace(/\S*(active|selected|current)\S*/gi, '') + ' ucfm-open');
    b.type = 'button';
    b.textContent = '🗺 Флот UCAA на карті';
    b.title = 'Карта флоту: де літаки зараз і де їхні бази';
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation();
      open(b);
    });
    ab.parentElement.insertBefore(b, ab);
  }

  var css = el('style');
  css.textContent =
    '.ucfm-back{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;color:#111}' +
    '.ucfm-back *{box-sizing:border-box}' +
    '.ucfm-box{width:min(1400px,100%);height:min(860px,100%);background:#fff;border:1px solid #222;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35)}' +
    '.ucfm-head{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#cbeef3;border-bottom:1px solid #222;padding:8px 10px}' +
    '.ucfm-head h2{margin:0;font-size:18px;line-height:1.25;color:#111;text-align:left}' +
    '.ucfm-x{flex:none;width:30px;height:28px;padding:0;border:1px solid #222;background:#fff;color:#111;font-weight:700;font-size:16px;cursor:pointer}' +
    '.ucfm-body{flex:1;min-height:0;display:flex;gap:8px;padding:10px}' +
    '.ucfm-col{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px}' +
    '.ucfm-bar{position:absolute;top:8px;left:52px;right:8px;z-index:900;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13px;line-height:1.35;pointer-events:none;cursor:auto;text-align:left}' +
    '.ucfm-bar>*{pointer-events:auto}' +
    '#companyView .ucfm-card img.ucfm-flag,.ucfm-card img.ucfm-flag{display:inline-block;width:14px!important;height:10px!important;min-height:0;margin:0 0 0 4px;object-fit:cover;border-radius:3px;border:0}.ucfm-l3 .ucfm-flag,.ucfm-l2 .ucfm-flag{margin-left:2px}.ucfm-kind{margin-left:3px;font-size:9px}.ucfm-row .ucfm-flag{vertical-align:0}.ucfm-tag .ucfm-flag{width:12px;height:8px;border-radius:2px}.ucfm-lead.ucfm-far{height:2px;background:#555}' +
    '.ucfm-bar button{box-shadow:0 1px 4px rgba(0,0,0,.25);flex:none;border:1px solid #222;background:#fff;color:#111;font:700 12px Arial,Helvetica,sans-serif;padding:6px 8px;cursor:pointer}' +
    '.ucfm-bar button:hover{background:#cbeef3}' +
    '.ucfm-bar button.ucfm-on{background:#ffe88a}' +
    '.ucfm-bar::after{content:"";flex-basis:100%;height:0;order:1;pointer-events:none}' +
    '.ucfm-info{order:2;display:flex;flex-wrap:wrap;gap:2px 14px;padding:3px 7px;border:1px solid #777;background:rgba(253,251,233,.95)}' +
    '.ucfm-r{color:#8a4b00;font-weight:700}.ucfm-r .ucfm-badge{position:relative;top:-2px}' +
    '.ucfm-card{position:absolute;top:8px;right:8px;z-index:1000;width:min(330px,70%);max-height:calc(100% - 30px);overflow:auto;cursor:auto;text-align:center;box-shadow:0 3px 14px rgba(0,0,0,.35);background:#fff}' +
    '.ucfm-card{overflow-x:hidden}.ucfm-card .company-livery-card{margin:0;min-width:0}.ucfm-card .company-livery-card *{white-space:normal;max-width:100%}' +
    '.ucfm-card .ucfm-un{position:absolute;right:2px;top:2px;z-index:3;width:24px;height:22px;padding:0;border:1px solid #222;background:#fff;color:#111;font-weight:700;cursor:pointer}' +
    '.ucfm-go{cursor:pointer}.ucfm-go:hover{text-decoration:underline}' +
    '.ucfm-map{position:relative;flex:1;min-height:0;border:1px solid #777;background:#f7f8f8;z-index:0}' +
    '.ucfm-note{padding:24px;text-align:center}' +
    '.ucfm-list{flex:none;width:360px;overflow:auto;border:1px solid #777;padding:4px}' +
    '.ucfm-row{display:flex;align-items:center;gap:7px;width:100%;margin:0 0 4px;padding:4px 6px 4px 4px;border:1px solid #c9c9b0;background:#fff;color:#111;text-align:left;font:12px/1.35 Arial,Helvetica,sans-serif;cursor:pointer}' +
    '.ucfm-row:hover,.ucfm-row:focus-visible{background:#fff6cf}' +
    '.ucfm-pic{flex:none;width:96px;height:40px;overflow:hidden;border-radius:3px;background:#dfe6e8}' +
    '.ucfm-pic img{display:block;width:100%;height:100%;max-width:none;margin:0;border:0;object-fit:cover}' +
    '.ucfm-txt{flex:1;min-width:0}' +
    '.ucfm-ok{background:#e9f5ea}.ucfm-sel,.ucfm-sel:hover{background:#ffe88a;outline:2px solid #222;outline-offset:-2px}' +
    '.ucfm-l1{display:flex;justify-content:space-between;gap:6px}.ucfm-l2,.ucfm-l3{display:block}.ucfm-l3{color:#444}' +
    '.ucfm-l1 i{color:#444;text-align:right}' +
    '.ucfm-p{color:#9b1b6e;font-weight:700}.ucfm-h{color:#17692c;font-weight:700}' +
    '.ucfm-icon{overflow:visible}' +
    '.ucfm-tag{position:absolute;white-space:nowrap;background:rgba(255,255,255,.72);border:1px solid #333;border-radius:3px;padding:1px 4px;font:11px/13px Arial,Helvetica,sans-serif;pointer-events:auto}' +
    '.ucfm-name{font-weight:700;color:#111}.ucfm-name b{color:#0645ad}.ucfm-i{font-weight:400}.ucfm-l1 b{white-space:nowrap}' +
    '.ucfm-e{color:#666}' +
    '.ucfm-svg{vertical-align:-4px;margin-right:3px}.ucfm-tag .ucfm-h,.ucfm-tag .ucfm-p{line-height:18px}' +
    '.ucfm-chip{position:absolute;left:-19px;top:-19px;width:38px;height:38px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#fff;border:2px solid #777;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.35)}.ucfm-chip svg{margin:0}' +
    '.ucfm-badge{display:inline-block;vertical-align:middle;margin-right:3px}.ucfm-tag .ucfm-badge{zoom:.8}.ucfm-flag{width:14px;height:10px;object-fit:cover;margin-left:4px;vertical-align:-1px;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.14)}' +
    '.ucfm-free,.ucfm-sch{display:inline-block;padding:1px 6px;border-radius:5px;border:2px solid #e08a1e;background:#8c8c8c;color:#fff;font:700 12px/15px Arial,Helvetica,sans-serif}.ucfm-sch{background:#4caf50;border-color:#4caf50}' +
    '.ucfm-tag .ucfm-r{line-height:17px}' +
    '.ucfm-lead{position:absolute;left:0;top:0;height:1px;background:#333;transform-origin:0 0}' +
    '.ucfm-small .ucfm-t{display:none}.ucfm-small .ucfm-tag{font-size:10px;line-height:12px;padding:0 3px}' +
    '.ucfm-one .ucfm-tag{font-size:14px;line-height:18px;padding:2px 6px}.ucfm-one .ucfm-tag .ucfm-h,.ucfm-one .ucfm-tag .ucfm-p,.ucfm-one .ucfm-tag .ucfm-r{line-height:22px}.ucfm-one .ucfm-tag .ucfm-flag{width:15px;height:11px}.ucfm-one .ucfm-tag .ucfm-badge{zoom:1}.ucfm-one .ucfm-tag .ucfm-kind{font-size:12px}.ucfm-one.ucfm-small .ucfm-tag{font-size:12px;line-height:15px;padding:1px 4px}' +
    '.ucfm-multi,.ucfm-tag .ucfm-multi{color:#8a8a8a;font-weight:700;line-height:18px}.ucfm-base{color:#111;font-weight:700}.ucfm-tag .ucfm-base{line-height:18px}.ucfm-livew,.ucfm-tag .ucfm-name .ucfm-livew{color:#d40000;font-weight:700}.ucfm-tag .ucfm-who{color:#111}.ucfm-tag .ucfm-live{color:#111;font-weight:400;line-height:18px}.ucfm-chip.ucfm-live{color:#d40000;border-color:#d40000}.ucfm-one .ucfm-tag .ucfm-live{line-height:22px}' +
    '.ucfm-wx{margin-top:3px;padding-top:3px;border-top:1px solid #bbb;width:148px;white-space:normal;color:#111;font:12px/15px Arial,Helvetica,sans-serif}.ucfm-small .ucfm-wx{width:120px;font-size:10px;line-height:12px}' +
    '#companyView .ucfm-card a.ucfm-book,.ucfm-card a.ucfm-book{display:block;margin:6px 6px 0;padding:7px;background:#3466c4;border:1px solid #3466c4;border-radius:5px;color:#fff;font:700 13px Arial,Helvetica,sans-serif;text-align:center;text-decoration:none}#companyView .ucfm-card a.ucfm-book:hover,.ucfm-card a.ucfm-book:hover{background:#2e7d32;border-color:#2e7d32;color:#fff}.ucfm-hint b{color:#111;font-weight:700;font-size:13px}.ucfm-hint{white-space:pre-line;margin:5px 6px 6px;color:#555;font:11px/14px Arial,Helvetica,sans-serif;text-align:center}' +
    /* рядок маршруту з кнопкою - в один ряд: трохи вужчий номер рейсу */
    '#companyView .company-livery-offer-route .company-livery-proposal-badge{padding-left:4px;padding-right:4px}' +
    '#companyView .ucaa-book,.ucaa-book{display:inline-block;margin:0 0 0 5px;padding:0 3px;background:transparent;border:1px solid #3466c4;border-radius:5px;color:#3466c4;font:700 10px/15.2px Arial,Helvetica,sans-serif;vertical-align:middle;position:relative;top:-1px;text-decoration:none;text-shadow:none}#companyView a.ucaa-book:hover{background:#3466c4;color:#fff}' +
    '.ucaa-bar{position:fixed;top:0;left:0;right:0;z-index:100010;box-sizing:border-box;padding:10px 56px;background:#fff3b0;color:#111;font:700 21px/38px Arial,Helvetica,sans-serif;text-align:center;cursor:pointer}.ucaa-chip{display:inline-block;margin:0 3px;padding:0 10px;border:1px solid #222;background:#fff;font-size:23px;line-height:32px}.ucaa-ok{margin-left:14px;padding:0 24px;border:1px solid #1b5e20;border-radius:4px;background:#2e7d32;color:#fff;font:700 20px/32px Arial,Helvetica,sans-serif;vertical-align:top;margin-top:2px;cursor:pointer}.ucaa-ok:hover{background:#1b5e20}.ucaa-bar .ucaa-x{position:absolute;right:12px;top:10px;width:32px;height:32px;padding:0;border:1px solid #222;background:#fff;color:#111;font-weight:700;font-size:16px;cursor:pointer}@media(max-width:700px){.ucaa-bar{font-size:14px;line-height:24px;padding:6px 44px 6px 8px}.ucaa-chip{font-size:15px;line-height:20px;padding:0 6px}.ucaa-ok{font-size:14px;line-height:22px;padding:0 14px;margin-left:8px}}' +
    '.ucaa-full{position:fixed;inset:0;z-index:100008;background:#fff3b0;cursor:pointer}.ucaa-side{position:fixed;bottom:0;z-index:100009;background:#fff3b0;cursor:pointer;display:flex;align-items:center;justify-content:center}.ucaa-side.ucaa-l{left:0}.ucaa-side.ucaa-r{right:0}.ucaa-arrow{display:flex;pointer-events:none}.ucaa-r .ucaa-arrow{transform:scaleX(-1)}.ucaa-arrow i{display:block;width:22px;height:22px;margin:0 -3px;border:solid #8a6d00;border-width:5px 5px 0 0;transform:rotate(45deg);opacity:.15;animation:ucaa-go 1.8s ease-in-out infinite}.ucaa-arrow i:nth-child(2){animation-delay:.3s}.ucaa-arrow i:nth-child(3){animation-delay:.6s}@keyframes ucaa-go{0%,100%{opacity:.15}35%{opacity:1}70%{opacity:.15}}@media(prefers-reduced-motion:reduce){.ucaa-arrow i{animation:none;opacity:.8}}' +
    /* на телефоні карта флоту не потрібна - кнопки нема */
    '@media' + PHONE + '{.ucfm-open{display:none!important}}' +
    '.ucaa-phone{position:fixed;inset:0;z-index:100010;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(0,0,0,.5)}.ucaa-phone-box{position:relative;box-sizing:border-box;width:100%;max-width:420px;max-height:100%;overflow:auto;padding:46px 16px 16px;background:#fff3b0;border-radius:8px;color:#111;font:700 16px/24px Arial,Helvetica,sans-serif;text-align:center}.ucaa-phone-box p{margin:0 0 14px}.ucaa-phone-box p b{display:inline-block;padding:0 6px;border:1px solid #222;background:#fff;white-space:nowrap}.ucaa-phone-box a.ucaa-go{display:block;margin:4px 0 0;padding:11px;font-size:17px;line-height:22px;text-align:center;text-decoration:none;color:#fff}.ucaa-phone-box .ucaa-x{position:absolute;right:8px;top:8px;width:32px;height:32px;padding:0;border:1px solid #222;background:#fff;color:#111;font-weight:700;font-size:16px}' +
    'dialog#liveryInfoDialog:has(.ucfm-split){width:min(960px,96vw);max-width:96vw}.ucfm-split{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:10px;height:min(620px,calc(100vh - 100px))}' +
    '.ucfm-split-main{min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px}.ucfm-split-main>*{margin:0!important}' +
    '.ucfm-split-main .company-livery-mission{flex:none;height:55%;box-sizing:border-box;overflow:hidden;align-items:stretch}.ucfm-split-main .company-livery-mission-copy{min-height:0;line-height:1.35}' +
    '.ucfm-split-main .company-livery-mission-copy *{font-size:inherit;line-height:inherit}.ucfm-split-main .company-livery-mission-title{font-size:1.22em}.ucfm-split-main .company-livery-mission-copy p{margin:.45em 0}.ucfm-split-main .company-livery-mission-copy ul{margin:0}.ucfm-split-main .company-livery-mission-copy li{margin:.2em 0}' +
    '.ucfm-split-main img.company-livery-mission-image{width:100%;height:100%;min-height:0;max-height:100%;object-fit:cover}' +
    '.ucfm-split-main img.company-livery-modal-image,.ucfm-split-main .company-livery-modal-images{flex:1;min-height:0;width:100%;max-height:none;object-fit:contain}' +
    '.ucfm-split-main .company-livery-downloads{flex:none;min-height:42px;font-size:12.5px;line-height:19px}.ucfm-split-main .company-livery-downloads br{display:none}.ucfm-split-main .company-livery-downloads a{margin-right:6px}.ucfm-split-main .company-livery-downloads em{display:block}' +
    '.ucfm-side{min-width:0;min-height:0;display:flex;flex-direction:column;font-family:Arial,Helvetica,sans-serif;color:#111}.ucfm-side *{box-sizing:border-box}.ucfm-side .ucfm-map{flex:1;min-height:0}.ucfm-side-card{flex:none}.ucfm-side-label{flex:none;margin-bottom:6px;font:700 14px/18px Arial,Helvetica,sans-serif;text-align:center}.ucfm-side .ucfm-bar,.ucfm-side .ucfm-ctl,.ucfm-side .ucfm-un{display:none}' +
    '.ucfm-side .ucfm-card{position:static;width:auto;max-height:none;margin-bottom:8px;box-shadow:none;border:1px solid #bbb;padding:4px 0}.ucfm-side-card .company-livery-title,.ucfm-side-card .company-livery-image-wrap{display:none}.ucfm-side-card .company-livery-card{border:0;background:transparent;box-shadow:none}' +
    '.leaflet-bar a.ucfm-ctl{font-size:17px;color:#111;text-decoration:none}' +
    '@media(max-width:700px){.ucfm-card{width:min(230px,80%);font-size:10px}.ucfm-back{padding:4px}.ucfm-head h2{font-size:14px}.ucfm-body{flex-direction:column;padding:5px}.ucfm-list{width:100%;height:34%}.ucfm-bar{font-size:11px;gap:4px;left:50px}.ucfm-info{gap:0 8px}.ucfm-bar button{padding:4px 6px;font-size:11px}}';
  document.head.appendChild(css);

  var timer;
  new MutationObserver(function (changes) {
    /* статус на картці щойно намалювали - кнопку ставимо одразу, ще до показу на екрані */
    if (changes.some(function (c) {
      return [].some.call(c.addedNodes, function (n) { return n.classList && n.classList.contains('company-livery-status'); });
    })) cardButtons();
    if (!timer) timer = setTimeout(function () { timer = 0; addButton(); cardButtons(); }, 200);
  }).observe(document.body, { childList: true, subtree: true });
  addButton();
  cardButtons();
})();
