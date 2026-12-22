/* kpg-global-v1 */
const DB_FILES = {
  archive: 'flights-archive.json',
  current: 'flights-current.json'
};

const PAY_RULE = {
  ...window.UCAAPilotPay.RULE
};

const app = {
  archive: null,
  current: null,
  companyData: null,
  companyLiveryData: null,
  companyLiveryMatching: null,
  companyTopPool: null,
  companyCharterDemand: {},
  routeMissions: {},
  guaranteedBonuses: {},
  piesLedger: null,
  airportCoordinates: {},
  adCoordinates: {},
  newskyAirportCoordinates: {},
  flights: [],
  referenceNow: null,
  period: 'today',
  pilotsPeriod: 'monthToDate',
  customDate: null,
  customEndDate: null,
  dashboardPilotId: null,
  dashboardAircraftId: null,
  dashboardFlightSort: {field: 'date', direction: 'desc'},
  liveDashboardVisible: false,
  liveNewSkyFlights: [],
  liveNewSkyFlightDetails: {},
  liveNewSkyLoaded: false,
  liveNewSkyLoading: false,
  liveNewSkyError: '',
  metric: 'hours'
};
let pilotInsuranceCoverage = new Map();
let pilotCardsMonthlyCache = null;
let mobileModeManualOverride = false;

function setMobileCabinetMode(enabled, manual = false) {
  if (manual) mobileModeManualOverride = true;
  document.body.classList.toggle('mobile-cabinet', Boolean(enabled));
  if (enabled) {
    const picker = document.querySelector('#pilotPickerList');
    const profileTab = document.querySelector('#profileTabLink');
    if (picker) picker.hidden = true;
    if (profileTab) profileTab.setAttribute('aria-expanded', 'false');
  }
  const button = document.querySelector('#versionModeButton');
  if (button) {
    button.textContent = enabled ? '\u{1F5A5}\uFE0F' : '\u{1F4F1}';
    button.setAttribute('aria-label', enabled ? '\u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0432\u0435\u0440\u0441\u0456\u044F' : '\u041C\u043E\u0431\u0456\u043B\u044C\u043D\u0430 \u0432\u0435\u0440\u0441\u0456\u044F');
  }
}

function bindMobileModeTrigger(root = document) {
  const bind = (selector, enabled) => {
    const trigger = root.querySelector(selector);
    if (!trigger || trigger.dataset.mobileBound) return;
    trigger.dataset.mobileBound = '1';
    const activate = event => {
      event.preventDefault();
      setMobileCabinetMode(enabled, true);
    };
    trigger.addEventListener('click', activate);
    trigger.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') activate(event);
    });
  };
  bind('#mobileModeTrigger', true);
  bind('#desktopModeTrigger', false);
}

function bindVersionModeButton() {
  const button = document.querySelector('#versionModeButton');
  if (!button || button.dataset.versionBound) return;
  button.dataset.versionBound = '1';
  button.addEventListener('click', event => {
    event.preventDefault();
    setMobileCabinetMode(!document.body.classList.contains('mobile-cabinet'), true);
  });
}

function bindManualRefreshButton() {
  const button = document.querySelector('#manualRefreshButton');
  if (!button || button.dataset.refreshBound) return;
  button.dataset.refreshBound = '1';
  button.addEventListener('click', event => {
    event.preventDefault();
    button.disabled = true;
    button.textContent = '\u23f3';
    const url = new URL(window.location.href);
    url.searchParams.set('ucaaRefresh', String(Date.now()));
    window.location.href = url.toString();
  });
}

function autoMobileCabinetMode() {
  if (mobileModeManualOverride) return;
  const shouldUseMobile = window.matchMedia?.('(max-width: 940px)').matches || window.innerWidth <= 940;
  setMobileCabinetMode(shouldUseMobile);
}

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tip = lines => esc(Array.isArray(lines) ? lines.join('\n') : lines);
const pilotAvatarUrl = value => {
  const hash = String(value || 'default').trim();
  return `https://newsky.app/api/pilot/avatar/${encodeURIComponent(hash && hash !== 'null' ? hash : 'default')}`;
};
const profileHashPilotId = () => {
  const match = String(location.hash || '').match(/^#profile\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};
const pilotProfileUrl = id => `pilot-cabinet.html#profile/${encodeURIComponent(id)}`;
const dashboardPilotCellHtml = pilot => `<td class="dashboard-pilot-cell" data-pilot-id="${esc(pilot.id)}" role="button" tabindex="0"><span class="dashboard-pilot-card"><img class="dashboard-pilot-avatar" data-kpg-avatar="${esc(pilot.id)}" src="${esc(pilotAvatarUrl(pilot.avatar))}" alt="${esc(pilot.name)}" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';this.src='https://newsky.app/api/pilot/avatar/default'}"><span class="dashboard-pilot-name">${pilotNameWithStreak(pilot)}</span></span></td>`;
const liveNewSkyAuthToken = 'UKR_uSTNynarbU8B8A61nvDLqmSl7Ji8xK';
const bindDashboardPilotCells = () => {
  $$('.dashboard-pilot-cell').forEach(cell => {
    cell.onclick = () => showPilotProfile(cell.dataset.pilotId);
    cell.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showPilotProfile(cell.dataset.pilotId);
      }
    };
  });
};

function knownPilotForLiveFlight(flight) {
  const pilot = flight?.pilot || {};
  const apiId = String(pilot._id || pilot.id || pilot.pilot_id || '').trim();
  const name = String(pilot.fullname || pilot.name || 'Unknown Pilot').trim();
  const known = app.flights.find(item => apiId && item.pilot?.id === apiId)
    || app.flights.find(item => item.pilot?.name && name && item.pilot.name.toLowerCase() === name.toLowerCase());
  return known?.pilot || {
    id: apiId || `live-${name}`,
    name,
    avatar: pilot.avatar || null
  };
}

function liveAirportObject(value) {
  return {
    icao: String(value?.icao || ''),
    name: String(value?.name || ''),
    city: String(value?.city || '')
  };
}

function liveFlightOperation(flight) {
  if (flight?.charter) return {key:'charter', label:'Charter'};
  if (flight?.schedule) return {key:'schedule', label:'Schedule'};
  return {key:'free', label:'Free'};
}

function liveFlightPayload(flight) {
  const type = String(flight?.type || '').toLowerCase();
  if (type === 'cargo') {
    const cargo = Number(flight?.cargoWeight || flight?.cargo || flight?.payload?.cargo || flight?.result?.totals?.payload?.cargo || 0);
    if (cargo > 1000) return `${(cargo / 1000).toLocaleString('uk-UA', {maximumFractionDigits:1})} т`;
    return cargo ? `${cargo} т` : '—';
  }
  const pax = Number(flight?.pax || flight?.passengers || flight?.payload?.pax || flight?.result?.totals?.payload?.pax || 0);
  return pax ? String(pax) : '—';
}

function liveFlightPayloadIcon(flight) {
  return String(flight?.type || '').toLowerCase() === 'cargo'
    ? {icon:'📦', label:'Cargo'}
    : {icon:'👨‍💼', label:'Pax'};
}

function liveAircraftIdCandidates(flight) {
  const candidates = [];
  const add = value => {
    const text = String(value || '').trim();
    if (text && !candidates.includes(text)) candidates.push(text);
  };
  const scan = (value, depth = 0) => {
    if (!value || typeof value !== 'object' || depth > 4) return;
    ['id', '_id', 'aircraftId', 'aircraftID'].forEach(key => add(value[key]));
    Object.entries(value).forEach(([key, child]) => {
      if (!child || typeof child !== 'object') return;
      if (/aircraft|livery|fleet/i.test(key)) scan(child, depth + 1);
    });
  };
  add(flight?.aircraftId);
  add(flight?.aircraftID);
  scan(flight?.aircraft);
  return candidates;
}

function mergeLiveFlightDetail(flight, detail) {
  const source = detail?.flight || detail || {};
  if (!source || typeof source !== 'object') return flight;
  const merged = {...flight};
  const sourceAircraft = source.aircraft;
  if (sourceAircraft && typeof sourceAircraft === 'object') {
    merged.aircraft = {
      ...(flight?.aircraft && typeof flight.aircraft === 'object' ? flight.aircraft : {}),
      ...sourceAircraft,
      airframe: {
        ...(flight?.aircraft?.airframe || {}),
        ...(sourceAircraft.airframe || {})
      }
    };
    merged.aircraftId = sourceAircraft._id || sourceAircraft.id || source.aircraftId || flight?.aircraftId || '';
  }
  return merged;
}

async function loadLiveFlightDetail(flight) {
  const id = String(flight?._id || flight?.id || '').trim();
  if (!id) return flight;
  if (app.liveNewSkyFlightDetails[id]) return mergeLiveFlightDetail(flight, app.liveNewSkyFlightDetails[id]);
  try {
    const response = await fetch(`https://newsky.app/api/airline-api/flight/${encodeURIComponent(id)}`, {
      cache: 'no-store',
      headers: {Authorization: `Bearer ${liveNewSkyAuthToken}`}
    });
    if (!response.ok) return flight;
    const detail = await response.json();
    app.liveNewSkyFlightDetails[id] = detail;
    return mergeLiveFlightDetail(flight, detail);
  } catch (error) {
    console.warn('LIVE flight detail fetch failed', id, error);
    return flight;
  }
}

function liveDetailSleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function loadLiveFlightDetailsLimited(flights) {
  const result = [];
  const batchSize = 5;
  for (let index = 0; index < flights.length; index += batchSize) {
    const batch = flights.slice(index, index + batchSize);
    result.push(...await Promise.all(batch.map(loadLiveFlightDetail)));
    if (index + batchSize < flights.length) await liveDetailSleep(10500);
  }
  return result;
}

function isLocalDevHost() {
  return ['127.0.0.1', 'localhost'].includes(location.hostname);
}

async function loadDevLiveFlights() {
  if (!isLocalDevHost()) return [];
  try {
    const response = await fetch(`COMPANY/dev-live-flights.json?v=${Date.now()}`, {cache:'no-store'});
    if (!response.ok) return [];
    const data = await response.json();
    return (Array.isArray(data) ? data : (data.results || data.flights || []))
      .filter(flight => flight?.depTimeAct);
  } catch (error) {
    return [];
  }
}

function liveAircraftInfo(flight) {
  const airframe = flight?.aircraft?.airframe || flight?.aircraft || {};
  const id = companyLiveryLiveFlightAircraftId(flight);
  const icao = String(airframe.icao || airframe.ident || flight?.aircraft?.icao || '');
  return {
    id,
    name: String(airframe.name || flight?.aircraft?.name || airframe.icao || 'Unknown aircraft'),
    icao,
    note: aircraftTableNote({aircraft: {id, icao}})
  };
}

function liveFlightDepartureDate(flight) {
  return new Date(flight?.depTimeAct || flight?.takeoffTimeAct || flight?.depTime || flight?.open || Date.now());
}

function liveFlightDateLabel(flight) {
  const date = liveFlightDepartureDate(flight);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('uk-UA', {timeZone:'UTC'})
    : 'LIVE';
}

function liveFlightTimeLabel(flight) {
  const date = liveFlightDepartureDate(flight);
  return Number.isFinite(date.getTime())
    ? date.toLocaleTimeString('uk-UA', {timeZone:'UTC', hour:'2-digit', minute:'2-digit'})
    : '--:--';
}

function liveFlightDurationLabel(flight) {
  const minutes = Number(flight?.durationAct || flight?.duration || 0);
  return minutes > 0 ? formatMinutes(minutes) : 'у повітрі';
}

function renderLiveDashboardRows() {
  if (!app.liveDashboardVisible) return '';
  if (app.liveNewSkyLoading) return '<tr class="dashboard-live-row"><td colspan="8" class="loading">Завантаження LIVE-рейсів NewSky…</td></tr>';
  if (app.liveNewSkyError) return `<tr class="dashboard-live-row"><td colspan="8" class="loading negative">${esc(app.liveNewSkyError)}</td></tr>`;
  const flights = app.liveNewSkyFlights.filter(flight => flight?.depTimeAct);
  if (!flights.length) return '<tr class="dashboard-live-row"><td colspan="8" class="loading">Зараз немає LIVE-рейсів NewSky у повітрі</td></tr>';
  return flights.map(flight => {
    const pilot = knownPilotForLiveFlight(flight);
    const operation = liveFlightOperation(flight);
    const aircraft = liveAircraftInfo(flight);
    const dep = liveAirportObject(flight.dep);
    const arr = liveAirportObject(flight.arr);
    const payload = liveFlightPayloadIcon(flight);
    const id = String(flight._id || flight.id || '');
    const flightNumber = String(flight.flightNumber || '—');
    const flightLink = id ? `https://newsky.app/flight/${encodeURIComponent(id)}` : 'https://newsky.app/';
    return `<tr class="dashboard-live-row" data-kpg-flight-pilot="${esc(flight.pilot?._id || flight.pilot?.id || flight.pilot?.pilot_id || '')}">
      <td>${liveFlightDateLabel(flight)}<span class="date-flight-meta"><span class="date-flight-time">${liveFlightTimeLabel(flight)}</span><a class="flight-number-link flight-number-${operation.key}" href="${flightLink}" target="_blank" rel="noopener" title="LIVE ${operation.label}">${esc(flightNumber)}</a></span></td>
      ${dashboardPilotCellHtml(pilot)}
      <td class="route"><span class="route-airports">${airportWithFlag(dep)} → ${airportWithFlag(arr)}</span><span class="route-duration">${liveFlightDurationLabel(flight)}</span></td>
      <td>${esc(aircraft.name)}<span class="flight-note" title="${esc(aircraft.icao || aircraft.note)}">${esc(aircraft.note || aircraft.icao)}</span></td>
      <td><span class="payload-value" title="${payload.label}">${esc(liveFlightPayload(flight))}<span class="load-kind-icon" aria-hidden="true">${payload.icon}</span></span></td>
      <td class="num rating-cell"><span class="dashboard-live-badge">LIVE</span><span class="landing-line">ще в польоті</span></td>
      <td class="finance-click-cell live-finance-dash">—</td>
      <td class="finance-click-cell live-finance-dash">${liveFlightRewardIconsHtml(flight)}</td>
    </tr>`;
  }).join('');
}

async function loadDashboardLiveNewSkyFlights(force = false) {
  if (app.liveNewSkyLoading) return;
  if (app.liveNewSkyLoaded && !force) return;
  app.liveNewSkyLoading = true;
  app.liveNewSkyError = '';
  if (app.liveDashboardVisible) render();
  try {
    let results = [];
    let realLiveError = null;
    try {
      const response = await fetch('https://newsky.app/api/airline-api/flights/ongoing', {
        cache: 'no-store',
        headers: {Authorization: `Bearer ${liveNewSkyAuthToken}`}
      });
      if (!response.ok) throw new Error(`NewSky ${response.status}`);
      const data = await response.json();
      results = Array.isArray(data?.results) ? data.results : [];
    } catch (error) {
      realLiveError = error;
    }
    const devResults = await loadDevLiveFlights();
    if (realLiveError && !devResults.length) throw realLiveError;
    const filtered = results
      .filter(flight => String(flight?.airline?.icao || 'UKL').trim().toUpperCase() === 'UKL')
      .filter(flight => flight?.depTimeAct)
      .sort((a,b) => liveFlightDepartureDate(b) - liveFlightDepartureDate(a));
    const detailed = await loadLiveFlightDetailsLimited(filtered);
    const byId = new Map();
    [...detailed, ...devResults].forEach(flight => {
      const id = String(flight?._id || flight?.id || '').trim();
      if (id) byId.set(id, flight);
    });
    app.liveNewSkyFlights = [...byId.values()].sort((a,b) => liveFlightDepartureDate(b) - liveFlightDepartureDate(a));
    app.liveNewSkyLoaded = true;
  } catch (error) {
    console.warn('Не вдалося завантажити LIVE NewSky', error);
    app.liveNewSkyError = 'Не вдалося завантажити LIVE-рейси NewSky';
  } finally {
    app.liveNewSkyLoading = false;
    render();
    updateCompanyLiveryStatus();
  }
}

function dashboardLiveFlightCount() {
  return app.liveNewSkyFlights.filter(flight => flight?.depTimeAct).length;
}

function syncDashboardLiveToggle() {
  const button = $('#dashboardLiveToggle');
  if (!button) return;
  const count = dashboardLiveFlightCount();
  const shouldShow = app.liveNewSkyLoaded && !app.liveNewSkyError && count > 0;
  button.hidden = !shouldShow;
  if (!shouldShow) {
    app.liveDashboardVisible = false;
    button.classList.remove('active');
    button.setAttribute('aria-pressed', 'false');
    return;
  }
  button.textContent = app.liveDashboardVisible ? `Сховати LIVE: ${count}` : `Показати LIVE: ${count}`;
  if (innerWidth <= 940) button.textContent = `LIVE: ${count}`;
  button.classList.toggle('active', app.liveDashboardVisible);
  button.setAttribute('aria-pressed', String(app.liveDashboardVisible));
}

const ICAO_COUNTRY = {
  UK:{cc:'ua',name:'Україна'}, UR:{cc:'ua',name:'Україна'},
  EP:{cc:'pl',name:'Польща'}, ED:{cc:'de',name:'Німеччина'}, EF:{cc:'fi',name:'Фінляндія'},
  EG:{cc:'gb',name:'Велика Британія'}, EH:{cc:'nl',name:'Нідерланди'}, EB:{cc:'be',name:'Бельгія'},
  ES:{cc:'se',name:'Швеція'}, EY:{cc:'lt',name:'Литва'}, LH:{cc:'hu',name:'Угорщина'},
  LOW:{cc:'at',name:'Австрія'}, LO:{cc:'at',name:'Австрія'}, LK:{cc:'cz',name:'Чехія'},
  LZ:{cc:'sk',name:'Словаччина'}, LR:{cc:'ro',name:'Румунія'}, LB:{cc:'bg',name:'Болгарія'},
  LG:{cc:'gr',name:'Греція'}, LQ:{cc:'ba',name:'Боснія і Герцеговина'}, LD:{cc:'hr',name:'Хорватія'},
  // Montenegro — має спільний префікс LY із Сербією
LYPG: {cc:"me", name:"Чорногорія"}, // Podgorica
LYTV: {cc:"me", name:"Чорногорія"}, // Tivat
LYBR: {cc:"me", name:"Чорногорія"}, // Berane
  LY:{cc:'rs',name:'Сербія'}, LW:{cc:'mk',name:'Північна Македонія'}, LI:{cc:'it',name:'Італія'},
  LF:{cc:'fr',name:'Франція'}, LS:{cc:'ch',name:'Швейцарія'}, LE:{cc:'es',name:'Іспанія'},
  LP:{cc:'pt',name:'Португалія'}, LA:{cc:'al',name:'Албанія'}, LU:{cc:'md',name:'Молдова'},
  LT:{cc:'tr',name:'Туреччина'}, UG:{cc:'ge',name:'Грузія'}, UD:{cc:'am',name:'Вірменія'},
  UB:{cc:'az',name:'Азербайджан'}, LL:{cc:'il',name:'Ізраїль'}, HE:{cc:'eg',name:'Єгипет'},
  OE:{cc:'sa',name:'Саудівська Аравія'}, OJ:{cc:'jo',name:'Йорданія'}, OL:{cc:'lb',name:'Ліван'},
  OM:{cc:'ae',name:'ОАЕ'}, OI:{cc:'ir',name:'Іран'}, OR:{cc:'iq',name:'Ірак'},
  DT:{cc:'tn',name:'Туніс'}, GM:{cc:'ma',name:'Марокко'}, UT:{cc:'uz',name:'Узбекистан'},
  UA:{cc:'kz',name:'Казахстан'}, VI:{cc:'in',name:'Індія'}, VT:{cc:'th',name:'Таїланд'},
  VH:{cc:'hk',name:'Гонконг'}, ZB:{cc:'cn',name:'Китай'}, KJ:{cc:'us',name:'США'},
  CY:{cc:'ca',name:'Канада'}, MD:{cc:'do',name:'Домініканська Республіка'}, MM:{cc:'mx',name:'Мексика'},
  BG:{cc:'gl',name:'Гренландія'}, BI:{cc:'is',name:'Ісландія'}, DA:{cc:'dz',name:'Алжир'},
  EE:{cc:'ee',name:'Естонія'}, EI:{cc:'ie',name:'Ірландія'}, EK:{cc:'dk',name:'Данія'},
  EL:{cc:'lu',name:'Люксембург'}, EN:{cc:'no',name:'Норвегія'}, EV:{cc:'lv',name:'Латвія'},
  FA:{cc:'za',name:'Південна Африка'}, FK:{cc:'cm',name:'Камерун'}, GC:{cc:'es',name:'Іспанія'},
  HA:{cc:'et',name:'Ефіопія'}, HJ:{cc:'ss',name:'Південний Судан'}, K:{cc:'us',name:'США'},
  LC:{cc:'cy',name:'Кіпр'}, LJ:{cc:'si',name:'Словенія'}, LM:{cc:'mt',name:'Мальта'},
  LX:{cc:'gi',name:'Гібралтар'}, MH:{cc:'hn',name:'Гондурас'}, MK:{cc:'jm',name:'Ямайка'},
  MR:{cc:'cr',name:'Коста-Рика'}, MY:{cc:'bs',name:'Багамські Острови'}, OO:{cc:'om',name:'Оман'},
  OP:{cc:'pk',name:'Пакистан'}, OS:{cc:'sy',name:'Сирія'}, OT:{cc:'qa',name:'Катар'},
  PA:{cc:'us',name:'США'}, PH:{cc:'us',name:'США'}, RC:{cc:'tw',name:'Тайвань'},
  RJ:{cc:'jp',name:'Японія'}, SA:{cc:'ar',name:'Аргентина'}, SB:{cc:'br',name:'Бразилія'},
  SK:{cc:'co',name:'Колумбія'}, SL:{cc:'bo',name:'Болівія'}, SO:{cc:'gf',name:'Французька Гвіана'},
  SV:{cc:'ve',name:'Венесуела'}, SY:{cc:'gy',name:'Гаяна'}, TJ:{cc:'pr',name:'Пуерто-Рико'},
  TN:{cc:'sx',name:'Сінт-Мартен'}, UC:{cc:'kg',name:'Киргизстан'}, UM:{cc:'by',name:'Білорусь'},
  UU:{cc:'ru',name:'Підари'}, VA:{cc:'in',name:'Індія'}, VE:{cc:'in',name:'Індія'},
  VN:{cc:'np',name:'Непал'}, VO:{cc:'in',name:'Індія'}, VQ:{cc:'bt',name:'Бутан'},
  VR:{cc:'mv',name:'Мальдіви'}, WS:{cc:'sg',name:'Сінгапур'}, Y:{cc:'au',name:'Австралія'},
  ZG:{cc:'cn',name:'Китай'}, ZM:{cc:'mn',name:'Монголія'}, ZS:{cc:'cn',name:'Китай'},
  SE: {cc:"ec", name:"Еквадор"}, 
	NZ: {cc:"nz", name:"Нова Зеландія"},
VC: {cc:"lk", name:"Шрі-Ланка"},
SU: {cc:"uy", name:"Уругвай"},
WN00: {cc:"us", name:"США"},
  SP: {cc:"pe", name:"Перу"}

  
};

Object.assign(ICAO_COUNTRY, {
  AG:{cc:'sb',name:'Соломонові Острови'}, AN:{cc:'nr',name:'Науру'}, AY:{cc:'pg',name:'Папуа Нова Гвінея'},
  BG:{cc:'gl',name:'Гренландія'}, BI:{cc:'is',name:'Ісландія'}, BK:{cc:'xk',name:'Косово'}, C:{cc:'ca',name:'Канада'},
  DA:{cc:'dz',name:'Алжир'}, DB:{cc:'bj',name:'Бенін'}, DF:{cc:'bf',name:'Буркіна-Фасо'}, DG:{cc:'gh',name:'Гана'}, DI:{cc:'ci',name:'Кот-дʼІвуар'}, DN:{cc:'ng',name:'Нігерія'}, DR:{cc:'ne',name:'Нігер'}, DT:{cc:'tn',name:'Туніс'}, DX:{cc:'tg',name:'Того'},
  EB:{cc:'be',name:'Бельгія'}, ED:{cc:'de',name:'Німеччина'}, EE:{cc:'ee',name:'Естонія'}, EF:{cc:'fi',name:'Фінляндія'}, EG:{cc:'gb',name:'Велика Британія'}, EH:{cc:'nl',name:'Нідерланди'}, EI:{cc:'ie',name:'Ірландія'}, EK:{cc:'dk',name:'Данія'}, EL:{cc:'lu',name:'Люксембург'}, EN:{cc:'no',name:'Норвегія'}, EP:{cc:'pl',name:'Польща'}, ES:{cc:'se',name:'Швеція'}, ET:{cc:'de',name:'Німеччина'}, EV:{cc:'lv',name:'Латвія'}, EY:{cc:'lt',name:'Литва'},
  FA:{cc:'za',name:'Південна Африка'}, FB:{cc:'bw',name:'Ботсвана'}, FC:{cc:'cg',name:'Конго'}, FD:{cc:'sz',name:'Есватіні'}, FE:{cc:'cf',name:'ЦАР'}, FG:{cc:'gq',name:'Екваторіальна Гвінея'}, FH:{cc:'sh',name:'Острів Святої Єлени'}, FI:{cc:'mu',name:'Маврикій'}, FJ:{cc:'io',name:'Британська Територія в Індійському Океані'}, FK:{cc:'cm',name:'Камерун'}, FL:{cc:'zm',name:'Замбія'}, FM:{cc:'mg',name:'Мадагаскар'}, FN:{cc:'ao',name:'Ангола'}, FO:{cc:'ga',name:'Габон'}, FP:{cc:'st',name:'Сан-Томе і Принсіпі'}, FQ:{cc:'mz',name:'Мозамбік'}, FS:{cc:'sc',name:'Сейшельські Острови'}, FT:{cc:'td',name:'Чад'}, FV:{cc:'zw',name:'Зімбабве'}, FW:{cc:'mw',name:'Малаві'}, FX:{cc:'ls',name:'Лесото'}, FY:{cc:'na',name:'Намібія'}, FZ:{cc:'cd',name:'ДР Конго'},
  GA:{cc:'ml',name:'Малі'}, GB:{cc:'gm',name:'Гамбія'}, GC:{cc:'es',name:'Іспанія'}, GE:{cc:'es',name:'Іспанія'}, GF:{cc:'sl',name:'Сьєрра-Леоне'}, GG:{cc:'gw',name:'Гвінея-Бісау'}, GL:{cc:'lr',name:'Ліберія'}, GM:{cc:'ma',name:'Марокко'}, GO:{cc:'sn',name:'Сенегал'}, GQ:{cc:'mr',name:'Мавританія'}, GS:{cc:'eh',name:'Західна Сахара'}, GU:{cc:'gn',name:'Гвінея'}, GV:{cc:'cv',name:'Кабо-Верде'},
  HA:{cc:'et',name:'Ефіопія'}, HB:{cc:'bi',name:'Бурунді'}, HC:{cc:'so',name:'Сомалі'}, HD:{cc:'dj',name:'Джибуті'}, HE:{cc:'eg',name:'Єгипет'}, HH:{cc:'er',name:'Еритрея'}, HK:{cc:'ke',name:'Кенія'}, HL:{cc:'ly',name:'Лівія'}, HR:{cc:'rw',name:'Руанда'}, HS:{cc:'sd',name:'Судан'}, HT:{cc:'tz',name:'Танзанія'}, HU:{cc:'ug',name:'Уганда'},
  K:{cc:'us',name:'США'},
  LA:{cc:'al',name:'Албанія'}, LB:{cc:'bg',name:'Болгарія'}, LC:{cc:'cy',name:'Кіпр'}, LD:{cc:'hr',name:'Хорватія'}, LE:{cc:'es',name:'Іспанія'}, LF:{cc:'fr',name:'Франція'}, LG:{cc:'gr',name:'Греція'}, LH:{cc:'hu',name:'Угорщина'}, LI:{cc:'it',name:'Італія'}, LJ:{cc:'si',name:'Словенія'}, LK:{cc:'cz',name:'Чехія'}, LL:{cc:'il',name:'Ізраїль'}, LM:{cc:'mt',name:'Мальта'}, LO:{cc:'at',name:'Австрія'}, LOW:{cc:'at',name:'Австрія'}, LP:{cc:'pt',name:'Португалія'}, LQ:{cc:'ba',name:'Боснія і Герцеговина'}, LR:{cc:'ro',name:'Румунія'}, LS:{cc:'ch',name:'Швейцарія'}, LT:{cc:'tr',name:'Туреччина'}, LU:{cc:'md',name:'Молдова'}, LW:{cc:'mk',name:'Північна Македонія'}, LX:{cc:'gi',name:'Гібралтар'}, LYPG:{cc:'me',name:'Чорногорія'}, LYTV:{cc:'me',name:'Чорногорія'}, LYBR:{cc:'me',name:'Чорногорія'}, LY:{cc:'rs',name:'Сербія'}, LZ:{cc:'sk',name:'Словаччина'},
  MB:{cc:'tc',name:'Теркс і Кайкос'}, MD:{cc:'do',name:'Домініканська Республіка'}, MG:{cc:'gt',name:'Гватемала'}, MH:{cc:'hn',name:'Гондурас'}, MK:{cc:'jm',name:'Ямайка'}, MM:{cc:'mx',name:'Мексика'}, MN:{cc:'ni',name:'Нікарагуа'}, MP:{cc:'pa',name:'Панама'}, MR:{cc:'cr',name:'Коста-Рика'}, MS:{cc:'sv',name:'Сальвадор'}, MT:{cc:'ht',name:'Гаїті'}, MU:{cc:'cu',name:'Куба'}, MW:{cc:'ky',name:'Кайманові Острови'}, MY:{cc:'bs',name:'Багамські Острови'}, MZ:{cc:'bz',name:'Беліз'},
  NC:{cc:'ck',name:'Острови Кука'}, NF:{cc:'fj',name:'Фіджі'}, NG:{cc:'ki',name:'Кірибаті'}, NI:{cc:'nu',name:'Ніуе'}, NL:{cc:'wf',name:'Волліс і Футуна'}, NS:{cc:'ws',name:'Самоа'}, NT:{cc:'pf',name:'Французька Полінезія'}, NV:{cc:'vu',name:'Вануату'}, NW:{cc:'nc',name:'Нова Каледонія'}, NZ:{cc:'nz',name:'Нова Зеландія'},
  OA:{cc:'af',name:'Афганістан'}, OB:{cc:'bh',name:'Бахрейн'}, OE:{cc:'sa',name:'Саудівська Аравія'}, OI:{cc:'ir',name:'Іран'}, OJ:{cc:'jo',name:'Йорданія'}, OK:{cc:'kw',name:'Кувейт'}, OL:{cc:'lb',name:'Ліван'}, OM:{cc:'ae',name:'ОАЕ'}, OO:{cc:'om',name:'Оман'}, OP:{cc:'pk',name:'Пакистан'}, OR:{cc:'iq',name:'Ірак'}, OS:{cc:'sy',name:'Сирія'}, OT:{cc:'qa',name:'Катар'}, OY:{cc:'ye',name:'Ємен'},
  PA:{cc:'us',name:'США'}, PB:{cc:'us',name:'США'}, PF:{cc:'us',name:'США'}, PG:{cc:'gu',name:'Гуам'}, PH:{cc:'us',name:'США'}, PJ:{cc:'us',name:'США'}, PK:{cc:'mh',name:'Маршаллові Острови'}, PL:{cc:'ki',name:'Кірибаті'}, PM:{cc:'us',name:'США'}, PT:{cc:'fm',name:'Мікронезія'}, PW:{cc:'pw',name:'Палау'},
  RC:{cc:'tw',name:'Тайвань'}, RJ:{cc:'jp',name:'Японія'}, RK:{cc:'kr',name:'Південна Корея'}, RO:{cc:'jp',name:'Японія'}, RP:{cc:'ph',name:'Філіппіни'},
  SA:{cc:'ar',name:'Аргентина'}, SB:{cc:'br',name:'Бразилія'}, SC:{cc:'cl',name:'Чилі'}, SE:{cc:'ec',name:'Еквадор'}, SF:{cc:'fk',name:'Фолклендські Острови'}, SG:{cc:'py',name:'Парагвай'}, SK:{cc:'co',name:'Колумбія'}, SL:{cc:'bo',name:'Болівія'}, SM:{cc:'sr',name:'Суринам'}, SO:{cc:'gf',name:'Французька Гвіана'}, SP:{cc:'pe',name:'Перу'}, SU:{cc:'uy',name:'Уругвай'}, SV:{cc:'ve',name:'Венесуела'}, SY:{cc:'gy',name:'Гаяна'},
  TA:{cc:'ag',name:'Антигуа і Барбуда'}, TB:{cc:'bb',name:'Барбадос'}, TD:{cc:'dm',name:'Домініка'}, TF:{cc:'gp',name:'Гваделупа'}, TG:{cc:'gd',name:'Гренада'}, TI:{cc:'vi',name:'Американські Віргінські Острови'}, TJ:{cc:'pr',name:'Пуерто-Рико'}, TK:{cc:'kn',name:'Сент-Кіттс і Невіс'}, TL:{cc:'lc',name:'Сент-Люсія'}, TN:{cc:'sx',name:'Сінт-Мартен'}, TQ:{cc:'ai',name:'Ангілья'}, TR:{cc:'ms',name:'Монтсеррат'}, TT:{cc:'tt',name:'Тринідад і Тобаго'}, TU:{cc:'vg',name:'Британські Віргінські Острови'}, TV:{cc:'vc',name:'Сент-Вінсент і Гренадини'}, TX:{cc:'bm',name:'Бермуди'},
  UA:{cc:'kz',name:'Казахстан'}, UB:{cc:'az',name:'Азербайджан'}, UC:{cc:'kg',name:'Киргизстан'}, UD:{cc:'am',name:'Вірменія'}, UG:{cc:'ge',name:'Грузія'}, UK:{cc:'ua',name:'Україна'}, UM:{cc:'by',name:'Білорусь'}, UR:{cc:'ua',name:'Україна'}, UT:{cc:'uz',name:'Узбекистан'}, UU:{cc:'ru',name:'Росія'}, UW:{cc:'ru',name:'Росія'}, UZ:{cc:'uz',name:'Узбекистан'},
  VA:{cc:'in',name:'Індія'}, VC:{cc:'lk',name:'Шрі-Ланка'}, VD:{cc:'kh',name:'Камбоджа'}, VE:{cc:'in',name:'Індія'}, VG:{cc:'bd',name:'Бангладеш'}, VH:{cc:'hk',name:'Гонконг'}, VI:{cc:'in',name:'Індія'}, VL:{cc:'la',name:'Лаос'}, VM:{cc:'mo',name:'Макао'}, VN:{cc:'np',name:'Непал'}, VO:{cc:'in',name:'Індія'}, VQ:{cc:'bt',name:'Бутан'}, VR:{cc:'mv',name:'Мальдіви'}, VT:{cc:'th',name:'Таїланд'}, VV:{cc:'vn',name:'Вʼєтнам'}, VY:{cc:'mm',name:'Мʼянма'},
  WA:{cc:'id',name:'Індонезія'}, WB:{cc:'bn',name:'Бруней'}, WI:{cc:'id',name:'Індонезія'}, WM:{cc:'my',name:'Малайзія'}, WP:{cc:'tl',name:'Тимор-Лешті'}, WN00:{cc:'us',name:'США'}, WS:{cc:'sg',name:'Сінгапур'}, W:{cc:'id',name:'Індонезія'},
  Y:{cc:'au',name:'Австралія'},
  ZA:{cc:'al',name:'Албанія'}, ZB:{cc:'cn',name:'Китай'}, ZG:{cc:'cn',name:'Китай'}, ZH:{cc:'cn',name:'Китай'}, ZJ:{cc:'cn',name:'Китай'}, ZL:{cc:'cn',name:'Китай'}, ZM:{cc:'mn',name:'Монголія'}, ZP:{cc:'cn',name:'Китай'}, ZS:{cc:'cn',name:'Китай'}, ZU:{cc:'cn',name:'Китай'}, ZW:{cc:'cn',name:'Китай'}, ZY:{cc:'cn',name:'Китай'}
});

Object.assign(ICAO_COUNTRY, {
  CZ:{cc:'ca',name:'Канада'},
  SD:{cc:'br',name:'Бразилія'}, SI:{cc:'br',name:'Бразилія'}, SJ:{cc:'br',name:'Бразилія'},
  SN:{cc:'br',name:'Бразилія'}, SS:{cc:'br',name:'Бразилія'}, SW:{cc:'br',name:'Бразилія'},
  TNCA:{cc:'aw',name:'Аруба'}, TNCB:{cc:'bq',name:'Карибські Нідерланди'}, TNCC:{cc:'cw',name:'Кюрасао'},
  TNCE:{cc:'bq',name:'Карибські Нідерланди'}, TNCM:{cc:'sx',name:'Сінт-Мартен'}, TNCS:{cc:'bq',name:'Карибські Нідерланди'},
  TF:{cc:'is',name:'Ісландія'},
  UTA:{cc:'tm',name:'Туркменістан'}, UTB:{cc:'tm',name:'Туркменістан'}, UTD:{cc:'tj',name:'Таджикистан'},
  UTK:{cc:'uz',name:'Узбекистан'}, UTN:{cc:'uz',name:'Узбекистан'}, UTS:{cc:'uz',name:'Узбекистан'}, UTT:{cc:'uz',name:'Узбекистан'},
  WB:{cc:'my',name:'Малайзія'}, WN:{cc:'id',name:'Індонезія'}, WR:{cc:'id',name:'Індонезія'},
  ZK:{cc:'kp',name:'Північна Корея'}
});

function countryForAirport(icao) {
  const code = String(icao || '').trim().toUpperCase();

  if (!code || code === 'NONE') return null;

  return ICAO_COUNTRY[code] ||
         ICAO_COUNTRY[code.slice(0, 3)] ||
         ICAO_COUNTRY[code.slice(0, 2)] ||
         ICAO_COUNTRY[code.slice(0, 1)] ||
         null;
}

function airportWithFlag(airport) {
  const code = String(airport?.icao || '—').toUpperCase();
  const country = countryForAirport(code);
  const airportTitle = airport?.name || airport?.city || code;
  const flag = country
    ? `<img src="https://flagcdn.com/w20/${country.cc}.png" class="airport-flag" title="${esc(country.name)}" alt="${esc(country.name)}">`
    : '<span class="airport-flag airport-flag-missing" title="Країну не визначено" aria-label="Прапор не знайдено"></span>';
  return `<span title="${esc(airportTitle)}">${esc(code)}</span>${flag}`;
}

function flagEmojiFromCountryCode(code) {
  const value = String(code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(value)) return '';
  return [...value].map(char => String.fromCodePoint(0x1F1E6 + char.charCodeAt(0) - 65)).join('');
}

function airportWithEmojiFlag(airport) {
  const code = String(airport?.icao || '—').toUpperCase();
  const country = countryForAirport(code);
  const airportTitle = airport?.name || airport?.city || code;
  const flag = country ? ` ${flagEmojiFromCountryCode(country.cc)}` : '';
  return `<span title="${esc(airportTitle)}">${esc(code)}${flag}</span>`;
}

function liveryAirportShortName(airport) {
  const code = String(airport?.icao || '').trim().toUpperCase();
  if (code === 'UKKK') return 'Kyiv (Zhuliany)';
  const city = String(airport?.city || '').trim();
  const name = String(airport?.name || '').trim();
  if (/Ihor Sikorsky Kyiv International Airport \(Zhuliany\)/i.test(name)) return 'Kyiv (Zhuliany)';
  const shortName = city && /international/i.test(name)
    ? `${city} International`
    : (name || city || '').replace(/\s+Airport$/i, '').trim();
  return shortenAirportName(shortName);
}

function shortenAirportName(name, limit = 18) {
  const value = String(name || '').trim();
  if (value.length <= limit) return value;
  return `${value.slice(0, Math.max(0, limit - 1)).trimEnd()}.`;
}

function liveryAirportStatusText(airport) {
  const code = String(airport?.icao || '—').toUpperCase();
  const title = airport?.name || airport?.city || code;
  return `<span title="${esc(title)}">${esc(liveryAirportShortName(airport))} ${esc(code)}</span>`;
}

function liveryRegistrationFromTitle(title) {
  const match = String(title || '').match(/\bUR-[A-Z0-9]+\b/i);
  return match ? match[0].toUpperCase() : '';
}

function liveryAirportWithFlag(airport, includeName = false) {
  const code = String(airport?.icao || '—').toUpperCase();
  const country = countryForAirport(code);
  const title = airport?.name || airport?.city || code;
  const flag = country
    ? `<img src="https://flagcdn.com/w20/${country.cc}.png" class="airport-flag" title="${esc(country.name)}" alt="${esc(country.name)}">`
    : '';
  const name = includeName ? `${esc(liveryAirportShortName(airport))} ` : '';
  return `<span title="${esc(title)}"><span class="company-livery-airport-name">${name}</span><strong>${esc(code)}</strong>${flag}</span>`;
}

function money(value, signed = false) {
  const rounded = Math.round(Number(value) || 0);
  const sign = rounded < 0 ? '−' : (signed && rounded > 0 ? '+' : '');
  return `${sign}$${Math.abs(rounded).toLocaleString('uk-UA')}`;
}

function formatMinutes(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(value / 60);
  const remainingMinutes = value % 60;
  return hours ? `${hours} год ${String(remainingMinutes).padStart(2, '0')} хв` : `${remainingMinutes} хв`;
}

function dateOf(flight) {
  return new Date(flight.times.actualArrival || flight.times.closed || flight.times.takeoff || flight.times.scheduledDeparture);
}

function flightStartDateForDisplay(flight) {
  return new Date(flight.times?.actualDeparture || flight.times?.takeoff || flight.times?.scheduledDeparture || flight.times?.open || flight.times?.actualArrival || flight.times?.closed);
}

function flightEndDateForDisplay(flight) {
  return new Date(flight.times?.closed || flight.times?.actualArrival || flight.times?.scheduledArrival || flight.times?.takeoff || flight.times?.scheduledDeparture);
}

function utcDateParts(date) {
  return {
    day: String(date.getUTCDate()).padStart(2, '0'),
    month: String(date.getUTCMonth() + 1).padStart(2, '0'),
    year: String(date.getUTCFullYear())
  };
}

function formatFlightDateLabel(flight) {
  const start = flightStartDateForDisplay(flight);
  const end = flightEndDateForDisplay(flight);
  if (!Number.isFinite(end.getTime())) return dateOf(flight).toLocaleDateString('uk-UA',{timeZone:'UTC'});
  if (!Number.isFinite(start.getTime())) return end.toLocaleDateString('uk-UA',{timeZone:'UTC'});
  const s = utcDateParts(start);
  const e = utcDateParts(end);
  if (s.day === e.day && s.month === e.month && s.year === e.year) return `${e.day}.${e.month}.${e.year}`;
  if (s.month === e.month && s.year === e.year) return `${s.day}-${e.day}.${e.month}.${e.year}`;
  if (s.year === e.year) return `${s.day}.${s.month}-${e.day}.${e.month}.${e.year}`;
  return `${s.day}.${s.month}.${s.year}-${e.day}.${e.month}.${e.year}`;
}

function formatFlightCloseTime(flight) {
  const end = flightEndDateForDisplay(flight);
  const date = Number.isFinite(end.getTime()) ? end : dateOf(flight);
  return date.toLocaleTimeString('uk-UA',{timeZone:'UTC',hour:'2-digit',minute:'2-digit'});
}

function utcDayKey(date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function flightStreakForPilot(pilotId, flights = app.flights, now = app.referenceNow || new Date()) {
  if (!pilotId || !Array.isArray(flights) || !flights.length) return 0;
  const pilotDays = new Set();
  flights.forEach(flight => {
    if (flight.status !== 'completed' || flight.pilot?.id !== pilotId) return;
    [flightStartDateForDisplay(flight), dateOf(flight)].forEach(date => {
      if (!Number.isFinite(date.getTime())) return;
      pilotDays.add(utcDayKey(date));
    });
  });
  const today = utcDayKey(now);
  const dayMs = 86400000;
  let streak = 0;
  for (let offset = 1; offset <= 9; offset += 1) {
    if (!pilotDays.has(today - offset * dayMs)) break;
    streak += 1;
  }
  if (!streak) return 0;
  if (pilotDays.has(today)) streak += 1;
  return Math.min(9, streak);
}

function flightStreakBadge(pilotId, flights = app.flights, now = app.referenceNow || new Date()) {
  const streak = flightStreakForPilot(pilotId, flights, now);
  if (!streak) return '';
  const maxed = streak >= 5;
  const hot = streak >= 3 && streak < 5;
  const label = maxed ? 'Літає 5+ днів підряд' : `Літає ${streak} ${streak === 1 ? 'день' : 'дні/днів'} підряд`;
  return `<span class="flight-streak-badge ${maxed ? 'flight-streak-max' : hot ? 'flight-streak-hot' : ''}" title="${esc(label)}">🔥${streak > 1 && !maxed ? `<span class="flight-streak-count">${streak}</span>` : ''}</span>`;
}

function pilotNameWithStreak(pilot) {
  const name = String(pilot?.name || 'Пілот').trim();
  const badge = flightStreakBadge(pilot?.id);
  if (!badge) return `<span data-kpg-name="${esc(pilot?.id||'')}">${esc(name)}</span>`;
  const parts = name.split(/\s+/);
  const last = parts.pop() || name;
  const head = parts.join(' ');
  return `${head ? `<span data-kpg-name="${esc(pilot?.id||'')}">${esc(head)}</span> ` : ''}<span class="pilot-name-tail"><span data-kpg-name="${esc(pilot?.id||'')}">${esc(last)}</span>${badge}</span>`;
}

function completedDateOf(flight) {
  return new Date(flight.times.closed || flight.updatedAt || flight.times.actualArrival || flight.times.takeoff || flight.times.scheduledDeparture);
}

function formatLiveDataStatus(current, archive, fallbackLatest = null) {
  const currentFlights = current?.flights || [];
  const archiveFlights = archive?.flights || [];
  const updatedAt = new Date().toLocaleString('uk-UA', {
    timeZone:'UTC',
    day:'2-digit',
    month:'2-digit',
    year:'numeric',
    hour:'2-digit',
    minute:'2-digit'
  });
  return `\u0437\u0430 \u0446\u0435\u0439 \u0442\u0438\u0436\u0434\u0435\u043d\u044c: ${currentFlights.length} \u0440\u0435\u0439\u0441\u0456\u0432 \u00b7 \u043c\u0438\u043d\u0443\u043b\u0456 \u0442\u0438\u0436\u043d\u0456: ${archiveFlights.length}<br>\u0434\u0430\u043d\u0456 \u043e\u043d\u043e\u0432\u043b\u0435\u043d\u043e ${updatedAt} UTC`;
}

function formatRankUpdatedAt(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});
  return `${parts.day}.${parts.month} в ${parts.hour}:${parts.minute} UTC`;
}

function rankAirlineFlights(airline) {
  return Number(airline?.stats?.recentFlights ?? airline?.recentFlights ?? airline?.flights ?? 0) || 0;
}

function rankAirlineName(airline) {
  return airline?.fullname || airline?.shortname || airline?.icao || '—';
}

function rankAirlineFlag(airline) {
  const code = String(airline?.countryCode || '').trim().toLowerCase();
  if (!code) return '';
  return `<img src="https://flagcdn.com/w20/${esc(code)}.png" class="rank-tooltip-flag" alt="${esc(code.toUpperCase())}" title="${esc(code.toUpperCase())}">`;
}

function rankTooltipRow(airlines, index) {
  const airline = airlines[index];
  if (!airline) return '';
  const isOurs = String(airline.icao || '').toUpperCase() === 'UKL';
  return `<div class="rank-tooltip-row${isOurs ? ' ours' : ''}">
    <span class="rank-tooltip-place">#${index + 1}</span>
    <span class="rank-tooltip-name">${esc(rankAirlineName(airline))}</span>
    <span class="rank-tooltip-flights">${rankAirlineFlights(airline).toLocaleString('uk-UA')}</span>
    <span class="rank-tooltip-country">${rankAirlineFlag(airline)}</span>
  </div>`;
}

function buildNewskyRankTooltip(airlines, ourIndex) {
  const rows = [];
  const used = new Set();
  const addRow = index => {
    if (index < 0 || index >= airlines.length || used.has(index)) return;
    rows.push(rankTooltipRow(airlines, index));
    used.add(index);
  };
  for (let index = 0; index < Math.min(10, airlines.length); index += 1) addRow(index);
  if (ourIndex > 10) rows.push('<div class="rank-tooltip-ellipsis">...</div>');
  const catchingIndex = ourIndex - 1;
  if (catchingIndex !== 0 && catchingIndex !== 9) addRow(catchingIndex);
  addRow(ourIndex);
  const belowIndex = ourIndex + 1;
  if (belowIndex !== 9) addRow(belowIndex);
  return rows.join('');
}

async function loadNewskyRankSubtitle() {
  const subtitle = $('#newskyRankSubtitle');
  if (!subtitle) return;
  try {
    const response = await fetch('FLIGHTS/airlines.json', {cache: 'no-store'});
    if (!response.ok) throw new Error(`rank json ${response.status}`);
    const data = await response.json();
    const airlines = (Array.isArray(data) ? data : (data.airlines || data.data || [])).filter(Boolean);
    const ourIndex = airlines.findIndex(airline => String(airline?.icao || '').toUpperCase() === 'UKL');
    if (ourIndex < 0) return;
    const rank = ourIndex + 1;
    const flights = rankAirlineFlights(airlines[ourIndex]);
    const aboveFlights = ourIndex > 0 ? rankAirlineFlights(airlines[ourIndex - 1]) : flights;
    const top3Flights = airlines[2] ? rankAirlineFlights(airlines[2]) : flights;
    const toNext = ourIndex > 0 ? Math.max(1, aboveFlights - flights + 1) : 0;
    const toTop = rank > 3 ? Math.max(1, top3Flights - flights + 1) : 0;
    const updated = formatRankUpdatedAt(data.updatedAt);
    const cleanFlightWord = value => {
      const n = Math.abs(Math.round(Number(value) || 0));
      if (n % 10 === 1 && n % 100 !== 11) return '\u043F\u043E\u043B\u0456\u0442';
      if ([2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100)) return '\u043F\u043E\u043B\u044C\u043E\u0442\u0438';
      return '\u043F\u043E\u043B\u044C\u043E\u0442\u0456\u0432';
    };
    const rankTooltip = buildNewskyRankTooltip(airlines, ourIndex);
    const rankLink = `<a class="rank-tooltip-link" href="https://newsky.app/airlines" target="_blank" rel="noopener">\u0440\u0435\u0439\u0442\u0438\u043D\u0433\u0443 NewSky<span class="rank-tooltip-box">${rankTooltip}</span></a>`;
    const toTopText = rank > 3 ? `${toTop.toLocaleString('uk-UA')} ${cleanFlightWord(toTop)}` : '\u2014';
    subtitle.innerHTML = `<span class="rank-desktop-line"><span class="rank-subtitle-main"><span id="mobileModeTrigger" class="mobile-mode-trigger" role="button" tabindex="0" aria-label="\u041C\u043E\u0431\u0456\u043B\u044C\u043D\u0430 \u0432\u0435\u0440\u0441\u0456\u044F">\u{1F4CA}</span> \u041C\u0438 #${rank} \u0443 ${rankLink}!</span> \u0412\u0438\u043A\u043E\u043D\u0430\u043D\u043E ${flights.toLocaleString('uk-UA')} ${cleanFlightWord(flights)} \u0437\u0430 \u043A\u0440\u0430\u0439\u043D\u0456 30 \u0434\u043D\u0456\u0432! <span id="desktopModeTrigger" class="mobile-mode-trigger" role="button" tabindex="0" aria-label="\u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0432\u0435\u0440\u0441\u0456\u044F">\u{1F525}</span></span><span class="rank-mobile-line">\u0412\u0438\u043A\u043E\u043D\u0430\u043D\u043E ${flights.toLocaleString('uk-UA')} ${cleanFlightWord(flights)} / 30 \u0434\u043D\u0456\u0432 \u{1F525} #${rank} \u043C\u0456\u0441\u0446\u0435 NewSky!</span><br><span class="rank-subtitle-extra">\u0414\u043E \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F: ${toNext.toLocaleString('uk-UA')} ${cleanFlightWord(toNext)}, \u0434\u043E \u0422\u041E\u041F-3: ${toTopText}. <a class="rank-join-link" href="pilot-cabinet.html#faq"><img src="LOGOS/UKL.png" alt="">\u042F\u043A \u0434\u043E\u043B\u0443\u0447\u0438\u0442\u0438\u0441\u044C \u0434\u043E UCAA?</a>${updated ? ` (\u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E ${updated})` : ''}</span>`;
    bindMobileModeTrigger(subtitle);
  } catch (error) {
    console.warn('Не вдалося оновити рейтинг NewSky', error);
  }
}

function referenceDate(latest) {
  const actualNow = new Date();
  if (!latest) return actualNow;
  const latestDate = dateOf(latest);
  return actualNow >= latestDate && actualNow - latestDate < 3 * 86400000 ? actualNow : new Date(latestDate.getTime() + 1);
}

function aircraftCoefficient(icao = '', flightType = '') {
  return window.UCAAPilotPay.aircraftCoefficient(icao, flightType);
}

function guaranteedBonusFlightKeys(flight) {
  const depIcao = String(flight?.departure?.icao || flight?.dep?.icao || flight?.dep || flight?.departure || '').trim();
  const arrIcao = String((flight?.actualArrival || flight?.arrival)?.icao || flight?.arr?.icao || flight?.arr || flight?.arrival || '').trim();
  return [
    flight?.id,
    flight?._id,
    flight?.flightId,
    flight?.newskyId,
    flight?.flightNumber ? `${flight.flightNumber}|${depIcao}|${arrIcao}` : '',
    flight?.number ? `${flight.number}|${depIcao}|${arrIcao}` : ''
  ].map(value => String(value || '').trim()).filter(Boolean);
}

function guaranteedBonusIcao(value) {
  return String(value || '').trim().toUpperCase();
}

function guaranteedBonusFlightMeta(flight) {
  return {
    pilotId: String(flight?.pilot?.id || flight?.pilotId || '').trim(),
    aircraftId: String(flight?.aircraft?.id || flight?.aircraftId || '').trim(),
    depIcao: guaranteedBonusIcao(flight?.departure?.icao || flight?.dep?.icao || flight?.dep || flight?.departure),
    arrIcao: guaranteedBonusIcao((flight?.actualArrival || flight?.arrival)?.icao || flight?.arr?.icao || flight?.arr || flight?.arrival),
    flightNumber: String(flight?.flightNumber || flight?.number || '').trim()
  };
}

function guaranteedBonusRecordMatchesFlight(record, flight) {
  if (!record || typeof record !== 'object') return false;
  const meta = guaranteedBonusFlightMeta(flight);
  const recordMeta = {
    pilotId: String(record.pilotId || record.pilot || '').trim(),
    aircraftId: String(record.aircraftId || record.aircraft || '').trim(),
    depIcao: guaranteedBonusIcao(record.depIcao || record.departureIcao || record.departure || record.dep),
    arrIcao: guaranteedBonusIcao(record.arrIcao || record.arrivalIcao || record.arrival || record.arr),
    flightNumber: String(record.flightNumber || record.number || '').trim()
  };
  const hasRoute = Boolean(recordMeta.depIcao && recordMeta.arrIcao);
  const hasIdentity = Boolean(recordMeta.pilotId || recordMeta.aircraftId || recordMeta.flightNumber);
  if (!hasRoute || !hasIdentity) return false;
  if (recordMeta.pilotId && (!meta.pilotId || recordMeta.pilotId !== meta.pilotId)) return false;
  if (recordMeta.aircraftId && (!meta.aircraftId || recordMeta.aircraftId !== meta.aircraftId)) return false;
  if (recordMeta.depIcao && (!meta.depIcao || recordMeta.depIcao !== meta.depIcao)) return false;
  if (recordMeta.arrIcao && (!meta.arrIcao || recordMeta.arrIcao !== meta.arrIcao)) return false;
  if (recordMeta.flightNumber && (!meta.flightNumber || recordMeta.flightNumber !== meta.flightNumber)) return false;
  return true;
}

function guaranteedBonusRecordForFlight(flight) {
  const source = app.guaranteedBonuses || {};
  const flights = source.flights && typeof source.flights === 'object' ? source.flights : source;
  const keys = guaranteedBonusFlightKeys(flight);
  for (const key of keys) {
    if (flights && Object.prototype.hasOwnProperty.call(flights, key)) return flights[key];
  }
  // Запис може підійти польоту лише з тим самим маршрутом (dep|arr),
  // тому перевіряємо тільки записи цього маршруту — результат той самий, що й при повному переборі.
  const meta = guaranteedBonusFlightMeta(flight);
  const bucket = guaranteedBonusRouteIndex(flights).get(`${meta.depIcao}|${meta.arrIcao}`) || [];
  for (const record of bucket) {
    if (guaranteedBonusRecordMatchesFlight(record, flight)) return record;
  }
  return null;
}

const guaranteedBonusRouteIndexCache = new WeakMap();

function guaranteedBonusRouteIndex(records) {
  if (!records || typeof records !== 'object') return new Map();
  if (guaranteedBonusRouteIndexCache.has(records)) return guaranteedBonusRouteIndexCache.get(records);
  const index = new Map();
  for (const record of Object.values(records)) {
    if (!record || typeof record !== 'object') continue;
    const dep = guaranteedBonusIcao(record.depIcao || record.departureIcao || record.departure || record.dep);
    const arr = guaranteedBonusIcao(record.arrIcao || record.arrivalIcao || record.arrival || record.arr);
    if (!dep || !arr) continue;
    const key = `${dep}|${arr}`;
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(record);
  }
  guaranteedBonusRouteIndexCache.set(records, index);
  return index;
}

function normalizeManualGuaranteedBonusRecord(key, value) {
  const amount = typeof value === 'object' && value !== null
    ? Number(value.amount ?? value.sum ?? value.bonus ?? 0)
    : Number(value || 0);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return {
    amount: Math.round(amount),
    state: 'DONE',
    status: 'manual',
    manual: true,
    flightId: String(key || '').trim()
  };
}

function mergeGuaranteedBonuses(autoBonuses, manualBonuses) {
  const merged = {
    ...(autoBonuses && typeof autoBonuses === 'object' ? autoBonuses : {}),
    flights: {
      ...((autoBonuses && typeof autoBonuses === 'object' && autoBonuses.flights && typeof autoBonuses.flights === 'object') ? autoBonuses.flights : {})
    }
  };
  const manualSource = manualBonuses && typeof manualBonuses === 'object'
    ? (manualBonuses.flights && typeof manualBonuses.flights === 'object' ? manualBonuses.flights : manualBonuses)
    : {};
  Object.entries(manualSource || {}).forEach(([key, value]) => {
    const id = String(key || '').trim();
    if (!id || id === 'version' || id === 'updatedAt') return;
    const record = normalizeManualGuaranteedBonusRecord(id, value);
    if (!record) return;
    merged.flights[id] = {
      ...(merged.flights[id] && typeof merged.flights[id] === 'object' ? merged.flights[id] : {}),
      ...record
    };
  });
  return merged;
}

function reconcileGuaranteedBonusStatesWithCompletedFlights() {
  const source = app.guaranteedBonuses || {};
  const records = source.flights && typeof source.flights === 'object' ? source.flights : source;
  const completed = (app.flights || []).filter(flight => flight.status === 'completed');
  Object.entries(records || {}).forEach(([key, record]) => {
    if (!record || typeof record !== 'object') return;
    if (guaranteedBonusRecordState(record) !== 'LIVE') return;
    const flightId = String(key || '').trim();
    let matched = completed.find(flight => [flight.id,flight._id,flight.flightId,flight.newskyId]
      .some(id => String(id || '').trim() === flightId));
    // A previous flight on the same route is not this LIVE flight. Route-only
    // matching is retained solely for legacy records keyed by a route alias.
    if (!matched && flightId.includes('|')) {
      const generated = new Date(record.piePoolGeneratedAt || '').getTime();
      const deadline = new Date(record.piePoolClaimableUntil || '').getTime();
      matched = completed.find(flight => {
        if (!guaranteedBonusRecordMatchesFlight(record, flight)) return false;
        const started = new Date(flight.times?.actualDeparture || flight.times?.takeoff || '').getTime();
        return (!Number.isFinite(generated) || (Number.isFinite(started) && started >= generated))
          && (!Number.isFinite(deadline) || (Number.isFinite(started) && started <= deadline));
      });
    }
    if (!matched) return;
    record.state = 'DONE';
    if (!record.status || /^(live|matched)$/i.test(String(record.status))) record.status = 'earned';
    record.completedFlightId = String(matched.id || matched._id || key || '').trim();
  });
}

function guaranteedBonusAmountForFlight(flight) {
  const record = guaranteedBonusRecordForFlight(flight);
  if (!record) return 0;
  if (record === true) return 0;
  const amount = Number(record.amount ?? record.sum ?? record.bonus ?? 0);
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
}

function guaranteedBonusRecordState(record) {
  return String(record?.state || record?.status || '').trim().toUpperCase();
}

function guaranteedBonusLiveRecords() {
  const source = app.guaranteedBonuses || {};
  const flights = source.flights && typeof source.flights === 'object' ? source.flights : source;
  return Object.entries(flights || {})
    .map(([key, record]) => ({key, record}))
    .filter(item => item.record && typeof item.record === 'object')
    .filter(item => guaranteedBonusRecordState(item.record) === 'LIVE');
}

function guaranteedBonusIconHtmlByAmount(amount) {
  return Number(amount || 0) > 0
    ? '<span class="guaranteed-bonus-icon" title="Гарантована премія за запропонований рейс">\u{1F4B0}</span>'
    : '';
}
function guaranteedBonusIconHtml(flight) {
  return guaranteedBonusIconHtmlByAmount(guaranteedBonusAmountForFlight(flight));
}
function guaranteedBonusIconHtmlForRow(flight, amount) {
  return guaranteedBonusIconHtmlByAmount(Math.max(
    Number(amount || 0),
    guaranteedBonusAmountForFlight(flight)
  ));
}

function pieRewardIconHtml(flight) {
  const entry = window.UCAAPieRewards.earningForFlight(app.piesLedger, flight);
  if (!entry) return '';
  const label = `${entry.delta} ${entry.delta === 1 ? 'пиріжок' : 'пиріжки'}`;
  return `<span class="flight-pies-icon" title="Нараховано ${esc(label)} за цей рейс"><img src="assets/icons/pyrih.png" alt="+${esc(label)}"></span>`;
}

// Розділ, з якого взято рейс (записано в гарантованому бонусі: pieType). «Гарячі пиріжки» показуються пиріжком
// з журналу (pieRewardIconHtml), а для інших розділів пиріжків нема — показуємо значок розділу.
const FLIGHT_SOURCE_ICONS = {
  cash: ['\u{1F4B8}', 'Рейс із розділу «Підняти кеш»'],
  returnRoute: ['\u{1F501}', 'Рейс із розділу «Повернути на маршрут»'],
  idle: ['\u{1F9F0}', 'Рейс із розділу «Вивести з простоя»']
};
function flightSourceIconHtml(flight) {
  const record = guaranteedBonusRecordForFlight(flight);
  if (!record || typeof record !== 'object') return '';
  const icon = FLIGHT_SOURCE_ICONS[String(record.pieType || '').trim()];
  return icon ? `<span class="flight-source-icon" title="${esc(icon[1])}">${icon[0]}</span>` : '';
}

function flightRewardIconsHtmlForRow(flight, amount) {
  // рейс-місія (рулетка, company-filter.js): 💰 + пиріжок місії + колесо — замість «гарячого» пиріжка
  const mission = window.UCAAMissions?.missionFor?.(flight);
  if (mission) {
    const money = guaranteedBonusIconHtmlForRow(flight, amount);
    return money + window.UCAAMissions.iconsHtml(flight, !money);
  }
  return guaranteedBonusIconHtmlForRow(flight, amount) + pieRewardIconHtml(flight) + flightSourceIconHtml(flight);
}

function salaryAmountWithRewardsHtml(flight, amount, salary) {
  const rewards = flightRewardIconsHtmlForRow(flight, amount);
  return `<span class="salary-amount-inline"><span class="salary-value">${money(salary,true)}</span>${rewards ? `<span class="flight-reward-icons">${rewards}</span>` : ''}</span>`;
}

function livePieRewardIconHtml(flight) {
  const record = guaranteedBonusRecordForFlight(flight);
  if (!record || record.pie !== true || record.pieType !== 'hot') return '';
  if (guaranteedBonusRecordState(record) !== 'LIVE' || String(record.status || '').trim().toLowerCase() !== 'matched') return '';
  const reward = window.UCAAPieRewards?.rewardForRank?.(record.pieRank, record.pieRewardRulesVersion || 1) || 0;
  if (!reward) return '';
  const label = `${reward} ${reward === 1 ? 'пиріжок' : 'пиріжки'}`;
  return `<span class="flight-pies-icon" title="Буде нараховано ${esc(label)} за цей рейс"><img src="assets/icons/pyrih.png" alt="+${esc(label)}"></span>`;
}

function liveFlightRewardIconsHtml(flight) {
  const moneyIcon = guaranteedBonusIconHtml(flight);
  const missionIcons = window.UCAAMissions?.missionFor?.(flight) ? window.UCAAMissions.iconsHtml(flight, !moneyIcon) : '';   // LIVE-рейс місії
  const pieIcon = missionIcons || livePieRewardIconHtml(flight);
  const rewards = moneyIcon + pieIcon;
  return rewards ? `<span class="flight-reward-icons live-flight-reward-icons">${rewards}</span>` : '—';
}

function pilotPay(flight) {
  return window.UCAAPilotPay.pay(flight, pilotInsuranceCoverage.get(flight) || 0, app.flights)
    + guaranteedBonusAmountForFlight(flight);
}

function currentFlightById(flight) {
  const id = String(flight?.id || '');
  if (!id) return flight;
  return app.flights.find(item => String(item.id) === id) || flight;
}

function cabinCrewPay(flight) {
  if (flight.status !== 'completed') return 0;
  const hours = (Number(flight.times.durationMinutes) || 0) / 60;
  const isCargo = String(flight.flightType).toLowerCase() === 'cargo';
  const crew = isCargo ? 1 : Math.ceil((Number(flight.operations?.passengers) || 0) / 50);
  return hours * 50 * crew;
}

const pilotCompanyBalance = flight => (Number(flight.finance.balance) || 0) + (pilotInsuranceCoverage.get(flight) || 0);

function periodBounds(period) {
  const now = app.referenceNow || new Date();
  if (period === 'all') {
    const dates = app.flights.map(dateOf).filter(date => !Number.isNaN(date.getTime()));
    return {start:new Date(Math.min(...dates)), end:now};
  }
  let start;
  let end = now;
  if (period === 'customRange' && app.customDate && app.customEndDate) {
    const first = new Date(`${app.customDate}T00:00:00Z`);
    const second = new Date(`${app.customEndDate}T00:00:00Z`);
    start = first <= second ? first : second;
    const endBase = first <= second ? second : first;
    end = new Date(endBase.getTime() + 86400000);
  } else if (period === 'custom' && app.customDate) {
    start = new Date(`${app.customDate}T00:00:00Z`);
    end = new Date(start.getTime() + 86400000);
  } else if (period === 'sinceRestructure') {
    start = new Date('2026-05-01T00:00:00Z');
  } else if (period === 'today') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  } else if (period === 'weekToDate' || period === 'previousWeek') {
    const weekday = (now.getUTCDay() + 6) % 7;
    const thisMonday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - weekday));
    if (period === 'weekToDate') start = thisMonday;
    else {
      start = new Date(thisMonday.getTime() - 7 * 86400000);
      end = thisMonday;
    }
  } else if (period === 'monthToDate') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else if (period === 'previousMonth') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else if (String(period || '').startsWith('month:')) {
    const [, value] = String(period).split(':');
    const [year, month] = String(value || '').split('-').map(Number);
    start = new Date(Date.UTC(year || now.getUTCFullYear(), (month || 1) - 1, 1));
    end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  }
  return {start, end};
}

function flightsForPeriod(period) {
  const {start, end} = periodBounds(period);
  return app.flights.filter(f => {
    const date = dateOf(f);
    return date >= start && date < end;
  });
}

function selectInitialDashboardPeriod() {
  const hasCompletedFlights = period => flightsForPeriod(period).some(flight => flight.status === 'completed');
  app.period = hasCompletedFlights('today')
    ? 'today'
    : hasCompletedFlights('weekToDate')
      ? 'weekToDate'
      : 'previousWeek';
  app.customDate = null;
  app.customEndDate = null;
  $$('#dashboardView [data-period]').forEach(button => {
    button.classList.toggle('active', button.dataset.period === app.period);
  });
  $('#dashboardCalendarButton').classList.remove('active');
}

function correctedCompanyBalance(period) {
  const selected = flightsForPeriod(period);
  return dashboardFinanceData(selected, periodBounds(period))?.balance
    ?? sum(selected, flight => flight.finance.balance);
}

function dashboardFinanceData(selected, bounds) {
  const data = app.companyData;
  if (!data?.economy?.fixedCosts) return null;
  const fixed = data.economy.fixedCosts;
  const averages = {fleet:fixed.fleet/fixed.days, airports:fixed.airports/fixed.days, handling:fixed.handling/fixed.days, schedulers:fixed.schedulers/fixed.days};
  const calibration = new Map((data.economy.calibrationDays || []).map(day => [day.date, day]));
  const fixedTotals = {fleet:0, airports:0, handling:0, schedulers:0};
  const reliableFrom = new Date(`${data.economy.baseline.from}T00:00:00Z`);
  const fixedStart = new Date(Math.max(bounds.start.getTime(), reliableFrom.getTime()));
  if (fixedStart < bounds.end) {
    const startDay = new Date(Date.UTC(fixedStart.getUTCFullYear(), fixedStart.getUTCMonth(), fixedStart.getUTCDate()));
    const boundary = bounds.end.getUTCHours() === 0 && bounds.end.getUTCMinutes() === 0 && bounds.end.getUTCSeconds() === 0;
    const endDay = new Date(Date.UTC(bounds.end.getUTCFullYear(), bounds.end.getUTCMonth(), bounds.end.getUTCDate() + (boundary ? 0 : 1)));
    // періоди зі своїми ставками на день (economy.fixedCostPeriods: {from, to?, fleet, airports, handling, schedulers}); нема періоду — старе середнє
    const periods = data.economy.fixedCostPeriods || [];
    const rateFor = iso => periods.find(p => iso >= p.from && (!p.to || iso <= p.to)) || averages;
    for (let day=startDay; day<endDay; day=new Date(day.getTime()+86400000)) {
      const iso = day.toISOString().slice(0,10);
      const exact = calibration.get(iso), rate = rateFor(iso);
      fixedTotals.fleet += exact?.fleetFixed ?? rate.fleet;
      fixedTotals.airports += exact?.airportFixed ?? rate.airports;
      fixedTotals.handling += exact?.handlingExtra ?? rate.handling;
      fixedTotals.schedulers += exact?.schedulers ?? rate.schedulers;
    }
  }
  const insurance = window.UCAAInsurance.summary(app.flights, bounds.start, bounds.end);
  const revenue = sum(selected, f=>f.finance.revenue);
  const penalties = sum(selected, f=>f.finance.penalties);
  const payroll = sum(selected, pilotPay);
  const guaranteedBudget = sum(selected, guaranteedBonusAmountForFlight);
  const cabinCrewPayroll = sum(selected, cabinCrewPay);
  const incidentCompensation = sum(selected, flight => window.UCAAIncidentCompensation.breakdown(
    flight, insurance.coverageByFlight.get(flight) || 0, app.flights
  ).compensation);
  const categories = [
    ['Дохід', revenue, '#82ca87'],
    ['Маршрути для регулярки', fixedTotals.schedulers, '#70c7e8'],
    ['Аеропортові збори', sum(selected, f=>f.finance.details?.landing)+fixedTotals.airports, '#ffa62b'],
    ['Хендлінг', sum(selected, f=>f.finance.details?.handling)+fixedTotals.handling, '#37afb3'],
    ['Флот (лізинг)', sum(selected, f=>f.finance.details?.aircraft)+fixedTotals.fleet, '#949dd1'],
    ['Пальне', sum(selected, f=>f.finance.details?.fuel), '#ffd35a'],
    ['Зарплата пілотам', payroll, '#e89ac7'],
    ['Зарплата бортпровідникам', cabinCrewPayroll, '#d7a6e8'],
    ['Штрафи та інциденти', penalties, '#d8333d'],
    ['Моральні компенсації / Пошкоджений вантаж', incidentCompensation, '#ef9f76'],
    ['Страхування', insurance.premium, '#7c5cc4'],
    ['Страхове відшкодування', insurance.payout, '#4b9f68']
  ];
  if (guaranteedBudget) categories.push(['Бюджет гарантованих премій', guaranteedBudget, '#b9b9b9']);
  const income = revenue + insurance.payout + guaranteedBudget;
  const expenses = penalties + incidentCompensation + insurance.premium + payroll + cabinCrewPayroll + fixedTotals.schedulers
    + categories[2][1] + categories[3][1] + categories[4][1] + categories[5][1];
  return {categories, balance:income-expenses};
}

function compactMoney(value) {
  const amount = Math.abs(Number(value) || 0);
  if (amount >= 1000000) return `$${(amount/1000000).toFixed(1)}M`;
  if (amount >= 1000) return `$${Math.round(amount/1000)}K`;
  return money(amount);
}

function periodLabel() {
  const labels = {today:'За сьогодні',weekToDate:'З початку тижня',previousWeek:'Минулий тиждень',monthToDate:'З початку місяця',previousMonth:'Минулий місяць',sinceRestructure:'З 01.05.2026',all:'Весь період'};
  if (app.period === 'customRange' && app.customDate && app.customEndDate) return `${liveryFlightLogFormatDateShort(app.customDate)}-${liveryFlightLogFormatDateShort(app.customEndDate)}`;
  return app.period === 'custom' && app.customDate ? new Date(`${app.customDate}T00:00:00Z`).toLocaleDateString('uk-UA',{timeZone:'UTC'}) : labels[app.period];
}

function dashboardMetricPeriodLabel() {
  if (app.period === 'customRange' && app.customDate && app.customEndDate) {
    return `за ${liveryFlightLogFormatDateShort(app.customDate)}-${liveryFlightLogFormatDateShort(app.customEndDate)}`;
  }
  if (app.period === 'custom' && app.customDate) {
    return `за ${new Date(`${app.customDate}T00:00:00Z`).toLocaleDateString('uk-UA',{timeZone:'UTC'})}`;
  }
  const labels = {
    today:'за сьогодні',
    weekToDate:'з початку тижня',
    previousWeek:'за минулий тиждень',
    monthToDate:'з початку місяця',
    previousMonth:'за минулий місяць',
    sinceRestructure:'з 01.05',
    all:'за весь період'
  };
  return labels[app.period] || 'за період';
}

function piePoint(cx, cy, radius, percent) {
  const angle = percent / 100 * 360 - 90;
  const radians = angle * Math.PI / 180;
  return {x:cx + radius * Math.cos(radians), y:cy + radius * Math.sin(radians)};
}

function pieSectorPath(startPercent, endPercent) {
  const start = piePoint(50, 50, 50, startPercent);
  const end = piePoint(50, 50, 50, endPercent);
  const largeArc = endPercent - startPercent > 50 ? 1 : 0;
  return `M 50 50 L ${start.x.toFixed(3)} ${start.y.toFixed(3)} A 50 50 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)} Z`;
}

function renderPie(element, segments, titleFn) {
  if (!element) return;
  const visible = segments.filter(segment => Number(segment.value) > 0);
  const total = sum(visible, segment => segment.value);
  if (!total) {
    element.style.background = '#f6f6f6';
    element.innerHTML = '';
    element.title = 'Немає даних за вибраний період';
    return;
  }
  let cursor = 0;
  const stops = [];
  const paths = [];
  for (const segment of visible) {
    const start = cursor;
    cursor += Number(segment.value) / total * 100;
    stops.push(`${segment.color} ${start.toFixed(3)}% ${cursor.toFixed(3)}%`);
    const share = Number(segment.value) / total * 100;
    const title = titleFn ? titleFn(segment, share, total) : `${segment.label}: ${segment.value}`;
    paths.push(`<path d="${pieSectorPath(start, cursor)}" fill="rgba(255,255,255,0.001)"><title>${esc(title)}</title></path>`);
  }
  element.style.background = `conic-gradient(${stops.join(',')})`;
  element.innerHTML = `<svg class="pie-hit-map" viewBox="0 0 100 100" aria-hidden="true">${paths.join('')}</svg>`;
  element.removeAttribute('title');
}

function renderDashboardOperationalPies(selected) {
  const completed = selected.filter(flight => flight.status === 'completed');
  const flightTypeMeta = {
    charter:{label:'Charter', color:'#f39a0a'},
    free:{label:'Free', color:'#8b8b8b'},
    schedule:{label:'Schedule', color:'#55ad55'}
  };
  const typeCounts = {charter:0, free:0, schedule:0};
  completed.forEach(flight => typeCounts[flightOperation(flight).key] = (typeCounts[flightOperation(flight).key] || 0) + 1);
  const flightTypeSegments = ['charter','free','schedule'].map(key => ({
    key,
    label:flightTypeMeta[key].label,
    color:flightTypeMeta[key].color,
    value:typeCounts[key] || 0
  }));
  renderPie($('#dashboardFlightTypePie'), flightTypeSegments, (segment, share) =>
    `${segment.label}: ${segment.value} рейсів (${share.toFixed(1)}%)`
  );
  $('#dashboardFlightTypeLegend').innerHTML = flightTypeSegments.map((segment, index) =>
    `${index === 2 ? '<br>' : ''}<span class="flight-type-badge" style="background:${segment.color}" title="${esc(`${segment.label}: ${segment.value} рейсів`)}">${esc(segment.label)}</span>`
  ).join('');

  const aircraftPalette = ['#4f7fd4','#54a85b','#f39a0a','#9a75c9','#37afb3','#d55353','#9a9a9a','#d5a52b','#6f8ec9','#c36aa0'];
  const aircraftMap = new Map();
  completed.forEach(flight => {
    const icao = String(flight.aircraft?.icao || '—').toUpperCase();
    const current = aircraftMap.get(icao) || {icao, name:flight.aircraft?.name || icao, value:0};
    current.value += 1;
    aircraftMap.set(icao, current);
  });
  const aircraftSegments = [...aircraftMap.values()]
    .sort((a,b) => b.value - a.value || a.icao.localeCompare(b.icao))
    .slice(0,8)
    .map((item,index) => ({...item, label:item.icao, color:aircraftPalette[index % aircraftPalette.length]}));
  renderPie($('#dashboardAircraftTypePie'), aircraftSegments, (segment, share) =>
    `${segment.icao} · ${segment.name}: ${segment.value} рейсів (${share.toFixed(1)}%)`
  );
  $('#dashboardAircraftTypeLegend').innerHTML = aircraftSegments.map(segment =>
    `<span class="aircraft-type-badge" style="background:${segment.color}" title="${esc(`${segment.icao} · ${segment.name}: ${segment.value} рейсів`)}">${esc(segment.icao)}</span>`
  ).join('');
}

function renderDashboardFinance(selected) {
  const result = dashboardFinanceData(selected, periodBounds(app.period));
  if (!result) return;
  renderPie($('#dashboardFinancePie'), result.categories.map(([label,value,color]) => ({label,value,color})), (segment, share) =>
    `${segment.label}: ${money(segment.value)} (${share.toFixed(1)}%)`
  );
  const approximateLabels = [];
  const expenseLabels = new Set(['Маршрути для регулярки','Аеропортові збори','Хендлінг','Флот (лізинг)',...approximateLabels,'Пальне','Зарплата пілотам','Зарплата бортпровідникам','Штрафи та інциденти','Моральні компенсації / Пошкоджений вантаж','Страхування']);
  $('#dashboardFinanceLegend').innerHTML = result.categories.map(([label,value,color]) => {
    const approximate = approximateLabels.includes(label) ? ' ≈' : '';
    const specialClass = label === 'Штрафи та інциденти' ? ' finance-special-first' : '';
    const amount = `${expenseLabels.has(label) && value ? '−' : ''}${compactMoney(value)}`;
    return `<div class="${specialClass.trim()}"><strong>${amount}</strong><i class="finance-dot" style="background:${color}"></i><span>${label}${approximate}</span></div>`;
  }).join('') + `<div class="finance-total"><strong class="${result.balance>=0?'positive':'negative'}">${money(result.balance,true)}</strong><span></span><span></span></div>`;
  $('#dashboardFinancePeriod').textContent = periodLabel();
  renderDashboardOperationalPies(selected);
}

function aggregatePilotFlights(flights) {
  const map = new Map();
  for (const flight of flights) {
    const id = flight.pilot.id;
    if (!map.has(id)) map.set(id, { id, name: flight.pilot.name, role: 'Пілот', flights: [] });
    map.get(id).flights.push(flight);
  }
  return [...map.values()].map(pilot => {
    const completed = pilot.flights.filter(f => f.status === 'completed');
    const ratings = completed.map(f => Number(f.rating)).filter(v => v > 0);
    const aircraft = favorite(completed, f => f.aircraft.icao);
    const route = favorite(completed, f => `${f.departure.icao} → ${f.arrival.icao}`);
    const latest = [...pilot.flights].sort((a, b) => dateOf(b) - dateOf(a))[0];
    return {
      ...pilot,
      completed: completed.length,
      failed: pilot.flights.length - completed.length,
      minutes: sum(completed, f => f.times.durationMinutes),
      balance: sum(pilot.flights, pilotCompanyBalance),
      salary: sum(pilot.flights, pilotPay),
      rating: ratings.length ? sum(ratings, v => v) / ratings.length : 0,
      aircraft: aircraft ? completed.find(f => f.aircraft.icao === aircraft.key)?.aircraft : null,
      aircraftFlights: aircraft?.count || 0,
      route: route?.key || '—',
      latest
    };
  });
}

function favorite(items, keyFn) {
  const counts = new Map();
  items.forEach(item => counts.set(keyFn(item), (counts.get(keyFn(item)) || 0) + 1));
  return [...counts].map(([key, count]) => ({key, count})).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))[0] || null;
}

function sum(items, valueFn) {
  return items.reduce((total, item) => total + (Number(valueFn(item)) || 0), 0);
}

const metricInfo = {
  hours: { label: 'Наліт', value: p => p.minutes, display: p => formatMinutes(p.minutes) },
  balance: { label: 'Прибуток АК', value: p => p.balance, display: p => money(p.balance, true) },
  salary: { label: 'Зарплата*', value: p => p.salary, display: p => money(p.salary) },
  rating: { label: 'Сер. рейтинг', value: p => p.rating, display: p => p.rating ? p.rating.toFixed(2) : '—' }
};

function pilotCardsRatingClass(rating) {
  const value = Number(rating) || 0;
  if (value >= 10) return 'rating-perfect';
  if (value >= 9) return 'rating-9';
  if (value >= 8) return 'rating-8';
  if (value >= 7) return 'rating-7';
  if (value >= 6) return 'rating-6';
  if (value >= 5) return 'rating-5';
  return value > 0 ? 'rating-low' : 'rating-none';
}

function pilotCardsPeriodLabel(period = app.pilotsPeriod) {
  if (String(period || '').startsWith('month:')) {
    const date = pilotCardsPeriodMonthStart(period);
    if (date) return `${String(date.getUTCMonth() + 1).padStart(2,'0')}.${date.getUTCFullYear()}`;
  }
  if (period === 'previousMonth') {
    const date = pilotCardsPeriodMonthStart(period);
    return `Минулий місяць (${String((date?.getUTCMonth() ?? 0) + 1).padStart(2,'0')})`;
  }
  const labels = {
    today:'За сьогодні (з 00:00 UTC)',
    weekToDate:'З початку тижня',
    previousWeek:'Минулий тиждень',
    monthToDate:'З початку місяця',
    previousMonth:'Минулий місяць',
    sinceRestructure:'з 01.05',
    all:'Весь період'
  };
  return labels[period] || 'Весь період';
}

function pilotCardsPeriodMonthStart(period) {
  const now = app.referenceNow || new Date();
  if (period === 'previousMonth') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  if (!String(period || '').startsWith('month:')) return null;
  const [year, month] = String(period).slice(6).split('-').map(Number);
  if (!year || !month) return null;
  return new Date(Date.UTC(year, month - 1, 1));
}

function pilotCardsMonthKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2,'0')}`;
}

function pilotCardsMonthShortLabel(date) {
  const month = date.toLocaleDateString('uk-UA', {month:'short', timeZone:'UTC'}).replace('.', '').toUpperCase().slice(0,3);
  return `${month} ${String(date.getUTCFullYear()).slice(-2)}`;
}

function pilotCardsPeriodOptions() {
  const completedDates = app.flights
    .filter(flight => flight.status === 'completed')
    .map(dateOf)
    .filter(date => !Number.isNaN(date.getTime()));
  const now = app.referenceNow || new Date();
  const current = pilotCardsMonthStart(now);
  const first = completedDates.length
    ? pilotCardsMonthStart(new Date(Math.min(...completedDates.map(date => date.getTime()))))
    : new Date(Date.UTC(2026,0,1));
  const previous = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1));
  const options = [['monthToDate','З початку місяця']];
  for (let cursor = previous; cursor >= first; cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - 1, 1))) {
    const key = cursor.getTime() === previous.getTime()
      ? 'previousMonth'
      : `month:${pilotCardsMonthKey(cursor)}`;
    const label = `${String(cursor.getUTCMonth() + 1).padStart(2,'0')}.${cursor.getUTCFullYear()}`;
    options.push([key,label]);
  }
  options.push(['all','Весь період']);
  return options;
}

function pilotCardSummary(pilot) {
  const completed = pilot.flights.filter(flight => flight.status === 'completed');
  const ratings = completed.map(flight => Number(flight.rating)).filter(value => value > 0);
  const first = [...completed].sort((a,b) => dateOf(a) - dateOf(b))[0] || null;
  const last = [...completed].sort((a,b) => dateOf(b) - dateOf(a))[0] || null;
  const avatarFlight = [...pilot.flights].reverse().find(flight => flight.pilot?.avatar) || pilot.flights[0];
  return {
    ...pilot,
    completedFlights:completed,
    first,
    last,
    avatar:avatarFlight?.pilot?.avatar || 'default',
    rating:ratings.length ? sum(ratings, value => value) / ratings.length : 0,
    minutes:sum(completed, flight => flight.times.durationMinutes),
    companyProfit:sum(completed, flight => directFlightFinance(flight).companyProfit),
    salary:sum(completed, pilotPay)
  };
}

function pilotCardLiveMedals(pilots) {
  const medalMap = new Map(pilots.map(pilot => [pilot.id, 0]));
  const ranked = [
    pilot => pilot.minutes,
    pilot => pilot.completedFlights.length,
    pilot => pilot.rating,
    pilot => pilot.companyProfit,
    pilot => pilot.salary
  ];
  ranked.forEach(valueFn => {
    [...pilots]
      .filter(pilot => pilot.completedFlights.length >= 10 && valueFn(pilot) > 0)
      .sort((a,b) => valueFn(b) - valueFn(a) || a.name.localeCompare(b.name,'uk'))
      .slice(0,3)
      .forEach(pilot => medalMap.set(pilot.id, (medalMap.get(pilot.id) || 0) + 1));
  });
  return medalMap;
}

function pilotCardsMonthStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function pilotCardsMonthLabel(date) {
  return date.toLocaleDateString('uk-UA', {month:'long', year:'numeric', timeZone:'UTC'});
}
const PILOT_CARDS_TOP_LIVE_THRESHOLD = 3;
const PILOT_CARDS_TOP_LIVE_DEFS = [
  {category:'hot', emoji:'🥧', label:'ТОП Гарячі пиріжки', shortLabel:'HUSTLE'},
  {category:'cash', emoji:'💸', label:'ТОП Підняти кеш', shortLabel:'CASH'},
  {category:'returnRoute', emoji:'🔁', label:'ТОП Повернув на маршрут', shortLabel:'ROUTE'},
  {category:'idle', emoji:'🧰', label:'ТОП Вивів з простоя', shortLabel:'SAVE'}
];

function pilotCardsTopLiveFlightWord(count) {
  const n = Math.abs(Number(count) || 0);
  if (n % 10 === 1 && n % 100 !== 11) return 'рейс';
  if ([2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100)) return 'рейси';
  return 'рейсів';
}

function pilotCardsTopLiveBonusRecords() {
  const flights = app.guaranteedBonuses?.flights && typeof app.guaranteedBonuses.flights === 'object' ? app.guaranteedBonuses.flights : {};
  return Object.entries(flights)
    .map(([flightId, record]) => ({flightId, record}))
    .filter(({record}) => record && record.status === 'earned' && record.pie === true && record.pilotId && record.pieType);
}

function pilotCardsTopLiveBonusDate(record) {
  const date = new Date(record?.updatedAt || record?.earnedAt || record?.closedAt || record?.completedAt || '');
  return Number.isFinite(date.getTime()) ? date : null;
}

function pilotCardsTopLiveSignature() {
  return pilotCardsTopLiveBonusRecords()
    .map(({flightId, record}) => [flightId, record.pilotId, record.pieType, record.status, record.updatedAt || ''].join(':'))
    .sort()
    .join('|');
}

function pilotCardsPilotNameById(pilotId) {
  const id = String(pilotId || '').trim();
  if (!id) return 'Пілот';
  const flight = (app.flights || []).find(item => String(item?.pilot?.id || '').trim() === id);
  const name = String(flight?.pilot?.name || flight?.pilot?.fullname || '').trim();
  return name || id;
}

function pilotCardsTopLiveAwardsForMonth(monthStart, isCurrent) {
  const monthKey = pilotCardsMonthKey(monthStart);
  const defs = new Map(PILOT_CARDS_TOP_LIVE_DEFS.map(def => [def.category, def]));
  const grouped = new Map();
  pilotCardsTopLiveBonusRecords().forEach(({flightId, record}) => {
    const def = defs.get(String(record.pieType || ''));
    if (!def) return;
    const date = pilotCardsTopLiveBonusDate(record);
    if (!date || pilotCardsMonthKey(pilotCardsMonthStart(date)) !== monthKey) return;
    const pilotId = String(record.pilotId || '').trim();
    const key = `${def.category}|${pilotId}`;
    const item = grouped.get(key) || {definition:def, pilotId, count:0, flights:new Set(), latest:0};
    const uniqueFlight = String(flightId || record.flightId || record.id || `${pilotId}-${def.category}-${record.piePoolKey || record.route || ''}`);
    if (item.flights.has(uniqueFlight)) return;
    item.flights.add(uniqueFlight);
    item.count += 1;
    item.latest = Math.max(item.latest, date.getTime());
    grouped.set(key, item);
  });
  const byCategory = new Map();
  grouped.forEach(item => {
    const list = byCategory.get(item.definition.category) || [];
    list.push(item);
    byCategory.set(item.definition.category, list);
  });
  return [...byCategory.values()].map(list => {
    const ranked = list.sort((a,b) => b.count - a.count || b.latest - a.latest || a.pilotId.localeCompare(b.pilotId));
    const winner = ranked[0];
    if (!winner) return null;
    if (!isCurrent && winner.count < PILOT_CARDS_TOP_LIVE_THRESHOLD) return null;
    const runnerUp = ranked.find(item => item.pilotId !== winner.pilotId) || null;
    const countText = isCurrent
      ? `${winner.count} ${pilotCardsTopLiveFlightWord(winner.count)} (мінімум ${PILOT_CARDS_TOP_LIVE_THRESHOLD} для нагороди)`
      : `${winner.count} ${pilotCardsTopLiveFlightWord(winner.count)}`;
    return {
      key:`top-${winner.definition.category}`,
      emoji:winner.definition.emoji,
      label:winner.definition.label,
      month:pilotCardsMonthLabel(monthStart),
      monthShort:winner.definition.shortLabel,
      monthKey,
      awardDate:pilotCardsNextAwardDate(monthStart),
      value:winner.count,
      formatted:countText,
      pilotId:winner.pilotId,
      runnerUp:runnerUp ? {id:runnerUp.pilotId, name:pilotCardsPilotNameById(runnerUp.pilotId), value:runnerUp.count, formatted:`${runnerUp.count} ${pilotCardsTopLiveFlightWord(runnerUp.count)}`} : null
    };
  }).filter(Boolean);
}

function pilotCardsNextAwardDate(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
    .toLocaleDateString('uk-UA', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC'});
}

function pilotCardsCleanQuality(flights) {
  const eligible = flights.filter(flight => Number(flight.rating) > 0 && !flight.operations?.emergency);
  let clean = 0;
  eligible.forEach(flight => {
    const finance = directFlightFinance(flight);
    const pay = finance.pilotPay || {};
    const isClean = Math.max(0,Number(flight.finance?.penalties)||0) === 0
      && Math.max(0,Number(pay.delayDeduction)||0) === 0
      && Math.max(0,Number(pay.fdrPenalty)||0) === 0
      && Math.max(0,Number(pay.incidentLiability)||0) === 0
      && Math.max(0,Number(pay.insuranceLiability)||0) === 0
      && !pay.seriousIncident
      && Math.max(0,Number(pay.insuranceCase)||0) === 0;
    if (isClean) clean += 1;
  });
  return {
    eligible:eligible.length,
    clean,
    percent:eligible.length ? clean / eligible.length * 100 : 0
  };
}

function pilotCardsMonthSummary(pilotId, pilotFlights) {
  const completed = pilotFlights.filter(flight => flight.status === 'completed');
  const rated = completed.filter(flight => Number(flight.rating) > 0 && !flight.operations?.emergency);
  const finances = completed.map(flight => directFlightFinance(flight));
  return {
    id:pilotId,
    name:completed[0]?.pilot?.name || pilotFlights[0]?.pilot?.name || '',
    flights:completed.length,
    ratedFlights:rated.length,
    minutes:sum(completed, flight => flight.times.durationMinutes),
    rating:rated.length ? sum(rated, flight => Number(flight.rating) || 0) / rated.length : 0,
    companyProfit:sum(finances, finance => finance.companyProfit),
    salary:sum(completed, pilotPay),
    difficulty:completed.length ? sum(completed, flight => aircraftCoefficient(flight.aircraft?.icao, flight.flightType)) / completed.length : 0,
    scheduledFlights:completed.filter(flight => Boolean(flight.operations?.scheduled)).length,
    charterFlights:completed.filter(flight => Boolean(flight.operations?.charter)).length,
    quality:pilotCardsCleanQuality(completed)
  };
}

function buildPilotCardsMonthlyCache() {
  const completed = app.flights.filter(flight => flight.status === 'completed' && flight.pilot?.id);
  const latest = completed.reduce((max, flight) => Math.max(max, dateOf(flight).getTime() || 0), 0);
  const earned = new Map();
  const pending = new Map();
  const monthAwards = new Map();
  const currentMonth = pilotCardsMonthStart(app.referenceNow || new Date());
  const cacheKey = `${completed.length}:${latest}:${pilotCardsMonthKey(currentMonth)}:${pilotCardsTopLiveSignature()}`;
  if (pilotCardsMonthlyCache?.cacheKey === cacheKey) return pilotCardsMonthlyCache;
  const byMonth = new Map();
  completed.forEach(flight => {
    const date = dateOf(flight);
    const monthStart = pilotCardsMonthStart(date);
    const key = pilotCardsMonthKey(monthStart);
    if (!byMonth.has(key)) byMonth.set(key, {monthStart, flights:[]});
    byMonth.get(key).flights.push(flight);
  });
  const currentMonthKey = pilotCardsMonthKey(currentMonth);
  if (!byMonth.has(currentMonthKey)) byMonth.set(currentMonthKey, {monthStart:currentMonth, flights:[]});

  const definitions = [
    {key:'hours', emoji:'⏱️', label:'Найбільший наліт', value:item=>item.minutes, format:value=>formatMinutes(value), eligible:item=>item.minutes>0},
    {key:'flights', emoji:'🛫', label:'Найбільша кількість рейсів', value:item=>item.flights, format:value=>`${value} рейсів`, eligible:item=>item.flights>0},
    {key:'rating', emoji:'✅', label:'Найвищий середній рейтинг', value:item=>item.rating, format:value=>value.toFixed(2), eligible:item=>item.ratedFlights>=10},
    {key:'profit', emoji:'💵', label:'Найбільший прибуток авіакомпанії', value:item=>item.companyProfit, format:value=>money(value,true), eligible:item=>item.companyProfit>0},
    {key:'salary', emoji:'👷', label:'Найбільша зарплата пілота', value:item=>item.salary, format:value=>money(value,true), eligible:item=>item.salary>0},
    {key:'difficulty', emoji:'⚙️', label:'Найвища середня складність літака', value:item=>item.difficulty, format:value=>value.toFixed(2), eligible:item=>item.difficulty>0},
    {key:'clean', emoji:'🧑‍✈️', label:'Найбільший відсоток польотів без штрафів', value:item=>item.quality.percent, format:(value,item)=>`${value.toFixed(0)}% (${item.quality.clean}/${item.quality.eligible})`, eligible:item=>item.quality.eligible>=10},
    {key:'scheduleFlights', emoji:'📅', label:'Найбільше schedule-рейсів', value:item=>item.scheduledFlights, format:value=>`${value} рейсів`, eligible:item=>item.scheduledFlights>=5},
    {key:'charterFlights', emoji:'📅', label:'Найбільше charter-рейсів', value:item=>item.charterFlights, format:value=>`${value} рейсів`, eligible:item=>item.charterFlights>=5}
  ];

  byMonth.forEach(({monthStart, flights}) => {
    const pilotGroups = new Map();
    flights.forEach(flight => {
      const list = pilotGroups.get(flight.pilot.id) || [];
      list.push(flight);
      pilotGroups.set(flight.pilot.id, list);
    });
    const candidates = [...pilotGroups.entries()]
      .map(([pilotId, pilotFlights]) => pilotCardsMonthSummary(pilotId, pilotFlights))
      .filter(item => item.flights > 0);
    const isCurrent = monthStart.getTime() === currentMonth.getTime();
    definitions.forEach(definition => {
      const ranked = candidates
        .filter(item => definition.eligible(item))
        .sort((a,b) => definition.value(b) - definition.value(a) || b.flights - a.flights || a.name.localeCompare(b.name,'uk'));
      const winner = ranked[0];
      if (!winner) return;
      const runnerUp = ranked.find(item => item.id !== winner.id) || null;
      const award = {
        key:definition.key,
        emoji:definition.emoji,
        label:definition.label,
        month:pilotCardsMonthLabel(monthStart),
        monthShort:pilotCardsMonthShortLabel(monthStart),
        monthKey:pilotCardsMonthKey(monthStart),
        awardDate:pilotCardsNextAwardDate(monthStart),
        value:definition.value(winner),
        formatted:definition.format(definition.value(winner), winner),
        runnerUp:runnerUp ? {
          id:runnerUp.id,
          name:runnerUp.name,
          value:definition.value(runnerUp),
          formatted:definition.format(definition.value(runnerUp), runnerUp)
        } : null
      };
      const target = isCurrent ? pending : earned;
      const current = target.get(winner.id) || [];
      current.push(award);
      target.set(winner.id, current);
      if (!isCurrent) {
        const monthMap = monthAwards.get(award.monthKey) || new Map();
        const monthPilotAwards = monthMap.get(winner.id) || [];
        monthPilotAwards.push(award);
        monthMap.set(winner.id, monthPilotAwards);
        monthAwards.set(award.monthKey, monthMap);
      }
    });
    pilotCardsTopLiveAwardsForMonth(monthStart, isCurrent).forEach(award => {
      const target = isCurrent ? pending : earned;
      const current = target.get(award.pilotId) || [];
      current.push(award);
      target.set(award.pilotId, current);
      if (!isCurrent) {
        const monthMap = monthAwards.get(award.monthKey) || new Map();
        const monthPilotAwards = monthMap.get(award.pilotId) || [];
        monthPilotAwards.push(award);
        monthMap.set(award.pilotId, monthPilotAwards);
        monthAwards.set(award.monthKey, monthMap);
      }
    });
  });

  pilotCardsMonthlyCache = {cacheKey, earned, pending, monthAwards};
  return pilotCardsMonthlyCache;
}

function pilotCardPendingIcon(pending) {
  if (pending.length > 1) return `<b class="multi">${pending.length}</b>`;
  if (pending[0]?.key === 'top-hot') return `<b class="pilot-card-pyrih-icon"><img src="assets/icons/pyrih.png" alt="Пиріжки"></b>`;
  const emoji = pending[0]?.emoji || '';
  const allowed = new Set(['✅','⏱️','👷','🧑‍✈️','🛫','💵','💸','⚙️','🥧','🔁','🧰']);
  return `<b>${allowed.has(emoji) ? emoji : '🛫'}</b>`;
}

function pilotCardAwardTooltipLine(award) {
  return `• ${esc(award.label)}<br><span class="tooltip-award-month">${esc(award.month)}</span><br><span class="tooltip-award-value">${esc(award.formatted)} за місяць</span>`;
}

function pilotCardPastAwardsTooltip(awards, specific = false) {
  if (!awards.length) return '';
  const header = specific
    ? `Пілот отримав ${awards.length} ${awards.length === 1 ? 'нагороду' : 'нагороди'} за ${esc(awards[0].month)}:`
    : `Пілот вже отримав ${awards.length} нагород за минулі періоди:`;
  return `<div><strong>${header}</strong><br>${awards.map(pilotCardAwardTooltipLine).join('<br>')}</div>`;
}

function pilotCardLiveAwardsTooltip(awards) {
  if (!awards.length) return '';
  const month = awards[0].month;
  const header = awards.length === 1
    ? `Пілот поки що лідирує у битві за нагороду за ${esc(month)}:`
    : `Пілот поки що лідирує у битві за нагородами за ${esc(month)}:`;
  const rows = awards.map(award => {
    const chase = award.runnerUp
      ? `але його переслідує ${esc(award.runnerUp.name)} з ${esc(award.runnerUp.formatted)}.`
      : 'і його ніхто не переслідує.';
    return `${pilotCardAwardTooltipLine(award)}<br>${chase}`;
  });
  return `<div><strong>${header}</strong><br>${rows.join('<br><br>')}</div>`;
}

function pilotCardDiamondHtml(kind, awards, tooltip, centerText = null, extraClass = '') {
  if (!awards.length) return '';
  const isLive = kind === 'pending';
  const icon = isLive
    ? pilotCardPendingIcon(awards)
    : (centerText ? `<b${awards.length > 1 ? ' class="multi"' : ''}>${awards.length > 1 ? awards.length : '↩'}</b>` : `<b>↩</b>`);
  const text = centerText || (isLive ? 'LIVE' : String(awards.length));
  return `<span class="pilot-card-diamond ${kind} ${extraClass}" data-award-tooltip="${esc(tooltip)}"><i></i>${icon}<span>${esc(text)}</span><em>🥇</em></span>`;
}

function pilotCardAwardsHtml(pilot, period = app.pilotsPeriod) {
  const monthly = buildPilotCardsMonthlyCache();
  const earned = monthly.earned.get(pilot.id) || [];
  const pending = monthly.pending.get(pilot.id) || [];
  const selectedMonth = pilotCardsPeriodMonthStart(period);
  const selectedMonthAwards = selectedMonth ? (monthly.monthAwards.get(pilotCardsMonthKey(selectedMonth))?.get(pilot.id) || []) : [];
  const showLive = period === 'monthToDate';
  const pieces = [];
  const aircraftAwards = window.UCAAPilotProfile?.cardAircraftAwardsHtml?.(pilot.id) || '';
  if (aircraftAwards) pieces.push(aircraftAwards);
  const specialAwards = showLive ? (window.UCAAPilotProfile?.cardSpecialAwardsHtml?.(pilot.id) || '') : '';
  if (specialAwards) pieces.push(specialAwards);
  if (selectedMonthAwards.length > 0) {
    pieces.push(pilotCardDiamondHtml('earned', selectedMonthAwards, pilotCardPastAwardsTooltip(selectedMonthAwards, true), selectedMonthAwards[0].monthShort, 'month-specific'));
  } else if (!selectedMonth && earned.length > 0) {
    pieces.push(pilotCardDiamondHtml('earned', earned, pilotCardPastAwardsTooltip(earned, false)));
  }
  if (showLive && pending.length > 0) pieces.push(pilotCardDiamondHtml('pending', pending, pilotCardLiveAwardsTooltip(pending)));
  return pieces.join('');
}

function wirePilotCardsAwardTooltips() {
  document.querySelector('#pilotCardsAwardTooltip')?.remove();
  const tooltip = document.createElement('div');
  tooltip.id = 'pilotCardsAwardTooltip';
  tooltip.className = 'profile-aircraft-award-tooltip';
  tooltip.hidden = true;
  document.body.appendChild(tooltip);
  const show = element => {
    tooltip.innerHTML = element.dataset.awardTooltip || '';
    tooltip.hidden = false;
    const rect = element.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    tooltip.style.left = `${Math.min(window.innerWidth - width - 8, Math.max(8, rect.left + rect.width / 2 - width / 2))}px`;
    tooltip.style.top = `${Math.min(window.innerHeight - height - 8, Math.max(8, rect.bottom + 6))}px`;
  };
  const hide = () => { tooltip.hidden = true; };
  $$('#pilotsView [data-award-tooltip]').forEach(element => {
    if (element.title) {
      element.dataset.nativeTitle = element.title;
      element.removeAttribute('title');
    }
    element.addEventListener('mouseenter', () => show(element));
    element.addEventListener('mouseleave', hide);
  });
}

function renderPilotsCardsPage() {
  const view = $('#pilotsView');
  if (!view) return;
  const period = app.pilotsPeriod || 'all';
  const periodFlights = flightsForPeriod(period);
  const lifetimeRows = new Map(
    aggregatePilotFlights(app.flights).map(pilot => [pilot.id, pilotCardSummary(pilot)])
  );
  const pilotRows = aggregatePilotFlights(periodFlights)
    .filter(pilot => pilot.completed > 0)
    .map(pilotCardSummary)
    .sort((a,b) => b.completedFlights.length - a.completedFlights.length || b.minutes - a.minutes || a.name.localeCompare(b.name,'uk'));
  const periodButtons = pilotCardsPeriodOptions();
  view.innerHTML = `<section class="bar pilots-period-bar"><h2>ПЕРІОД:</h2><div class="periods pilots-period-first" aria-label="Період сторінки пілотів">${periodButtons.slice(0,1).map(([key,label]) => `<button data-pilots-period="${key}" class="${period===key?'active':''}">${label}</button>`).join('')}</div><div class="pilots-active-count" style="font-size:16px;">Літало: <strong>${pilotRows.length}</strong></div><div class="periods pilots-period-more">${periodButtons.slice(1).map(([key,label]) => `<button data-pilots-period="${key}" class="${period===key?'active':''}">${label}</button>`).join('')}</div></section><div id="pilotCardsGrid" class="pilot-cards-grid">${pilotRows.length ? pilotRows.map((pilot,index) => {
    const rating = pilot.rating ? pilot.rating.toFixed(2) : '—';
    const hours = Math.round(pilot.minutes / 60);
    const awards = pilotCardAwardsHtml(pilot, period);
    const awardsBlock = awards ? `<div class="pilot-card-awards">${awards}</div>` : '';
    const lifetime = lifetimeRows.get(pilot.id) || pilot;
    return `<article class="pilot-card" data-pilot-id="${esc(pilot.id)}"><div class="pilot-card-row pilot-card-row-open pilot-card-name"><span class="pilot-card-rank">#${index+1}</span> ${pilotNameWithStreak(pilot)}</div><div class="pilot-card-row pilot-card-row-open pilot-card-visual-row"><div class="pilot-card-main"><img class="pilot-card-avatar" data-kpg-avatar="${esc(pilot.id)}" src="${esc(pilotAvatarUrl(pilot.avatar))}" alt="${esc(pilot.name)}" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';this.src='https://newsky.app/api/pilot/avatar/default'}"></div><div class="pilot-card-stats"><div class="pilot-card-side">${pilot.completedFlights.length}<small>рейсів</small></div><div class="pilot-card-rating"><span class="rating-badge ${pilotCardsRatingClass(pilot.rating)}">${rating}</span></div><div class="pilot-card-side">${hours}<small>годин</small></div></div></div><div class="pilot-card-row pilot-card-row-open pilot-card-money">Прибуток АК: <span class="${pilot.companyProfit>=0?'positive':'negative'}">${money(pilot.companyProfit,true)}</span><br>Зарплата: ${money(pilot.salary)}</div><div class="pilot-card-row pilot-card-awards">${awards}</div><div class="pilot-card-row pilot-card-dates">Перший політ: ${lifetime.first?dateOf(lifetime.first).toLocaleDateString('uk-UA',{timeZone:'UTC'}):'—'}<br>Крайній політ: ${lifetime.last?dateOf(lifetime.last).toLocaleDateString('uk-UA',{timeZone:'UTC'}):'—'}</div></article>`;
  }).join('') : `<div class="loading">За період «${esc(pilotCardsPeriodLabel(period))}» завершених рейсів немає</div>`}</div>`;
  $$('#pilotsView [data-pilots-period]').forEach(button => button.onclick = () => {
    app.pilotsPeriod = button.dataset.pilotsPeriod || 'all';
    renderPilotsCardsPage();
  });
  $$('#pilotsView .pilot-card').forEach(card => {
    card.removeAttribute('role');
    card.removeAttribute('tabindex');
    card.removeAttribute('title');
  });
  $$('#pilotsView .pilot-card-row-open').forEach(zone => {
    const card = zone.closest('.pilot-card');
    zone.tabIndex = 0;
    zone.setAttribute('role','button');
    zone.title ||= 'Відкрити профіль пілота';
    zone.onclick = () => showPilotProfile(card.dataset.pilotId);
    zone.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showPilotProfile(card.dataset.pilotId);
      }
    };
  });
  wirePilotCardsAwardTooltips();
}

function landingStats(flight) {
  for (const violation of flight.operations?.violations || []) {
    const title = String(violation?.title || '');
    const match = title.match(/([0-9.]+)G\s*\(([0-9.]+)\s*ft\/min/i);
    if (match) return `−${Math.round(Number(match[2]))} fpm / ${Number(match[1]).toFixed(2)} G`;
  }
  return '—';
}

function landingDetails(flight) {
  for (const violation of flight.operations?.violations || []) {
    const title = String(violation?.title || '');
    if (!/touchdown/i.test(title)) continue;
    const force = title.match(/([0-9.]+)G\s*\(([0-9.]+)\s*ft\/min/i);
    const threshold = title.match(/Distance from threshold:\s*([0-9.]+)m/i);
    const average = title.match(/Average centerline deviation:\s*([0-9.]+)m/i);
    const maximum = title.match(/Max centerline deviation:\s*([0-9.]+)m/i);
    const wind = title.match(/wind[^:<]*:\s*([^<]+)/i);
    const runway = title.match(/runway length:\s*([0-9.]+)m/i);
    return {g:force?Number(force[1]):null,fpm:force?Number(force[2]):null,threshold:threshold?Number(threshold[1]):null,average:average?Number(average[1]):null,maximum:maximum?Number(maximum[1]):null,wind:wind?.[1]||null,runway:runway?Number(runway[1]):null};
  }
  return {};
}

function violationPoints(violation) {
  return (Number(violation?.points ?? violation?.penalty?.points) || 0) / 100;
}

function insuranceIncidentLabel(flight) {
  const classify = title => {
    const value = String(title || '');
    if (/main gear collapse/i.test(value)) return 'Main gear collapse';
    if (/engine failure/i.test(value)) return 'Engine failure';
    if (/wing\/engine strike/i.test(value)) return 'Wing/engine strike';
    if (/tail strike/i.test(value)) return 'Tail strike';
    if (/crashed on landing/i.test(value)) return 'Crashed on landing';
    if (/MLW exceeded/i.test(value)) return 'MLW exceeded';
    if (/departed .*too early/i.test(value)) return 'Early departure';
    if (/flight delayed/i.test(value)) return 'Flight delay';
    return value.split(/[(:]/)[0].trim() || 'Серйозний інцидент';
  };
  const labels = (flight.operations?.violations || [])
    .filter(violation => Number(violation?.cash ?? violation?.penalty?.cash) > 0)
    .map(violation => classify(violation.title));
  return [...new Set(labels)].join(' + ') || 'Серйозний інцидент';
}

function incidentLabelWithTouchdown(flight, label) {
  const landing = landingDetails(flight);
  const details = [];
  if (Number.isFinite(landing.fpm) && Number.isFinite(landing.g)) {
    details.push(`−${Math.round(landing.fpm)} fpm / ${landing.g.toFixed(2)} G`);
  }
  const weather = flight.operations?.touchdownWeather;
  if (weather && Number.isFinite(Number(weather.windDir)) && Number.isFinite(Number(weather.windSpd))) {
    const direction = String(Math.round(Number(weather.windDir)) % 360).padStart(3, '0');
    const speed = Math.round(Number(weather.windSpd));
    const crosswind = Number.isFinite(Number(weather.crosswind)) ? Math.round(Math.abs(Number(weather.crosswind))) : null;
    details.push(`вітер ${direction}° / ${speed} kt${crosswind===null?'':`, crosswind ${crosswind} kt`}`);
  }
  return `${label}${details.length ? ` (${details.join(' · ')})` : ''}`;
}

function violationText(title) {
  return String(title||'').split(/<br\s*\/?>/i).map(esc).join('<br>');
}

function utcTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString('uk-UA',{timeZone:'UTC',hour:'2-digit',minute:'2-digit'});
}

function simulatorLabel(value) {
  const simulator = String(value||'').toLowerCase();
  if (simulator === 'xp') return 'XP11 / XP12';
  if (simulator === 'xp11') return 'XP11';
  if (simulator === 'xp12') return 'XP12';
  if (simulator === 'msfs') return 'MSFS 2020';
  if (simulator === 'msfs2024') return 'MSFS 2024';
  return value || '—';
}

function touchdownWindLabel(weather) {
  if (!weather || !Number.isFinite(Number(weather.windDir)) || !Number.isFinite(Number(weather.windSpd))) return '';
  const direction = String(Math.round(Number(weather.windDir)) % 360).padStart(3, '0');
  const speed = Math.round(Number(weather.windSpd));
  const crosswind = Number.isFinite(Number(weather.crosswind)) ? Math.round(Math.abs(Number(weather.crosswind))) : null;
  return `Wind on touchdown: ${direction}В° / ${speed} kt${crosswind===null?'':` (crosswind ${crosswind} kt)`}`;
}

function directFlightFinance(flight) {
  const insurancePayout = pilotInsuranceCoverage.get(flight) || 0;
  const pilotPay = window.UCAAPilotPay.breakdown(flight, insurancePayout, app.flights);
  const guaranteedBonus = guaranteedBonusAmountForFlight(flight);
  if (guaranteedBonus) {
    pilotPay.guaranteedBonus = guaranteedBonus;
    pilotPay.total = (Number(pilotPay.total) || 0) + guaranteedBonus;
  }
  const direct = {insurancePayout, pilotPay, ...window.UCAAIncidentCompensation.breakdown(flight, insurancePayout, app.flights)};
  if (guaranteedBonus) {
    direct.guaranteedBonus = guaranteedBonus;
    direct.pilotSalary = (Number(direct.pilotSalary) || 0) + guaranteedBonus;
    direct.companyProfit = Number(direct.companyProfit) || 0;
  }
  return direct;
}

function financeDetailRow(label, value, color, expense = false, note = '', noteOnNewLine = false, title = '') {
  const noteHtml = note ? String(note).split('\n').map((line,index) =>
    `<small class="finance-row-note${index||noteOnNewLine?' finance-row-note-break':''}">${esc(line)}</small>`
  ).join('') : '';
  const titleAttr = title ? ` title="${tip(title)}"` : '';
  return `<div class="flight-finance-row"${titleAttr}><i class="finance-dot" style="background:${color}"></i><span>${esc(label)}${noteHtml}</span><strong class="${expense?'negative':'positive'}">${expense&&value?'−':''}${money(value)}</strong></div>`;
}

function guaranteedBudgetFinanceRow(value) {
  if (!value) return '';
  return `<div class="flight-finance-row" title="Ця сума покриває гарантовану премію з окремого бюджету, щоб вона не псувала прибуток конкретного рейсу."><i class="finance-dot" style="background:#b9b9b9"></i><span>Виділено з бюджету гарантованих премій</span><strong style="color:#666">${money(value)}</strong></div>`;
}

function pilotFinanceDetailRows(flight, direct) {
  const pay = direct.pilotPay;
  const grossSalary = Math.max(0, Number(pay?.salaryBeforeDeductions) || 0)
    + Math.max(0, Number(pay?.managementBonus) || 0)
    + Math.max(0, Number(pay?.guaranteedBonus) || 0);
  const deductions = Math.max(0, Number(pay?.totalDeductions) || 0);
  const salaryRow = `<div class="flight-finance-row"><i class="finance-dot" style="background:#e89ac7"></i><span>Зарплата пілота<button type="button" class="finance-pilot-profile-link" data-pilot-id="${esc(flight.pilot.id)}">${pilotNameWithStreak(flight.pilot)}</button></span><strong class="negative">${grossSalary?'−':''}${money(grossSalary)}</strong></div>`;
  const penaltyRow = deductions
    ? `<div class="flight-finance-row" title="Повна сума штрафів та особистої відповідальності пілота за цей рейс."><i class="finance-dot" style="background:#a45a7f"></i><span>Штраф пілота</span><strong class="positive">+${money(deductions)}</strong></div>`
    : '';
  return salaryRow + penaltyRow;
}

function penaltyDetailRow(flight, value) {
  const reason = insuranceIncidentLabel(flight);
  return `<div class="flight-finance-row"><i class="finance-dot" style="background:#d8333d"></i><span>Штрафи та інциденти<small class="finance-row-note">${esc(reason)}</small></span><strong class="negative">−${money(value)}</strong></div>`;
}

function flightFinanceDetails(flight) {
  const direct = directFlightFinance(flight);
  const guaranteedBonusBudget = Math.max(0, Number(direct.guaranteedBonus) || 0);
  const details = flight.finance.details || {};
  const tickets = Number(details.tickets) || 0;
  const cargo = Number(details.cargo) || 0;
  const revenue = Number(flight.finance.revenue) || 0;
  const otherRevenue = Math.max(0, revenue - tickets - cargo);
  const aircraft = Number(details.aircraft) || 0;
  const fuel = Number(details.fuel) || 0;
  const handling = Number(details.handling) || 0;
  const landing = Number(details.landing) || 0;
  const newSkyExpenses = Number(flight.finance.expenses) || 0;
  const otherExpenses = Math.max(0, newSkyExpenses - aircraft - fuel - handling - landing);
  const penalties = Number(flight.finance.penalties) || 0;
  const isCargo = String(flight.flightType).toLowerCase() === 'cargo';
  const passengerClasses = flight.operations?.passengersByClass || {};
  const passengerCount = Math.max(0, Number(flight.operations?.passengers) || 0);
  const cabinCrewCount = isCargo ? 1 : Math.ceil(passengerCount / 50);
  const cabinCrewHours = (Number(flight.times?.durationMinutes) || 0) / 60;
  const cabinCrewRate = 50;
  const cabinCrewLabel = isCargo
    ? 'Зарплата load manager'
    : `Зарплата ${cabinCrewCount} ${cabinCrewCount === 1 ? 'бортпровіднику' : 'бортпровідникам'}`;
  const cabinCrewTooltip = [
    isCargo
      ? 'Для cargo-рейсу рахуємо одного load manager на весь вантаж.'
      : `На кожні 50 пасажирів потрібен 1 бортпровідник: ${passengerCount} пас. → ${cabinCrewCount}.`,
    `Ставка: $${cabinCrewRate}/год.`,
    `Формула: ${cabinCrewCount} × ${cabinCrewHours.toLocaleString('uk-UA',{minimumFractionDigits:2,maximumFractionDigits:2})} год × $${cabinCrewRate}/год = ${money(direct.cabinSalary)}.`
  ];
  const averageTicketPrice = Number(flight.operations?.ticketPrice) || (passengerCount ? tickets / passengerCount : 0);
  const soldClasses = [
    ['економ', Number(passengerClasses.Y) || 0],
    ['бізнес', Number(passengerClasses.C) || 0],
    ['перший', Number(passengerClasses.F) || 0]
  ].filter(([,count]) => count > 0).map(([name,count]) => `${name} — ${count}`);
  const ticketLabel = `Квитки: ${passengerCount} продано`;
  const ticketNote = [
    soldClasses.length ? `з них ${soldClasses.join(', ')}` : '',
    averageTicketPrice ? `середня вартість 1 квитка: ${money(averageTicketPrice)}` : ''
  ].filter(Boolean).join('\n');
  const cargoWeightKg = Math.max(0, Number(flight.operations?.cargoWeightKg) || 0);
  const cargoPricePer100Kg = cargoWeightKg ? cargo / cargoWeightKg * 100 : 0;
  const cargoTonnes = cargoWeightKg
    ? (cargoWeightKg/1000).toLocaleString('uk-UA',{minimumFractionDigits:1,maximumFractionDigits:1})
    : '';
  const cargoLabel = cargoTonnes ? `Вантаж: ${cargoTonnes} тонни` : 'Вантаж';
  const cargoNote = cargoPricePer100Kg
    ? `вартість перевозки 100 кг вантажу: ${Math.round(cargoPricePer100Kg).toLocaleString('uk-UA')}$`
    : '';
  const fuelUsedKg = Math.max(0, Number(flight.operations?.fuel) || 0);
  const distanceKm = Math.max(0, Number(flight.operations?.distance) || 0) * 1.852;
  const fuelPer100Km = distanceKm ? fuelUsedKg * 100 / distanceKm : 0;
  const fuelNote = fuelUsedKg
    ? `${(fuelUsedKg/1000).toLocaleString('uk-UA',{minimumFractionDigits:1,maximumFractionDigits:1})} т${distanceKm?` на ${Math.round(distanceKm).toLocaleString('uk-UA')} км (${Math.round(fuelPer100Km).toLocaleString('uk-UA')} кг на 100 км)`:''}`
    : '';
  const routeAirports = `${flight.departure.icao}, ${flight.arrival.icao}`;
  const compensationLabel = direct.type?.mode === 'refund20'
    ? `${direct.type.label} (20% ${isCargo?'доходу від вантажу':'вартості квитків'})`
    : direct.type?.label;
  const compensationTooltip = [
    'Компенсація після серйозної події рейсу.',
    isCargo
      ? 'Для cargo це витрати на пошкоджений або проблемний вантаж.'
      : 'Для пасажирського рейсу це моральна компенсація або часткове повернення пасажирам.',
    direct.type?.label ? `Причина: ${direct.type.label}.` : ''
  ].filter(Boolean);
  const insurancePayoutTooltip = [
    'Страхове відшкодування — частина збитку за страховим випадком, яку покрила страхова.',
    'Сума обмежена доступним місячним страховим лімітом.',
    `У цьому рейсі страхова покрила: ${money(direct.insurancePayout)}.`
  ];
  const incomeRowItems = [
    tickets ? financeDetailRow(ticketLabel, tickets, '#82ca87', false, ticketNote) : '',
    cargo ? financeDetailRow(cargoLabel, cargo, '#67b878', false, cargoNote, true) : '',
    otherRevenue ? financeDetailRow('Інший дохід NewSky', otherRevenue, '#9bd29e') : '',
    direct.insurancePayout ? financeDetailRow('Страхове відшкодування', direct.insurancePayout, '#4b9f68', false, '', false, insurancePayoutTooltip) : ''
  ].filter(Boolean);
  if (guaranteedBonusBudget) incomeRowItems.push(guaranteedBudgetFinanceRow(guaranteedBonusBudget));
  const incomeRows = incomeRowItems.join('');
  const incomeSubtotal = incomeRowItems.length > 1
    ? `<div class="flight-finance-row flight-finance-subtotal"><span></span><span>Усього доходів</span><strong class="positive">${money(revenue + direct.insurancePayout + guaranteedBonusBudget)}</strong></div>`
    : '';
  const expenseRows = [
    aircraft ? financeDetailRow('Флот (лізинг)', aircraft, '#949dd1', true, flight.aircraft.icao) : '',
    fuel ? financeDetailRow('Пальне', fuel, '#ffd35a', true, fuelNote) : '',
    handling ? financeDetailRow('Хендлінг', handling, '#37afb3', true, routeAirports) : '',
    landing ? financeDetailRow('Аеропортові збори', landing, '#ffa62b', true, flight.arrival.icao) : '',
    otherExpenses ? financeDetailRow('Інші витрати NewSky', otherExpenses, '#999', true) : '',
    penalties ? penaltyDetailRow(flight, penalties) : '',
    direct.compensation ? financeDetailRow(compensationLabel, direct.compensation, '#ef9f76', true, '', false, compensationTooltip) : '',
    pilotFinanceDetailRows(flight, direct),
    financeDetailRow(cabinCrewLabel, direct.cabinSalary, '#d7a6e8', true, '', false, cabinCrewTooltip)
  ].join('');
  const totalExpenses = newSkyExpenses + penalties + direct.pilotSalary + direct.cabinSalary + direct.compensation;
  return `<div class="flight-info-section" style="margin-top:0">ДОХОДИ</div><div class="flight-finance-list">${incomeRows}${incomeSubtotal}</div><div class="flight-info-section">ВИТРАТИ</div><div class="flight-finance-list">${expenseRows}<div class="flight-finance-row flight-finance-subtotal"><span></span><span>Усього витрат</span><strong class="negative">−${money(totalExpenses)}</strong></div></div><div class="flight-finance-row flight-finance-result company-final-result" title="Місячна страхова плата й загальні витрати мережі враховуються у фінансовому колі, але не розподіляються між окремими рейсами."><span></span><span>Прибуток авіакомпанії</span><strong class="${direct.companyProfit>0?'positive':direct.companyProfit<0?'negative':''}">${money(direct.companyProfit,true)}</strong></div>`;
}

function pilotSalaryDetails(flight) {
  const payout = pilotInsuranceCoverage.get(flight) || 0;
  const pay = window.UCAAPilotPay.breakdown(flight, payout, app.flights);
  const guaranteedBonus = guaranteedBonusAmountForFlight(flight);
  const displayedTotal = (Number(pay.total) || 0) + guaranteedBonus;
  const routeText = flight.routeType === 'UA-UA'
    ? `× ${pay.routeK.toFixed(2)} (+25%, рейс у межах України)`
    : flight.routeType === 'UA-INT'
      ? `× ${pay.routeK.toFixed(2)} (+15%, рейс до/з України)`
      : '× 1.00 (міжнародний рейс поза Україною)';
  const aircraftPercent = Math.round((pay.aircraftK - 1) * 100);
  const onlinePercent = Math.round((pay.onlineK - 1) * 100);
  const routeBonus = pay.flightBasePay * (pay.routeK - 1);
  const aircraftBonus = pay.flightBasePay * pay.routeK * (pay.aircraftK - 1);
  const onlineBonus = pay.flightBasePay * pay.routeK * pay.aircraftK * (pay.onlineK - 1);
  const masteryDelta = pay.masteryAdjustment;
  const crosswindDelta = pay.crosswindAdjustment;
  const loyaltyRate = PAY_RULE.hourlyRate * pay.loyaltyK;
  const loyaltyBonus = loyaltyRate - PAY_RULE.hourlyRate;
  const regularityBonus = pay.effectiveHourlyRate - loyaltyRate;
  const baseRegularityK = Number(pay.baseRegularityK || pay.regularityK || 1);
  const streakDays = Number(pay.streakDays || 0);
  const streakK = Number(pay.streakK || 1);
  const streakText = streakDays >= 5 ? '5+ вогників' : streakDays > 0 ? `${streakDays} вогн${streakDays === 1 ? 'ик' : 'ики/иків'}` : 'без вогників';
  const regularityFormulaText = streakK > 1
    ? `× ${baseRegularityK.toFixed(2)} × ${streakK.toFixed(2)}`
    : `× ${baseRegularityK.toFixed(2)}`;
  const rateCapText = '';
  const loyaltyTooltip = [
    'Лояльність: коефіцієнт за стаж у авіакомпанії та загальну кількість завершених рейсів.',
    '×1,05 — від 1 дня в АК і від 1 рейсу.',
    '×1,10 — від 1 тижня і від 5 рейсів.',
    '×1,15 — від 2 тижнів і від 10 рейсів.',
    '×1,20 — від 1 місяця і від 15 рейсів.',
    '×1,25 — від 2 місяців і від 20 рейсів.',
    '×1,30 — від 3 місяців і від 30 рейсів.',
    '×1,35 — від 4 місяців і від 40 рейсів.',
    '×1,40 — від 5 місяців і від 50 рейсів.',
    '×1,45 — від 6 місяців і від 60 рейсів.',
    '×1,50 — понад 6 місяців і понад 60 рейсів.'
  ].join('\n');
  const regularityTooltip = [
    'Регулярність: коефіцієнт за активність перед конкретним рейсом.',
    `Додатково множиться на flight streak на дату рейсу: ${streakText} → ×${streakK.toFixed(2)}.`,
    '1 вогник — ×1,10; 2 — ×1,20; 3 — ×1,30; 4 — ×1,40; 5+ — ×1,50.',
    '×1,05 — від 1 рейсу за останні 30 днів.',
    '×1,10 — від 5 рейсів за останні 10 днів.',
    '×1,20 — від 10 рейсів за останні 20 днів.',
    '×1,30 — від 15 рейсів за останні 30 днів.',
    '×1,40 — від 20 рейсів за останні 30 днів.',
    '×1,50 — від 30 рейсів за останні 30 днів.'
  ].join('\n');
  const routeTooltip = [
    'Маршрутний коефіцієнт діє лише на льотний час.',
    '×1,25 — рейс у межах України.',
    '×1,15 — виліт з України або приліт в Україну.',
    '×1,00 — міжнародний рейс поза Україною.'
  ].join('\n');
  const onlineTooltip = [
    'Онлайн-коефіцієнт діє лише на льотний час.',
    '×1,30 — рейс виконувався у мережі VATSIM.',
    '×1,00 — OFFLINE.'
  ].join('\n');
  const masteryTooltip = [
    'Бонус/штраф за якість посадки рахується від зарплати до бонусів і премій.',
    '0–50 fpm — ×1,00.',
    '51–99 fpm — ×1,05.',
    '100–150 fpm — ×1,10.',
    '151–199 fpm — ×1,15.',
    '200–300 fpm — ×1,30.',
    '301–349 fpm — ×1,20.',
    '350–399 fpm — ×1,10.',
    '400–449 fpm — ×1,05.',
    '450–500 fpm — ×1,00.',
    '501–599 fpm — ×0,90.',
    '600–749 fpm — ×0,75.',
    '750+ fpm — ×0,50.'
  ].join('\n');
  const fdrTooltip = [
    'Аналіз FDR запускається автоматично тільки якщо:',
    '• рейтинг рейсу нижче 8,00;',
    '• рейс завершений;',
    '• у рейсі ще немає грошового штрафу NewSky або страхового/інцидентного штрафу, щоб не карати двічі.',
    '',
    'Вогні та altimeter setting не враховуються.',
    '',
    'Правила FDR-штрафів:',
    '• stall warning — до $2 500, залежно від штрафних балів/тривалості.',
    '• тривалий overspeed — до $2 500, залежно від штрафних балів/тривалості.',
    '• недостатній резерв пального — мінімум $500 або сума за нестачу пального в кг.',
    '• неправильні закрилки — $750, тільки якщо є додатковий ризик.',
    '• нестабільний захід — до $1 500, тільки при суттєвому мінусі балів.',
    '• пізня посадкова конфігурація нижче 800 ft — штраф $800 мінус фактична висота конфігурації.',
    '• відхилення від осі від 15 м — відхилення × $10.',
    '• long landing — штраф дорівнює кількості метрів понад максимальну допустиму точку.',
    '• short landing — штраф дорівнює кількості метрів, яких не вистачило до мінімальної допустимої точки.',
    '• Max G/Min G поза посадкою — штрафні бали NewSky × $1 000 (−0,18 бала = −$180).',
    '• посадка від 1,80G — hard landing за формулою від $50 до $2 500.',
    '• посадка від 2,50G — terrifying landing і компенсації.',
    '',
    'Ліміт FDR:',
    '• звичайні FDR-порушення — максимум $1 500 за рейс.',
    '• якщо є hard/terrifying landing — максимум $2 500 за рейс.',
    'Серйозний FDR-інцидент скасовує премію керівництва.',
    'Бонуси за FPM і crosswind скасовуються лише тоді, коли порушення стосується самої посадки.'
  ].join('\n');
  const formatIncidentExplanation = value => esc(
    String(value || '').replace(/<br\s*\/?>/gi, '\n')
  ).replace(/\n/g, '<br>');
  const incidentDetails = (pay.seriousIncidentItems || []).map(item =>
    `<div class="salary-incident-item"><strong class="negative">−${money(item.cash)}</strong><br><span>${formatIncidentExplanation(incidentLabelWithTouchdown(flight, item.title))}</span></div>`
  ).join('');
  const incidentRateText = (pay.seriousIncidentItems || []).length && pay.seriousIncidentItems.every(item => item.liabilityRate === 0.05)
    ? '5%, максимум $2 500'
    : (pay.seriousIncidentItems || []).some(item => item.liabilityRate === 0.05)
      ? '5% для MLW/MTOW, 10% для інших · максимум $2 500'
      : '10%, максимум $2 500';
  const insuranceRows = pay.insuranceCase
    ? `<tr class="salary-deduction-row" title="Страховий випадок виникає, коли штрафи за рейс досягають установленого страхового порога."><th>Інцидент / Штраф</th><td><strong class="negative">−${money(pay.insuranceCase)}</strong><br><span>${formatIncidentExplanation(incidentLabelWithTouchdown(flight, insuranceIncidentLabel(flight)))}</span></td><td class="insurance-look-left" title="Деталі вказані ліворуч">←</td></tr><tr class="salary-deduction-row" title="Частина страхового випадку, яку компенсує страхова компанія в межах місячного ліміту."><th>Страхове відшкодування</th><td>${money(pay.insurancePayout)}</td><td class="insurance-look-left" title="Деталі вказані ліворуч">←</td></tr><tr class="salary-deduction-row" title="Непокрита страховкою частина збитку залишається витратою авіакомпанії."><th>Покрито з рахунку авіакомпанії</th><td>${money(pay.companyUncovered)}</td><td class="insurance-look-left" title="Деталі вказані ліворуч">←</td></tr><tr class="salary-deduction-row" title="Особиста частка відповідальності пілота за страховий випадок, але не більше $5 000."><th>Відповідальність пілота</th><td>2%, максимум $5 000</td><td class="num negative">−${money(pay.insuranceLiability)}</td></tr>`
    : pay.seriousIncident
      ? `<tr class="salary-deduction-row" title="Серйозний інцидент нижче страхового порога повністю покриває авіакомпанія."><th>Інцидент / Штраф</th><td>${incidentDetails}</td><td class="insurance-look-left" title="Деталі вказані ліворуч">←</td></tr><tr class="salary-deduction-row" title="Штраф NewSky залишається витратою авіакомпанії."><th>Покрито авіакомпанією</th><td>${money(pay.seriousIncidentPenalty)}</td><td class="insurance-look-left" title="Деталі вказані ліворуч">←</td></tr><tr class="salary-deduction-row" title="Для MLW/MTOW пілот компенсує 5% штрафу; для інших серйозних інцидентів — 10%. Загальний максимум $2 500."><th>Відповідальність пілота</th><td>${incidentRateText}</td><td class="num negative">−${money(pay.incidentLiability)}</td></tr>`
      : `<tr title="Страховий поріг для цього рейсу не був досягнутий."><th>Страховий випадок</th><td>Не застосовувався</td><td></td></tr>`;
  const fdrRows = pay.fdrPenalty
    ? `<tr class="salary-deduction-row" title="${tip(fdrTooltip)}"><th>Інцидент / Штраф</th><td><strong>Аналіз FDR</strong>${pay.fdrItems.map(item => `<div class="salary-incident-item"><strong class="negative">−${money(item.amount)}</strong><br><span>${esc(item.label)}</span></div>`).join('')}${pay.fdrCapped?`<div class="finance-status">Застосовано загальний ліміт FDR: ${money(pay.fdrCap)}</div>`:''}</td><td class="num negative">−${money(pay.fdrPenalty)}</td></tr>`
    : '';
  const formula = `(${money(pay.preparationPay)} + ${money(pay.flightBasePay)} × ${pay.routeK.toFixed(2)} × ${pay.aircraftK.toFixed(2)} × ${pay.onlineK.toFixed(2)}) ${masteryDelta>=0?'+':'−'} ${money(Math.abs(masteryDelta))} + ${money(crosswindDelta)} + ${money(pay.managementBonus)}${guaranteedBonus?` + ${money(guaranteedBonus)}`:''} − ${money(pay.delayDeduction)} − ${money(pay.insuranceLiability)} − ${money(pay.incidentLiability)} − ${money(pay.fdrPenalty)} = ${money(displayedTotal,true)}`;
  const managementMessage = pay.insuranceCase
    ? 'Пише пояснювальні і тоне у паперовій роботі'
    : pay.seriousIncident
      ? 'Не нараховується через інцидент'
      : pay.fdrBlocksBonuses
        ? 'Не нараховується за результатами аналізу FDR'
      : `${money(Math.max(0,pay.newSkyProfit),true)} × 1% × ${pay.ratingK.toFixed(2)} · рейтинг ${Number(flight.rating||0).toFixed(2)} · максимум $2 500`;
  const managementBonusTooltip = [
    'Премія керівництва: 1% від позитивного результату NewSky, максимум $2 500.',
    'Якщо результат NewSky від’ємний — премія $0.',
    'Рейтинг 10,00 — ×1,30.',
    'Рейтинг 9,00–9,99 — ×1,20.',
    'Рейтинг 8,00–8,99 — ×1,10.',
    'Рейтинг 7,50–7,99 — ×1,00.',
    'Рейтинг 7,00–7,49 — ×0,90.',
    'Рейтинг 6,50–6,99 — ×0,80.',
    'Рейтинг 6,00–6,49 — ×0,70.',
    'Рейтинг 5,50–5,99 — ×0,60.',
    'Нижче 5,50 — коефіцієнт дорівнює рейтингу / 10.',
    'При страховому випадку, серйозному інциденті або серйозному FDR-інциденті премія не нараховується.'
  ].join('\n');
  const managementBonusRow = `<tr class="management-bonus-row" title="${tip(managementBonusTooltip)}"><th>Премія від керівництва</th><td>${managementMessage}</td><td class="num ${pay.managementBonus?'positive':''}">${pay.managementBonus?`+${money(pay.managementBonus)}`:'$0'}</td></tr>`;
  const missionOfFlight = window.UCAAMissions?.missionFor?.(flight);
  const guaranteedBonusRow = !guaranteedBonus && missionOfFlight
    // місія без грошової премії: окремий рядок з пиріжками (гроші — 0)
    ? `<tr class="guaranteed-bonus-row" title="Рейс-місія з рулетки «МІСІЯ / Випадковий рейс»: пиріжки нараховуються окремо від зарплати."><th>Місія</th><td>За виконану місію 🎯 · +${missionOfFlight.reward} <img src="assets/icons/pyrih.png" alt="пиріжки" style="width:15px;height:15px;vertical-align:-3px"></td><td class="num">$0</td></tr>`
    : guaranteedBonus
    ? `<tr class="guaranteed-bonus-row" title="${tip('\u0413\u0430\u0440\u0430\u043d\u0442\u043e\u0432\u0430\u043d\u0430 \u043f\u0440\u0435\u043c\u0456\u044f \u0437\u0430 \u0440\u0435\u0439\u0441, \u044f\u043a\u0438\u0439 \u0431\u0443\u0432 \u0443 \u0441\u043f\u0438\u0441\u043a\u0443 \u0437\u0430\u043f\u0440\u043e\u043f\u043e\u043d\u043e\u0432\u0430\u043d\u0438\u0445 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0456\u0432.')}" ><th>\u0413\u0430\u0440\u0430\u043d\u0442\u043e\u0432\u0430\u043d\u0430 \u043f\u0440\u0435\u043c\u0456\u044f</th><td>${missionOfFlight ? `\u0417\u0430 \u0432\u0438\u043a\u043e\u043d\u0430\u043d\u0443 \u043c\u0456\u0441\u0456\u044e \ud83c\udfaf + ${missionOfFlight.reward} <img src="assets/icons/pyrih.png" alt="\u043f\u0438\u0440\u0456\u0436\u043a\u0438" style="width:15px;height:15px;vertical-align:-3px">` :'\u0417\u0430 \u0437\u0430\u043f\u0440\u043e\u043f\u043e\u043d\u043e\u0432\u0430\u043d\u0438\u0439 \u0440\u0435\u0439\u0441 \u{1F4B0}'}</td><td class="num positive">+${money(guaranteedBonus)}</td></tr>`
    : '';
  const salarySubtotal = `<tr class="salary-subtotal-row" title="Зароблена зарплата після оплати підготовки, польоту, льотних коефіцієнтів та бонусів за посадку і crosswind, але до премії керівництва й штрафів."><th>Зарплата пілота</th><td>до Премії і Штрафів</td><td class="num ${pay.salaryBeforeDeductions>=0?'positive':'negative'}">${money(pay.salaryBeforeDeductions,true)}</td></tr>`;
  return `<div class="flight-info-section" style="margin-top:0">ФОРМУЛА ЗАРПЛАТИ ЗА РЕЙС</div><table class="salary-formula-table"><tr title="Базова погодинна ставка однакова для всіх пілотів до врахування лояльності та регулярності."><th>Ставка</th><td>Базова ставка</td><td class="num">$${PAY_RULE.hourlyRate}/год</td></tr><tr title="${tip(loyaltyTooltip)}"><th>Лояльність</th><td>× ${pay.loyaltyK.toFixed(2)} · ${pay.context.membershipDays} дн. в АК · ${pay.context.totalFlights} рейсів</td><td class="num positive">${money(loyaltyBonus,true)}/год</td></tr><tr title="${tip(regularityTooltip)}"><th>Регулярність</th><td>${regularityFormulaText} · ${pay.context.last10}/10 дн. · ${pay.context.last20}/20 дн. · ${pay.context.last30}/30 дн. · ${streakText}</td><td class="num positive">${money(regularityBonus,true)}/год</td></tr><tr title="Лояльність і регулярність формують персональну ставку, але разом не можуть підняти її вище подвійної базової ставки."><th>Ставка пілота</th><td>$${PAY_RULE.hourlyRate} × ${pay.loyaltyK.toFixed(2)} × ${baseRegularityK.toFixed(2)}${streakK>1?` × ${streakK.toFixed(2)}`:''}${rateCapText}</td><td class="num positive">${money(pay.effectiveHourlyRate)}/год</td></tr><tr title="За кожен завершений рейс оплачується одна додаткова година на передпольотну підготовку."><th>Підготовка до польоту</th><td>1 год × ${money(pay.effectiveHourlyRate)}</td><td class="num">${money(pay.preparationPay)}</td></tr><tr title="Фактичний льотний час оплачується за персональною ставкою до застосування льотних коефіцієнтів."><th>Політ</th><td>${pay.flightHours.toLocaleString('uk-UA',{minimumFractionDigits:2,maximumFractionDigits:2})} год × ${money(pay.effectiveHourlyRate)}</td><td class="num">${money(pay.flightBasePay)}</td></tr><tr title="${tip(routeTooltip)}"><th>Коефіцієнт за маршрут</th><td>${routeText}</td><td class="num ${routeBonus>=0?'positive':'negative'}">${money(routeBonus,true)}</td></tr><tr title="${tip(['Коефіцієнт береться з редагованого довідника ICAO.', 'Для cargo може використовуватися окремий запис із F.', 'Невідомий тип тимчасово отримує ×1,25.'])}"><th>Коефіцієнт за складність літака</th><td>× ${pay.aircraftK.toFixed(2)} (${aircraftPercent?`+${aircraftPercent}%`:'без доплати'}, ${esc(flight.aircraft.icao)})</td><td class="num ${aircraftBonus>=0?'positive':'negative'}">${money(aircraftBonus,true)}</td></tr><tr title="${tip(onlineTooltip)}"><th>Online (VATSIM)</th><td>× ${pay.onlineK.toFixed(2)} (${onlinePercent?`+${onlinePercent}%`:'OFFLINE'})</td><td class="num ${onlineBonus>=0?'positive':''}">${money(onlineBonus,true)}</td></tr><tr title="${tip(masteryTooltip)}"><th>Майстерність</th><td>${pay.fpm?`${Math.round(pay.fpm)} fpm × ${pay.masteryK.toFixed(2)}`:'FPM не визначено · × 1.00'}</td><td class="num ${masteryDelta>0?'positive':masteryDelta<0?'negative':''}">${money(masteryDelta,true)}</td></tr><tr title="${tip(['Кожен вузол бокового вітру додає 2% до нарахувань перед утриманнями.', '1 kt — +2%.', '5 kt — +10%.', '10 kt — +20%.'])}"><th>Доплата за crosswind</th><td>${pay.crosswindKt?`${pay.crosswindKt.toFixed(0)} kt · +${Math.round((pay.crosswindK-1)*100)}%`:'Дані відсутні · +0%'}</td><td class="num positive">${money(crosswindDelta,true)}</td></tr>${salarySubtotal}${managementBonusRow}${guaranteedBonusRow}<tr title="Пілот компенсує 10% грошового штрафу NewSky саме за затримку рейсу."><th>Затримка рейсу</th><td>${pay.delayCash?`10% від ${money(pay.delayCash)}`:'Відсутня'}</td><td class="num ${pay.delayDeduction?'negative':''}">${pay.delayDeduction?`−${money(pay.delayDeduction)}`:''}</td></tr>${insuranceRows}${fdrRows}</table><div class="salary-numeric-formula" title="${tip(['Підсумкова формула:', 'персональна ставка використовується для підготовки та польоту;', 'льотні коефіцієнти діють лише на політ;', 'майстерність і crosswind формують зарплату до премії та утримань;', 'після премії окремо віднімаються штрафи й особиста відповідальність.'])}">${formula}</div><div class="flight-finance-row flight-finance-result" title="Фінальна виплата або заборгованість пілота за цей завершений рейс."><span></span><span>${displayedTotal>=0?'Зарплата пілота':'Штраф пілота'}</span><strong class="${displayedTotal>=0?'positive':'negative'}">${money(displayedTotal,true)}</strong></div>`;
}

function arrangeSalaryDetails(body, flight) {
  const payout = pilotInsuranceCoverage.get(flight) || 0;
  const pay = window.UCAAPilotPay.breakdown(flight, payout, app.flights);
  const baseRegularityK = Number(pay.baseRegularityK || pay.regularityK || 1);
  const streakDays = Number(pay.streakDays || 0);
  const streakK = Number(pay.streakK || 1);
  const streakText = streakDays >= 5 ? '5+ вогників' : streakDays > 0 ? `${streakDays} вогн${streakDays === 1 ? 'ик' : 'ики/иків'}` : 'без вогників';
  const regularityFormulaText = streakK > 1
    ? `× ${baseRegularityK.toFixed(2)} × ${streakK.toFixed(2)}`
    : `× ${baseRegularityK.toFixed(2)}`;
  const rows = [...body.querySelectorAll('.salary-formula-table tr')];
  const byLabel = label => rows.find(row => row.querySelector('th')?.textContent.trim() === label);
  const base = byLabel('Ставка');
  const loyalty = byLabel('Лояльність');
  const regularity = byLabel('Регулярність');
  const rate = byLabel('Ставка пілота');
  if (base && loyalty && regularity && rate) {
    const regularityReason = baseRegularityK >= 1.30 || baseRegularityK === 1.05
      ? `${pay.context.last30} рейсів / 30 днів`
      : baseRegularityK === 1.20
        ? `${pay.context.last20} рейсів / 20 днів`
        : baseRegularityK === 1.10
          ? `${pay.context.last10} рейсів / 10 днів`
          : 'коефіцієнт не активний';
    const loyaltyBonus = PAY_RULE.hourlyRate * (pay.loyaltyK - 1);
    const regularityBonus = PAY_RULE.hourlyRate * (pay.regularityK - 1);
    const rateBaseTip = tip([
      'Базова ставка: $65 / год.',
      'Вона однакова для всіх пілотів до персональних коефіцієнтів.'
    ]);
    const rateLoyaltyTip = tip([
      'Лояльність: доплата за стаж у авіакомпанії та загальну кількість завершених рейсів.',
      '×1,05 — від 1 дня в АК і від 1 рейсу.',
      '×1,10 — від 1 тижня і від 5 рейсів.',
      '×1,15 — від 2 тижнів і від 10 рейсів.',
      '×1,20 — від 1 місяця і від 15 рейсів.',
      '×1,25 — від 2 місяців і від 20 рейсів.',
      '×1,30 — від 3 місяців і від 30 рейсів.',
      '×1,35 — від 4 місяців і від 40 рейсів.',
      '×1,40 — від 5 місяців і від 50 рейсів.',
      '×1,45 — від 6 місяців і від 60 рейсів.',
      '×1,50 — понад 6 місяців і понад 60 рейсів.'
    ]);
    const rateRegularityTip = tip([
      'Регулярність: доплата за активність перед конкретним рейсом.',
      `Flight streak на дату рейсу: ${streakText} → ×${streakK.toFixed(2)}.`,
      '×1,05 — від 1 рейсу за останні 30 днів.',
      '×1,10 — від 5 рейсів за останні 10 днів.',
      '×1,20 — від 10 рейсів за останні 20 днів.',
      '×1,30 — від 15 рейсів за останні 30 днів.',
      '×1,40 — від 20 рейсів за останні 30 днів.',
      '×1,50 — від 30 рейсів за останні 30 днів.'
    ]);
    const rateTotalTip = tip([
      'Підсумкова персональна ставка рахується як:',
      'базова ставка + бонус за лояльність + бонус за регулярність із множником flight streak.',
      'Flight streak може підняти персональну ставку вище старого ліміту подвійної базової ставки.'
    ]);
    const rateTable = document.createElement('table');
    rateTable.className = 'pilot-rate-table';
    rateTable.innerHTML = `<thead><tr><th title="${rateTotalTip}">Ставка пілота</th><th title="${rateBaseTip}">Базова</th><th title="${rateLoyaltyTip}">Лояльність <span class="rate-context">(${pay.context.membershipDays} днів / ${pay.context.totalFlights} рейсів)</span></th><th title="${rateRegularityTip}">Регулярність <span class="rate-context">(${regularityReason})</span></th><th title="${rateTotalTip}">Ставка</th></tr></thead><tbody><tr><td title="${rateTotalTip}"><button type="button" class="salary-pilot-profile-link" data-pilot-id="${esc(flight.pilot.id)}">${pilotNameWithStreak(flight.pilot)}</button></td><td title="${rateBaseTip}">$${PAY_RULE.hourlyRate}/год</td><td title="${rateLoyaltyTip}">$${PAY_RULE.hourlyRate}/год×${pay.loyaltyK.toFixed(2)} <strong class="positive">${money(loyaltyBonus,true)}/год</strong></td><td title="${rateRegularityTip}">$${PAY_RULE.hourlyRate}/год×${baseRegularityK.toFixed(2)}${streakK>1?`×${streakK.toFixed(2)}🔥`:''} <strong class="positive">${money(regularityBonus,true)}/год</strong></td><td class="pilot-rate-total" title="${rateTotalTip}">${money(pay.effectiveHourlyRate)}/год</td></tr></tbody>`;
    body.querySelector('.salary-formula-table').before(rateTable);
    [base, loyalty, regularity, rate].forEach(row => row.remove());
  }
  const subtotal = rows.find(row => row.classList.contains('salary-subtotal-row'));
  const mastery = byLabel('Майстерність');
  const crosswind = byLabel('Доплата за crosswind');
  const aircraft = byLabel('Коефіцієнт за складність літака');
  const delay = byLabel('Затримка рейсу');
  const insurance = byLabel('Страховий випадок');
  if (aircraft) aircraft.querySelector('th').textContent = 'Коефіцієнт за літак';
  if (delay && !pay.delayDeduction) {
    delay.remove();
  } else if (delay) {
    delay.classList.add('salary-deduction-row');
    delay.querySelector('td:nth-child(2)').textContent = `5% від ${money(pay.delayCash)}`;
    delay.title = 'Пілот компенсує 5% грошового штрафу NewSky за затримку рейсу.';
  }
  if (insurance && !pay.insuranceCase) insurance.remove();
  if (subtotal) subtotal.querySelector('td:nth-child(2)').textContent = 'до Премії і Штрафів';
  if (mastery) {
    mastery.querySelector('th').textContent = 'Бонус за FPM';
    mastery.classList.add('salary-mastery-row');
    if (pay.insuranceLandingRelated) {
      mastery.querySelector('td:nth-child(2)').textContent = 'Яка нафіг майстерність?!';
      mastery.querySelector('td:nth-child(3)').textContent = '$0';
    } else if (pay.incidentLandingRelated) {
      mastery.querySelector('td:nth-child(2)').textContent = 'Скасовано через інцидент під час посадки';
      mastery.querySelector('td:nth-child(3)').textContent = '$0';
    } else if (pay.fdrBlocksLandingBonuses) {
      mastery.querySelector('td:nth-child(2)').textContent = 'Скасовано через порушення під час посадки';
      mastery.querySelector('td:nth-child(3)').textContent = '$0';
    }
  }
  if (crosswind) {
    crosswind.querySelector('th').textContent = 'Бонус за crosswind';
    crosswind.classList.add('salary-crosswind-row');
    if (pay.insuranceLandingRelated) {
      crosswind.querySelector('td:nth-child(2)').textContent = 'Які ще бонуси?!';
      crosswind.querySelector('td:nth-child(3)').textContent = '$0';
    } else if (pay.incidentLandingRelated) {
      crosswind.querySelector('td:nth-child(2)').textContent = 'Скасовано через інцидент під час посадки';
      crosswind.querySelector('td:nth-child(3)').textContent = '$0';
    } else if (pay.fdrBlocksLandingBonuses) {
      crosswind.querySelector('td:nth-child(2)').textContent = 'Скасовано через порушення під час посадки';
      crosswind.querySelector('td:nth-child(3)').textContent = '$0';
    }
  }
  if (subtotal && mastery && crosswind) subtotal.before(mastery, crosswind);
  const managementRow = rows.find(row => row.classList.contains('management-bonus-row'));
  const guaranteedRow = rows.find(row => row.classList.contains('guaranteed-bonus-row'));
  const salaryTable = body.querySelector('.salary-formula-table');
  if (salaryTable) {
    const deductionRows = [...salaryTable.querySelectorAll('.salary-deduction-row')];
    if (deductionRows.length) {
      deductionRows[0].classList.add('salary-deductions-start');
      const deductionBlock = document.createElement('div');
      deductionBlock.className = 'salary-section salary-deductions-section';
      deductionBlock.innerHTML = '<table class="salary-formula-table salary-deduction-table"><tbody></tbody></table>';
      const deductionBody = deductionBlock.querySelector('tbody');
      deductionRows.forEach(row => deductionBody.append(row));
      salaryTable.after(deductionBlock);
    }
    if (managementRow || guaranteedRow) {
      const premiumBlock = document.createElement('div');
      premiumBlock.className = 'salary-section salary-premium-section';
      premiumBlock.innerHTML = '<table class="salary-formula-table salary-premium-table"><tbody></tbody></table>';
      const premiumBody = premiumBlock.querySelector('tbody');
      if (managementRow) premiumBody.append(managementRow);
      if (guaranteedRow) premiumBody.append(guaranteedRow);
      (body.querySelector('.salary-deductions-section') || salaryTable).after(premiumBlock);
    }
  }
  const finalResult = body.querySelector('.flight-finance-result');
  const numericFormula = body.querySelector('.salary-numeric-formula');
  if (finalResult) {
    finalResult.classList.add('salary-final-result');
    const finalLabel = finalResult.querySelector('span:nth-child(2)');
    if (finalLabel) finalLabel.textContent = 'Прибуток пілота за рейс 💵';
    if (numericFormula) {
      finalResult.title = numericFormula.textContent.trim();
      numericFormula.remove();
    }
  }
  body.querySelector('.flight-info-section')?.remove();
  const pilotLink = body.querySelector('.salary-pilot-profile-link');
  if (pilotLink) pilotLink.onclick = () => {
    $('#flightInfoDialog').close();
    showPilotProfile(pilotLink.dataset.pilotId);
  };
  const financeLink = document.createElement('button');
  financeLink.type = 'button';
  financeLink.className = 'flight-popup-jump jump-company';
  financeLink.textContent = '<-- подивитись ПРИБУТОК АВІАКОМПАНІЇ за цей рейс';
  financeLink.onclick = () => openFlightInfo(flight, 'finance');
  body.append(financeLink);
}

function arrangeFinanceDetails(body, flight) {
  const pilotLink = body.querySelector('.finance-pilot-profile-link');
  if (pilotLink) pilotLink.onclick = () => {
    $('#flightInfoDialog').close();
    showPilotProfile(pilotLink.dataset.pilotId);
  };
  const salaryJump = document.createElement('button');
  salaryJump.type = 'button';
  salaryJump.className = 'flight-popup-jump jump-salary';
  salaryJump.textContent = 'подивитись ЗАРПЛАТУ ПІЛОТА за цей рейс -->';
  salaryJump.onclick = () => openFlightInfo(flight, 'salary');
  body.append(salaryJump);
}

function openFlightInfo(flight, type) {
  flight = currentFlightById(flight);
  const dialog = $('#flightInfoDialog');
  const body = $('#flightInfoBody');
  dialog.classList.toggle('finance-mode', type === 'finance');
  dialog.classList.toggle('salary-mode', type === 'salary');
  const titles = {load:'Завантаження і час', rating:'Порушення і штрафні бали', finance:'Прибуток авіакомпанії'};
  const flightNumber = String(flight.flightNumber || '').trim();
  const callsign = /^UKL/i.test(flightNumber) ? flightNumber.toUpperCase() : `UKL${flightNumber}`;
  const title = $('#flightInfoTitle');
  title.classList.toggle('finance-title', type === 'finance');
  if (type === 'finance') {
    title.innerHTML = `<strong>Прибуток авіакомпанії</strong> з рейсу ${esc(callsign)} ${esc(flight.departure.icao)} - ${esc(flight.arrival.icao)} на ${esc(flight.aircraft.icao)}`;
  } else {
    title.textContent = type === 'salary'
      ? `Зарплата пілота за рейс ${callsign} по маршруту ${flight.departure.icao}-${flight.arrival.icao}`
      : `${flight.flightNumber||'Рейс'} · ${titles[type] || ''}`;
  }
  if (type === 'load') {
    const classes = flight.operations?.passengersByClass || {};
    const isCargo = String(flight.flightType).toLowerCase() === 'cargo';
    const layout = isCargo
      ? `${flightLoad(flight)}`
      : `F ${Number(classes.F)||0} (перший) / C ${Number(classes.C)||0} (бізнес) / Y ${Number(classes.Y)||0} (економ)`;
    const price = isCargo ? Number(flight.operations?.cargoUnitPrice)||0 : Number(flight.operations?.ticketPrice)||0;
    body.innerHTML = `<table><tr><th>${isCargo?'Вантаж':'Компоновка салону'}</th><td>${esc(layout)}</td></tr><tr><th>${isCargo?'Середня вартість вантажної одиниці':'Середня вартість квитка'}</th><td>${price?money(price):'—'}</td></tr></table><div class="flight-info-section">ПЛАНОВИЙ / ФАКТИЧНИЙ ЧАС UTC</div><table><tr><th>Виліт</th><td>${utcTime(flight.times.scheduledDeparture)} / ${utcTime(flight.times.actualDeparture)}</td></tr><tr><th>Приліт</th><td>${utcTime(flight.times.scheduledArrival)} / ${utcTime(flight.times.actualArrival)}</td></tr></table>`;
  } else if (type === 'rating') {
    const violations = flight.operations?.violations || [];
    const wind = touchdownWindLabel(flight.operations?.touchdownWeather);
    body.innerHTML = `<div class="flight-info-section" style="margin-top:0">ПОРУШЕННЯ І ШТРАФНІ БАЛИ</div><ul class="violation-list">${violations.length?violations.map(v=>{const points=violationPoints(v);const onlyClean=violations.length===1&&points===0;return `<li><span class="violation-points ${onlyClean?'ok':''}">${onlyClean?'Відсутні!':points===0?'':points.toFixed(2)}</span><span>${violationText(v.title)}</span></li>`}).join(''):'<li><span class="violation-points ok">Відсутні!</span><span>Порушень немає</span></li>'}</ul>${wind?`<div class="flight-info-footer">${esc(wind)}</div>`:''}<div class="flight-info-footer"><strong>Sim:</strong> ${esc(simulatorLabel(flight.operations?.simulator))}</div>`;
  } else if (type === 'finance') {
    body.innerHTML = flightFinanceDetails(flight);
    arrangeFinanceDetails(body, flight);
  }
  else {
    body.innerHTML = pilotSalaryDetails(flight);
    arrangeSalaryDetails(body, flight);
  }
  window.KazuarFlightReactions?.detail(body, flight);
  showCompanyLiveryDialog(dialog);
}

function flightOperation(flight) {
  if (flight.operations?.charter) return {key:'charter', label:'Charter'};
  if (flight.operations?.scheduled) return {key:'schedule', label:'Schedule'};
  return {key:'free', label:'Free'};
}

function flightPayloadKind(flight) {
  const isCargo = String(flight.flightType).toLowerCase() === 'cargo' || (!flight.operations?.passengers && flight.operations?.cargo);
  return isCargo ? {icon:'📦', label:'Cargo'} : {icon:'👨‍💼', label:'Pax'};
}

function flightLoad(flight) {
  const isCargo = String(flight.flightType).toLowerCase() === 'cargo' || (!flight.operations?.passengers && flight.operations?.cargo);
  if (isCargo) {
    const kilograms = Number(flight.operations?.cargoWeightKg) || 0;
    if (kilograms) return `${(kilograms/1000).toLocaleString('uk-UA',{maximumFractionDigits:1})} т`;
    return `${Number(flight.operations?.cargo)||0}`;
  }
  const pax = Number(flight.operations?.passengers) || 0;
  return `${pax}`;
}

function flightRatingPresentation(flight) {
  const rating = Number(flight.rating) || 0;
  const label = rating === 10 ? '10.0' : rating > 0 ? rating.toFixed(2) : '—';
  const className = rating <= 0 ? 'rating-none'
    : rating === 10 ? 'rating-perfect'
    : rating >= 9 ? 'rating-9'
      : rating >= 8 ? 'rating-8'
        : rating >= 7 ? 'rating-7'
          : rating >= 6 ? 'rating-6'
            : rating >= 5 ? 'rating-5' : 'rating-low';
  return {label, className};
}

function pilotSalaryVisual(flight, direct) {
  const violations = flight.operations?.violations || [];
  const insuranceCase = window.UCAAInsurance.eligibleDamage(flight);
  const touchdown = violations
    .map(violation => String(violation?.title || '').match(/^(Hard|Bad|Terrible) touchdown:/i))
    .find(Boolean);
  const seriousViolations = window.UCAAPilotPay.seriousIncidentViolations(flight);
  const hasMlw = violations.some(violation => /\bMLW exceeded/i.test(String(violation?.title || '')));
  const hasMtow = violations.some(violation => /\bMTOW exceeded/i.test(String(violation?.title || '')));
  const seriousIncident = seriousViolations.some(violation => !/\b(?:MLW|MTOW) exceeded/i.test(String(violation?.title || '')));

  if (insuranceCase) {
    return {className:'profit-incident-red', note:'*пошкоджене ПС', noteClass:''};
  }
  const fdr = window.UCAAPilotPay.fdrAnalysis(flight);
  if (fdr.total) return {
    className:direct.pilotSalary < 0 ? 'negative' : direct.pilotSalary > 0 ? 'positive' : '',
    note:'*аналіз FDR',
    noteClass:'profit-note-compensation'
  };
  if (touchdown) return {className:'profit-incident-orange', note:`*${touchdown[1].toLowerCase()} landing`, noteClass:''};
  if (seriousIncident) return {className:'profit-incident-orange', note:'*інцидент', noteClass:''};
  const className = direct.pilotSalary < 0 ? 'negative' : direct.pilotSalary > 0 ? 'positive' : '';
  const limitNotes = [hasMtow ? 'MTOW exceeded' : '', hasMlw ? 'MLW exceeded' : ''].filter(Boolean);
  return {className, note:limitNotes.join(' · '), noteClass:limitNotes.length?'profit-note-muted':''};
}

function companyProfitVisual(flight, direct) {
  const baseClass = direct.companyProfit < 0 ? 'profit-routine-loss' : direct.companyProfit > 0 ? 'positive' : '';
  const violations = flight.operations?.violations || [];
  const insuranceCase = window.UCAAInsurance.eligibleDamage(flight) > 0;
  if (insuranceCase && direct.insurancePayout > 0) {
    const notes = [{text:'*залучалась страхова', className:''}];
    if (direct.compensation > 0) notes.push({
      text:direct.type?.key === 'cargo' ? '*компенсації за вантаж' : '*компенсації паксам',
      className:'profit-note-compensation'
    });
    return {className:'profit-incident-red', notes};
  }
  if (direct.compensation > 0) {
    return {
      className:'profit-incident-orange',
      notes:[{text:direct.type?.key === 'cargo' ? '*компенсації за вантаж' : '*компенсації паксам', className:''}]
    };
  }
  const seriousIncident = window.UCAAPilotPay.seriousIncidentViolations(flight)
    .some(violation => !/\b(?:MLW|MTOW) exceeded/i.test(String(violation?.title || '')));
  const penalties = Math.max(0, Number(flight.finance?.penalties) || 0);
  const onlyWeightLimits = penalties > 0 && violations.some(violation => /\b(?:MLW|MTOW) exceeded/i.test(String(violation?.title || '')))
    && !violations.some(violation => !/\b(?:MLW|MTOW) exceeded/i.test(String(violation?.title || '')) && Math.abs(Number(violation?.cash) || 0) > 0);
  if (!onlyWeightLimits && (seriousIncident || penalties > 0)) {
    const profitableAfterPenalties = direct.companyProfit > 0;
    return {
      className:profitableAfterPenalties ? 'positive' : 'profit-incident-orange',
      notes:[{
        text:seriousIncident?'*інцидент':'*штрафи',
        className:profitableAfterPenalties?'profit-note-compensation':''
      }]
    };
  }
  return {className:baseClass, notes:[]};
}

window.UCAADashboardFlightUI = {
  openFlightInfo,
  directFlightFinance,
  airportWithFlag,
  countryForAirport,
  flightOperation,
  flightPayloadKind,
  flightLoad,
  flightRatingPresentation,
  landingStats,
  aircraftTableNote,
  pilotSalaryVisual,
  guaranteedBonusIconHtmlForRow,
  flightRewardIconsHtmlForRow,
  pieRewardIconHtml,
  companyProfitVisual
};

function renderDashboardPilotFilter(completed) {
  const counts = new Map();
  completed.forEach(flight => {
    const current = counts.get(flight.pilot.id) || {id:flight.pilot.id, name:flight.pilot.name, flights:0};
    current.flights += 1;
    counts.set(flight.pilot.id, current);
  });
  const pilots = [...counts.values()].sort((a,b) => a.name.localeCompare(b.name, 'uk'));
  if (app.dashboardPilotId && !counts.has(app.dashboardPilotId)) app.dashboardPilotId = null;
  const selected = app.dashboardPilotId ? counts.get(app.dashboardPilotId) : null;
  const button = $('#dashboardPilotFilterButton');
  const list = $('#dashboardPilotFilterList');
  button.innerHTML = selected ? `<span data-kpg-name="${esc(selected.id)}">${esc(selected.name)}</span> ▾` : 'Пілот ▾';
  button.title = selected ? `Фільтр: ${selected.name}` : 'Вибрати пілота';
  button.classList.toggle('active', Boolean(selected));
  list.innerHTML = `<button type="button" data-dashboard-pilot="" class="${selected?'':'active'}"><span>Усі пілоти</span><small>${completed.length} рейсів</small></button>${pilots.map(pilot => `<button type="button" data-dashboard-pilot="${esc(pilot.id)}" class="${pilot.id===app.dashboardPilotId?'active':''}"><span>${pilotNameWithStreak(pilot)}</span><small>${pilot.flights}</small></button>`).join('')}`;
  button.onclick = event => {
    event.stopPropagation();
    const rect = button.getBoundingClientRect();
    list.style.left = `${Math.round(rect.left)}px`;
    list.style.top = `${Math.round(rect.bottom - 2)}px`;
    list.hidden = !list.hidden;
    button.setAttribute('aria-expanded', String(!list.hidden));
  };
  list.querySelectorAll('[data-dashboard-pilot]').forEach(option => option.onclick = event => {
    event.stopPropagation();
    app.dashboardPilotId = option.dataset.dashboardPilot || null;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    render();
  });
}

function renderDashboardFlightsOld(completed) {
  renderDashboardPilotFilter(completed);
  const visible = app.dashboardPilotId ? completed.filter(flight => flight.pilot.id === app.dashboardPilotId) : completed;
  const rows = [...visible].sort((a,b)=>dateOf(b)-dateOf(a));
  $('#dashboardFlights').innerHTML = rows.length ? rows.map(flight => {
    const date = dateOf(flight);
    const direct = directFlightFinance(flight);
    const salaryVisual = pilotSalaryVisual(flight, direct);
    const profitVisual = companyProfitVisual(flight, direct);
    const operation = flightOperation(flight);
    const payloadKind = flightPayloadKind(flight);
    const rating = flightRatingPresentation(flight);
    return `<tr data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}">
      <td>${formatFlightDateLabel(flight)}<span class="date-flight-meta"><span class="date-flight-time">${formatFlightCloseTime(flight)}</span><a class="flight-number-link flight-number-${operation.key}" href="https://newsky.app/flight/${encodeURIComponent(flight.id)}" target="_blank" rel="noopener" title="${operation.label}">${esc(flight.flightNumber||'—')}</a></span></td>
      ${dashboardPilotCellHtml(flight.pilot)}
      <td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + airportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + airportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + airportWithFlag(flight.arrival) + '</span></span>' : airportWithFlag(flight.departure) + ' → ' + airportWithFlag(flight.arrival)}</span><span class="route-duration">${formatMinutes(flight.times.durationMinutes)}</span></td>
      <td>${esc(flight.aircraft.name)}<span class="flight-note">${esc(aircraftTableNote(flight))}</span></td>
      <td><span class="payload-value" title="${payloadKind.label}">${esc(flightLoad(flight))}<span class="load-kind-icon" aria-hidden="true">${payloadKind.icon}</span></span></td>
      <td class="num rating-cell rating-detail" data-flight-id="${esc(flight.id)}" role="button" tabindex="0"><span class="rating-badge ${rating.className}">${rating.label}</span><span class="landing-line">${landingStats(flight)}</span></td>
      <td class="finance-click-cell company-profit-detail ${profitVisual.className}" data-flight-id="${esc(flight.id)}" role="button" tabindex="0">${money(direct.companyProfit,true)}${profitVisual.notes.map(note=>`<span class="profit-incident-note ${note.className}">${esc(note.text)}</span>`).join('')}</td>
      <td class="finance-click-cell pilot-salary-detail ${salaryVisual.className}" data-flight-id="${esc(flight.id)}" ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} role="button" tabindex="0">${salaryAmountWithRewardsHtml(flight, direct.guaranteedBonus, direct.pilotSalary)}${salaryVisual.note?`<span class="profit-incident-note ${salaryVisual.noteClass||''}">${esc(salaryVisual.note)}</span>`:''}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="8" class="loading">За вибраний період завершених рейсів немає</td></tr>';
  bindDashboardPilotCells();
  $$('.rating-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'rating')});
  $$('.rating-detail').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
  $$('.company-profit-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'finance')});
  $$('.pilot-salary-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'salary')});
  $$('.finance-click-cell').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
}

function render() {
  const periodFlights = flightsForPeriod(app.period);
  const pilots = aggregatePilotFlights(periodFlights).filter(pilot=>pilot.completed>0);
  const metric = metricInfo[app.metric];
  const rows = pilots.sort((a, b) => metric.value(b) - metric.value(a) || a.name.localeCompare(b.name));
  const completed = periodFlights.filter(f => f.status === 'completed');

  renderDashboardFinance(periodFlights);
  renderDashboardFlights(completed);
  syncDashboardCalendarUi();

  const metricPeriod = dashboardMetricPeriodLabel();
  $('#pilotCount').previousElementSibling.textContent = 'Пілотів літало';
  $('#pilotCount').textContent = pilots.length.toLocaleString('uk-UA');
  $('#pilotCount').nextElementSibling.textContent = metricPeriod;
  $('#totalHours').previousElementSibling.textContent = 'Наліт пілотів';
  $('#totalHours').textContent = formatMinutes(sum(completed, f => f.times.durationMinutes));
  $('#flightsLabel').textContent = metricPeriod;
  $('#completedFlightsCount').previousElementSibling.textContent = 'Рейсів виконано';
  $('#completedFlightsCount').textContent = completed.length.toLocaleString('uk-UA');
  $('#completedFlightsCount').nextElementSibling.textContent = metricPeriod;
  const companyBalanceValue = correctedCompanyBalance(app.period);
  $('#companyBalance').previousElementSibling.textContent = 'Баланс авіакомпанії';
  $('#companyBalance').textContent = money(companyBalanceValue, true);
  $('#companyBalance').className = companyBalanceValue >= 0 ? 'positive' : 'negative';
  $('#companyBalance').nextElementSibling.textContent = metricPeriod;
  $('#pilotPayroll').previousElementSibling.textContent = 'Зарплата пілотам';
  $('#pilotPayroll').textContent = money(sum(periodFlights, pilotPay));
  $('#pilotPayroll').nextElementSibling.textContent = metricPeriod;
  if ($('#metricHead') && $('#leaderboard')) {
  $('#metricHead').textContent = metric.label;
  $('#leaderboard').innerHTML = rows.length ? rows.map((p, index) => `
    <tr>
      <td class="rank"><span class="medal">${['🥇','🥈','🥉'][index] || index + 1}</span></td>
      <td><button class="pilot-link" data-id="${esc(p.id)}">${pilotNameWithStreak(p)}</button><span class="role">${esc(p.role)}</span></td>
      <td class="num">${p.completed}${p.failed ? ` <small title="Незавершені">(+${p.failed})</small>` : ''}</td>
      <td class="num ${app.metric === 'balance' ? (p.balance >= 0 ? 'positive' : 'negative') : ''}">${metric.display(p)}</td>
    </tr>`).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px">За цей період рейсів немає</td></tr>';

  $$('.pilot-link').forEach(button => button.onclick = () => showPilotProfile(button.dataset.id));
  }
  if (location.hash === '#pilots') renderPilotsCardsPage();
}

function showPilotProfile(id) {
  if (!id) return;
  window.UCAAPilotProfile.setGuaranteedBonuses?.(app.guaranteedBonuses);
  window.UCAAPilotProfile.open(id, app.flights);
  const selected = 'profile';
  document.querySelectorAll('.app-view').forEach(view => { view.hidden = view.id !== `${selected}View`; });
  document.querySelectorAll('[data-view-link]').forEach(link => {
    link.classList.toggle('active', link.dataset.viewLink === selected);
    link.setAttribute('aria-current', link.dataset.viewLink === selected ? 'page' : 'false');
  });
  const url = new URL(window.location.href);
  url.searchParams.delete('pilot');
  url.hash = `profile/${encodeURIComponent(id)}`;
  history.replaceState(null, '', url);
  const scrollProfileTop = () => {
    window.scrollTo({top: 0, left: 0, behavior: 'auto'});
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  };
  requestAnimationFrame(() => {
    scrollProfileTop();
    setTimeout(scrollProfileTop, 0);
  });
}

function dashboardAircraftKey(flight) {
  return String(flight.aircraft?.icao || flight.aircraft?.name || '').trim().toUpperCase();
}

function dashboardAircraftLabel(flight) {
  const icao = String(flight.aircraft?.icao || '').trim().toUpperCase();
  const genericNames = {
    B738: 'Boeing 737-800'
  };
  const name = genericNames[icao] || String(flight.aircraft?.name || icao || '—').trim();
  return {key: dashboardAircraftKey(flight), icao, name};
}

function renderDashboardSortButtons() {
  $$('[data-dashboard-sort]').forEach(button => {
    const active = button.dataset.dashboardSort === app.dashboardFlightSort.field;
    button.classList.toggle('active', active);
    button.dataset.direction = active ? app.dashboardFlightSort.direction : '';
    button.setAttribute('aria-pressed', String(active));
  });
}

function ensureDashboardFilterReset(button, id, label) {
  let reset = document.getElementById(id);
  if (!reset) {
    reset = document.createElement('button');
    reset.type = 'button';
    reset.id = id;
    reset.className = 'dashboard-filter-reset';
    reset.textContent = '×';
    reset.setAttribute('aria-label', label);
    reset.title = label;
    button.insertAdjacentElement('afterend', reset);
  }
  return reset;
}

function renderDashboardFilters(completed) {
  const pilotMenuFlights = app.dashboardAircraftId
    ? completed.filter(flight => dashboardAircraftKey(flight) === app.dashboardAircraftId)
    : completed;
  const aircraftMenuFlights = app.dashboardPilotId
    ? completed.filter(flight => flight.pilot.id === app.dashboardPilotId)
    : completed;

  const pilotCounts = new Map();
  pilotMenuFlights.forEach(flight => {
    const current = pilotCounts.get(flight.pilot.id) || {id: flight.pilot.id, name: flight.pilot.name, flights: 0};
    current.flights += 1;
    pilotCounts.set(flight.pilot.id, current);
  });

  const aircraftCounts = new Map();
  aircraftMenuFlights.forEach(flight => {
    const label = dashboardAircraftLabel(flight);
    const current = aircraftCounts.get(label.key) || {id: label.key, name: label.name, icao: label.icao, flights: 0};
    current.name = label.name;
    current.icao = label.icao;
    current.flights += 1;
    aircraftCounts.set(label.key, current);
  });

  if (app.dashboardPilotId && !pilotCounts.has(app.dashboardPilotId)) app.dashboardPilotId = null;
  if (app.dashboardAircraftId && !aircraftCounts.has(app.dashboardAircraftId)) app.dashboardAircraftId = null;

  const pilots = [...pilotCounts.values()].sort((a, b) => b.flights - a.flights || a.name.localeCompare(b.name, 'uk'));
  const aircraft = [...aircraftCounts.values()].sort((a, b) => b.flights - a.flights || a.name.localeCompare(b.name, 'uk'));
  const selectedPilot = app.dashboardPilotId ? pilotCounts.get(app.dashboardPilotId) : null;
  const selectedAircraft = app.dashboardAircraftId ? aircraftCounts.get(app.dashboardAircraftId) : null;
  const pilotButton = $('#dashboardPilotFilterButton');
  const pilotList = $('#dashboardPilotFilterList');
  const aircraftButton = $('#dashboardAircraftFilterButton');
  const aircraftList = $('#dashboardAircraftFilterList');
  const pilotReset = pilotButton ? ensureDashboardFilterReset(pilotButton, 'dashboardPilotFilterReset', 'Скинути фільтр пілота') : null;
  const aircraftReset = aircraftButton ? ensureDashboardFilterReset(aircraftButton, 'dashboardAircraftFilterReset', 'Скинути фільтр літака') : null;

  if (pilotButton && pilotList) {
    pilotButton.innerHTML = `<span class="dashboard-filter-label">Пілот</span><span class="dashboard-filter-hint">(фільтр <i class="dashboard-filter-funnel" aria-hidden="true"></i>)</span>`;
    pilotButton.title = selectedPilot ? `Фільтр пілота: ${selectedPilot.name}` : 'Вибрати пілота';
    pilotButton.classList.toggle('active', Boolean(selectedPilot));
    pilotButton.classList.toggle('has-reset', Boolean(selectedPilot));
    pilotReset.hidden = !selectedPilot;
    pilotReset.onclick = event => {
      event.stopPropagation();
      app.dashboardPilotId = null;
      pilotList.hidden = true;
      render();
    };
    pilotList.innerHTML = `<button type="button" data-dashboard-pilot="" class="${selectedPilot ? '' : 'active'}"><span>Усі пілоти</span><small>${pilotMenuFlights.length} рейсів</small></button>${pilots.map(pilot => `<button type="button" data-dashboard-pilot="${esc(pilot.id)}" class="${pilot.id === app.dashboardPilotId ? 'active' : ''}"><span>${pilotNameWithStreak(pilot)}</span><small>${pilot.flights}</small></button>`).join('')}`;
    pilotButton.onclick = event => {
      event.stopPropagation();
      const rect = pilotButton.getBoundingClientRect();
      pilotList.style.left = `${Math.round(rect.left)}px`;
      pilotList.style.top = `${Math.round(rect.bottom - 2)}px`;
      pilotList.hidden = !pilotList.hidden;
      pilotButton.setAttribute('aria-expanded', String(!pilotList.hidden));
      if (!pilotList.hidden && aircraftList) {
        aircraftList.hidden = true;
        aircraftButton?.setAttribute('aria-expanded', 'false');
      }
    };
    pilotList.querySelectorAll('[data-dashboard-pilot]').forEach(option => option.onclick = event => {
      event.stopPropagation();
      app.dashboardPilotId = option.dataset.dashboardPilot || null;
      pilotList.hidden = true;
      pilotButton.setAttribute('aria-expanded', 'false');
      render();
    });
  }

  if (aircraftButton && aircraftList) {
    aircraftButton.innerHTML = `<span class="dashboard-filter-label">Літак${selectedAircraft ? ` ${esc(selectedAircraft.icao || selectedAircraft.name)}` : ''}</span><span class="dashboard-filter-hint">(фільтр <i class="dashboard-filter-funnel" aria-hidden="true"></i>)</span>`;
    aircraftButton.title = selectedAircraft ? `Фільтр літака: ${selectedAircraft.name}${selectedAircraft.icao ? ` (${selectedAircraft.icao})` : ''}` : 'Вибрати літак';
    aircraftButton.classList.toggle('active', Boolean(selectedAircraft));
    aircraftButton.classList.toggle('has-reset', Boolean(selectedAircraft));
    aircraftReset.hidden = !selectedAircraft;
    aircraftReset.onclick = event => {
      event.stopPropagation();
      app.dashboardAircraftId = null;
      aircraftList.hidden = true;
      render();
    };
    aircraftList.innerHTML = `<button type="button" data-dashboard-aircraft="" class="${selectedAircraft ? '' : 'active'}"><span>Усі літаки</span><small>${aircraftMenuFlights.length} рейсів</small></button>${aircraft.map(item => `<button type="button" data-dashboard-aircraft="${esc(item.id)}" class="${item.id === app.dashboardAircraftId ? 'active' : ''}"><span>${esc(item.icao || item.name)}</span><small>${esc(item.name)} · ${item.flights}</small></button>`).join('')}`;
    aircraftButton.onclick = event => {
      event.stopPropagation();
      const rect = aircraftButton.getBoundingClientRect();
      aircraftList.style.left = `${Math.round(rect.left)}px`;
      aircraftList.style.top = `${Math.round(rect.bottom - 2)}px`;
      aircraftList.hidden = !aircraftList.hidden;
      aircraftButton.setAttribute('aria-expanded', String(!aircraftList.hidden));
      if (!aircraftList.hidden && pilotList) {
        pilotList.hidden = true;
        pilotButton?.setAttribute('aria-expanded', 'false');
      }
    };
    aircraftList.querySelectorAll('[data-dashboard-aircraft]').forEach(option => option.onclick = event => {
      event.stopPropagation();
      app.dashboardAircraftId = option.dataset.dashboardAircraft || null;
      aircraftList.hidden = true;
      aircraftButton.setAttribute('aria-expanded', 'false');
      render();
    });
  }
}

function sortDashboardFlights(rows) {
  const direction = app.dashboardFlightSort.direction === 'asc' ? 1 : -1;
  const field = app.dashboardFlightSort.field;
  const value = row => {
    if (field === 'date') return dateOf(row.flight).getTime();
    if (field === 'duration') return Number(row.flight.times?.durationMinutes || 0);
    if (field === 'payload') {
      const isCargo = String(row.flight.flightType).toLowerCase() === 'cargo' || (!row.flight.operations?.passengers && row.flight.operations?.cargo);
      return isCargo
        ? Number(row.flight.operations?.cargoWeightKg || 0)
        : Number(row.flight.operations?.passengers || 0) * 100;
    }
    if (field === 'rating') return Number(row.flight.rating || 0);
    if (field === 'profit') return Number(row.direct.companyProfit || 0);
    if (field === 'salary') return Number(row.direct.pilotSalary || 0);
    return 0;
  };
  return rows.sort((a, b) => {
    const diff = value(a) - value(b);
    if (diff) return diff * direction;
    return dateOf(b.flight) - dateOf(a.flight);
  });
}

function renderDashboardFlights(completed) {
  try {
    renderDashboardFilters(completed);
    renderDashboardSortButtons();
    syncDashboardLiveToggle();
    const visible = completed.filter(flight => (!app.dashboardPilotId || flight.pilot.id === app.dashboardPilotId) && (!app.dashboardAircraftId || dashboardAircraftKey(flight) === app.dashboardAircraftId));
    const rows = sortDashboardFlights(visible.map(flight => {
      const date = dateOf(flight);
      const direct = directFlightFinance(flight);
      return {
        flight,
        date,
        direct,
        salaryVisual: pilotSalaryVisual(flight, direct),
        profitVisual: companyProfitVisual(flight, direct),
        operation: flightOperation(flight),
        payloadKind: flightPayloadKind(flight),
        rating: flightRatingPresentation(flight)
      };
    }));
    const completedRowsHtml = rows.length ? rows.map(row => {
      const flight = row.flight;
      return `<tr data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}">
        <td>${formatFlightDateLabel(flight)}<span class="date-flight-meta"><span class="date-flight-time">${formatFlightCloseTime(flight)}</span><a class="flight-number-link flight-number-${row.operation.key}" href="https://newsky.app/flight/${encodeURIComponent(flight.id)}" target="_blank" rel="noopener" title="${row.operation.label}">${esc(flight.flightNumber||'—')}</a></span></td>
        ${dashboardPilotCellHtml(flight.pilot)}
        <td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + airportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + airportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + airportWithFlag(flight.arrival) + '</span></span>' : airportWithFlag(flight.departure) + ' → ' + airportWithFlag(flight.arrival)}</span><span class="route-duration">${formatMinutes(flight.times.durationMinutes)}</span></td>
        <td>${esc(flight.aircraft.name)}<span class="flight-note">${esc(aircraftTableNote(flight))}</span></td>
        <td><span class="payload-value" title="${row.payloadKind.label}">${esc(flightLoad(flight))}<span class="load-kind-icon" aria-hidden="true">${row.payloadKind.icon}</span></span></td>
        <td class="num rating-cell rating-detail" data-flight-id="${esc(flight.id)}" role="button" tabindex="0"><span class="rating-badge ${row.rating.className}">${row.rating.label}</span><span class="landing-line">${landingStats(flight)}</span></td>
        <td class="finance-click-cell company-profit-detail ${row.profitVisual.className}" data-flight-id="${esc(flight.id)}" role="button" tabindex="0">${money(row.direct.companyProfit,true)}${row.profitVisual.notes.map(note=>`<span class="profit-incident-note ${note.className}">${esc(note.text)}</span>`).join('')}</td>
        <td class="finance-click-cell pilot-salary-detail ${row.salaryVisual.className}" data-flight-id="${esc(flight.id)}" ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} role="button" tabindex="0">${salaryAmountWithRewardsHtml(flight, row.direct.guaranteedBonus, row.direct.pilotSalary)}${row.salaryVisual.note?`<span class="profit-incident-note ${row.salaryVisual.noteClass||''}">${esc(row.salaryVisual.note)}</span>`:''}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="8" class="loading">За вибраний період завершених рейсів немає</td></tr>';
    $('#dashboardFlights').innerHTML = `${renderLiveDashboardRows()}${completedRowsHtml}`;
    bindDashboardPilotCells();
    $$('.rating-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'rating')});
    $$('.rating-detail').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
    $$('.company-profit-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'finance')});
    $$('.pilot-salary-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'salary')});
    $$('.finance-click-cell').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
  } catch (error) {
    console.error('Dashboard flights render failed, falling back to legacy layout', error);
    renderDashboardFlightsLegacy(completed);
  }
}

function renderDashboardFlightsLegacy(completed) {
  renderDashboardPilotFilter(completed);
  const visible = app.dashboardPilotId ? completed.filter(flight => flight.pilot.id === app.dashboardPilotId) : completed;
  const rows = [...visible].sort((a,b)=>dateOf(b)-dateOf(a));
  $('#dashboardFlights').innerHTML = rows.length ? rows.map(flight => {
    const date = dateOf(flight);
    const direct = directFlightFinance(flight);
    const salaryVisual = pilotSalaryVisual(flight, direct);
    const profitVisual = companyProfitVisual(flight, direct);
    const operation = flightOperation(flight);
    const payloadKind = flightPayloadKind(flight);
    const rating = flightRatingPresentation(flight);
    return `<tr data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}">
      <td>${formatFlightDateLabel(flight)}<span class="date-flight-meta"><span class="date-flight-time">${formatFlightCloseTime(flight)}</span><a class="flight-number-link flight-number-${operation.key}" href="https://newsky.app/flight/${encodeURIComponent(flight.id)}" target="_blank" rel="noopener" title="${operation.label}">${esc(flight.flightNumber||'—')}</a></span></td>
      ${dashboardPilotCellHtml(flight.pilot)}
      <td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + airportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + airportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + airportWithFlag(flight.arrival) + '</span></span>' : airportWithFlag(flight.departure) + ' → ' + airportWithFlag(flight.arrival)}</span><span class="route-duration">${formatMinutes(flight.times.durationMinutes)}</span></td>
      <td>${esc(flight.aircraft.name)}<span class="flight-note">${esc(aircraftTableNote(flight))}</span></td>
      <td><span class="payload-value" title="${payloadKind.label}">${esc(flightLoad(flight))}<span class="load-kind-icon" aria-hidden="true">${payloadKind.icon}</span></span></td>
      <td class="num rating-cell rating-detail" data-flight-id="${esc(flight.id)}" role="button" tabindex="0"><span class="rating-badge ${rating.className}">${rating.label}</span><span class="landing-line">${landingStats(flight)}</span></td>
      <td class="finance-click-cell company-profit-detail ${profitVisual.className}" data-flight-id="${esc(flight.id)}" role="button" tabindex="0">${money(direct.companyProfit,true)}${profitVisual.notes.map(note=>`<span class="profit-incident-note ${note.className}">${esc(note.text)}</span>`).join('')}</td>
      <td class="finance-click-cell pilot-salary-detail ${salaryVisual.className}" data-flight-id="${esc(flight.id)}" ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} role="button" tabindex="0"><span class="salary-amount-inline">${money(direct.pilotSalary,true)}${flightRewardIconsHtmlForRow(flight, direct.guaranteedBonus)}</span>${salaryVisual.note?`<span class="profit-incident-note ${salaryVisual.noteClass||''}">${esc(salaryVisual.note)}</span>`:''}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="8" class="loading">За вибраний період завершених рейсів немає</td></tr>';
  bindDashboardPilotCells();
  $$('.rating-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'rating')});
  $$('.rating-detail').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
  $$('.company-profit-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'finance')});
  $$('.pilot-salary-detail').forEach(button=>button.onclick=()=>{const flight=app.flights.find(item=>item.id===button.dataset.flightId);if(flight)openFlightInfo(flight,'salary')});
  $$('.finance-click-cell').forEach(cell=>cell.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cell.click()}});
}

function bindDashboardLiveToggle() {
  const button = $('#dashboardLiveToggle');
  if (!button || button.dataset.liveBound) return;
  button.dataset.liveBound = '1';
  syncDashboardLiveToggle();
  button.addEventListener('click', async event => {
    event.preventDefault();
    app.liveDashboardVisible = !app.liveDashboardVisible;
    syncDashboardLiveToggle();
    if (app.liveDashboardVisible && !app.liveNewSkyLoaded) {
      await loadDashboardLiveNewSkyFlights();
    } else {
      render();
    }
  });
}

function parseCompanyCharterDemand(text) {
  const airports = {};
  let section = 'header';
  let currentAirport = '';
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line === 'ТОП-5 міжнародних на виліт') { section = 'topInternationalOut'; continue; }
    if (line === 'ТОП-5 міжнародних на приліт') { section = 'topInternationalIn'; continue; }
    if (line === 'ТОП-5 місцевих пасажирських') { section = 'topDomesticPax'; continue; }
    if (line === 'ТОП-5 місцевих карго') { section = 'topDomesticCargo'; continue; }
    if (line.startsWith('----')) { section = 'details'; currentAirport = ''; continue; }
    if (section !== 'details') continue;
    const header = line.match(/^([A-Z0-9]{4})\s+\((.*?)\)$/);
    if (header) {
      currentAirport = header[1].toUpperCase();
      airports[currentAirport] = {
        name: header[2],
        out: {pax: null, cargo: null},
        in: {pax: null, cargo: null}
      };
      continue;
    }
    const match = line.match(/^(out|in)\s+(pax|cargo)\s+([A-Z0-9]{4}|NONE)-([A-Z0-9]{4}|NONE)(?:\s+\((\d+)nm\)\s+([^|]+)\|.*)?$/);
    if (!match || !currentAirport) continue;
    const from = match[3].toUpperCase();
    const to = match[4].toUpperCase();
    if (from === 'NONE' || to === 'NONE') continue;
    airports[currentAirport][match[1]][match[2]] = {
      from,
      to,
      distNm: match[5] ? Number(match[5]) : null,
      amount: String(match[6] || '').trim()
    };
  }
  return airports;
}

async function loadCompanyCharterDemand(cacheMode = 'default') {
  try {
    const response = await fetch(`data/newsky-charter-results.txt${cacheMode === 'no-store' ? `?v=${Date.now()}` : ''}`, {cache: cacheMode});
    if (!response.ok) return {};
    return parseCompanyCharterDemand(await response.text());
  } catch (error) {
    return {};
  }
}

async function loadDatabases() {
  const status = $('#dataStatus');
  try {
    const [loaded, companyData, companyLiveryData, companyLiveryMatching, companyTopPool, companyCharterDemand, routeMissions, guaranteedBonuses, manualGuaranteedBonuses, adCoordinates, newskyAirportCoordinates, piesLedger] = await Promise.all([
      window.UCAAFlightData.loadWeeklyFlights(message => { status.textContent = message; }),
      fetch('COMPANY/company-data.json', {cache:'default'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch('COMPANY/ucaa-livery-database.json?', {cache:'default'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch(`COMPANY/livery-matching.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch(`COMPANY/top-pool-current.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
      loadCompanyCharterDemand('default'),
      fetch('COMPANY/route-missions.json', {cache:'default'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch(`COMPANY/guaranteed-bonuses.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch('COMPANY/guaranteed-bonuses-manual.json', {cache:'default'}).then(response => response.ok ? response.json() : null).catch(() => null),
      fetch('data/ADcoordinates.json', {cache:'default'}).then(response => response.ok ? response.json() : null).catch(() => null),
      liveryLoadNewSkyCoordinates('default'),
      fetch(`COMPANY/pies-ledger.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null)
    ]);
    const {archive, current} = loaded;
    app.archive = archive;
    app.current = current;
    app.companyData = companyData;
    app.companyLiveryData = companyLiveryData;
    app.companyLiveryMatching = companyLiveryMatching;
    app.companyTopPool = companyTopPool || null;
    window.UCAACompanyLiveryMatching = companyLiveryMatching || null;
    app.companyCharterDemand = companyCharterDemand || {};
    app.routeMissions = routeMissions || {};
    app.guaranteedBonuses = mergeGuaranteedBonuses(guaranteedBonuses || {}, manualGuaranteedBonuses || {});
    app.piesLedger = piesLedger;
    window.UCAAPilotProfile.setPiesLedger?.(app.piesLedger);
    app.airportCoordinates = loaded.airportLocations || {};
    app.adCoordinates = adCoordinates || {};
    app.newskyAirportCoordinates = newskyAirportCoordinates || app.newskyAirportCoordinates || {};
    app.flights = loaded.flights;
    reconcileGuaranteedBonusStatesWithCompletedFlights();
    pilotCardsMonthlyCache = null;
    pilotInsuranceCoverage = window.UCAAInsurance.coverageMap(app.flights);
    const latest = loaded.latest;
    const latestAvailable = latest || [...app.flights].sort((a,b) => dateOf(b)-dateOf(a))[0];
    app.referenceNow = referenceDate(latestAvailable);
    const picker = $('#dashboardDatePicker');
    picker.max = app.referenceNow.toISOString().slice(0,10);
    const earliest = [...app.flights].sort((a,b)=>dateOf(a)-dateOf(b))[0];
    if (earliest) picker.min = dateOf(earliest).toISOString().slice(0,10);
    window.UCAAPilotProfile.setGuaranteedBonuses?.(app.guaranteedBonuses);
    window.UCAAPilotProfile.setFlights(app.flights);
    status.innerHTML = formatLiveDataStatusClean(current, archive, latest);
    selectInitialDashboardPeriod();
    render();
    updateCompanyLiveryStatus();
    const legacyPilot = new URLSearchParams(location.search).get('pilot');
    const requestedPilot = profileHashPilotId() || (location.hash === '#profile' ? legacyPilot : null);
    if (requestedPilot) showPilotProfile(requestedPilot);
    loadDashboardLiveNewSkyFlights(true);
  } catch (error) {
    console.error(error);
    status.textContent = 'Не вдалося завантажити файли з FLIGHTS';
    $('#leaderboard').innerHTML = '<tr><td colspan="4" style="padding:18px;text-align:center" class="negative">Не вдалося прочитати тижневі JSON-файли з папки FLIGHTS.</td></tr>';
  }
}

function formatLiveDataStatusClean(current, archive, fallbackLatest = null) {
  const currentFlights = current?.flights || [];
  const archiveFlights = archive?.flights || [];
  const updatedAt = new Date().toLocaleString('uk-UA', {
    timeZone:'UTC',
    day:'2-digit',
    month:'2-digit',
    year:'numeric',
    hour:'2-digit',
    minute:'2-digit'
  });
  return `З початку тижня виконано: ${currentFlights.length} рейсів<br>Дані оновлено ${updatedAt} UTC`;
}

async function refreshDatabasesSoft() {
  const status = $('#dataStatus');
  const loader = window.UCAAFlightData?.reloadWeeklyFlights || window.UCAAFlightData?.loadWeeklyFlights;
  if (!loader) return loadDatabases();
  const [loaded, companyData, companyLiveryData, companyLiveryMatching, companyTopPool, companyCharterDemand, routeMissions, guaranteedBonuses, manualGuaranteedBonuses, adCoordinates, newskyAirportCoordinates, piesLedger] = await Promise.all([
    loader(message => { if (status) status.textContent = message; }),
    fetch('COMPANY/company-data.json', {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch('COMPANY/ucaa-livery-database.json?v=20261128-ur-azp', {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch(`COMPANY/livery-matching.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch(`COMPANY/top-pool-current.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    loadCompanyCharterDemand('no-store'),
    fetch(`COMPANY/route-missions.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch(`COMPANY/guaranteed-bonuses.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch(`COMPANY/guaranteed-bonuses-manual.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    fetch(`data/ADcoordinates.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null),
    liveryLoadNewSkyCoordinates('no-store'),
    fetch(`COMPANY/pies-ledger.json?v=${Date.now()}`, {cache:'no-store'}).then(response => response.ok ? response.json() : null).catch(() => null)
  ]);
  const {archive, current} = loaded;
  app.archive = archive;
  app.current = current;
  app.companyData = companyData;
  app.companyLiveryData = companyLiveryData;
  app.companyLiveryMatching = companyLiveryMatching;
  app.companyTopPool = companyTopPool || null;
  window.UCAACompanyLiveryMatching = companyLiveryMatching || null;
  app.companyCharterDemand = companyCharterDemand || {};
  app.routeMissions = routeMissions || {};
  app.guaranteedBonuses = mergeGuaranteedBonuses(guaranteedBonuses || {}, manualGuaranteedBonuses || {});
  app.piesLedger = piesLedger || app.piesLedger;
  window.UCAAPilotProfile.setPiesLedger?.(app.piesLedger);
  app.airportCoordinates = loaded.airportLocations || {};
  app.adCoordinates = adCoordinates || {};
  app.newskyAirportCoordinates = newskyAirportCoordinates || app.newskyAirportCoordinates || {};
  app.flights = loaded.flights;
  reconcileGuaranteedBonusStatesWithCompletedFlights();
  app.liveNewSkyLoaded = false;
  app.liveNewSkyFlights = [];
  app.liveNewSkyError = '';
  pilotCardsMonthlyCache = null;
  pilotInsuranceCoverage = window.UCAAInsurance.coverageMap(app.flights);
  const latest = loaded.latest || [...app.flights].sort((a,b) => dateOf(b)-dateOf(a))[0];
  app.referenceNow = referenceDate(latest);
  const picker = $('#dashboardDatePicker');
  if (picker) {
    picker.max = app.referenceNow.toISOString().slice(0,10);
    const earliest = [...app.flights].sort((a,b)=>dateOf(a)-dateOf(b))[0];
    if (earliest) picker.min = dateOf(earliest).toISOString().slice(0,10);
  }
  window.UCAAPilotProfile.setGuaranteedBonuses?.(app.guaranteedBonuses);
  window.UCAAPilotProfile.setFlights(app.flights);
  if (status) status.innerHTML = formatLiveDataStatusClean(current, archive, latest);
  if (app.liveDashboardVisible) {
    await loadDashboardLiveNewSkyFlights(true);
    updateCompanyLiveryStatus();
    return;
  }
  render();
  updateCompanyLiveryStatus();
  loadDashboardLiveNewSkyFlights(true);
}

function bindManualRefreshButtonClean() {
  const button = document.querySelector('#manualRefreshButton');
  if (!button || button.dataset.refreshBound) return;
  button.dataset.refreshBound = '1';
  button.addEventListener('click', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = '\u23f3';
    try {
      await refreshDatabasesSoft();
    } catch (error) {
      console.error(error);
      const status = $('#dataStatus');
      if (status) status.textContent = 'Не вдалося оновити дані';
    } finally {
      button.disabled = false;
      button.textContent = originalText || '🔄';
    }
  });
}


let dashboardCalendarOpen = false;
let dashboardCalendarMode = 'date';
let dashboardCalendarRangePickingEnd = false;
let dashboardCalendarPickerValue = '';

function dashboardCalendarDateLabelHtml() {
  if (app.period === 'customRange' && app.customDate && app.customEndDate) {
    return `<span>${esc(liveryFlightLogFormatDateShort(app.customDate))}</span><span>${esc(liveryFlightLogFormatDateShort(app.customEndDate))}</span>`;
  }
  if (app.period === 'custom' && app.customDate) return esc(liveryFlightLogFormatDateShort(app.customDate));
  return '';
}

function syncDashboardCalendarUi() {
  const button = $('#dashboardCalendarButton');
  const label = $('#dashboardDateLabel');
  const panel = $('#dashboardCalendarPanel');
  const fields = $('#dashboardCalendarFields');
  const startInput = $('#dashboardDatePicker');
  const endDisplay = $('#dashboardDateEndDisplay');
  if (!button || !label || !panel || !fields || !startInput || !endDisplay) return;
  const isCustom = app.period === 'custom' || app.period === 'customRange';
  const pickerValue = dashboardCalendarMode === 'range' && dashboardCalendarRangePickingEnd
    ? (dashboardCalendarPickerValue || app.customDate || '')
    : (app.customDate || '');
  button.classList.toggle('active', isCustom || dashboardCalendarOpen);
  label.innerHTML = !dashboardCalendarOpen ? dashboardCalendarDateLabelHtml() : '';
  panel.hidden = !dashboardCalendarOpen;
  fields.classList.toggle('range', dashboardCalendarMode === 'range');
  startInput.value = pickerValue;
  endDisplay.hidden = dashboardCalendarMode !== 'range';
  endDisplay.value = liveryFlightLogFormatDateShort(app.customEndDate);
  panel.querySelectorAll('[data-dashboard-calendar-mode]').forEach(modeButton => {
    modeButton.classList.toggle('active', modeButton.dataset.dashboardCalendarMode === dashboardCalendarMode);
  });
}

$$('#dashboardView [data-period]').forEach(button => button.onclick = () => {
  app.period = button.dataset.period;
  app.customDate = null;
  app.customEndDate = null;
  dashboardCalendarOpen = false;
  dashboardCalendarRangePickingEnd = false;
  dashboardCalendarPickerValue = '';
  $$('#dashboardView [data-period]').forEach(x => x.classList.toggle('active', x === button));
  render();
});

function openDashboardDatePicker() {
  const picker = $('#dashboardDatePicker');
  if (!picker) return;
  try {
    if (typeof picker.showPicker === 'function') picker.showPicker();
    else picker.click();
  } catch {
    picker.focus();
    picker.click();
  }
}

$('#dashboardCalendarButton').onclick = event => {
  event.preventDefault();
  dashboardCalendarOpen = !dashboardCalendarOpen;
  if (dashboardCalendarOpen) {
    dashboardCalendarRangePickingEnd = false;
    dashboardCalendarPickerValue = '';
    syncDashboardCalendarUi();
    setTimeout(openDashboardDatePicker, 0);
  } else {
    syncDashboardCalendarUi();
  }
};

$$('[data-dashboard-calendar-mode]').forEach(button => button.onclick = event => {
  event.preventDefault();
  dashboardCalendarMode = button.dataset.dashboardCalendarMode || 'date';
  dashboardCalendarRangePickingEnd = false;
  dashboardCalendarPickerValue = '';
  dashboardCalendarOpen = true;
  syncDashboardCalendarUi();
  setTimeout(openDashboardDatePicker, 0);
});

$('#dashboardDatePicker').onclick = () => {
  if (dashboardCalendarMode === 'range') dashboardCalendarRangePickingEnd = false;
};

$('#dashboardDatePicker').onchange = event => {
  if (!event.target.value) return;
  if (dashboardCalendarMode === 'range' && dashboardCalendarRangePickingEnd) {
    app.customEndDate = event.target.value;
    app.period = app.customDate === app.customEndDate ? 'custom' : 'customRange';
    dashboardCalendarOpen = false;
    dashboardCalendarRangePickingEnd = false;
    dashboardCalendarPickerValue = '';
    $$('#dashboardView [data-period]').forEach(button=>button.classList.remove('active'));
    render();
    return;
  }
  app.customDate = event.target.value;
  if (dashboardCalendarMode === 'date') {
    app.period = 'custom';
    app.customEndDate = null;
    dashboardCalendarOpen = false;
  } else {
    dashboardCalendarOpen = true;
    dashboardCalendarRangePickingEnd = true;
    dashboardCalendarPickerValue = '';
    syncDashboardCalendarUi();
    setTimeout(openDashboardDatePicker, 0);
    return;
  }
  $$('#dashboardView [data-period]').forEach(button=>button.classList.remove('active'));
  render();
};

const dashboardDateEndDisplay = $('#dashboardDateEndDisplay');
if (dashboardDateEndDisplay) {
  dashboardDateEndDisplay.onclick = event => {
    event.preventDefault();
    dashboardCalendarMode = 'range';
    dashboardCalendarOpen = true;
    dashboardCalendarRangePickingEnd = true;
    dashboardCalendarPickerValue = app.customEndDate || app.customDate || '';
    syncDashboardCalendarUi();
    openDashboardDatePicker();
  };
}

$('#flightInfoClose').onclick = () => $('#flightInfoDialog').close();
$('#flightInfoDialog').onclick = event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
};

let companyLiveryDialogReturn = null;

function closeCompanyLiveryDialog(dialog) {
  if (companyLiveryDialogReturn) {
    const restore = companyLiveryDialogReturn;
    companyLiveryDialogReturn = null;
    restore();
    return;
  }
  dialog.classList.remove('company-route-map-dialog');
  dialog.close();
}

function newskyAircraftUrl(id) {
  return `https://newsky.app/airline/ukl/manage/aircraft/${encodeURIComponent(id)}`;
}

const NEWSKY_AIRCRAFT_NAMES = {
  '695a69723dc76275bad0fd2c': 'UCAA l 737-800 (cargo) based in UKKM UKLR l UR-CAA',
  '696285163dc76275ba9ef60c': 'UCAA l 737-800 (pax) based in UKKK l UR-UCA',
  '699ae4f09da57b990ac12987': 'UCAA l 777F (cargo) based in UKBB l UR-CRG',
  '69ac6222c739a30ec84c1abb': 'UCAA l A300-600 (cargo) based in UKHH l UR-LDC',
  '69ef3747a5e61d69a7aad0da': 'UCAA l A320 based in UKDE l UR-BUS',
  '69ff1763a5e61d69a71adbb5': 'UCAA l Cessna 208 (pax) based in UKLR l UR-PAX',
  '69ff17f1a5e61d69a71af116': 'UCAA l Cessna 208 (cargo) based in UKCM l UR-VAN',
  '6b06e23a5516042e48782fff': 'E190 - UCAA l Embraer 190F (cargo) based in UKOO l UR-ECA',
  '6b2993c6d962ff40f1d25115': 'UCAA l 777F (cargo) based in UKLL l UR-UCH',
  '6b2992d3d962ff40f1d237d3': 'UCAA l 737-900ER based in UKDE l UR-OZH',
  '6a8b4263ef75cc3330af7d4b': 'UCAA l MD-11F (cargo) based in UKKM l UR-UCG',
  '6ade01dff7e01a70896d7dbb': 'UCAA l Boeing 757-200 based in UKOO l UR-SUN',
  '6b218472d962ff40f14df0f9': 'UCAA l 737-700 based in UKLL l UR-LUF',
  '6a44988d5760ec7cdb8cca2a': 'UCAA l Fokker 100 based in UKHH l UR-FKR',
  '695a67f93dc76275bad0c740': 'Bravo Anda Khors l MD-82 based in UKKK UKBB UKLL l UR-CRX',
  '696bb9e13dc76275ba8ddf8f': 'Windrose vs AUI l A330-200 based in UKBB l UR-WRQ',
  '695ebf3c3dc76275ba3e31f1': 'SkyLine Express l 777-300ER based in UKBB l UR-AZR',
  '6b0a1404d962ff40f1c06005': 'Skyline Azur Ukr l 757-200 based in UKBB UKHH UKLL l UR-AZP',
  '695a82b73dc76275bad4f381': 'Windrose l ATR-72 based in UKBB l UR-RWC',
  '695a63363dc76275bacff63f': 'Ukraine Int l 777-200 based in UKBB l UR-GOA',
  '695a2a573dc76275bac8ccc8': 'Supernova l 737-800F based in LKMT l UR-NPA',
  '695a3cec3dc76275bacaaa27': 'Air Onix l 737-600 based in UKFF l UR-KRD',
  '695a3bf33dc76275baca8db5': 'Ukraine Int l 737-800 based in UKBB UKDE l UR-UIA',
  '6a4e7b3c5760ec7cdb4f39a3': 'Ukraine Int l 737-800 based in UKLL UKHH l UR-PSE',
  '695a7b183dc76275bad3a123': 'Ukraine Int l 737-800 based in UKOO UKDE UKOH l UR-PSO',
  '6a4f68e35760ec7cdb5e6c2d': 'SkyUp l 737-800 based in UKLL UKHH UKDE l UR-SQB',
  '6a4f69f85760ec7cdb5e7cef': 'SkyUp l 737-800 based in UKOO l UR-SQC',
  '6a4f8c7c5760ec7cdb60d2ea': 'Aerosvit l 737-800 based in UKBB l UR-AAN',
  '6a4f95025760ec7cdb6176e7': 'DART l A320 CFM based in UKKK l UR-CII',
  '6b2af0ced962ff40f1e8712e': 'UCAA l Avro RJ85 based in UKLN l UR-AVR',
  '695a7f7e3dc76275bad45051': 'Bukovyna Airlines l RJ100 based in UKLN l UR-CJM',
  '695a7b833dc76275bad3af85': 'Kharkiv Airlines l 737-800 based in UKHH UKBB UKCC l UR-CLR',
  '695a82f03dc76275bad4fcbd': 'DonbassAero l A320 IAE based in UKCC UKOO l UR-DAB',
  '6a4f90ec5760ec7cdb612ec3': 'Aerosvit vs DonbassAero l A320 CFM based in UKBB l UR-DAH',
  '6a4f7c085760ec7cdb5fbade': 'Dniproavia l 737-600 based in UKDD l UR-DNC',
  '6aa800e9ef75cc333072a8c2': 'Dniproavia l E145 based in UKDD l UR-DPB',
  '695a86b43dc76275bad5a644': 'Ukraine Int l E190 based in UKBB UKHH UKOO UKDD l UR-EMA',
  '695a67383dc76275bad0a952': 'Ukraine Int l 737-800F based in UKBB l UR-FAA',
  '69f0eb2ca5e61d69a7cfbe9e': 'Ukraine Int l 737-900 Dual Class based in UKBB l UR-PSI',
  '695a7ab13dc76275bad3933a': 'SkyLine Express l 737-800 based in UKDE UKLL l UR-SLG',
  '69e3df6ea5e61d69a7a56c57': 'SkyUp l 737-700 based in UKBB UKON l UR-SQE',
  '695a7a463dc76275bad385fd': 'Bees l 737-800 based in UKKK UKLL UKOH l UR-UBA',
  '6a4fd8a95760ec7cdb679905': 'UTair Ukraine l 737-800 based in UKBB l UR-UTQ',
  '69ef2326a5e61d69a7a9a128': 'Windrose l A320 based in UKDD UKBB l UR-WRW',
  '6963db883dc76275baca3967': 'Windrose l A321 based in UKBB UKLL l UR-WRX',
  '69ef2347a5e61d69a7a9a2b0': 'WizzAir Ukraine l A320 IAE SL based in UKBB l UR-WUB',
  '695a3c883dc76275baca9e49': 'WizzAir Ukraine l A320 IAE WL based in UKKK l UR-WUC',
  '6980e9459da57b990a02e1bd': 'Dry Lease l 737-MAX8 189 pax l MSFS',
  '6ac8eb29e2b73bbe59bd947f': 'Air Ukraine l 727-200 super based in UKBB l UR-85499',
  '6a4fd7e55760ec7cdb6783b0': 'Air Ukraine l Fokker 28 (Yak-40) based in UKKK l UR-40393',
  '6999ffea9da57b990aa9d81b': 'UTair Ukraine l Aerosoft CRJ-550 l UR-UTZ',
  '6a1c2fb3a5e61d69a78961aa': 'Antonov AN-2 l UR-40308',
  '6a325d16840ade899ebbaa5b': 'Motor-Sich l Fokker 27 (An24) based in UKDE l UR-KZR',
  '6a4fd97e5760ec7cdb67b063': 'Supernova l 727-200F (cargo) based in UKHH l UR-NPB',
  '69a3f2119da57b990aaa1899': 'UkrPost l BAe 146-300 QT (cargo) based in UKLN l UR-UPS',
  '696d16883dc76275bababd67': 'UkrPost l ATR 42-600 (pseudo cargo) l UR-ATR',
  '6988b9149da57b990ad5b53e': 'DRY LEASE l free A320neo v2 msfs2024',
  '6a4687cc5760ec7cdbae102b': 'Dry Lease l 737-MAX8 160 pax 3 classes l XP11',
  '6a4671586748d36670c9277b': 'Dry Lease l 737-MAX8 197 pax l msfs 2024',
  '6a017caea5e61d69a759b0a8': 'Dry Lease l 747-400 l 375 pax elite',
  '6a4fa2fb5760ec7cdb629836': 'Dry Lease l 777-200ER PW 294 pax',
  '6a4fa1d65760ec7cdb62803f': 'Dry Lease l 777-300ER GE 370 pax',
  '6a27e52ea5e61d69a774349a': 'Dry Lease l 787-8 GEnx by Bravo l 227 pax',
  '695a66383dc76275bad0826f': 'Dry Lease l A320 CFM FENIX msfs2024',
  '6a5e237a50c8a562fcb2e8d7': 'Dry Lease l A330-300 RR iniBuilds l 375 pax elite',
  '69847d4e9da57b990a58cf4f': 'Dry Lease l A350-900 by iniBuilds l 324 pax elite',
  '6a4fa15e5760ec7cdb627803': 'Dry Lease l BOEING 737-800',
  '6a18241ea5e61d69a736205d': 'Dry Lease l E195',
  '6a4498cb5760ec7cdb8ccbed': 'Dry Lease l Fokker 70 l msfs',
  '6a4b7caa5760ec7cdb148f25': 'Dry Lease l Fokker F50 l XP11',
  '6a44e1d65760ec7cdb906917': 'Dry Lease l Saab 340 based in UKDR',
  '69ff231aa5e61d69a71c50f5': 'Dry Lease l Toliss A340-600 msfs l 372 pax in 3 class',
  '6988b97c9da57b990ad5c8f7': 'Dry Lease l iniBuilds A321LR (neo) l 220 pax',
  '6a0b23a267cd7e249842bd81': 'Dry lease l FBW A380-800 l 446 pax elite'
};

function newskyAircraftName(id) {
  const key = String(id || '').trim();
  const records = Array.isArray(app.companyLiveryMatching?.liveries) ? app.companyLiveryMatching.liveries : [];
  const liveRecord = records.find(item => key && String(item?._id || item?.aircraftId || '').trim() === key);
  const liveName = String(liveRecord?.name || liveRecord?.newskyName || '').trim();
  return liveName || NEWSKY_AIRCRAFT_NAMES[key] || '';
}

function showCompanyLiveryDialog(dialog) {
  if (!dialog || dialog.open) return;
  try {
    dialog.showModal();
  } catch (error) {
    console.error('Livery dialog open failed', error);
    dialog.setAttribute('open', '');
  }
}

function openCompanyLiveryGroupDialogSafe(card) {
  const dialog = $('#liveryInfoDialog');
  const title = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  try {
    openCompanyLiveryGroupDialog(card);
  } catch (error) {
    console.error('Group livery dialog failed', error);
    if (dialog && title && body) {
      companyLiveryDialogReturn = null;
      dialog.style.width = 'min(96vw,660px)';
      title.textContent = 'Група бортів';
      body.innerHTML = `<div class="company-note">Не вдалося відкрити групу бортів: ${esc(error?.message || error)}</div>`;
      showCompanyLiveryDialog(dialog);
    }
  }
}

function bindCompanyLiveryDialogs() {
  const grid = document.querySelector('#companyView .wetlease-section > .company-fleet-liveries') || document.querySelector('.company-fleet-liveries');
  if (!grid && !document.querySelector('.company-livery-card')) return;
  let wetCards = grid ? [...grid.querySelectorAll(':scope > .company-livery-card')] : [];
  if (grid && !grid.dataset.liveryOrderReady && wetCards.length >= 9) {
    const orderedCards = [0, 4, 5, 1, 3, 2, 6, 7, 8].map(index => wetCards[index]).filter(Boolean);
    orderedCards.forEach(card => grid.appendChild(card));
    // 757-200 UR-SUN і UR-SUF — у самий кінець, після Embraer 190F UR-ECA
    ['6ade01dff7e01a70896d7dbb', '6ae4b5b4f7e01a7089fb6262', '6b2af0ced962ff40f1e8712e'].forEach(id => {
      const card = grid.querySelector(`:scope > .company-livery-card[data-aircraft-id="${id}"]`);
      if (card) grid.appendChild(card);
    });
    grid.dataset.liveryOrderReady = '1';
    wetCards = orderedCards;
  }
  const displayTitles = [
    'Boeing 737-800 (pax) | UR-UCA',
    'Airbus A320 | UR-BUS',
    'Fokker 100 | UR-FKR',
    'Boeing 737-800 (cargo) | UR-CAA',
    'Airbus A300-600 (cargo) | UR-LDC',
    'Boeing 777F (cargo) | UR-CRG',
    'Cessna 208 (pax) | UR-PAX',
    'Cessna 208 (cargo) | UR-VAN',
    'Embraer 190F (cargo) | UR-ECA'
  ];
  const modalTitles = [
    'PMDG 737-800 UR-UCA (pax)',
    'Fenix A320 UR-BUS',
    'Just Flight Fokker 100 UR-FKR',
    'PMDG 737-800 BCF UR-CAA (cargo)',
    'iniBuilds A300-600 PW | UR-LDC (cargo)',
    'PMDG Boeing 777F UR-CRG (cargo)',
    'Black Square C208 Grand Caravan (pax) UR-PAX',
    'Black Square C208 Grand Caravan (cargo) UR-VAN',
    'FSS Embraer 190F red/blue (cargo)'
  ];
  const liveryAircraftIds = [
    ['UR-UCA','696285163dc76275ba9ef60c'],
    ['UR-BUS','69ef3747a5e61d69a7aad0da'],
    ['UR-FKR','6a44988d5760ec7cdb8cca2a'],
    ['UR-CAA','695a69723dc76275bad0fd2c'],
    ['UR-LDC','69ac6222c739a30ec84c1abb'],
    ['UR-CRG','699ae4f09da57b990ac12987'],
    ['UR-PAX','69ff1763a5e61d69a71adbb5'],
    ['UR-VAN','69ff17f1a5e61d69a71af116'],
    ['UR-ECA','6b06e23a5516042e48782fff'],
    ['UR-CRX','695a67f93dc76275bad0c740'],
    ['UR-WRQ','696bb9e13dc76275ba8ddf8f'],
    ['UR-AZR','695ebf3c3dc76275ba3e31f1'],
    ['UR-RWC','695a82b73dc76275bad4f381'],
    ['UR-GOA','695a63363dc76275bacff63f'],
    ['UR-NPA','695a2a573dc76275bac8ccc8'],
    ['UR-MXA','6980e9459da57b990a02e1bd'],
    ['UR-85499','6ac8eb29e2b73bbe59bd947f'],
    ['UR-40393','6a4fd7e55760ec7cdb6783b0'],
    ['UR-UTZ','6999ffea9da57b990aa9d81b'],
    ['UR-UTQ','6a4fd8a95760ec7cdb679905'],
    ['UR-40308','6a1c2fb3a5e61d69a78961aa'],
    ['UR-KZR','6a325d16840ade899ebbaa5b'],
    ['UR-NPB','6a4fd97e5760ec7cdb67b063'],
    ['UR-ATR','696d16883dc76275bababd67']
  ];
  const aircraftIdForTitle = title => {
    const text = String(title || '').toUpperCase();
    const match = liveryAircraftIds.find(([reg]) => text.includes(reg));
    return match ? match[1] : '';
  };
  const newskyAircraftUrl = id => `https://newsky.app/airline/ukl/manage/aircraft/${encodeURIComponent(id)}`;
  const openAircraftPage = (event, id) => {
    event.preventDefault();
    event.stopPropagation();
    window.open(newskyAircraftUrl(id), '_blank', 'noopener');
  };
  const setupCard = (card, titleText, modalTitle, specialIndex = -1) => {
    ensureCompanyLiveryImageWrap(card);
    if (card.dataset.liveryReady) return;
    card.dataset.liveryReady = '1';
    card.dataset.liveryDisplayTitle = titleText;
    card.dataset.liveryModalTitle = modalTitle;
    card.dataset.liverySpecialIndex = String(specialIndex);
    const title = card.querySelector('.company-livery-title');
    const links = card.querySelector('.company-livery-links');
    if (links) links.className = 'company-livery-details';
    if (title) {
      title.textContent = '';
      const name = document.createElement('span');
      name.className = 'company-livery-name';
      name.textContent = titleText;
      const aircraftId = String(card.dataset.aircraftId || aircraftIdForTitle(titleText) || aircraftIdForTitle(modalTitle)).trim();
      if (aircraftId) {
        card.dataset.aircraftId = aircraftId;
        name.classList.add('company-aircraft-link');
        name.title = 'NewSky aircraft';
        name.tabIndex = 0;
        name.addEventListener('click', event => openAircraftPage(event, aircraftId));
        name.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') openAircraftPage(event, aircraftId);
        });
      }
      title.append(name);
      const group = liveryGroupAircraft(card);
      if (group.length) {
        const groupButton = document.createElement('button');
        groupButton.type = 'button';
        groupButton.className = 'company-livery-group-button';
        groupButton.textContent = `${group.length} ${group.length === 1 ? 'борт' : 'борта'}`;
        groupButton.title = 'Показати борти цієї лівреї';
        title.append(groupButton);
        groupButton.onclick = event => {
          event.preventDefault();
          event.stopPropagation();
          openCompanyLiveryGroupDialogSafe(card);
        };
      }
      if (card.dataset.noDownload !== '1') {
        const wrap = card.querySelector(':scope > .company-livery-image-wrap');
        if (wrap && !wrap.querySelector('.company-livery-download-overlay')) {
          wrap.classList.add('company-livery-image-downloadable');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'company-livery-download-overlay';
          button.textContent = '📥';
          button.title = 'Скачати ліврею';
          button.tabIndex = -1;
          button.setAttribute('aria-hidden', 'true');
          button.setAttribute('aria-label', `Скачати ліврею: ${modalTitle}`);
          wrap.append(button);
          const openDownload = event => {
            event.preventDefault();
            event.stopPropagation();
            openCompanyLiveryDialog(card, modalTitle, specialIndex);
          };
          wrap.addEventListener('click', event => {
            if (event.target.closest('button:not(.company-livery-download-overlay),a')) return;
            openDownload(event);
          });
        }
      }
      if (!card.closest('.drylease-section') && !card.closest('.waiting-section')) {
        const mapButton = document.createElement('button');
        mapButton.type = 'button';
        mapButton.className = 'company-livery-map-button';
        mapButton.textContent = '📅';
        mapButton.title = 'Маршрутна сітка борта';
        mapButton.setAttribute('aria-label', `Маршрутна сітка: ${titleText}`);
        mapButton.dataset.liveryMap = '1';
        title.append(mapButton);
        mapButton.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          openCompanyLiveryRouteMap(card);
        });
      }
    }
  };
  wetCards.forEach((card, index) => {
    const titleText = displayTitles[index] || card.querySelector('.company-livery-title')?.textContent?.trim() || 'Livery UCAA';
    const modalTitle = modalTitles[index] || titleText;
    setupCard(card, titleText, modalTitle, index);
  });
  $$('.company-livery-card[data-livery-title]').forEach(card => {
    setupCard(
      card,
      card.dataset.liveryTitle || card.querySelector('.company-livery-title')?.textContent?.trim() || 'Livery UCAA',
      card.dataset.liveryModalTitle || card.dataset.liveryTitle || 'Livery UCAA',
      Number(card.dataset.liverySpecialIndex ?? -1)
    );
  });
  ensureCompanyLiveryLoadingStatus();
  setupCompanyLiverySortControls();
  const dialog = $('#liveryInfoDialog');
  const close = $('#liveryInfoClose');
  if (dialog && close && !dialog.dataset.bound) {
    dialog.dataset.bound = '1';
    close.onclick = () => closeCompanyLiveryDialog(dialog);
    dialog.onclick = event => {
      if (event.target === event.currentTarget) closeCompanyLiveryDialog(event.currentTarget);
    };
  }
}

function companyLiverySortTitle(card) {
  return String(
    card.dataset.liveryDisplayTitle
    || card.dataset.liveryTitle
    || card.querySelector('.company-livery-name')?.textContent
    || card.querySelector('.company-livery-title')?.textContent
    || ''
  ).trim().toLocaleLowerCase('uk-UA');
}

function sortCompanyLiveryGrid(grid, mode, direction = 'asc') {
  if (!grid) return;
  const cards = [...grid.querySelectorAll(':scope > .company-livery-card')];
  cards.sort((a, b) => {
    let result = 0;
    if (mode === 'hours') {
      result = (Number(b.dataset.liveryHours) || 0) - (Number(a.dataset.liveryHours) || 0);
      if (!result) result = companyLiverySortTitle(a).localeCompare(companyLiverySortTitle(b), 'uk');
    } else {
      result = companyLiverySortTitle(a).localeCompare(companyLiverySortTitle(b), 'uk');
    }
    return direction === 'desc' ? -result : result;
  });
  grid.dataset.sortMode = mode;
  grid.dataset.sortDirection = direction;
  cards.forEach(card => grid.appendChild(card));
}

function applyCompanyLiverySortModes() {
  $$('#companyView .company-fleet-liveries[data-sort-mode]').forEach(grid => {
    sortCompanyLiveryGrid(grid, grid.dataset.sortMode || 'alpha', grid.dataset.sortDirection || 'asc');
  });
}

function companyLiveryHeadingParts(text) {
  const value = String(text || '').trim();
  const match = value.match(/^(.*?)\s*(\(.+\))$/);
  return match
    ? { title: match[1].trim(), note: ` ${match[2]}` }
    : { title: value, note: '' };
}

function setupCompanyLiverySortControls() {
  $$('#companyView .company-section').forEach(section => {
    const grid = section.querySelector(':scope > .company-fleet-liveries');
    const heading = section.querySelector(':scope > .company-heading');
    if (!grid || !heading || heading.dataset.sortReady) return;
    heading.dataset.sortReady = '1';
    const headingParts = companyLiveryHeadingParts(heading.textContent);
    heading.classList.add('company-livery-heading-row');
    heading.textContent = '';
    [...grid.querySelectorAll(':scope > .company-livery-card')].forEach((card, index) => {
      if (!card.dataset.liveryDefaultOrder) card.dataset.liveryDefaultOrder = String(index);
    });
    const collapse = document.createElement('button');
    collapse.type = 'button';
    collapse.className = 'company-livery-collapse';
    const defaultCollapsed = section.classList.contains('liveair-section');
    grid.hidden = defaultCollapsed;
    collapse.textContent = defaultCollapsed ? '+' : '-';
    collapse.title = defaultCollapsed ? 'Expand list' : 'Collapse list';
    collapse.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const collapsed = !grid.hidden;
      grid.hidden = collapsed;
      collapse.textContent = collapsed ? '+' : '-';
      collapse.title = collapsed ? 'Expand list' : 'Collapse list';
    });
    heading.appendChild(collapse);
    const mobileTitle = document.createElement('span');
    mobileTitle.className = 'company-livery-heading-mobile-title';
    mobileTitle.textContent = section.classList.contains('wetlease-section')
      ? 'WET LEASE'
      : section.classList.contains('sublease-section')
        ? 'SUB-LEASE'
        : section.classList.contains('drylease-section')
          ? 'DRY LEASE'
          : section.classList.contains('fictional-section')
            ? 'FUN LEASE'
            : headingParts.title;
    heading.appendChild(mobileTitle);
    const title = document.createElement('span');
    title.className = 'company-livery-heading-title';
    title.textContent = headingParts.title;
    heading.appendChild(title);
    if (headingParts.note) {
      const note = document.createElement('span');
      note.className = 'company-livery-heading-note';
      note.textContent = headingParts.note;
      heading.appendChild(note);
    }
    const controls = document.createElement('span');
    controls.className = 'company-livery-sort-controls';
    if (section.classList.contains('liveair-section')) {
      section.dataset.liveMode = section.dataset.liveMode || 'live';
      heading.classList.add('company-live-dashboard-heading');
      collapse.hidden = true;
      controls.classList.add('company-live-mode-controls');
      controls.innerHTML = '<button type="button" class="company-livery-sort-button company-live-mode-button" data-company-live-mode="live" title="Показати літаки, які зараз LIVE"><span class="company-live-mode-arrow" aria-hidden="true">▶</span><span class="company-live-mode-short">LIVE</span><span class="company-live-mode-label">LIVE NOW <span class="company-live-mode-secondary">- 0 рейсів</span></span></button><button type="button" class="company-livery-sort-button company-live-mode-button" data-company-live-mode="quick" title="Рейси до 3 год 30 хв включно. ТОП #1 — 3 пиріжки, ТОП #2 — 2, ТОП #3–#6 — по 1"><span class="company-live-mode-arrow" aria-hidden="true">▶</span><span class="company-live-mode-short">Пиріг</span><span class="company-live-mode-label">Гарячі пиріжки <img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true"></span></button><button type="button" class="company-livery-sort-button company-live-mode-button" data-company-live-mode="earn" title="Найкращі пропозиції за премією на годину"><span class="company-live-mode-arrow" aria-hidden="true">▶</span><span class="company-live-mode-short">Кеш</span><span class="company-live-mode-label">Підняти кеш 💸 <span class="company-live-mode-secondary">$/год</span></span></button><button type="button" class="company-livery-sort-button company-live-mode-button" data-company-live-mode="return" title="FREE flight для подальшого SCHEDULE"><span class="company-live-mode-arrow" aria-hidden="true">▶</span><span class="company-live-mode-short">Вернути</span><span class="company-live-mode-label">Повернути на маршрут 🔁</span></button><button type="button" class="company-livery-sort-button company-live-mode-button" data-company-live-mode="idle" title="Літаки, які найдовше не літали"><span class="company-live-mode-arrow" aria-hidden="true">▶</span><span class="company-live-mode-short">Простой</span><span class="company-live-mode-label">Вивести з простоя <span class="company-toolbox-icon">🧰</span></span></button>';
      controls.querySelectorAll('[data-company-live-mode]').forEach(button => {
        const active = button.dataset.companyLiveMode === section.dataset.liveMode;
        button.classList.toggle('active', active && !grid.hidden);
        const arrow = button.querySelector('.company-live-mode-arrow');
        if (arrow) arrow.textContent = active && !grid.hidden ? '▼' : '▶';
      });
      controls.addEventListener('click', event => {
        const button = event.target.closest('[data-company-live-mode]');
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        const nextMode = button.dataset.companyLiveMode || 'live';
        const sameMode = section.dataset.liveMode === nextMode;
        section.dataset.liveMode = nextMode;
        grid.hidden = sameMode ? !grid.hidden : false;
        renderCompanyLiveFleetExtract();
      });
      heading.appendChild(controls);
      return;
    }
    controls.innerHTML = '<button type="button" class="company-livery-sort-button" data-livery-sort="alpha" title="Сортувати по алфавіту">AB</button><button type="button" class="company-livery-sort-button" data-livery-sort="hours" title="Сортувати по нальоту">🛫</button>';
    if (!grid.dataset.sortMode && (
      section.classList.contains('fictional-section') ||
      section.classList.contains('drylease-section')
    )) {
      grid.dataset.sortMode = 'hours';
      grid.dataset.sortDirection = 'asc';
    }
    controls.querySelectorAll('.company-livery-sort-button').forEach(button => {
      button.classList.toggle('active', button.dataset.liverySort === grid.dataset.sortMode);
    });
    controls.addEventListener('click', event => {
      const button = event.target.closest('[data-livery-sort]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const mode = button.dataset.liverySort;
      const direction = grid.dataset.sortMode === mode && grid.dataset.sortDirection !== 'desc' ? 'desc' : 'asc';
      sortCompanyLiveryGrid(grid, mode, direction);
      controls.querySelectorAll('.company-livery-sort-button').forEach(item => {
        item.classList.toggle('active', item === button);
        if (item === button) item.title = `${item.title.replace(/ ↑| ↓/g, '')} ${direction === 'desc' ? '↓' : '↑'}`;
      });
    });
    heading.appendChild(controls);
  });
}

function openCompanyLiveryDialog(card, titleText, index = -1) {
  const dialog = $('#liveryInfoDialog');
  const title = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  if (!dialog || !title || !body) return;
  companyLiveryDialogReturn = null;
  dialog.classList.remove('company-route-map-dialog');
  dialog.style.width = '';
  const image = card.querySelector('img');
  const details = card.querySelector('.company-livery-details');
  title.textContent = titleText || 'Ліврея UCAA';
  let imageHtml = image ? `<img class="company-livery-modal-image" src="${esc(image.getAttribute('src') || '')}" alt="${esc(image.getAttribute('alt') || title.textContent)}">` : '';
  if (index === 8) {
    imageHtml = `<img class="company-livery-modal-image" src="assets/aircraft/E190-UCAA-red-grey.jpg" alt="${esc(title.textContent)}">`;
  }
  body.innerHTML = `${companyWetLeaseMissionHtml(card, index)}${imageHtml}<div class="company-livery-downloads">${normalizeLiveryDownloadDetails(details ? details.innerHTML : '')}</div>`;
  showCompanyLiveryDialog(dialog);
  // праворуч у вікні борта — його карта й пропозиція (fleet-map.js)
  window.UCAAFleetMap?.side(dialog, card);
}

const COMPANY_WET_LEASE_MISSIONS = [
  {
    title: 'UR-UCA — Boeing 737-800',
    subtitle: 'Хребет України',
    image: 'assets/missions/UCA-mission.jpg',
    text: 'Основний пасажирський літак внутрішньої мережі UCAA. Він з’єднує великі міста України прямими рейсами.',
    bullets: [
      'Пряме сполучення між великими регіональними центрами.',
      'Регулярні, ділові, спортивні та спеціальні пасажирські рейси.',
      'Мінімум банальних маршрутів через Бориспіль і Львів.',
      'Основна база — UKKK Жуляни.',
      'Головна місія — зробити Україну зв’язаною між собою.'
    ]
  },
  {
    title: 'UR-BUS — Airbus A320',
    subtitle: 'Східні ворота до Європи',
    image: 'assets/missions/BUS-mission.jpg',
    text: 'Міжнародний пасажирський борт із базою в Запоріжжі. Він відкриває європейські напрямки для промислових і регіональних центрів України.',
    bullets: [
      'Основна база — UKDE Запоріжжя.',
      'Перевезення інженерів, бізнес-делегацій, студентів і технічних фахівців.',
      'Міжнародні рейси з Харкова, Дніпра, Одеси та Івано-Франківська.',
      'Акцент на небанальні європейські напрямки замість масових курортів.',
      'Підтримка міжнародних зв’язків українських регіонів.'
    ]
  },
  {
    title: 'UR-FKR — Fokker 100',
    subtitle: 'Авіація повертається в регіони',
    image: 'assets/missions/FKR-mission.jpg',
    text: 'Літак для аеропортів, де регулярні реактивні рейси стали рідкістю. Він виконує чартери, спеціальні перевезення та регіональні місії.',
    bullets: [
      'Основна база — UKHH Харків.',
      'Рідкісні туристичні чартери з невеликих міст.',
      'Перевезення студентів, науковців, інженерів і спортивних команд.',
      'Робота в аеропортах, для яких B737 або A320 надмірні.',
      'Символ повернення великої авіації до українських регіонів.'
    ]
  },
  {
    title: 'UR-CAA — Boeing 737-800BCF',
    subtitle: 'Регіональний Cargo Express',
    image: 'assets/missions/CAA-mission.jpg',
    text: 'Середньомагістральний вантажний літак для маршрутів, де Cessna вже замала, а A300 — надто великий.',
    bullets: [
      'Бази — UKKM Гостомель і UKLR Рівне.',
      'Регіональні карго-вильоти через UKLR, UKLN, UKDE та UKDR.',
      'Перевезення меблів, текстилю, автокомпонентів і промислового обладнання.',
      'Робота з другорядними європейськими вантажними аеропортами.',
      'Не дублює магістральні маршрути MD-11F і 777F.'
    ]
  },
  {
    title: 'UR-LDC — Airbus A300-600F',
    subtitle: 'Південний і кавказький карго',
    image: 'assets/missions/LDC-mission.jpg',
    text: 'Класичний магістральний вантажний літак UCAA. З Харкова він возить вантажі на південь, на Кавказ і до прикордонних хабів, куди з інших українських аеропортів летіти надто близько.',
    bullets: [
      'Основна база — UKHH Харків.',
      'Регулярні рейси до Баку, Тбілісі, Стамбула, Афін і Каїра, кільце через Жешув, Вінницю та Рівне.',
      'Привозить вантаж для подальшого розподілу по Україні.',
      'Працює з e-commerce, поштою, фармацевтикою та промисловими партіями.',
      'Відкриває для UCAA південь, Кавказ і прикордонні хаби.'
    ]
  },
  {
    title: 'UR-CRG — Boeing 777F',
    subtitle: 'Heavy Cargo',
    image: 'assets/missions/CRG-mission.jpg',
    text: 'Найпотужніший вантажний літак компанії для важких, термінових і великогабаритних контрактів.',
    bullets: [
      'Основна база — UKBB Бориспіль.',
      'Перевезення важких і негабаритних вантажів.',
      'Європейські контракти до Люксембурга, Станстеда, Франкфурта та Сарагоси.',
      'Раз на тиждень — далекі рейси до Гонконгу та Дубая.',
      'Виконує місії, для яких місткості A300F вже недостатньо.'
    ]
  },
  {
    title: 'UR-PAX — Cessna 208 Caravan',
    subtitle: 'Карпатський експрес',
    image: 'assets/missions/PAX-mission.jpg',
    text: 'Малий пасажирський літак із базою в Рівному, створений для сполучення західних областей без пересадки в Києві.',
    bullets: [
      'Основна база — UKLR Рівне.',
      'Рейси до Луцька, Тернополя, Ужгорода, Житомира та Хмельницького.',
      'Перевезення місцевих пасажирів, підприємців, студентів і медиків.',
      'Короткі регіональні маршрути між сусідніми областями.',
      'Забезпечує постійну доступність малих аеропортів заходу України.'
    ]
  },
  {
    title: 'UR-VAN — Cessna 208 Caravan Cargo',
    subtitle: 'Гуманітарні крила',
    image: 'assets/missions/VAN-mission.jpg',
    text: 'Невеликий вантажний літак для маршрутів, де швидкість і доступність важливіші за прибуток.',
    bullets: [
      'Основна база — UKCM Маріуполь.',
      'Рейси до Донецька, Луганська, Запоріжжя та Харкова.',
      'Перевезення гуманітарних і медичних вантажів.',
      'Може працювати з коротких і слабше обладнаних аеродромів.',
      'Його головний принцип: найцінніший вантаж — той, на який чекають.'
    ]
  },
  {
    title: 'UR-ECA — Embraer 190F',
    subtitle: 'Одеський Market Express',
    image: 'assets/missions/ECA-mission.jpg',
    text: 'Регіональний вантажний літак, який забирає консолідовані партії в Одесі та Гостомелі й розвозить їх до обласних центрів.',
    bullets: [
      'Основна база — UKOO Одеса, карго-вузол — UKKM Гостомель.',
      'Забирає вантаж, доставлений важкими карго-бортами.',
      'Обслуговує торговельні мережі та регіональний бізнес.',
      'Доставляє промислову автоматику, медичні товари й комплектуючі.',
      'Виконує роль швидкої «останньої милі» між карго-хабом і регіонами.'
    ]
  }
];

// описи нових бортів WET LEASE — за реєстрацією з data-livery-title картки (старі 9 — за позицією, як і раніше)
const COMPANY_WET_LEASE_MISSIONS_BY_REG = {
  'UR-UCG': {
    title: 'UR-UCG — McDonnell Douglas MD-11F',
    subtitle: 'Гостомельський важковаговик',
    image: 'assets/missions/UCG-mission.jpg',
    text: 'Тримоторний вантажний ветеран, який перейняв у A300 головні європейські лінії. Він возить великі консолідовані партії між Гостомелем і найбільшими карго-вузлами Європи.',
    bullets: [
      'Основна база — UKKM Гостомель.',
      'Регулярні рейси до Кельна, Лейпцига, Льєжа, Мілана, Амстердама, Відня та Парижа.',
      'Великі партії e-commerce, пошти, запчастин і промислового обладнання.',
      'Привозить вантаж, який далі по Україні розвозять UR-CAA та UR-ECA.',
      'Класика вантажної авіації, яку пілоти люблять за характер.'
    ]
  },
  'UR-UCH': {
    title: 'UR-UCH — Boeing 777F',
    subtitle: 'Західні ворота',
    image: 'assets/missions/UCH-mission.jpg',
    text: 'Другий 777F компанії, з базою у Львові. Він відкриває вантажні напрямки на північ, на південь і до Туреччини, не перетинаючись із київськими рейсами UR-CRG.',
    bullets: [
      'Основна база — UKLL Львів.',
      'Через день — шатл до Борисполя або Гостомеля.',
      'Стамбул, Бухарест, Софія, Тель-Авів, Біллунн, Гельсінкі та Стокгольм.',
      'Термінові й великогабаритні вантажі для заходу України.',
      'Головне завдання — зробити зі Львова повноцінний карго-хаб.'
    ]
  },
  'UR-OZH': {
    title: 'UR-OZH — Boeing 737-900ER «Запоріжжя»',
    subtitle: 'Крила Запоріжжя',
    image: 'assets/missions/OZH-mission.jpg',
    text: 'Найбільший вузькофюзеляжний пасажирський літак UCAA, названий на честь міста, де він базується.',
    bullets: [
      'Основна база — UKDE Запоріжжя.',
      'Щоденна Анталія, а також Шарм-ель-Шейх, Стамбул і Сабіха.',
      'Європейські рейси до Відня та Вроцлава.',
      'Внутрішні рейси до Борисполя, Жулян і Львова.',
      'Возить відпускників, студентів і тих, хто повертається додому.'
    ]
  },
  'UR-AVR': {
    title: 'UR-AVR — Avro RJ85',
    subtitle: 'Тихі крила з Чернівців',
    image: '',
    text: 'Чотиридвигунний регіональний літак з базою в Чернівцях. Тихий і впевнений на коротких смугах, тому літає туди, куди великим незручно: в аеропорти серед міста та в горах.',
    bullets: [
      'Основна база — UKLN Чернівці.',
      'Щотижневе коло: понеділок — Жуляни й Попрад під Татрами, вівторок — Житомир, Суми та Інсбрук.',
      'Середа — Кропивницький і Лугано, четвер — Кривий Ріг і Сараєво.',
      'Пʼятниця — Миколаїв і Антверпен, субота — Луцьк і Мостар.',
      'Неділя — Полтава та Больцано в Доломітах.'
    ]
  },
  'UR-SUF': {
    title: 'UR-SUF — Boeing 757-200',
    subtitle: 'Місцевий двіж',
    image: 'assets/missions/SUF-mission.jpg',
    text: 'Пасажирський 757 з базою в Борисполі, який щодня літає кільцем між містами України: три посадки за день і назад додому.',
    bullets: [
      'Основна база — UKBB Бориспіль.',
      'Пн і нд — «Великий трикутник»: Харків — Львів; пт — він же навпаки: Львів — Харків.',
      'Вт — «Південне коло»: Запоріжжя — Одеса; чт — «Кільцева розминка»: Одеса — Харків.',
      'Ср — «Карпати — Степ»: Івано-Франківськ — Запоріжжя; сб — «Прожиг через усю країну»: Дніпро — Івано-Франківськ.',
      'Друга хвиля: вт — Чернівці, чт — Донецьк, пт — Сімферополь (туди й назад).'
    ]
  },
  'UR-SUN': {
    title: 'UR-SUN — Boeing 757-200',
    subtitle: 'Одеський курортник',
    image: 'assets/missions/SUN-mission.jpg',
    text: 'Пасажирський 757 з базою в Одесі для курортних і кавказьких напрямків.',
    bullets: [
      'Основна база — UKOO Одеса.',
      'Тіват, Тбілісі, Іракліон і Бодрум.',
      'Шатл до Борисполя на початку тижня.',
      'Літає в інші дні, ніж SkyUp, — більше вильотів з Одеси.',
      'Місія — повернути Одесі статус морських воріт для туристів.'
    ]
  },
  'UR-LUF': {
    title: 'UR-LUF — Boeing 737-700',
    subtitle: 'Львів — до моря',
    image: 'assets/missions/LUF-mission.jpg',
    text: 'Найменший Boeing у флоті UCAA, з базою у Львові: щодня — новий курорт.',
    bullets: [
      'Основна база — UKLL Львів.',
      'Хургада, Шарм-ель-Шейх, Тель-Авів, Іракліон, Салоніки, Бодрум і Даламан.',
      'Один напрямок на день, в інші дні, ніж UIA.',
      'Оптимальний для рейсів із середнім завантаженням.',
      'Західна Україна — до моря без пересадок.'
    ]
  }
};

// описи SUB-LEASE і FUN-LEASE (js/fleet-stories.js) - той самий блок, але без картинки
function companyFleetStoryHtml(card) {
  const title = String(card?.dataset?.liveryTitle || '').trim();
  const reg = (title.match(/UR-[A-Z0-9]+/) || [])[0];
  const story = window.UCAA_FLEET_STORIES?.[reg || title];
  if (!story) return '';
  const [head, subtitle, first, second, bullets] = story;
  return `<section class="company-livery-mission company-livery-mission-text">
    <div class="company-livery-mission-copy">
      <div class="company-livery-mission-title">${esc(head)}</div>
      <div class="company-livery-mission-subtitle">${esc(subtitle)}</div>
      <p>${esc(first)}</p>
      <p>${esc(second)}</p>
      <ul>${bullets.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
    </div>
  </section>`;
}

function companyWetLeaseMissionHtml(card, index = -1) {
  if (!card?.closest?.('.wetlease-section')) return companyFleetStoryHtml(card);
  const cardReg = (String(card.dataset?.liveryTitle || '').match(/UR-[A-Z0-9]+/) || [])[0];
  const mission = COMPANY_WET_LEASE_MISSIONS[index] || (cardReg && COMPANY_WET_LEASE_MISSIONS_BY_REG[cardReg]);
  if (!mission) return '';
  const bullets = (mission.bullets || []).map(item => `<li>${esc(item)}</li>`).join('');
  const imageHtml = mission.image ? `<img class="company-livery-mission-image" src="${esc(mission.image)}" alt="${esc(mission.title)}" loading="lazy" onerror="this.remove()">` : '';
  return `<section class="company-livery-mission${mission.image ? '' : ' company-livery-mission-text'}">
    <div class="company-livery-mission-copy">
      <div class="company-livery-mission-title">${esc(mission.title)}</div>
      <div class="company-livery-mission-subtitle">${esc(mission.subtitle)}</div>
      <p>${esc(mission.text)}</p>
      <ul>${bullets}</ul>
    </div>
    ${imageHtml}
  </section>`;
}

function normalizeLiveryDownloadDetails(html) {
  const label = '\u0421\u043a\u0430\u0447\u0430\u0442\u0438 \u043b\u0456\u0432\u0440\u0435\u044e';
  return String(html || '').replace(/(^|>|\s)\u0441\u043a\u0430\u0447\u0430\u0442\u0438(\s+[^:<]+)?\s*:/giu, (match, prefix, suffix = '') => `${prefix}${label}${suffix}:`);
}

function liveryPassengerClasses(flight) {
  return flight?.operations?.passengersByClass || flight?.payload?.paxByClass || null;
}

function liveryHasPremiumCabin(flight) {
  const classes = liveryPassengerClasses(flight);
  if (!classes) return false;
  return (Number(classes.F) || 0) > 0 || (Number(classes.C) || 0) > 0;
}

function liveryAircraftCode(flight) {
  return String(flight?.aircraft?.icao || '').toUpperCase();
}

function liveryIsCargo(flight) {
  return String(flight?.flightType || '').toLowerCase() === 'cargo'
    || (Number(flight?.operations?.passengers) || 0) === 0 && (Number(flight?.operations?.cargoWeightKg) || Number(flight?.operations?.cargo) || 0) > 0;
}

function liveryTrackerForTitle(title) {
  const value = String(title || '').toLowerCase();
  const includes = text => value.includes(text.toLowerCase());
  if (includes('UR-UCA') || includes('737-800 (pax)')) return flight => liveryAircraftCode(flight) === 'B738' && !liveryIsCargo(flight) && liveryHasPremiumCabin(flight);
  if (includes('UR-CAA') || includes('737-800 (cargo)')) return flight => liveryAircraftCode(flight) === 'B738' && liveryIsCargo(flight);
  if (includes('UR-CRG') || includes('777F')) return flight => ['B77L','B77F'].includes(liveryAircraftCode(flight)) && liveryIsCargo(flight);
  if (includes('UR-LDC') || includes('A300-600')) return flight => ['A306','A300'].includes(liveryAircraftCode(flight));
  if (includes('UR-BUS') || includes('Airbus A320')) return flight => liveryAircraftCode(flight) === 'A320' && liveryHasPremiumCabin(flight);
  if (includes('UR-SFS') || includes('757')) return flight => ['B752','B757'].includes(liveryAircraftCode(flight));
  if (includes('UR-PAX') || includes('UR-VAN') || includes('Cessna 208')) return flight => ['C208','C208B'].includes(liveryAircraftCode(flight));
  if (includes('UR-ECA') || includes('E190')) return flight => ['E190','E195'].includes(liveryAircraftCode(flight));
  if (includes('UR-FKR') || includes('Fokker 100')) return flight => ['F100'].includes(liveryAircraftCode(flight));
  if (includes('UR-CRX') || includes('MD-82')) return flight => ['MD82','MD83','MD88','MD80'].includes(liveryAircraftCode(flight));
  if (includes('UR-WRQ') || includes('A330-200')) return flight => ['A332','A330'].includes(liveryAircraftCode(flight));
  if (includes('UR-AZR') || includes('777-300')) return flight => ['B77W','B773'].includes(liveryAircraftCode(flight));
  if (includes('UR-RWC') || includes('ATR 72')) return flight => ['AT76','AT72','ATR'].includes(liveryAircraftCode(flight));
  if (includes('UR-GOA') || includes('777-200')) return flight => ['B772','B77L'].includes(liveryAircraftCode(flight)) && !liveryIsCargo(flight);
  if (includes('UR-NPA') || includes('737-800F')) return flight => liveryAircraftCode(flight) === 'B738' && liveryIsCargo(flight);
  if (includes('UR-DSA')) return flight => ['E190','E195'].includes(liveryAircraftCode(flight)) && !liveryIsCargo(flight);
  if (includes('UR-MXA') || includes('737-MAX8')) return flight => ['B38M','B738'].includes(liveryAircraftCode(flight));
  if (includes('UR-85499') || (includes('727-200') && !includes('Supernova') && !includes('UR-NPB'))) return flight => ['R722','B722','B721','B727'].includes(liveryAircraftCode(flight)) && !liveryIsCargo(flight);
  if (includes('UR-40393') || includes('Fokker F28')) return flight => ['F28','F27'].includes(liveryAircraftCode(flight));
  if (includes('UR-UTZ') || includes('CRJ-550')) return flight => ['CRJ5','CRJ7','CRJ9','CRJ'].includes(liveryAircraftCode(flight));
  if (includes('UR-40308') || includes('Ан-2')) return flight => ['AN2','AN-2'].includes(liveryAircraftCode(flight));
  if (includes('UR-KZR') || includes('Fokker F27')) return flight => ['F27'].includes(liveryAircraftCode(flight));
  if (includes('UR-NPB') || (includes('Supernova') && includes('727-200'))) return flight => ['B722F','B722','B721','B727'].includes(liveryAircraftCode(flight)) && liveryIsCargo(flight);
  if (includes('BAe146') || includes('Avro RJ')) return flight => ['B461','B462','B463','B464','RJ70','RJ85','RJ1H'].includes(liveryAircraftCode(flight));
  if (includes('UR-ATR') || includes('ATR 42')) return flight => ['AT42','AT45'].includes(liveryAircraftCode(flight));
  return null;
}

function liveryCardTitle(card) {
  return card?.dataset?.liveryDisplayTitle
    || card?.dataset?.liveryTitle
    || card?.querySelector('.company-livery-name')?.textContent
    || card?.querySelector('.company-livery-title')?.textContent
    || '';
}

function liveryAircraftFullNameFromFlights(flights) {
  const names = (flights || [])
    .map(flight => newskyAircraftName(flight?.aircraft?.id)
      || String(flight?.aircraft?.title || flight?.aircraft?.fullName || flight?.aircraft?.fullname || '').trim())
    .filter(Boolean);
  return names[0] || '';
}

function liveryFlightLogTitle(card, titleText, flights) {
  const cardAircraftId = String(card?.dataset?.aircraftId || '').trim();
  return companyLiveryMatchingNameByAircraftId(cardAircraftId)
    || newskyAircraftName(cardAircraftId)
    || liveryAircraftFullNameFromFlights(flights)
    || String(card?.dataset?.liveryModalTitle || card?.dataset?.liveryTitle || titleText || '').trim()
    || titleText
    || 'літак UCAA';
}

function liveryFlightLogAircraftCode(flights) {
  const code = (flights || []).map(flight => liveryAircraftCode(flight)).find(Boolean);
  return code || '';
}

function liveryFlightLogHeading(card, titleText, flights) {
  const code = liveryFlightLogAircraftCode(flights);
  return `Logbook ${code ? `${code} - ` : ''}${liveryFlightLogTitle(card, titleText, flights)}`;
}

function liveryMatcherForCard(card, title = liveryCardTitle(card)) {
  const aircraftIds = String(card?.dataset?.aircraftIds || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
  if (aircraftIds.length) {
    const idSet = new Set(aircraftIds);
    return flight => idSet.has(String(flight?.aircraft?.id || '').trim());
  }
  const aircraftId = String(card?.dataset?.aircraftId || '').trim();
  if (aircraftId) return flight => String(flight?.aircraft?.id || '').trim() === aircraftId;
  return liveryTrackerForTitle(title);
}

function liveryGroupAircraft(card) {
  const ids = String(card?.dataset?.aircraftIds || '').split(',').map(item => item.trim()).filter(Boolean);
  const regs = String(card?.dataset?.liveryGroupRegistrations || '').split(',').map(item => item.trim()).filter(Boolean);
  const titles = String(card?.dataset?.liveryGroupTitles || '').split(',').map(item => item.trim()).filter(Boolean);
  const images = String(card?.dataset?.liveryGroupImages || '').split(',').map(item => item.trim()).filter(Boolean);
  const fixedIds = new Map([
    ['UR-UIA', '695a3bf33dc76275baca8db5'],
    ['UR-PSE', '6a4e7b3c5760ec7cdb4f39a3'],
    ['UR-PSO', '695a7b183dc76275bad3a123'],
    ['UR-SQB', '6a4f68e35760ec7cdb5e6c2d'],
    ['UR-SQC', '6a4f69f85760ec7cdb5e7cef']
  ]);
  return ids.map((id, index) => ({
    id: fixedIds.get(regs[index]) || id,
    reg: regs[index] || titles[index] || `Борт ${index + 1}`,
    title: titles[index] || regs[index] || `Борт ${index + 1}`,
    image: images[index] || `assets/aircraft/${(regs[index] || '').replace('-', '')}.png`
  }));
}

function liveryHeadlineForCard(card, completedFlights, groupedFlights) {
  const group = liveryGroupAircraft(card);
  if (!group.length) {
    return {
      registration: '',
      flights: groupedFlights,
      totalMinutes: groupedFlights.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0)
    };
  }
  const ranked = group.map(item => {
    const flights = completedFlights
      .filter(flight => String(flight?.aircraft?.id || '').trim() === item.id)
      .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
    return {
      ...item,
      flights,
      totalMinutes: flights.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0)
    };
  }).sort((a,b) => b.totalMinutes - a.totalMinutes);
  const top = ranked[0];
  return top ? {...top, registration: top.reg || ''} : {registration:'', flights:groupedFlights, totalMinutes:0};
}

function liveryCardFallbackAirport(card) {
  const icao = String(card?.dataset?.currentIcao || '').trim().toUpperCase();
  if (!icao) return null;
  return {
    icao,
    name: String(card?.dataset?.currentName || icao),
    city: ''
  };
}

function liveryFlightLogLink(flight) {
  const id = String(flight?.id || '').trim();
  return id ? `<a href="https://newsky.app/flight/${encodeURIComponent(id)}" target="_blank" rel="noopener">Flight Log</a>` : '<span class="muted">Flight Log</span>';
}

function liveryFlightLogButton(cardIndex, aircraftId = '') {
  const idAttr = aircraftId ? ` data-livery-log-aircraft-id="${esc(aircraftId)}"` : '';
  return `<button type="button" class="company-livery-log-button" data-livery-log-index="${cardIndex}"${idAttr}>Журнал</button>`;
}

function formatLiveryMinutesCompact(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function liveryFlightsWord(count) {
  const value = Math.abs(Number(count) || 0);
  const lastTwo = value % 100;
  const last = value % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return 'рейсів';
  if (last === 1) return 'рейс';
  if (last >= 2 && last <= 4) return 'рейси';
  return 'рейсів';
}

function companyLiveryAircraftById(id) {
  const needle = String(id || '').trim();
  if (!needle) return null;
  return (app.companyLiveryData?.aircraft || []).find(item => String(item?.id || '').trim() === needle) || null;
}

function companyLiveryMatchingRecord(aircraft) {
  const id = String(aircraft?.id || aircraft?.aircraftId || '').trim();
  const reg = String(aircraft?.registration || '').trim().toUpperCase();
  const records = Array.isArray(app.companyLiveryMatching?.liveries) ? app.companyLiveryMatching.liveries : [];
  return records.find(item => id && String(item?._id || item?.aircraftId || '').trim() === id)
    || records.find(item => reg && String(item?.registration || '').trim().toUpperCase() === reg)
    || null;
}

function companyLiveryMatchingRecordByKey(id = '', registration = '') {
  const key = String(id || '').trim();
  const reg = String(registration || '').trim().toUpperCase();
  const records = Array.isArray(app.companyLiveryMatching?.liveries) ? app.companyLiveryMatching.liveries : [];
  return records.find(item => key && String(item?._id || item?.aircraftId || '').trim() === key)
    || records.find(item => reg && String(item?.registration || '').trim().toUpperCase() === reg)
    || null;
}

function companyLiveryMatchingNameByAircraftId(id) {
  const key = String(id || '').trim();
  if (!key) return '';
  const records = Array.isArray(app.companyLiveryMatching?.liveries) ? app.companyLiveryMatching.liveries : [];
  const record = records.find(item => String(item?._id || item?.aircraftId || '').trim() === key);
  return String(record?.name || record?.newskyName || '').trim();
}

function liveryShortOperatorFromName(name) {
  const text = String(name || '').trim();
  const parts = text.split(/\s+l\s+/i).map(item => item.trim()).filter(Boolean);
  return parts[0] || '';
}

function liveryRegistrationFromRecord(record) {
  const direct = String(record?.registration || record?.reg || '').trim().toUpperCase();
  if (direct) return direct;
  const name = String(record?.name || record?.newskyName || '').toUpperCase();
  const match = name.match(/\bUR-[A-Z0-9]+\b/);
  return match ? match[0] : '';
}

function companyLiveryShortNoteByAircraftId(id, fallbackIcao = '') {
  const record = companyLiveryMatchingRecordByKey(id);
  if (record) {
    const operator = liveryShortOperatorFromName(record.name || record.newskyName);
    const registration = liveryRegistrationFromRecord(record);
    const note = [operator, registration].filter(Boolean).join(' | ');
    if (note) return note;
  }
  const icao = String(fallbackIcao || '').trim().toUpperCase();
  return icao ? `${icao} · Dry Leasing` : 'Dry Leasing';
}

function aircraftTableNote(flight) {
  const id = String(flight?.aircraft?.id || flight?.aircraftId || '').trim();
  const icao = String(flight?.aircraft?.icao || flight?.aircraft?.airframe?.icao || flight?.aircraft?.airframe?.ident || '').trim().toUpperCase();
  return companyLiveryShortNoteByAircraftId(id, icao);
}

function companyLiveryMatchingIcao(aircraft, fieldNames = ['lastflightlocationICAO', 'lastFlightLocationIcao', 'locationIcao']) {
  const record = companyLiveryMatchingRecord(aircraft);
  for (const field of fieldNames) {
    const icao = String(record?.[field] || '').trim().toUpperCase();
    if (/^[A-Z0-9]{4}$/.test(icao)) return icao;
  }
  return '';
}


function liveryEffectiveCurrentIcao(aircraft, latest = null, fallback = null) {
  const matchingIcao = companyLiveryMatchingIcao(aircraft, ['lastflightlocationICAO', 'lastFlightLocationIcao', 'lastFlightLocationICAO']);
  if (matchingIcao) return matchingIcao;
  const lastArrival = latest?.actualArrival || latest?.arrival || null;
  const flightIcao = String(lastArrival?.icao || '').trim().toUpperCase();
  if (/^[A-Z0-9]{4}$/.test(flightIcao)) return flightIcao;
  const fallbackIcao = String(fallback?.icao || fallback || '').trim().toUpperCase();
  if (/^[A-Z0-9]{4}$/.test(fallbackIcao)) return fallbackIcao;
  return companyLiveryMatchingIcao(aircraft, ['locationIcao'])
    || String(aircraft?.locationIcao || '').trim().toUpperCase();
}

function liveryEffectiveCurrentAirport(aircraft, latest = null, fallback = null) {
  const icao = liveryEffectiveCurrentIcao(aircraft, latest, fallback);
  if (!icao) return null;
  const lastArrival = latest?.actualArrival || latest?.arrival || null;
  if (String(lastArrival?.icao || '').trim().toUpperCase() === icao) return lastArrival;
  if (String(fallback?.icao || '').trim().toUpperCase() === icao) return fallback;
  return liveryAirportObjectByIcao(icao);
}

function companyLiveryAircraftForCard(card, flights = [], latest = null, headline = null) {
  const titleRegistration = liveryRegistrationFromTitle(card?.dataset?.liveryTitle || card?.querySelector?.('.company-livery-title')?.textContent || '');
  const ids = [
    headline?.id,
    latest?.aircraft?.id,
    card?.dataset?.aircraftId,
    ...String(card?.dataset?.aircraftIds || '').split(',')
  ].map(item => String(item || '').trim()).filter(Boolean);
  for (const id of ids) {
    const aircraft = companyLiveryAircraftById(id);
    if (aircraft) return aircraft;
  }
  const matching = companyLiveryMatchingRecordByKey(ids[0] || '', headline?.registration || headline?.reg || titleRegistration);
  if (matching) {
    return {
      id: String(matching._id || matching.aircraftId || ids[0] || '').trim(),
      registration: String(matching.registration || headline?.registration || headline?.reg || titleRegistration || '').trim().toUpperCase(),
      name: String(matching.name || matching.newskyName || '').trim(),
      airframeIdent: String(matching.airframeIdent || '').trim(),
      airframeType: String(matching.airframeIdent || '').trim(),
      locationIcao: String(matching.locationIcao || '').trim().toUpperCase(),
      basesFromName: []
    };
  }
  const firstFlight = latest || flights.find(flight => flight?.aircraft?.id);
  // новий борт, якого ще нема в даних бота (жодного рейсу / ще не з'явився у вивантаженні NewSky):
  // ID і UR-… — з картки, локація й база — data-current-icao, щоб 📅 і SCHEDULE (scheduleAssignments за ID / UR-…) працювали одразу
  const cardId = String(card?.dataset?.aircraftId || '').trim();
  const cardIcao = String(card?.dataset?.currentIcao || '').trim().toUpperCase();
  if (cardId && titleRegistration) {
    return {
      id: cardId,
      registration: String(titleRegistration).trim().toUpperCase(),
      name: '',
      airframeIdent: firstFlight ? liveryAircraftCode(firstFlight) : '',
      airframeType: firstFlight ? liveryAircraftCode(firstFlight) : '',
      locationIcao: cardIcao,
      basesFromName: cardIcao ? [cardIcao] : []
    };
  }
  const fallbackId = String(firstFlight?.aircraft?.id || '').trim();
  return fallbackId ? {
    id: fallbackId,
    registration: '',
    airframeIdent: liveryAircraftCode(firstFlight),
    airframeType: liveryAircraftCode(firstFlight),
    locationIcao: '',
    basesFromName: []
  } : null;
}

function liveryTodayKey() {
  const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
    ? app.referenceNow
    : new Date();
  return ['sun','mon','tue','wed','thu','fri','sat'][date.getUTCDay()];
}

function liveryTomorrowKey() {
  const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
    ? new Date(app.referenceNow.getTime())
    : new Date();
  date.setUTCDate(date.getUTCDate() + 1);
  return ['sun','mon','tue','wed','thu','fri','sat'][date.getUTCDay()];
}

function liveryRouteRunsToday(route) {
  const key = liveryTodayKey();
  return route?.[key] === true || (Array.isArray(route?.days) && route.days.includes(key));
}

function liveryRouteRunsTomorrow(route) {
  const key = liveryTomorrowKey();
  return route?.[key] === true || (Array.isArray(route?.days) && route.days.includes(key));
}

function liveryRouteRunsTodayOrTomorrow(route) {
  const today = liveryTodayKey();
  const tomorrow = liveryTomorrowKey();
  const days = Array.isArray(route?.days) ? route.days : [];
  return route?.[today] === true || route?.[tomorrow] === true || days.includes(today) || days.includes(tomorrow);
}

function normalizeLiveryScheduleRoute(route) {
  if (!route) return null;
  return {
    number: String(route.number || '').trim(),
    dep: String(route.dep || '').trim().toUpperCase(),
    arr: String(route.arr || '').trim().toUpperCase(),
    type: String(route.type || '').trim().toLowerCase(),
    durationMin: Number(route.durationMin ?? route.duration) || 0,
    airframes: Array.isArray(route.airframes)
      ? route.airframes.map(item => String(item || '').trim().toUpperCase()).filter(Boolean)
      : String(route.airframes || route.airframesRaw || '').split(',').map(item => item.trim().toUpperCase()).filter(Boolean),
    days: Array.isArray(route.days) ? route.days : [],
    active: route.active !== false,
    mon: route.mon, tue: route.tue, wed: route.wed, thu: route.thu, fri: route.fri, sat: route.sat, sun: route.sun
  };
}

function liveryRouteMatchesAircraft(route, aircraft) {
  const airframes = normalizeLiveryScheduleRoute(route)?.airframes || [];
  if (!airframes.length) return false;
  const codes = [
    aircraft?.airframeIdent,
    aircraft?.airframeType,
    aircraft?.airframeName,
    aircraft?.icao,
    aircraft?.variant
  ].map(item => String(item || '').trim().toUpperCase()).filter(Boolean);
  return airframes.some(code => codes.includes(code));
}

function liveryScheduleRoutesForAircraft(aircraft) {
  if (!aircraft) return [];
  const id = String(aircraft.id || '').trim();
  const reg = String(aircraft.registration || '').trim().toUpperCase();
  const assignments = Object.values(app.companyLiveryData?.scheduleAssignments || {});
  // один номер рейсу може мати окремі записи для різних бортів (зі своїми днями),
  // тому борт перевіряється за самим записом, а не за першим записом з таким номером
  const assigned = assignments
    .filter(raw => {
      const ids = (raw?.assignedAircraftIds || []).map(item => String(item || '').trim());
      const regs = (raw?.assignedRegistrations || []).map(item => String(item || '').trim().toUpperCase());
      return (id && ids.includes(id)) || (reg && regs.includes(reg));
    })
    .map(normalizeLiveryScheduleRoute)
    .filter(route => route && route.active);
  return assigned;
}

function liveryScheduleRoutesConnectedToIcao(routes, startIcao) {
  const starts = (Array.isArray(startIcao) ? startIcao : [startIcao])
    .map(item => String(item || '').trim().toUpperCase())
    .filter(item => /^[A-Z0-9]{4}$/.test(item));
  const list = (routes || []).filter(route => route && route.active !== false);
  if (!starts.length) return list;
  const adjacency = new Map();
  list.forEach(route => {
    const dep = String(route.dep || '').trim().toUpperCase();
    const arr = String(route.arr || '').trim().toUpperCase();
    if (!dep || !arr) return;
    if (!adjacency.has(dep)) adjacency.set(dep, new Set());
    if (!adjacency.has(arr)) adjacency.set(arr, new Set());
    adjacency.get(dep).add(arr);
    adjacency.get(arr).add(dep);
  });
  const seeds = starts.filter(start => adjacency.has(start));
  if (!seeds.length) return [];
  const reachable = new Set(seeds);
  const queue = seeds.slice();
  while (queue.length) {
    const icao = queue.shift();
    (adjacency.get(icao) || []).forEach(next => {
      if (!reachable.has(next)) {
        reachable.add(next);
        queue.push(next);
      }
    });
  }
  return list.filter(route => reachable.has(String(route.dep || '').trim().toUpperCase()) || reachable.has(String(route.arr || '').trim().toUpperCase()));
}

function liveryScheduleRoutesIncludeIcao(routes, icao) {
  const code = String(icao || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) return true;
  const list = (routes || []).filter(route => route && route.active !== false);
  if (!list.length) return true;
  return list.some(route => {
    const dep = String(route.dep || '').trim().toUpperCase();
    const arr = String(route.arr || '').trim().toUpperCase();
    return dep === code || arr === code;
  });
}

function liveryCoordinateAirportFromSource(source, icao, fallbackName = '', fallbackCity = '') {
  const code = String(icao || '').trim().toUpperCase();
  if (!code || !source) return null;
  let record = null;
  if (Array.isArray(source)) {
    record = source.find(item => String(item?.icao || item?.ICAO || item?.code || '').trim().toUpperCase() === code);
  } else if (typeof source === 'object') {
    record = source[code] || source[code.toLowerCase()] || source[code.toUpperCase()] || null;
  }
  if (!record) return null;
  if (Array.isArray(record)) record = {lat: record[0], lon: record[1]};
  const location = record.location || record.loc || {};
  const lat = Number(record.lat ?? record.latitude ?? location.lat);
  const lon = Number(record.lon ?? record.lng ?? record.longitude ?? location.lon ?? location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    icao: code,
    name: String(record.name || fallbackName || code),
    city: String(record.city || fallbackCity || ''),
    location: {lat, lon}
  };
}

// KAZUAR_NEWSKY_COORDINATES_V1
function liveryParseNewSkyCoordinates(text) {
  const result = Object.create(null);
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('{')) continue;
    try {
      const airport = JSON.parse(line);
      const code = String(airport.icao || '').trim().toUpperCase();
      const lat = airport.location?.lat ?? airport.locationJson?.coordinates?.[1];
      const lon = airport.location?.lon ?? airport.locationJson?.coordinates?.[0];
      if (!/^[A-Z0-9]{4}$/.test(code) || typeof lat !== 'number' || typeof lon !== 'number' ||
          !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      if (!result[code]) result[code] = {name: airport.name || code, city: airport.city || '', location: {lat, lon}};
    } catch (error) {
      // Ignore malformed individual records, not the whole airport database.
    }
  }
  return result;
}

async function liveryLoadNewSkyCoordinates(cache = 'default') {
  try {
    const url = cache === 'no-store' ? `data/newsky-airports.txt?v=${Date.now()}` : 'data/newsky-airports.txt';
    const response = await fetch(url, {cache});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = liveryParseNewSkyCoordinates(await response.text());
    if (!Object.keys(result).length) throw new Error('No valid airport records');
    return result;
  } catch (error) {
    console.warn('[KAZUAR] NewSky coordinates unavailable:', error);
    return null;
  }
}

function liveryCoordinateFallbackAirportByIcao(icao, fallbackName = '', fallbackCity = '') {
  return liveryCoordinateAirportFromSource(app.airportCoordinates, icao, fallbackName, fallbackCity)
    || liveryCoordinateAirportFromSource(app.adCoordinates, icao, fallbackName, fallbackCity)
    || liveryCoordinateAirportFromSource(app.newskyAirportCoordinates, icao, fallbackName, fallbackCity);
}

function liveryAirportObjectByIcao(icao, fallbackName = '') {
  const code = String(icao || '').trim().toUpperCase();
  if (!code) return null;
  for (const flight of app.flights || []) {
    for (const candidate of [flight.departure, flight.arrival, flight.actualArrival, flight.dep, flight.arr]) {
      if (String(candidate?.icao || '').trim().toUpperCase() === code) return candidate;
    }
  }
  const aircraft = (app.companyLiveryData?.aircraft || []).find(item => String(item?.locationIcao || '').trim().toUpperCase() === code && (item.locationName || item.locationCity));
  const fallbackAirport = liveryCoordinateFallbackAirportByIcao(code, fallbackName || aircraft?.locationName || code, aircraft?.locationCity || '');
  if (fallbackAirport) return fallbackAirport;
  return {icao: code, name: fallbackName || aircraft?.locationName || code, city: aircraft?.locationCity || ''};
}

function liveryRouteDistanceNmText(from, to, aircraft = null, title = '') {
  const km = liveryAirportDistanceKm(from, to);
  if (!km) return '';
  const nm = Math.max(1, Math.round(km / 1.852));
  const blockMinutes = window.UCAAFlightBlockTime.blockMinutes(nm, aircraft, `${newskyAircraftName(aircraft?.id) || ''} ${title}`);
  const timeText = `${String(Math.floor(blockMinutes / 60)).padStart(2, '0')}:${String(blockMinutes % 60).padStart(2, '0')}`;
  return ` <span class="company-route-block-time" title="BLOCK TIME, ~${nm.toLocaleString('uk-UA')} nm">(~${timeText})</span>`;
}

function liveryRouteDistanceNm(fromIcao, toIcao) {
  const from = liveryAirportObjectByIcao(fromIcao);
  const to = liveryAirportObjectByIcao(toIcao);
  const km = from && to ? liveryAirportDistanceKm(from, to) : 0;
  return km ? Math.max(1, Math.round(km / 1.852)) : 0;
}

function liveryAircraftMaxRangeNm(aircraft) {
  const matching = companyLiveryMatchingRecord(aircraft);
  const raw = matching?.maxRange ?? aircraft?.maxRange;
  const value = Number(String(raw ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function liveryRouteFitsAircraftRange(aircraft, fromIcao, toIcao) {
  const maxRange = liveryAircraftMaxRangeNm(aircraft);
  if (!maxRange) return true;
  const distance = liveryRouteDistanceNm(fromIcao, toIcao);
  return !distance || distance <= maxRange;
}

function liveryAircraftDifficultyForBonus(aircraft, title = '') {
  const code = String(aircraft?.airframeIdent || aircraft?.airframeType || '').trim().toUpperCase();
  const text = `${aircraft?.name || ''} ${newskyAircraftName(aircraft?.id) || ''} ${code} ${title}`.toLowerCase();
  const flightType = /(cargo|freighter|737-800f|737f|777f|\bf\b|bcf|qt)/i.test(text) ? 'cargo' : '';
  const value = aircraftCoefficient(code, flightType);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function liveryGuaranteedPremiumAmount(originIcao, destinationIcao, aircraft, title = '') {
  const distance = liveryRouteDistanceNm(originIcao, destinationIcao);
  if (!distance) return 0;
  return Math.round((100 + distance) * liveryAircraftDifficultyForBonus(aircraft, title));
}

// KAZUAR_COMPANY_GIFTS_V1
function companyGiftPremiumHtml(amountHtml) {
  return amountHtml === '&mdash;' ? amountHtml : amountHtml + ' <strong class="company-flight-gift" title="2 подарунки за виконання рейсу">+ 2 <img class="company-flight-gift-icon" src="ISOMETRIC/christmas/clean/xmas-gift-xs-box.png?v=5b1e1f2e584e" alt="подарунки" width="16" height="16" style="width:16px;height:16px"></strong>';
}
function liveryProposalPremiumHtml(proposal, disabled = false) {
  if (disabled || typeof proposal === 'string') return '&mdash;';
  const amount = Number(proposal?.guaranteedPremium) || 0;
  return amount > 0 ? companyGiftPremiumHtml(`<span class="positive">${money(amount).replace(/\s/g, '')}</span>`) : '&mdash;';
}

function liveryLatestScheduleAirportIcao(flights, aircraft) {
  const matching = companyLiveryMatchingRecord(aircraft);
  const manualScheduleIcao = String(matching?.locationIcao || matching?.scheduleLocationIcao || '').trim().toUpperCase();
  if (manualScheduleIcao) return manualScheduleIcao;
  const latestSchedule = (flights || [])
    .filter(flight => flightOperation(flight).key === 'schedule')
    .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))[0];
  const scheduleArrival = String((latestSchedule?.actualArrival || latestSchedule?.arrival || {})?.icao || '').trim().toUpperCase();
  return scheduleArrival || String(aircraft?.locationIcao || '').trim().toUpperCase();
}

function liveryProposalBadge(kind, label, meta = {}) {
  const key = kind === 'schedule' ? 'schedule' : 'free';
  const extraClass = meta.badgeClass ? ` ${esc(meta.badgeClass)}` : '';
  const titleParts = String(meta.title || '').split('\n').map(item => item.trim()).filter(Boolean);
  const tooltip = titleParts.length
    ? `<span class="company-livery-proposal-tooltip"><strong>${esc(titleParts[0])}</strong>${titleParts.slice(1).map(item => `<span>${esc(item)}</span>`).join('')}</span>`
    : '';
  return `<span class="flight-number-link flight-number-${key} company-livery-proposal-badge${extraClass}">${esc(label)}${tooltip}</span>`;
}

function liveryRouteProposalText(kind, label, originIcao, destinationIcao, meta = {}) {
  const origin = String(originIcao || '').trim().toUpperCase();
  const destination = String(destinationIcao || '').trim().toUpperCase();
  if (origin && destination && origin === destination) return '&mdash;';
  const from = liveryAirportObjectByIcao(originIcao);
  const to = liveryAirportObjectByIcao(destinationIcao);
  if (!to) return '&mdash;';
  const route = from
    ? `${liveryAirportWithFlag(from, false)} - ${liveryAirportWithFlag(to, false)}`
    : liveryAirportWithFlag(to, false);
  const distanceText = from ? liveryRouteDistanceNmText(from, to, meta.aircraft, meta.aircraftTitle || '') : '';
  return `${liveryProposalBadge(kind, label, meta)} ${route}${distanceText}`;
}

function liveryRouteProposalData(kind, label, originIcao, destinationIcao, meta = {}) {
  const origin = String(originIcao || '').trim().toUpperCase();
  const destination = String(destinationIcao || '').trim().toUpperCase();
  const html = liveryRouteProposalText(kind, label, origin, destination, meta);
  const guaranteedPremium = liveryGuaranteedPremiumAmount(origin, destination, meta.aircraft, meta.aircraftTitle || '');
  return html === '&mdash;' ? null : {kind, label, origin, destination, html, ...meta, guaranteedPremium};
}

function liveryScheduleCandidateRoutes(routes) {
  return (routes || [])
    .filter(route => route?.active !== false)
    .filter(liveryRouteRunsToday);
}

function liveryScheduleRotationDate() {
  const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
    ? app.referenceNow
    : new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function liveryScheduleRotationHash(value) {
  let hash = 0;
  String(value || '').split('').forEach(char => {
    hash = ((hash * 31) + char.charCodeAt(0)) >>> 0;
  });
  return hash;
}

function liveryAircraftFlightMatches(flight, aircraft) {
  const id = String(aircraft?.id || aircraft?._id || '').trim();
  const reg = String(aircraft?.registration || '').trim().toUpperCase();
  const flightId = String(flight?.aircraft?.id || flight?.aircraft?._id || flight?.aircraftId || '').trim();
  if (id && flightId === id) return true;
  if (!reg) return false;
  const matching = companyLiveryMatchingRecordByKey(flightId);
  if (matching && String(matching.registration || '').trim().toUpperCase() === reg) return true;
  const text = `${flight?.aircraft?.name || ''} ${flight?.aircraft?.customName || ''} ${newskyAircraftName(flightId) || ''}`.toUpperCase();
  return text.includes(reg);
}

function liveryScheduleRouteUsage(route, aircraft, since) {
  const number = String(route?.number || '').trim();
  if (!number || !aircraft) return 0;
  return (app.flights || []).filter(flight => {
    if (flight.status !== 'completed') return false;
    if (String(flight.flightNumber || '').trim() !== number) return false;
    if (since && flightEndDateForDisplay(flight) < since) return false;
    return liveryAircraftFlightMatches(flight, aircraft);
  }).length;
}

function liveryPickScheduleRoute(routes, aircraft = null) {
  const pool = (routes || [])
    .filter(Boolean)
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0) || String(a.number || '').localeCompare(String(b.number || '')));
  if (pool.length <= 1) return pool[0] || null;
  const since = liveryScheduleRotationDate();
  const scored = pool.map(route => ({route, usage: liveryScheduleRouteUsage(route, aircraft, since)}));
  const minUsage = Math.min(...scored.map(item => item.usage));
  const tied = scored.filter(item => item.usage === minUsage).map(item => item.route);
  if (tied.length <= 1) return tied[0] || null;
  const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime()) ? app.referenceNow : new Date();
  const seed = date.getUTCDate() + liveryScheduleRotationHash(aircraft?.registration || aircraft?.id || '');
  return tied[seed % tied.length] || tied[0] || null;
}

function liveryChooseScheduleRoute(routes, depIcao, aircraft = null) {
  const dep = String(depIcao || '').trim().toUpperCase();
  const pool = liveryScheduleCandidateRoutes(routes);
  if (dep) {
    return liveryPickScheduleRoute(pool.filter(route => route.dep === dep), aircraft);
  }
  return liveryPickScheduleRoute(pool, aircraft);
}

function liveryScheduleRouteFrom(routes, depIcao, aircraft = null) {
  const dep = String(depIcao || '').trim().toUpperCase();
  if (!dep) return null;
  const pool = liveryScheduleCandidateRoutes(routes);
  return liveryPickScheduleRoute(pool.filter(route => route.dep === dep), aircraft);
}

function liveryBaseIcaosForAircraft(aircraft) {
  const bases = Array.isArray(aircraft?.basesFromName) ? aircraft.basesFromName : [];
  const matching = companyLiveryMatchingRecord(aircraft);
  const liveName = String(matching?.name || matching?.newskyName || '').trim();
  const fromName = String(liveName || aircraft?.name || newskyAircraftName(aircraft?.id) || '').match(/based in\s+([A-Z0-9 ]+)/i);
  const parsed = fromName ? fromName[1].split(/\s+/) : [];
  return [...bases, ...parsed].map(item => String(item || '').trim().toUpperCase()).filter(item => /^[A-Z0-9]{4}$/.test(item));
}

function liveryMatchingBaseIcaosForAircraft(aircraft) {
  const matching = companyLiveryMatchingRecord(aircraft);
  const liveName = String(matching?.name || matching?.newskyName || '').trim();
  const fromName = liveName.match(/based in\s+([A-Z0-9 ]+)/i);
  const parsed = fromName ? fromName[1].split(/\s+/) : [];
  return parsed.map(item => String(item || '').trim().toUpperCase()).filter(item => /^[A-Z0-9]{4}$/.test(item));
}

function liveryAircraftCurrentIcao(aircraft) {
  const id = String(aircraft?.id || '').trim();
  const latest = (app.flights || [])
    .filter(flight => flight.status === 'completed' && String(flight?.aircraft?.id || '').trim() === id)
    .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))[0];
  return liveryEffectiveCurrentIcao(aircraft, latest);
}

function liveryFreeUcaaBaseIcao(currentIcao) {
  const current = String(currentIcao || '').trim().toUpperCase();
  const ucaaAircraft = (app.companyLiveryData?.aircraft || [])
    .filter(aircraft => String(aircraft?.name || '').toUpperCase().includes('UCAA'))
    .filter(aircraft => liveryBaseIcaosForAircraft(aircraft).length);
  const occupied = new Set(ucaaAircraft.map(liveryAircraftCurrentIcao).filter(Boolean));
  const bases = [];
  ucaaAircraft.forEach(aircraft => {
    liveryBaseIcaosForAircraft(aircraft).forEach(icao => {
      if (!bases.includes(icao)) bases.push(icao);
    });
  });
  return bases.find(icao => icao !== current && !occupied.has(icao)) || '';
}

function liveryScheduleTimingLabel(route) {
  if (!route) return 'сьогодні';
  if (liveryRouteRunsToday(route)) return 'сьогодні';
  const tomorrow = liveryTomorrowKey();
  const days = Array.isArray(route?.days) ? route.days : [];
  if (route?.[tomorrow] === true || days.includes(tomorrow)) return 'завтра';
  return 'сьогодні/завтра';
}

function liveryDayWord(value) {
  const n = Math.abs(Number(value) || 0);
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'день';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дні';
  return 'днів';
}

function liveryRouteNextRunOffset(route) {
  if (!route) return null;
  const keys = ['sun','mon','tue','wed','thu','fri','sat'];
  const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
    ? app.referenceNow
    : new Date();
  const todayIndex = date.getUTCDay();
  const days = Array.isArray(route?.days) ? route.days : [];
  for (let offset = 0; offset < 7; offset += 1) {
    const key = keys[(todayIndex + offset) % 7];
    if (route?.[key] === true || days.includes(key)) return offset;
  }
  return null;
}

function liveryScheduleTimingLabelFromOffset(offset) {
  const value = Number(offset);
  if (!Number.isFinite(value)) return '';
  if (value <= 0) return 'сьогодні';
  if (value === 1) return 'завтра';
  return `через ${value} ${liveryDayWord(value)}`;
}

function liveryNearestScheduleFromIcao(routes, depIcao, aircraft = null) {
  const dep = String(depIcao || '').trim().toUpperCase();
  if (!dep) return null;
  const candidates = (routes || [])
    .filter(route => route?.active !== false)
    .filter(route => String(route?.dep || '').trim().toUpperCase() === dep)
    .map(route => ({route, offset: liveryRouteNextRunOffset(route)}))
    .filter(item => item.offset !== null);
  if (!candidates.length) return null;
  const minOffset = Math.min(...candidates.map(item => item.offset));
  const selected = liveryPickScheduleRoute(candidates.filter(item => item.offset === minOffset).map(item => item.route), aircraft);
  const match = candidates.find(item => item.route === selected) || candidates.find(item => item.offset === minOffset);
  return match || null;
}

function liveryNearestScheduleTooltip(routes, depIcao, aircraft = null) {
  const nearest = liveryNearestScheduleFromIcao(routes, depIcao, aircraft);
  if (!nearest?.route) return '';
  const route = nearest.route;
  const dep = String(route.dep || depIcao || '').trim().toUpperCase();
  const arr = String(route.arr || '').trim().toUpperCase();
  const number = String(route.number || '').trim();
  const timing = liveryScheduleTimingLabelFromOffset(nearest.offset);
  const routeText = `${number ? `${number} ` : ''}${dep}${arr ? ` → ${arr}` : ''}`.trim();
  return `Найближчий SCHEDULE з ${dep}${timing ? ` ${timing}` : ''}: ${routeText}`;
}

function liveryAppendNearestScheduleTooltip(title, routes, depIcao, aircraft = null) {
  const nearest = liveryNearestScheduleTooltip(routes, depIcao, aircraft);
  if (!nearest) return title || '';
  return [title, nearest].filter(Boolean).join('\n');
}

function liveryAircraftDemandMode(aircraft, title = '') {
  const text = `${aircraft?.name || ''} ${newskyAircraftName(aircraft?.id) || ''} ${aircraft?.airframeIdent || ''} ${aircraft?.airframeType || ''} ${title}`.toLowerCase();
  return /(cargo|freighter|737-800f|737f|777f|\bf\b|bcf|qt)/i.test(text) ? 'cargo' : 'pax';
}

function liveryCharterDemandProposal(currentIcao, aircraft, title = '', routes = []) {
  const current = String(currentIcao || '').trim().toUpperCase();
  if (!current) return null;
  const info = app.companyCharterDemand?.[current];
  if (!info?.out) return null;
  const mode = liveryAircraftDemandMode(aircraft, title);
  const record = info.out[mode] || null;
  const destination = String(record?.to || '').trim().toUpperCase();
  if (!destination || destination === current) return null;
  const modeText = mode === 'cargo' ? 'вантаж' : 'пасажири';
  const amount = String(record.amount || '').trim();
  const baseTitle = `FREE flight за попитом NewSky: ${modeText}${amount ? ` ${amount}` : ''} з ${current} до ${destination}`;
  return liveryRouteProposalData('free', 'FREE', current, destination, {
    aircraft,
    aircraftTitle: title,
    reason: 'demand',
    badgeClass: 'company-livery-free-demand',
    title: liveryAppendNearestScheduleTooltip(baseTitle, routes, destination, aircraft)
  });
}

function liveryInboundDemandProposal(targetIcao, aircraft, title = '', routes = []) {
  const target = String(targetIcao || '').trim().toUpperCase();
  if (!target) return null;
  const info = app.companyCharterDemand?.[target];
  if (!info?.in) return null;
  const mode = liveryAircraftDemandMode(aircraft, title);
  const record = info.in[mode] || null;
  const origin = String(record?.from || '').trim().toUpperCase();
  const destination = String(record?.to || '').trim().toUpperCase();
  if (!origin || !destination || destination !== target || origin === destination) return null;
  const maxRange = liveryAircraftMaxRangeNm(aircraft);
  const distance = Number(record?.distNm) || liveryRouteDistanceNm(origin, destination);
  if (maxRange && distance && distance > maxRange) return null;
  const modeText = mode === 'cargo' ? 'cargo' : 'pax';
  const amount = String(record.amount || '').trim();
  const baseTitle = `FREE flight by NewSky inbound demand: ${modeText}${amount ? ` ${amount}` : ''} from ${origin} to ${destination}`;
  return liveryRouteProposalData('free', 'FREE', origin, destination, {
    aircraft,
    aircraftTitle: title,
    reason: 'range-inbound-demand',
    badgeClass: 'company-livery-free-demand',
    title: liveryAppendNearestScheduleTooltip(baseTitle, routes, destination, aircraft)
  });
}

function liveryFerryAirspaceRoute(fromIcao, toIcao) {
  const from = liveryAirportLatLon(liveryAirportWithKnownLocation(liveryAirportObjectByIcao(fromIcao)));
  const to = liveryAirportLatLon(liveryAirportWithKnownLocation(liveryAirportObjectByIcao(toIcao)));
  return window.UCAAFerryAirspace?.route(from, to) || null;
}

function liveryRangeSafeFreeProposal(currentIcao, targetIcao, aircraft, title, meta = {}) {
  const current = String(currentIcao || '').trim().toUpperCase();
  const target = String(targetIcao || '').trim().toUpperCase();
  if (!current || !target || current === target) return null;
  const airspace = liveryFerryAirspaceRoute(current, target);
  const range = liveryAircraftMaxRangeNm(aircraft);
  const directDistance = liveryRouteDistanceNm(current, target);
  const routeDistance = airspace?.distanceNm || directDistance;
  if (!airspace?.unavailable && (!range || (routeDistance && routeDistance <= range) || (!routeDistance && !airspace))) {
    const proposal = liveryRouteProposalData('free', 'FREE', current, target, {...meta, aircraft, aircraftTitle: title});
    if (!proposal || !airspace?.detour) return proposal;
    const minutes = window.UCAAFlightBlockTime.blockMinutes(routeDistance, aircraft, `${newskyAircraftName(aircraft?.id) || ''} ${title}`);
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    return {...proposal, ferryAirspacePoints: airspace.points,
      html: proposal.html.replace(/<span class="company-route-block-time"[^>]*>[^<]*<\/span>/,
        `<span class="company-route-block-time" title="Орієнтовно ${routeDistance.toLocaleString('uk-UA')} NM, обліт РФ і Білорусі">(~${time})</span>`)};
  }
  const inboundProposal = liveryInboundDemandProposal(target, aircraft, title, meta.scheduleRoutes || []);
  if (inboundProposal) return inboundProposal;
  if (meta.allowDirectWhenNoInbound) {
    const country = countryForAirport(current);
    const countryText = country?.name || current;
    return `<span class="company-livery-stuck-text">Літак у SUB-LEASE в ${esc(countryText)}</span>`;
  }
  return null;
}

function liveryIsScheduleStuck(aircraft, routes, currentIcao) {
  const current = String(currentIcao || '').trim().toUpperCase();
  const scheduleLocation = String(companyLiveryMatchingIcao(aircraft, ['locationIcao']) || '').trim().toUpperCase();
  if (!current || !scheduleLocation || current !== scheduleLocation) return false;
  const list = (routes || []).filter(route => route?.active !== false);
  if (!list.length) return false;
  if (liveryScheduleRoutesIncludeIcao(list, current)) return false;
  const matchingBases = liveryMatchingBaseIcaosForAircraft(aircraft);
  if (matchingBases.includes(current)) return false;
  return true;
}

// рейс за попитом пропонується, лише якщо до SCHEDULE більше стількох днів (тобто 3+)
const LIVERY_DEMAND_MAX_WAIT_DAYS = 2;

function liveryReturnBackProposal(currentIcao, aircraft, title, latest) {
  const current = String(currentIcao || '').trim().toUpperCase();
  const back = String(latest?.departure?.icao || latest?.dep?.icao || '').trim().toUpperCase();
  if (!current || !back || back === current) return null;
  const range = liveryAircraftMaxRangeNm(aircraft);
  const distance = liveryRouteDistanceNm(current, back);
  if (range && distance && distance > range) return null;
  return liveryRouteProposalData('free', 'FREE', current, back, {
    aircraft,
    aircraftTitle: title,
    reason: 'return-back',
    badgeClass: 'company-livery-free-maintenance',
    title: `FREE flight назад до ${back} — туди, звідки літак прилетів`
  });
}

function liveryScheduleStuckMessage(icao) {
  return `Літак застряг на тех.обслуговуванні в ${esc(icao || 'XXXX')}. SCHEDULE недоступні. Зверніться до СЕО`;
}

function liveryScheduleStuckCardMessage() {
  return 'Літак застряг на ТО. Зверніться до СЕО';
}

function liverySuggestedRouteText(card, title, flights, latest, headline) {
  const proposal = liverySuggestedRouteData(card, title, flights, latest, headline);
  return typeof proposal === 'string' ? proposal : proposal?.html || '&mdash;';
}

function liverySuggestedRouteData(card, title, flights, latest, headline) {
  if (String(title || '').includes('UR-SFS')) return 'борт віддано в SUB-LEASE';
  const aircraft = companyLiveryAircraftForCard(card, flights, latest, headline);
  const currentIcao = liveryEffectiveCurrentIcao(aircraft, latest, liveryCardFallbackAirport(card));
  const routes = liveryScheduleRoutesForAircraft(aircraft);
  const scheduleIcao = liveryLatestScheduleAirportIcao(flights, aircraft);
  const scheduleCandidates = liveryScheduleCandidateRoutes(routes);
  const activeScheduleRoutes = (routes || []).filter(route => route?.active !== false);
  const hasScheduleRoutes = activeScheduleRoutes.length > 0;
  const routeFromCurrent = liveryChooseScheduleRoute(routes, currentIcao, aircraft);
  if (scheduleCandidates.length && routeFromCurrent && currentIcao && scheduleIcao && currentIcao === scheduleIcao && routeFromCurrent.dep === currentIcao) {
    return liveryRouteProposalData('schedule', routeFromCurrent.number, currentIcao || routeFromCurrent.dep, routeFromCurrent.arr, {aircraft, aircraftTitle: title});
  }
  if (hasScheduleRoutes) {
    const routeFromSchedule = liveryScheduleRouteFrom(routes, scheduleIcao, aircraft) || activeScheduleRoutes.find(route => route.dep === scheduleIcao) || null;
    if (scheduleIcao && currentIcao && currentIcao !== scheduleIcao) {
      // до найближчого SCHEDULE з точки розкладу 3+ дні — спершу рейс за попитом NewSky;
      // 2 дні і менше — FREE назад у точку розкладу (нижче)
      const nearestFromSchedule = liveryNearestScheduleFromIcao(routes, scheduleIcao, aircraft);
      if (!nearestFromSchedule || nearestFromSchedule.offset > LIVERY_DEMAND_MAX_WAIT_DAYS) {
        const demandFirst = liveryCharterDemandProposal(currentIcao, aircraft, title, routes);
        if (demandFirst) return demandFirst;
        // на базі попиту нема — чекає тут, а не летить одразу назад у точку розкладу
        if (nearestFromSchedule && liveryBaseIcaosForAircraft(aircraft).includes(currentIcao)) {
          const waitDate = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
            ? new Date(app.referenceNow.getTime()) : new Date();
          waitDate.setUTCDate(waitDate.getUTCDate() + nearestFromSchedule.offset);
          return `Очікує на SCHEDULE ${liveryScheduleTimingLabelFromOffset(nearestFromSchedule.offset)} (${waitDate.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit'})})`;
        }
      }
      const hasNearScheduleFromTarget = scheduleCandidates.includes(routeFromSchedule);
      const timing = hasNearScheduleFromTarget ? liveryScheduleTimingLabel(routeFromSchedule) : 'політ на тех.обслуговування / на базу';
      const freeTitle = hasNearScheduleFromTarget
        ? liveryAppendNearestScheduleTooltip('FREE flight для подальшого SCHEDULE.', routes, scheduleIcao, aircraft)
        : timing;
      const proposal = liveryRangeSafeFreeProposal(currentIcao, scheduleIcao, aircraft, title, {
        reason: hasNearScheduleFromTarget ? 'schedule-positioning' : 'maintenance-positioning',
        badgeClass: hasNearScheduleFromTarget ? 'company-livery-free-schedule' : 'company-livery-free-maintenance',
        title: freeTitle,
        scheduleRoutes: routes,
        allowDirectWhenNoInbound: true
      });
      if (proposal) return proposal;
    }
    if (scheduleIcao && currentIcao && currentIcao === scheduleIcao) {
      const tomorrowFromSchedule = activeScheduleRoutes.find(route => route.dep === scheduleIcao && liveryRouteRunsTomorrow(route));
      if (tomorrowFromSchedule) return 'Очікує на SCHEDULE завтра';
      // до SCHEDULE 2 дні — літак уже в точці розкладу, нікуди не відпускаємо
      const nearestHere = liveryNearestScheduleFromIcao(routes, currentIcao, aircraft);
      if (nearestHere && nearestHere.offset >= 1 && nearestHere.offset <= LIVERY_DEMAND_MAX_WAIT_DAYS) {
        const waitDate = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
          ? new Date(app.referenceNow.getTime()) : new Date();
        waitDate.setUTCDate(waitDate.getUTCDate() + nearestHere.offset);
        return `Очікує на SCHEDULE ${liveryScheduleTimingLabelFromOffset(nearestHere.offset)} (${waitDate.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit'})})`;
      }
      const demandProposal = liveryCharterDemandProposal(currentIcao, aircraft, title, routes);
      if (demandProposal) return demandProposal;
      if (liveryIsScheduleStuck(aircraft, routes, currentIcao)) {
        // замість «застряг на ТО» — FREE назад, звідки літак прилетів останнім рейсом
        const back = liveryReturnBackProposal(currentIcao, aircraft, title, latest);
        if (back) return back;
        return `<span class="company-livery-stuck-text">${liveryScheduleStuckCardMessage()}</span>`;
      }
      const nearest = liveryNearestScheduleFromIcao(routes, currentIcao, aircraft);
      // до SCHEDULE 3+ дні, а попиту звідси нема (попит NewSky є лише з українських аеропортів) — FREE на базу
      if (!nearest || nearest.offset > LIVERY_DEMAND_MAX_WAIT_DAYS) {
        const homeBases = liveryBaseIcaosForAircraft(aircraft);
        const homeBase = homeBases.includes(currentIcao) ? '' : homeBases[0];
        if (homeBase) {
          const toBase = liveryRangeSafeFreeProposal(currentIcao, homeBase, aircraft, title, {
            reason: 'base',
            badgeClass: 'company-livery-free-base',
            title: `FREE flight на базу ${homeBase}: до SCHEDULE ще ${nearest ? nearest.offset : 'багато'} дн., там є попит NewSky`
          });
          if (toBase && typeof toBase === 'object') return toBase;
        }
      }
      if (nearest && nearest.offset > 1) {
        const date = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime())
          ? new Date(app.referenceNow.getTime()) : new Date();
        date.setUTCDate(date.getUTCDate() + nearest.offset);
        return `Очікує на SCHEDULE ${liveryScheduleTimingLabelFromOffset(nearest.offset)} (${date.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit'})})`;
      }
    }
    return null;
  }
  const bases = liveryBaseIcaosForAircraft(aircraft);
  if (bases.includes(currentIcao)) {
    const demandProposal = liveryCharterDemandProposal(currentIcao, aircraft, title, routes);
    if (demandProposal) return demandProposal;
  }
  const targetBase = bases.find(icao => icao !== currentIcao) || bases[0];
  if (targetBase) {
    const proposal = liveryRangeSafeFreeProposal(currentIcao, targetBase, aircraft, title, {
      reason: 'base',
      badgeClass: 'company-livery-free-base',
      title: 'FREE flight на базу'
    });
    if (proposal) return proposal;
  }
  return null;
}

function ensureCompanyLiveryImageWrap(card) {
  if (!card) return null;
  const existing = card.querySelector(':scope > .company-livery-image-wrap');
  if (existing) return existing;
  const image = [...card.children].find(child => child.tagName === 'IMG');
  if (!image) return null;
  const wrap = document.createElement('div');
  wrap.className = 'company-livery-image-wrap';
  image.parentNode.insertBefore(wrap, image);
  wrap.appendChild(image);
  return wrap;
}

function updateCompanyLiveryAircraftStatsBadge(card, flights, cardIndex, aircraftId = '') {
  const wrap = ensureCompanyLiveryImageWrap(card);
  if (!wrap) return;
  let badge = wrap.querySelector('.company-livery-aircraft-stats');
  if (!badge) {
    badge = document.createElement('div');
    badge.className = 'company-livery-aircraft-stats';
    wrap.appendChild(badge);
  }
  const list = Array.isArray(flights) ? flights : [];
  const minutes = list.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0);
  const logAircraftId = aircraftId || String(list[0]?.aircraft?.id || '').trim();
  badge.innerHTML = `<span class="company-livery-stat-flights">${list.length} ${liveryFlightsWord(list.length)}</span><span class="company-livery-stat-time">${formatMinutes(minutes)}</span><span class="company-livery-stat-log">${liveryFlightLogButton(cardIndex, logAircraftId)}</span>`;
}

function companyLiveryCardAircraftIds(card, headline = null) {
  return [
    headline?.id,
    card?.dataset?.aircraftId,
    ...String(card?.dataset?.aircraftIds || '').split(',')
  ].map(item => String(item || '').trim()).filter(Boolean);
}

function companyLiveryCardAircraftIcaos(card, headline = null) {
  const values = [];
  companyLiveryCardAircraftIds(card, headline).forEach(id => {
    const aircraft = companyLiveryAircraftById(id);
    values.push(
      aircraft?.airframeIdent,
      aircraft?.aircraftIdent,
      aircraft?.airframeType,
      aircraft?.icao
    );
  });
  values.push(headline?.airframeIdent, headline?.aircraftIdent, headline?.airframeType, headline?.icao);
  return [...new Set(values.map(item => String(item || '').trim().toUpperCase()).filter(Boolean))];
}

function companyLiveryLiveRecordForCard(card, headline = null) {
  const ids = new Set(companyLiveryCardAircraftIds(card, headline));
  if (!ids.size) return null;
  const saved = guaranteedBonusLiveRecords()
    .map(item => item.record)
    .find(record => ids.has(String(record.aircraftId || record.aircraft || '').trim())
      && record.status === 'matched' && Number(record.amount) > 0);
  if (saved) return saved;
  // Use the same matching LIVE offer in both the fleet card and its TOP clone,
  // even while the background bonus file is still catching up with NewSky.
  for (const mode of ['quick','earn','return','idle']) {
    const items = companyFixedTopPoolCategory(mode)?.items || [];
    for (const item of items) {
      if (!ids.has(String(item.aircraftId || '').trim())) continue;
      const flight = companyFixedTopPoolLiveMatchFlight(item, mode);
      if (flight) return companyFixedTopPoolLivePayoutRecord(flight, item);
    }
  }
  return null;
}

function companyLiveryLiveFlightAircraftId(flight) {
  const candidates = liveAircraftIdCandidates(flight);
  const records = Array.isArray(app.companyLiveryMatching?.liveries) ? app.companyLiveryMatching.liveries : [];
  const matched = candidates.find(id => records.some(item => String(item?._id || item?.aircraftId || '').trim() === id));
  if (matched) return matched;
  const texts = [];
  const collectText = (value, depth = 0) => {
    if (depth > 4 || value == null) return;
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) texts.push(text.toLowerCase());
      return;
    }
    if (typeof value !== 'object') return;
    Object.entries(value).forEach(([key, child]) => {
      if (depth === 0 || /aircraft|livery|fleet|airframe|registration|name|ident/i.test(key)) {
        collectText(child, depth + 1);
      }
    });
  };
  collectText(flight?.aircraft);
  const textMatched = records.find(item => {
    const id = String(item?._id || item?.aircraftId || '').trim();
    if (!id) return false;
    const reg = String(item?.registration || '').trim().toLowerCase();
    const name = String(item?.name || item?.newskyName || '').trim().toLowerCase();
    return texts.some(text => (reg && text.includes(reg)) || (name && text.includes(name)));
  });
  return String(textMatched?._id || textMatched?.aircraftId || '').trim() || candidates[0] || '';
}

function companyLiveryLiveFlightAircraftIcao(flight) {
  return String(liveAircraftInfo(flight).icao || flight?.aircraft?.airframe?.icao || flight?.aircraft?.airframe?.ident || '').trim().toUpperCase();
}

function companyLiveryLiveRecordFromFlight(flight) {
  if (!flight) return null;
  const dep = liveAirportObject(flight.dep);
  const arr = liveAirportObject(flight.arr);
  const operation = liveFlightOperation(flight);
  const pilot = knownPilotForLiveFlight(flight);
  return {
    aircraftId: companyLiveryLiveFlightAircraftId(flight),
    depIcao: dep.icao,
    arrIcao: arr.icao,
    flightNumber: String(flight.flightNumber || flight.number || '').trim(),
    operationKey: operation.key,
    operationLabel: operation.label,
    pilotId: pilot?.id || '',
    pilotName: pilot?.name || '',
    state: 'LIVE',
    source: 'newsky-live'
  };
}

function companyLiveryAnyLiveRecordForCard(card, headline = null) {
  const premiumRecord = companyLiveryLiveRecordForCard(card, headline);
  if (premiumRecord) return premiumRecord;
  const ids = new Set(companyLiveryCardAircraftIds(card, headline));
  const liveFlights = (app.liveNewSkyFlights || [])
    .filter(flight => flight?.depTimeAct);
  let liveFlight = ids.size
    ? liveFlights.find(flight => ids.has(companyLiveryLiveFlightAircraftId(flight)))
    : null;
  if (!liveFlight) {
    const cardIcaos = companyLiveryCardAircraftIcaos(card, headline);
    const allCards = [...document.querySelectorAll('#companyView .company-livery-card')];
    liveFlight = liveFlights.find(flight => {
      if (companyLiveryLiveFlightAircraftId(flight)) return false;
      const icao = companyLiveryLiveFlightAircraftIcao(flight);
      if (!icao || !cardIcaos.includes(icao)) return false;
      const sameIcaoCards = allCards.filter(item => companyLiveryCardAircraftIcaos(item).includes(icao));
      return sameIcaoCards.length === 1;
    });
  }
  return companyLiveryLiveRecordFromFlight(liveFlight);
}

function companyLiveryLiveRouteText(record) {
  const number = String(record?.flightNumber || record?.number || '').trim();
  const dep = String(record?.depIcao || record?.departureIcao || record?.departure || record?.dep || '').trim().toUpperCase();
  const arr = String(record?.arrIcao || record?.arrivalIcao || record?.arrival || record?.arr || '').trim().toUpperCase();
  const route = dep && arr ? `${esc(dep)} \u2192 ${esc(arr)}` : esc(String(record?.route || '').trim() || 'LIVE');
  return `${companyLiveryLiveNumberBadge(record, number)}${route}`;
}

function companyLiveryLiveNumberBadge(record, number) {
  const label = String(number || '').trim();
  if (!label) return '';
  const isPremium = String(record?.status || '').toLowerCase() === 'matched' || Number(record?.amount) > 0;
  if (!isPremium) {
    const operationKey = String(record?.operationKey || record?.operation || 'free').trim().toLowerCase();
    const key = ['schedule', 'charter', 'free'].includes(operationKey) ? operationKey : 'free';
    const title = esc(String(record?.operationLabel || key).trim());
    return `<span class="flight-number-link flight-number-${key}" title="${title}">${esc(label)}</span> `;
  }
  const kind = String(record?.proposalType || record?.kind || '').toLowerCase() === 'schedule' ? 'schedule' : 'free';
  const reason = String(record?.proposalReason || record?.reason || '').toLowerCase();
  let badgeClass = '';
  let title = '';
  if (kind === 'schedule' || reason === 'schedule') {
    return `${liveryProposalBadge('schedule', label)} `;
  }
  if (reason === 'schedule-positioning') {
    badgeClass = 'company-livery-free-schedule';
    title = 'FREE flight for later SCHEDULE';
  } else if (reason === 'maintenance-positioning') {
    badgeClass = 'company-livery-free-maintenance';
    title = 'FREE flight to maintenance / base';
  } else if (reason === 'return-back') {
    badgeClass = 'company-livery-free-maintenance';
    title = 'FREE flight back (where the aircraft came from)';
  } else if (reason === 'demand' || reason === 'charter-demand' || reason === 'inbound-demand' || reason === 'range-inbound-demand') {
    badgeClass = 'company-livery-free-demand';
    title = 'FREE flight by NewSky demand';
  } else {
    badgeClass = 'company-livery-free-base';
    title = 'FREE flight to base';
  }
  return `${liveryProposalBadge('free', label, {badgeClass, title})} `;
}

function companyLiveryLiveStatusHtml(record) {
  return `<span class="company-livery-live-dot" aria-hidden="true"></span><span class="company-livery-live-word">LIVE</span> ${companyLiveryLiveRouteText(record)}`;
}

function companyLiveryLivePilotName(record) {
  const recordPilot = record?.pilot && typeof record.pilot === 'object' ? record.pilot : null;
  const recordName = String(record?.pilotName || record?.pilotFullName || recordPilot?.fullname || recordPilot?.name || '').trim();
  if (recordName) return recordName;
  const id = String(record?.pilotId || record?.pilot_id || recordPilot?.id || recordPilot?._id || (typeof record?.pilot === 'string' ? record.pilot : '') || '').trim();
  if (!id) return '';
  const direct = (app.flights || [])
    .map(flight => flight?.pilot)
    .find(pilot => String(pilot?.id || '').trim() === id);
  if (direct?.name) return String(direct.name).trim();
  const aggregated = aggregatePilotFlights(app.flights || [])
    .find(pilot => String(pilot?.id || '').trim() === id);
  return String(aggregated?.name || '').trim();
}

function companyLiveryLivePayoutText(record) {
  const id = String(record?.pilotId || record?.pilot || '').trim();
  const name = companyLiveryLivePilotName(record);
  if (id && name) {
    return `<strong>\u0431\u0443\u0434\u0435 \u0432\u0438\u043F\u043B\u0430\u0447\u0435\u043D\u0430 <a href="${esc(pilotProfileUrl(id))}">${esc(name)}</a></strong>`;
  }
  return `<strong>\u0431\u0443\u0434\u0435 \u0432\u0438\u043F\u043B\u0430\u0447\u0435\u043D\u0430 \u043F\u0456\u043B\u043E\u0442\u0443</strong>`;
}

function updateCompanyLiveryLiveBadge(card, record) {
  const wrap = ensureCompanyLiveryImageWrap(card);
  if (!wrap) return;
  wrap.querySelector('.company-livery-live-badge')?.remove();
  card.classList.toggle('company-livery-live', Boolean(record));
  if (!record) return;
  const badge = document.createElement('div');
  badge.className = 'company-livery-live-badge';
  const pilotName = companyLiveryLivePilotName(record);
  badge.innerHTML = `<strong>LIVE</strong>${pilotName ? `<span class="company-livery-live-separator" aria-hidden="true">&middot;</span><span class="company-livery-live-pilot" data-kpg-name="${esc(record?.pilotId||record?.pilot_id||record?.pilot?.id||record?.pilot?._id||(typeof record?.pilot==='string'?record.pilot:''))}">${esc(pilotName)}</span>` : ''}`;
  wrap.appendChild(badge);
}

function ensureCompanyLiveryLoadingStatus() {
  $$('#companyView .company-livery-card').forEach((card, cardIndex) => {
    if (card.closest('.drylease-section') || card.closest('.waiting-section')) return;
    if (card.querySelector('.company-livery-status')) return;
    const fallbackAirport = liveryCardFallbackAirport(card);
    const currentLine = fallbackAirport
      ? `в ${liveryAirportStatusText(fallbackAirport)} з 08.07`
      : 'локація уточнюється';
    updateCompanyLiveryAircraftStatsBadge(card, [], cardIndex);
    const status = document.createElement('div');
    status.className = 'company-livery-status company-livery-status-loading';
    status.innerHTML = `<div class="company-livery-status-line company-livery-status-location">📌 ${currentLine}</div><div class="company-livery-status-rule"></div><div class="company-livery-status-line company-livery-status-offer">💰 Гарантована премія <span class="positive">$100</span> за рейс:<div class="company-livery-offer-route"><span class="flight-number-link flight-number-free company-livery-proposal-badge">FREE</span> <span class="company-livery-loading-text">----</span> - <span class="company-livery-loading-text">----</span></div></div><div class="company-livery-status-top">ТОП наліт: &mdash;</div>`;
    card.appendChild(status);
  });
}

function ensureDryLeaseTitleLogbook(card, cardIndex) {
  const title = card.querySelector('.company-livery-title');
  if (!title) return;
  title.querySelector('.company-livery-title-logbook')?.remove();
}

function liveryFlightDateShort(flight) {
  return formatFlightDateLabel(flight).replace(/\.(20)?(\d{2})$/, '.$2');
}

function liveryEndDateShort(flight) {
  const end = flightEndDateForDisplay(flight);
  if (!Number.isFinite(end.getTime())) return liveryFlightDateShort(flight);
  return end.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit', year:'2-digit'});
}

function liveryGapDateLabel(newerFlight, olderFlight) {
  const start = flightEndDateForDisplay(olderFlight);
  const end = flightStartDateForDisplay(newerFlight);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return '—';
  const startDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  if (startDay.getTime() === endDay.getTime()) return startDay.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit', year:'2-digit'});
  return `${startDay.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit', year:'2-digit'})} - ${endDay.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit', year:'2-digit'})}`;
}

function liveryOperationIcon(flight) {
  const operation = flightOperation(flight);
  if (operation.key === 'schedule') return '<span title="Schedule">📅</span>';
  if (operation.key === 'charter') return '<span title="Charter">🧳</span>';
  return '<span title="Free">🛫</span>';
}

function liveryFlightNumberBadge(flight) {
  const operation = flightOperation(flight);
  return `<a class="flight-number-link flight-number-${operation.key}" href="https://newsky.app/flight/${encodeURIComponent(flight.id)}" target="_blank" rel="noopener" title="${operation.label}">${esc(flight.flightNumber || '—')}</a>`;
}

function liveryTeleportBadge() {
  return `<span class="flight-number-link flight-number-free" title="Ferry Flight">↔</span>`;
}

function liveryAirportLatLon(airport) {
  const location = airport?.location || airport?.loc || {};
  const lat = Number(location.lat ?? airport?.lat);
  const lon = Number(location.lon ?? location.lng ?? airport?.lon ?? airport?.lng);
  return Number.isFinite(lat) && Number.isFinite(lon) ? {lat, lon} : null;
}

function liveryAirportWithKnownLocation(airport) {
  if (liveryAirportLatLon(airport)) return airport;
  const code = String(airport?.icao || '').toUpperCase();
  if (!code) return airport;
  for (const flight of app.flights || []) {
    for (const candidate of [flight.departure, flight.arrival, flight.actualArrival, flight.dep, flight.arr]) {
      if (String(candidate?.icao || '').toUpperCase() === code && liveryAirportLatLon(candidate)) return candidate;
    }
  }
  const fallbackAirport = liveryCoordinateFallbackAirportByIcao(code, airport?.name || code, airport?.city || '');
  if (fallbackAirport) return fallbackAirport;
  return airport;
}

function liveryAirportDistanceKm(from, to) {
  const a = liveryAirportLatLon(liveryAirportWithKnownLocation(from));
  const b = liveryAirportLatLon(liveryAirportWithKnownLocation(to));
  if (!a || !b) return 0;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const lat1 = a.lat * rad;
  const lat2 = b.lat * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function liveryTeleportCost(from, to) {
  const distanceKm = Math.round(liveryAirportDistanceKm(from, to));
  return distanceKm > 0 ? {distanceKm, cost: distanceKm} : {distanceKm:0, cost:0};
}

function liveryWetLeaseTransferCost(from, to, baseFlight) {
  const distanceKm = Math.round(liveryAirportDistanceKm(from, to));
  const baseFuelKg = Math.max(0, Number(baseFlight?.operations?.fuel) || 0);
  const baseDistanceKm = Math.max(0, Number(baseFlight?.operations?.distance) || 0) * 1.852;
  if (!distanceKm || !baseFuelKg || !baseDistanceKm) {
    return {distanceKm, fuelCost:0, crewCost:0, total:0};
  }
  const fuelPerKm = baseFuelKg / baseDistanceKm;
  const fuelCost = Math.round(distanceKm * fuelPerKm);
  const crewBaseCost = Math.round((distanceKm / 700) * 2 * 65);
  const crewCost = crewBaseCost + Math.round(fuelCost * 0.01);
  return {distanceKm, fuelCost, crewCost, total:fuelCost + crewCost};
}

function liveryTeleportRow(newerFlight, olderFlight) {
  const from = olderFlight.actualArrival || olderFlight.arrival || {};
  const to = newerFlight.departure || {};
  const fromCode = String(from.icao || '').toUpperCase();
  const toCode = String(to.icao || '').toUpperCase();
  const sameAirport = fromCode && toCode && fromCode === toCode;
  const gapDate = liveryEndDateShort(olderFlight);
  const start = flightEndDateForDisplay(olderFlight);
  const end = flightStartDateForDisplay(newerFlight);
  const sameDay = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime())
    && start.getUTCFullYear() === end.getUTCFullYear()
    && start.getUTCMonth() === end.getUTCMonth()
    && start.getUTCDate() === end.getUTCDate();
  if (sameAirport) {
    return `<tr class="company-livery-log-row company-livery-log-teleport"><td>${esc(gapDate)}<span class="date-flight-meta">${liveryTeleportBadge()}</span></td><td class="route"><span class="route-airports">${liveryAirportWithFlag(to)} → ${liveryAirportWithFlag(to)}</span><span class="route-duration">стоянка</span></td><td colspan="2">Відпочинок екіпажу</td></tr>`;
  }
  const reason = sameDay ? 'Надано у SUB-LEASE для чартерного рейсу' : 'Повернуто лізингодавцю для тех. інспекції';
  return `<tr class="company-livery-log-row company-livery-log-teleport"><td>${esc(gapDate)}<span class="date-flight-meta">${liveryTeleportBadge()}</span></td><td class="route"><span class="route-airports">${liveryAirportWithFlag(from)} → ${liveryAirportWithFlag(to)}</span><span class="route-duration">Ferry Flight</span></td><td colspan="2">${reason}</td></tr>`;
}

function liveryFlightLogRows(flights) {
  const rows = [];
  const selected = flights.slice(0, 6);
  selected.forEach((flight, index) => {
    const rating = flightRatingPresentation(flight);
    rows.push(`<tr class="company-livery-log-row" data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}"><td>${liveryFlightDateShort(flight)}<span class="date-flight-meta">${liveryFlightNumberBadge(flight)}${pieRewardIconHtml(flight)}</span></td><td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + liveryAirportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + liveryAirportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival) + '</span></span>' : liveryAirportWithFlag(flight.departure) + ' → ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival)}</span><span class="route-duration">${formatMinutes(flight.times?.durationMinutes)}</span></td><td><a href="${esc(pilotProfileUrl(flight.pilot?.id || ''))}">${esc(flight.pilot?.name || 'Pilot')}</a></td><td ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} class="company-livery-log-rating"><span class="rating-badge ${rating.className}">${rating.label}</span></td></tr>`);
    const nextOlder = selected[index + 1];
    if (nextOlder) rows.push(liveryTeleportRow(flight, nextOlder));
  });
  return rows.join('');
}

function openCompanyLiveryFlightLogLegacy(card, titleText, flights) {
  const dialog = $('#liveryInfoDialog');
  const title = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  if (!dialog || !title || !body) return;
  dialog.style.width = '';
  title.textContent = liveryFlightLogHeading(card, titleText, flights);
  if (!flights.length) {
    body.innerHTML = '<div class="company-note">Рейсів цим бортом ще не знайдено.</div>';
  } else {
    body.innerHTML = `<table class="company-livery-log-table"><colgroup><col class="company-livery-log-date"><col class="company-livery-log-route-col"><col class="company-livery-log-pilot"><col class="company-livery-log-rating-col"></colgroup><thead><tr><th>Дата / Рейс</th><th>Маршрут / Тривалість</th><th>Пілот</th><th>Рейтинг</th></tr></thead><tbody>${liveryFlightLogRows(flights)}</tbody></table>`;
  }
  showCompanyLiveryDialog(dialog);
}

function openCompanyLiveryGroupDialog(card) {
  const dialog = $('#liveryInfoDialog');
  const title = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  if (!dialog || !title || !body) return;
  companyLiveryDialogReturn = null;
  const group = liveryGroupAircraft(card);
  dialog.style.width = group.length >= 3 ? 'min(96vw,880px)' : 'min(96vw,660px)';
  const completedFlights = app.flights.filter(flight => flight.status === 'completed');
  title.textContent = liveryCardTitle(card).replace(/\s*\|?\s*$/, '') || 'Група бортів';
  body.innerHTML = `<div class="company-livery-group-grid">${group.map(item => {
    const flights = completedFlights
      .filter(flight => String(flight?.aircraft?.id || '').trim() === item.id)
      .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
    const latest = flights[0];
    const airport = liveryEffectiveCurrentAirport({id: item.id, registration: item.reg}, latest, liveryCardFallbackAirport(card));
    const latestDate = latest ? flightEndDateForDisplay(latest) : null;
    const latestDateText = latestDate && Number.isFinite(latestDate.getTime())
      ? latestDate.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit'})
      : '—';
    const pilotMinutes = new Map();
    const pilotNames = new Map();
    flights.forEach(flight => {
      const id = String(flight.pilot?.id || flight.pilot?.name || '');
      if (!id) return;
      pilotNames.set(id, flight.pilot?.name || 'Pilot');
      pilotMinutes.set(id, (pilotMinutes.get(id) || 0) + (Number(flight.times?.durationMinutes) || 0));
    });
    const topPilot = [...pilotMinutes.entries()].sort((a,b) => b[1] - a[1])[0];
    const topPilotText = topPilot ? `<a href="${esc(pilotProfileUrl(topPilot[0]))}">${esc(pilotNames.get(topPilot[0]) || 'Pilot')}</a> | ${formatLiveryMinutesCompact(topPilot[1])}` : '—';
    const aircraftLink = `<a class="company-livery-group-reg" href="${esc(newskyAircraftUrl(item.id))}" target="_blank" rel="noopener" title="Відкрити борт у NewSky">${esc(item.title)}</a>`;
    const locationLine = airport ? `в ${liveryAirportStatusText(airport)} з ${esc(latestDateText)}` : 'локація невідома';
    const suggestedProposal = liverySuggestedRouteData(card, item.title, flights, latest, {id:item.id, registration:item.reg});
    const suggestedText = typeof suggestedProposal === 'string' ? suggestedProposal : suggestedProposal?.html || '&mdash;';
    const premiumText = liveryProposalPremiumHtml(suggestedProposal);
    return `<div class="company-livery-group-item"><div class="company-livery-group-title">${aircraftLink}</div><img class="company-livery-group-image" src="${esc(item.image)}" alt="${esc(item.title)}"><div class="company-livery-status"><div class="company-livery-status-line company-livery-status-location">📌 ${locationLine}</div><div class="company-livery-status-rule"></div><div class="company-livery-status-line company-livery-status-offer">💰 Гарантована премія ${premiumText} за рейс:<div class="company-livery-offer-route">${suggestedText}</div></div><div class="company-livery-status-top">ТОП наліт: ${topPilotText}</div></div></div>`;
  }).join('')}</div>`;
  body.querySelectorAll('.company-livery-group-item').forEach((itemElement, index) => {
    const item = group[index];
    if (!item) return;
    const flights = completedFlights
      .filter(flight => String(flight?.aircraft?.id || '').trim() === item.id)
      .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
    const img = itemElement.querySelector('.company-livery-group-image');
    if (!img || img.closest('.company-livery-image-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'company-livery-image-wrap company-livery-group-image-wrap';
    img.parentNode.insertBefore(wrap, img);
    wrap.appendChild(img);
    const minutes = flights.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0);
    const badge = document.createElement('div');
    badge.className = 'company-livery-aircraft-stats';
    badge.innerHTML = `<span class="company-livery-stat-flights">${flights.length} ${liveryFlightsWord(flights.length)}</span><span class="company-livery-stat-time">${formatMinutes(minutes)}</span><span class="company-livery-stat-log"><button type="button" class="company-livery-log-button" data-group-log-aircraft-id="${esc(item.id)}" data-group-log-title="${esc(item.reg)}">Журнал</button></span>`;
    wrap.appendChild(badge);
  });
  body.querySelectorAll('[data-group-log-aircraft-id]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const aircraftId = button.dataset.groupLogAircraftId;
      const flights = completedFlights
        .filter(flight => String(flight?.aircraft?.id || '').trim() === aircraftId)
        .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
      openCompanyLiveryFlightLog(card, button.dataset.groupLogTitle || liveryCardTitle(card), flights);
      companyLiveryDialogReturn = () => openCompanyLiveryGroupDialog(card);
    });
  });
  showCompanyLiveryDialog(dialog);
}

function liveryTeleportRowCompact(newerFlight, olderFlight) {
  const from = olderFlight.actualArrival || olderFlight.arrival || {};
  const to = newerFlight.departure || {};
  const fromCode = String(from.icao || '').toUpperCase();
  const toCode = String(to.icao || '').toUpperCase();
  const sameAirport = fromCode && toCode && fromCode === toCode;
  const start = flightEndDateForDisplay(olderFlight);
  const end = flightStartDateForDisplay(newerFlight);
  const startDay = Number.isFinite(start.getTime()) ? Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()) : NaN;
  const endDay = Number.isFinite(end.getTime()) ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) : NaN;
  const gapDays = Number.isFinite(startDay) && Number.isFinite(endDay) ? Math.round((endDay - startDay) / 86400000) : 0;
  if (sameAirport) return '';
  if (!options.wetLease && gapDays <= 1) return '';
  const gapDate = liveryEndDateShort(olderFlight);
  const sameDay = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime())
    && start.getUTCFullYear() === end.getUTCFullYear()
    && start.getUTCMonth() === end.getUTCMonth()
    && start.getUTCDate() === end.getUTCDate();
  const reason = sameDay ? 'Надано у SUB-LEASE для чартерного рейсу' : 'Повернуто лізингодавцю для тех. інспекції';
  return `<tr class="company-livery-log-row company-livery-log-teleport"><td>${esc(gapDate)}<span class="date-flight-meta">${liveryTeleportBadge()}</span></td><td>${reason}</td><td class="route"><span class="route-airports">${liveryAirportWithFlag(from)} → ${liveryAirportWithFlag(to)}</span><span class="route-duration">Ferry Flight</span></td><td class="company-livery-log-rating"></td></tr>`;
}

function liveryFlightLogRowsCompact(flights) {
  const rows = [];
  const selected = flights.slice(0, 6);
  selected.forEach((flight, index) => {
    const rating = flightRatingPresentation(flight);
    rows.push(`<tr class="company-livery-log-row" data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}"><td>${liveryFlightDateShort(flight)}<span class="date-flight-meta">${liveryFlightNumberBadge(flight)}${pieRewardIconHtml(flight)}</span></td><td><a href="${esc(pilotProfileUrl(flight.pilot?.id || ''))}">${esc(flight.pilot?.name || 'Pilot')}</a></td><td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + liveryAirportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + liveryAirportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival) + '</span></span>' : liveryAirportWithFlag(flight.departure) + ' → ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival)}</span><span class="route-duration">${formatMinutes(flight.times?.durationMinutes)}</span></td><td ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} class="company-livery-log-rating"><span class="rating-badge ${rating.className}">${rating.label}</span></td></tr>`);
    const nextOlder = selected[index + 1];
    if (nextOlder) {
      const teleportRow = liveryTeleportRowCompact(flight, nextOlder);
      if (teleportRow) rows.push(teleportRow);
    }
  });
  return rows.join('');
}

function liveryTeleportRowCompactV2(newerFlight, olderFlight, options = {}) {
  if (!options.wetLease) return '';
  const from = olderFlight.actualArrival || olderFlight.arrival || {};
  const to = newerFlight.departure || {};
  const fromCode = String(from.icao || '').toUpperCase();
  const toCode = String(to.icao || '').toUpperCase();
  const sameAirport = fromCode && toCode && fromCode === toCode;
  const start = flightEndDateForDisplay(olderFlight);
  const end = flightStartDateForDisplay(newerFlight);
  const startDay = Number.isFinite(start.getTime()) ? Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()) : NaN;
  const endDay = Number.isFinite(end.getTime()) ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) : NaN;
  const gapDays = Number.isFinite(startDay) && Number.isFinite(endDay) ? Math.round((endDay - startDay) / 86400000) : 0;
  if (sameAirport) return '';
  const gapDate = liveryEndDateShort(olderFlight);
  const idleDays = Math.max(0, gapDays - 1);
  const sameDay = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime())
    && start.getUTCFullYear() === end.getUTCFullYear()
    && start.getUTCMonth() === end.getUTCMonth()
    && start.getUTCDate() === end.getUTCDate();
  const isLongWetLeaseGap = options.wetLease && idleDays >= 6;
  const serviceLabel = options.wetLease
    ? (isLongWetLeaseGap ? 'MAINTENANCE' : (idleDays >= 3 ? 'Technical Flight' : 'Ferry Flight'))
    : 'Політ іншим суб-орендатором';
  let transferCost = '';
  if (options.wetLease && !isLongWetLeaseGap) {
    const transfer = liveryWetLeaseTransferCost(from, to, olderFlight);
    if (transfer.total) {
      const title = `Придбано палива: ${money(transfer.fuelCost)} (дистанція ${transfer.distanceKm.toLocaleString('uk-UA')} км)\nЗалучення стороннього екіпажу: ${money(transfer.crewCost)}`;
      transferCost = `<span title="${esc(title)}">${money(-transfer.total,true)}</span>`;
    }
  }
  const routeText = isLongWetLeaseGap ? '<span class="company-livery-owner-note">Передано власнику</span>' : `<span class="route-airports">${liveryAirportWithFlag(from)} → ${liveryAirportWithFlag(to)}</span>`;
  return `<tr class="company-livery-log-row company-livery-log-teleport"><td>${esc(gapDate)}<span class="date-flight-meta">${liveryTeleportBadge()}</span></td><td class="company-livery-log-service">${serviceLabel}</td><td class="route company-livery-log-service">${routeText}</td><td class="company-livery-log-duration"></td><td class="company-livery-log-rating"></td><td class="company-livery-log-money company-livery-log-ferry-cost">${transferCost}</td><td class="company-livery-log-money"></td></tr>`;
}

function liveryFlightLogRowsCompactV2(flights, options = {}) {
  const rows = [];
  const selected = flights.slice(0, 6);
  selected.forEach((flight, index) => {
    const rating = flightRatingPresentation(flight);
    const direct = directFlightFinance(flight);
    const profitClass = direct.companyProfit > 0 ? 'positive' : direct.companyProfit < 0 ? 'negative' : '';
    const salaryClass = direct.pilotSalary > 0 ? 'positive' : direct.pilotSalary < 0 ? 'negative' : '';
    rows.push(`<tr class="company-livery-log-row" data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}"><td>${liveryFlightDateShort(flight)}<span class="date-flight-meta">${liveryFlightNumberBadge(flight)}</span></td><td><a href="${esc(pilotProfileUrl(flight.pilot?.id || ''))}">${esc(flight.pilot?.name || 'Pilot')}</a></td><td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + liveryAirportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + liveryAirportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival) + '</span></span>' : liveryAirportWithFlag(flight.departure) + ' → ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival)}</span></td><td class="company-livery-log-duration">${formatMinutes(flight.times?.durationMinutes)}</td><td class="company-livery-log-rating"><span class="rating-badge ${rating.className}">${rating.label}</span></td><td class="company-livery-log-money ${profitClass}">${money(direct.companyProfit,true)}</td><td ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} class="company-livery-log-money ${salaryClass}"><span class="salary-amount-inline">${money(direct.pilotSalary,true)}${flightRewardIconsHtmlForRow(flight, direct.guaranteedBonus)}</span></td></tr>`);
    const nextOlder = selected[index + 1];
    if (nextOlder) {
      const teleportRow = liveryTeleportRowCompactV2(flight, nextOlder, options);
      if (teleportRow) rows.push(teleportRow);
    }
  });
  return rows.join('');
}

function liveryFlightLogPeriodBounds(period, customDate = '', customEndDate = '') {
  const now = app.referenceNow || new Date();
  if (period === 'all') return {start:null, end:null};
  let start;
  let end = now;
  if (period === 'customRange' && customDate && customEndDate) {
    const first = new Date(`${customDate}T00:00:00Z`);
    const second = new Date(`${customEndDate}T00:00:00Z`);
    start = first <= second ? first : second;
    const last = first <= second ? second : first;
    end = new Date(last.getTime() + 86400000);
  } else if (period === 'custom' && customDate) {
    start = new Date(`${customDate}T00:00:00Z`);
    end = new Date(start.getTime() + 86400000);
  } else if (period === 'sinceRestructure') {
    start = new Date('2026-05-01T00:00:00Z');
  } else if (period === 'today') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  } else if (period === 'weekToDate' || period === 'previousWeek') {
    const weekday = (now.getUTCDay() + 6) % 7;
    const thisMonday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - weekday));
    if (period === 'weekToDate') start = thisMonday;
    else {
      start = new Date(thisMonday.getTime() - 7 * 86400000);
      end = thisMonday;
    }
  } else if (period === 'monthToDate') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else if (period === 'previousMonth') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  return {start, end};
}

function liveryFlightLogFilterPeriod(flights, period, customDate = '', customEndDate = '') {
  const {start, end} = liveryFlightLogPeriodBounds(period, customDate, customEndDate);
  return flights
    .filter(flight => flight.status === 'completed')
    .filter(flight => {
      if (!start || !end) return true;
      const date = dateOf(flight);
      return date >= start && date < end;
    })
    .slice()
    .sort((a, b) => dateOf(b) - dateOf(a));
}

function liveryFlightLogRowsSimple(flights) {
  return flights.map(flight => {
    const rating = flightRatingPresentation(flight);
    const direct = directFlightFinance(flight);
    const profitClass = direct.companyProfit > 0 ? 'positive' : direct.companyProfit < 0 ? 'negative' : '';
    const salaryClass = direct.pilotSalary > 0 ? 'positive' : direct.pilotSalary < 0 ? 'negative' : '';
    return `<tr class="company-livery-log-row" data-kpg-flight-pilot="${esc(flight.pilot?.id || flight.pilot?._id || '')}"><td>${liveryFlightDateShort(flight)}<span class="date-flight-meta">${liveryFlightNumberBadge(flight)}</span></td><td><a href="${esc(pilotProfileUrl(flight.pilot?.id || ''))}">${esc(flight.pilot?.name || 'Pilot')}</a></td><td class="route"><span class="route-airports">${flight?.diverted && flight?.plannedArrival?.icao ? '<span class="diverted-route"><span class="diverted-leg">' + liveryAirportWithFlag(flight.departure) + '</span><span class="diverted-leg">→ <span class="diverted-planned" title="Плановий аеропорт прибуття">' + liveryAirportWithFlag(flight.plannedArrival) + '</span></span><span class="diverted-leg"><svg class="diverted-arrow" width="11" height="11" viewBox="0 0 16 16" style="display:inline-block;width:11px!important;height:11px!important;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4H3C7 4 9 12 13 12H15 M12 9L15 12L12 15 M1 12H3C7 12 9 4 13 4H15 M12 1L15 4L12 7"/></svg> ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival) + '</span></span>' : liveryAirportWithFlag(flight.departure) + ' → ' + liveryAirportWithFlag(flight.actualArrival || flight.arrival)}</span></td><td class="company-livery-log-duration">${formatMinutes(flight.times?.durationMinutes)}</td><td class="company-livery-log-rating"><button type="button" class="company-livery-log-rating-button" data-livery-log-rating="${esc(flight.id)}" aria-label="Рейтинг рейсу ${esc(flight.flightNumber || '')}: ${esc(rating.label)}. Переглянути порушення і штрафні бали" title="Переглянути порушення і штрафні бали"><span class="rating-badge ${rating.className}">${rating.label}</span></button></td><td class="company-livery-log-money ${profitClass} company-livery-log-finance-detail" data-livery-log-finance="finance" data-flight-id="${esc(flight.id)}" role="button" tabindex="0" title="Детальний розрахунок прибутку авіакомпанії">${money(direct.companyProfit,true)}</td><td ${flight?.status === 'completed' ? 'data-kfr-cell="'+esc(flight.id)+'"' : ''} class="company-livery-log-money ${salaryClass} company-livery-log-finance-detail" data-livery-log-finance="salary" data-flight-id="${esc(flight.id)}" role="button" tabindex="0" title="Детальний розрахунок зарплати пілота"><span class="salary-amount-inline">${money(direct.pilotSalary,true)}${flightRewardIconsHtmlForRow(flight, direct.guaranteedBonus)}</span></td></tr>`;
  }).join('');
}

function liveryFlightLogDefaultPeriod(flights) {
  const order = ['weekToDate','previousWeek','monthToDate','previousMonth','today','all'];
  return order.find(period => liveryFlightLogFilterPeriod(flights, period).length) || 'weekToDate';
}

function liveryFlightLogPilotOptions(flights, selectedPilotId = '') {
  const pilots = new Map();
  flights.forEach(flight => {
    const id = flight.pilot?.id || '';
    if (!id) return;
    const entry = pilots.get(id) || {id, name:flight.pilot?.name || 'Pilot', minutes:0};
    entry.minutes += Number(flight.times?.durationMinutes) || 0;
    pilots.set(id, entry);
  });
  const options = [...pilots.values()].sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name, 'uk'));
  return `<select class="company-livery-log-pilot-filter" data-livery-log-pilot><option value="">Усі пілоти</option>${options.map(pilot => `<option value="${esc(pilot.id)}" ${pilot.id===selectedPilotId?'selected':''}>${esc(pilot.name)} · ${esc(formatLiveryMinutesCompact(pilot.minutes))}</option>`).join('')}</select>`;
}

function liveryFlightLogFormatDateShort(value) {
  if (!value) return '';
  const [year, month, day] = String(value).split('-');
  return year && month && day ? `${day}.${month}.${String(year).slice(2)}` : '';
}

function liveryFlightLogDateLabel(customDate = '', customEndDate = '') {
  if (customDate && customEndDate && customDate !== customEndDate) return `${liveryFlightLogFormatDateShort(customDate)}-${liveryFlightLogFormatDateShort(customEndDate)}`;
  return liveryFlightLogFormatDateShort(customDate);
}

function liveryFlightLogDateLabelHtml(customDate = '', customEndDate = '') {
  if (customDate && customEndDate && customDate !== customEndDate) {
    return `<span>${esc(liveryFlightLogFormatDateShort(customDate))}</span><span>${esc(liveryFlightLogFormatDateShort(customEndDate))}</span>`;
  }
  return esc(liveryFlightLogFormatDateShort(customDate));
}

function liveryFlightLogPeriodControls(activePeriod, customDate = '', customEndDate = '', calendarOpen = false, calendarMode = 'date') {
  const buttons = [
    ['today','За сьогодні (з 00:00 UTC)'],
    ['weekToDate','З початку тижня'],
    ['previousWeek','Минулий тиждень'],
    ['monthToDate','З початку місяця'],
    ['previousMonth','Минулий місяць'],
    ['all','Весь період']
  ];
  const dateLabel = liveryFlightLogDateLabel(customDate, customEndDate);
  const panel = calendarOpen ? `<div class="company-livery-log-calendar-panel">
    <div class="company-livery-log-calendar-modes"><button type="button" data-livery-log-calendar-mode="date" class="${calendarMode==='date'?'active':''}">За дату</button><button type="button" data-livery-log-calendar-mode="range" class="${calendarMode==='range'?'active':''}">За період</button></div>
    <div class="company-livery-log-calendar-fields ${calendarMode === 'range' ? 'range' : ''}">
      ${calendarMode === 'range'
        ? `<input type="date" data-livery-log-date value="${esc(customDate || '')}" title="Вибрати початкову дату"><input type="text" data-livery-log-date-end-display value="${esc(liveryFlightLogFormatDateShort(customEndDate))}" readonly title="Вибрати кінцеву дату">`
        : `<input type="date" data-livery-log-date value="${esc(customDate || '')}">`}
    </div>
  </div>` : '';
  return `<section class="bar company-livery-log-period-bar"><div class="periods">${buttons.map(([key,label]) => `<button type="button" data-livery-log-period="${key}" class="${activePeriod===key?'active':''}">${label}</button>`).join('')}<span class="company-livery-log-calendar-wrap"><button type="button" class="company-livery-log-date-pick ${calendarOpen?'active':''}" data-livery-log-calendar title="Вибрати дату або період">📅${dateLabel && !calendarOpen ? `<span class="company-livery-log-date-label">${liveryFlightLogDateLabelHtml(customDate, customEndDate)}</span>` : ''}</button>${panel}</span></div></section>`;
}

function liveryFlightLogTableHtml(periodFlights, selectedPilotId = '') {
  const visibleFlights = selectedPilotId ? periodFlights.filter(flight => flight.pilot?.id === selectedPilotId) : periodFlights;
  const rows = visibleFlights.length
    ? liveryFlightLogRowsSimple(visibleFlights)
    : '<tr><td colspan="7" class="loading">За вибраний період завершених рейсів немає</td></tr>';
  return `<div class="company-livery-log-scroll"><table class="company-livery-log-table"><colgroup><col class="company-livery-log-date"><col class="company-livery-log-pilot"><col class="company-livery-log-route-col"><col class="company-livery-log-duration-col"><col class="company-livery-log-rating-col"><col class="company-livery-log-profit-col"><col class="company-livery-log-salary-col"></colgroup><thead><tr><th>Дата / Рейс</th><th>${liveryFlightLogPilotOptions(periodFlights, selectedPilotId)}</th><th>Маршрут</th><th>Тривалість</th><th>Рейтинг</th><th>Прибуток Авіакомпанії</th><th>Зарплата пілота</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function openCompanyLiveryFlightLog(card, titleText, flights) {
  const dialog = $('#liveryInfoDialog');
  const title = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  if (!dialog || !title || !body) return;
  dialog.classList.remove('company-route-map-dialog');
  dialog.style.width = 'min(96vw,900px)';
  title.textContent = liveryFlightLogHeading(card, titleText, flights);
  let logPeriod = liveryFlightLogDefaultPeriod(flights);
  let logCustomDate = '';
  let logCustomEndDate = '';
  let logCalendarOpen = false;
  let logCalendarMode = 'date';
  let logCalendarAutoPick = '';
  let logCalendarRangePickingEnd = false;
  let logCalendarPickerValue = '';
  let logPilotId = '';
  const renderLog = () => {
    try {
      const selected = liveryFlightLogFilterPeriod(flights, logPeriod, logCustomDate, logCustomEndDate);
      if (logPilotId && !selected.some(flight => flight.pilot?.id === logPilotId)) logPilotId = '';
      const pickerStartValue = logCalendarMode === 'range' && logCalendarRangePickingEnd ? (logCalendarPickerValue || logCustomDate) : logCustomDate;
      body.innerHTML = `${liveryFlightLogPeriodControls(logPeriod, pickerStartValue, logCustomEndDate, logCalendarOpen, logCalendarMode)}${liveryFlightLogTableHtml(selected, logPilotId)}`;
      if (logCalendarAutoPick) {
        const target = logCalendarAutoPick;
        logCalendarAutoPick = '';
        setTimeout(() => {
          const input = body.querySelector(target === 'end' ? '[data-livery-log-date-end]' : '[data-livery-log-date]');
          if (!input) return;
          input.focus({preventScroll:true});
          if (typeof input.showPicker === 'function') input.showPicker();
        }, 0);
      }
      body.querySelectorAll('a[href^="pilot-cabinet.html#profile/"]').forEach(link => {
        link.addEventListener('click', () => {
          if (dialog.open) dialog.close();
        });
      });
      body.querySelectorAll('[data-livery-log-rating]').forEach(button => {
        button.addEventListener('click', () => {
          const flight = flights.find(item => String(item.id || '') === button.dataset.liveryLogRating);
          if (flight) openFlightInfo(flight, 'rating');
        });
      });
      body.querySelectorAll('[data-livery-log-finance]').forEach(cell => {
        cell.addEventListener('click', () => {
          const flight = flights.find(item => String(item.id || '') === cell.dataset.flightId);
          if (flight) openFlightInfo(flight, cell.dataset.liveryLogFinance);
        });
        cell.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            cell.click();
          }
        });
      });
      body.querySelectorAll('[data-livery-log-period]').forEach(button => {
        button.addEventListener('click', () => {
          logPeriod = button.dataset.liveryLogPeriod || 'weekToDate';
          logCalendarRangePickingEnd = false;
          logCalendarPickerValue = '';
          if (logPeriod !== 'custom' && logPeriod !== 'customRange') {
            logCustomDate = '';
            logCustomEndDate = '';
            logCalendarOpen = false;
          }
          renderLog();
        });
      });
      const calendarButton = body.querySelector('[data-livery-log-calendar]');
      if (calendarButton) {
        calendarButton.addEventListener('click', event => {
          event.preventDefault();
          logCalendarOpen = !logCalendarOpen;
          if (logCalendarOpen) {
            logCalendarRangePickingEnd = false;
            logCalendarPickerValue = '';
            logCalendarAutoPick = 'start';
          }
          renderLog();
        });
      }
      body.querySelectorAll('[data-livery-log-calendar-mode]').forEach(button => {
        button.addEventListener('click', event => {
          event.preventDefault();
          logCalendarMode = button.dataset.liveryLogCalendarMode || 'date';
          logCalendarRangePickingEnd = false;
          logCalendarPickerValue = '';
          logCalendarAutoPick = 'start';
          renderLog();
        });
      });
      const dateInput = body.querySelector('[data-livery-log-date]');
      if (dateInput) {
        dateInput.addEventListener('click', () => {
          if (logCalendarMode === 'range') logCalendarRangePickingEnd = false;
        });
        dateInput.addEventListener('change', event => {
          if (!event.target.value) return;
          if (logCalendarMode === 'range' && logCalendarRangePickingEnd) {
            logCustomEndDate = event.target.value;
            logPeriod = logCustomDate === logCustomEndDate ? 'custom' : 'customRange';
            logCalendarOpen = false;
            logCalendarRangePickingEnd = false;
            logCalendarPickerValue = '';
            renderLog();
            return;
          }
          logCustomDate = event.target.value;
          if (logCalendarMode === 'date') {
            logPeriod = 'custom';
            logCustomEndDate = '';
            logCalendarOpen = false;
          } else if (logCustomEndDate) {
            logPeriod = logCustomDate === logCustomEndDate ? 'custom' : 'customRange';
          } else {
            logCalendarOpen = true;
            logCalendarRangePickingEnd = true;
            logCalendarPickerValue = '';
            logCalendarAutoPick = 'start';
          }
          renderLog();
        });
      }
      const dateEndDisplay = body.querySelector('[data-livery-log-date-end-display]');
      if (dateEndDisplay && dateInput) {
        dateEndDisplay.addEventListener('click', event => {
          event.preventDefault();
          logCalendarRangePickingEnd = true;
          logCalendarPickerValue = logCustomEndDate || logCustomDate || '';
          dateInput.focus({preventScroll:true});
          if (typeof dateInput.showPicker === 'function') dateInput.showPicker();
        });
      }
      const dateEndInput = body.querySelector('[data-livery-log-date-end]');
      if (dateEndInput) {
        dateEndInput.addEventListener('change', event => {
          if (!event.target.value) return;
          if (!logCustomDate) logCustomDate = event.target.value;
          logCustomEndDate = event.target.value;
          logPeriod = logCustomDate === logCustomEndDate ? 'custom' : 'customRange';
          logCalendarOpen = false;
          renderLog();
        });
      }
      const pilotSelect = body.querySelector('[data-livery-log-pilot]');
      if (pilotSelect) {
        pilotSelect.addEventListener('change', event => {
          logPilotId = event.target.value || '';
          renderLog();
        });
      }
    } catch (error) {
      console.error('Logbook render failed', error);
      body.innerHTML = `<div class="company-note">Не вдалося відкрити Logbook: ${esc(error?.message || error)}</div>`;
    }
  };
  renderLog();
  showCompanyLiveryDialog(dialog);
}



function companyLiveExtractSourceCards() {
  return [...document.querySelectorAll('#companyView .company-section:not(.liveair-section) > .company-fleet-liveries > .company-livery-card')];
}

function companyLiveCardDisplayedLocationIcao(card) {
  const text = String(card?.querySelector('.company-livery-status-location')?.textContent || '').trim().toUpperCase();
  const matches = text.match(/\b[A-Z]{4}\b/g);
  return matches?.[matches.length - 1] || '';
}
function companyLiveCardCurrentLocationIcao(card) {
  const ids = companyLiveryCardAircraftIds(card);
  for (const id of ids) {
    const aircraft = companyLiveryAircraftById(id) || {id};
    const icao = companyLiveryMatchingIcao(aircraft, ['lastflightlocationICAO', 'lastFlightLocationIcao', 'lastFlightLocationICAO', 'locationIcao']);
    if (icao) return icao;
  }
  return '';
}
function companyLiveOfferForCard(card, badgeSelector = '.flight-number-schedule') {
  const offer = card.querySelector('.company-livery-status-offer:not(.company-livery-status-offer-muted)');
  const route = offer?.querySelector('.company-livery-offer-route');
  const badge = route?.querySelector(badgeSelector);
  if (!offer || !route || !badge) return null;
  const timeText = route.querySelector('.company-route-block-time')?.textContent || route.textContent || '';
  const timeMatch = String(timeText).match(/(\d{1,2}):(\d{2})/);
  if (!timeMatch) return null;
  const minutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const premiumMatch = String(offer.textContent || '').match(/\$\s*([\d\s.,]+)/);
  const premium = premiumMatch ? Number(premiumMatch[1].replace(/[\s,]/g, '')) : 0;
  const rate = premium > 0 ? premium / (minutes / 60) : 0;
  const routeForIcaos = route.cloneNode(true);
  routeForIcaos.querySelectorAll('.company-livery-proposal-tooltip').forEach(node => node.remove());
  const routeIcaos = [...routeForIcaos.querySelectorAll('strong')]
    .map(node => String(node.textContent || '').trim().toUpperCase())
    .filter(code => /^[A-Z]{4}$/.test(code));
  const origin = routeIcaos[0] || '';
  const destination = routeIcaos[routeIcaos.length - 1] || '';
  const currentLocation = companyLiveCardCurrentLocationIcao(card) || companyLiveCardDisplayedLocationIcao(card);
  if (origin && currentLocation && origin !== currentLocation) return null;
  const isUkraineDomestic = origin.startsWith('UK') && destination.startsWith('UK');
  const routeText = String(route.textContent || '');
  const badgeText = String(badge.textContent || '');
  const badgeClasses = [...badge.classList];
  const aircraftId = String(card.dataset.aircraftId || companyLiveryCardAircraftIds(card)[0] || '').trim();
  const proposalType = badgeClasses.includes('flight-number-schedule') ? 'schedule' : badgeClasses.includes('flight-number-charter') ? 'charter' : badgeClasses.includes('flight-number-free') ? 'free' : '';
  const flightNumber = badgeText.trim();
  return {card, aircraftId, proposalType, flightNumber, minutes, premium, rate, title: companyLiverySortTitle(card), origin, destination, isUkraineDomestic, routeText, badgeText, badgeClasses};
}

function companyLiveIsServiceFreeOffer(item) {
  if (!item?.badgeClasses?.includes('flight-number-free')) return false;
  const text = `${item.badgeText || ''} ${item.routeText || ''}`.toLowerCase();
  return item.badgeClasses.includes('company-livery-free-base')
    || item.badgeClasses.includes('company-livery-free-maintenance')
    || text.includes('на базу')
    || text.includes('maintenance')
    || text.includes('тех.обслугов');
}

function companyLiveScheduleOfferForCard(card) {
  const item = companyLiveOfferForCard(card, '.flight-number-schedule');
  return item && item.premium > 0 ? item : null;
}

function companyLiveAnyPremiumOfferForCard(card) {
  const item = companyLiveOfferForCard(card, '.flight-number-schedule, .flight-number-free, .flight-number-charter');
  if (!item || item.premium <= 0) return null;
  return companyLiveIsServiceFreeOffer(item) ? null : item;
}

function companyLiveAnyFallbackOfferForCard(card) {
  const item = companyLiveOfferForCard(card, '.flight-number-free, .flight-number-charter');
  if (!item || companyLiveIsServiceFreeOffer(item)) return null;
  item.isFallback = true;
  return item;
}

function companyLivePushUniqueOffers(target, candidates, limit = 6, blockedCards = null) {
  const used = new Set(target.map(item => item.card));
  for (const item of candidates) {
    if (!item || used.has(item.card) || blockedCards?.has(item.card)) continue;
    target.push(item);
    used.add(item.card);
    if (target.length >= limit) break;
  }
  return target;
}
function companyLiveShortFallbackOfferForCard(card) {
  const item = companyLiveOfferForCard(card, '.flight-number-free, .flight-number-charter');
  if (!item || companyLiveIsServiceFreeOffer(item)) return null;
  if (item.card.querySelector('.company-livery-offer-route .flight-number-schedule')) return null;
  if (item.isUkraineDomestic) return null;
  item.isFallback = true;
  return item;
}

function companyLiveReturnScheduleOfferForCard(card) {
  const item = companyLiveOfferForCard(card, '.flight-number-free');
  if (!item) return null;
  const route = card.querySelector('.company-livery-status-offer:not(.company-livery-status-offer-muted) .company-livery-offer-route');
  const badge = route?.querySelector('.flight-number-free');
  if (!badge?.classList.contains('company-livery-free-schedule')) return null;
  const routeText = String(route?.textContent || '').toLowerCase();
  if (badge.classList.contains('company-livery-free-demand')
    || badge.classList.contains('company-livery-free-base')
    || badge.classList.contains('company-livery-free-maintenance')
    || routeText.includes('попитом newsky')
    || routeText.includes('demand')
    || routeText.includes('на базу')
    || routeText.includes('maintenance')
    || routeText.includes('тех.обслугов')) return null;
  item.returnOffset = routeText.includes('завтра') ? 1 : routeText.includes('сьогодні') ? 0 : 99;
  item.returnPriority = item.returnOffset <= 0 ? 0 : item.returnOffset === 1 ? 1 : 2;
  return item;
}
function companyLiveIdleItemForCard(card) {
  const sourceSection = card.closest('.company-section');
  if (!sourceSection || !(
    sourceSection.classList.contains('wetlease-section') ||
    sourceSection.classList.contains('sublease-section') ||
    sourceSection.classList.contains('fictional-section')
  )) return null;
  const title = liveryCardTitle(card);
  const offerItem = companyLiveOfferForCard(card, '.flight-number-schedule, .flight-number-free, .flight-number-charter');
  if (!offerItem || !offerItem.origin || !offerItem.destination || !offerItem.proposalType || Number(offerItem.premium) <= 0) return null;
  const matcher = liveryMatcherForCard(card, title);
  if (!matcher) return null;
  const flights = (app.flights || [])
    .filter(flight => flight.status === 'completed')
    .filter(matcher)
    .sort((a, b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
  const latest = flights[0] || null;
  const latestDate = latest ? flightEndDateForDisplay(latest) : null;
  const now = app.referenceNow instanceof Date && Number.isFinite(app.referenceNow.getTime()) ? app.referenceNow : new Date();
  const idleMs = latestDate && Number.isFinite(latestDate.getTime()) ? Math.max(0, now - latestDate) : Number.POSITIVE_INFINITY;
  const idleDays = Number.isFinite(idleMs) ? Math.floor(idleMs / 86400000) : Number.POSITIVE_INFINITY;
  return {...offerItem, latest, latestDate, idleDays, flightsCount: flights.length, title: companyLiverySortTitle(card)};
}

function companyLiveAddCardsToSet(set, items, limit = Infinity) {
  items.slice(0, limit).forEach(item => {
    if (item?.card) set.add(item.card);
  });
  return set;
}


function companyLiveBuildCandidateAllowed(item) {
  if (!companyFixedTopPoolBuildMode()) return true;
  const id = String(item?.aircraftId || item?.card?.dataset?.aircraftId || '').trim();
  if (!id) return true;
  return !(app.liveNewSkyFlights || [])
    .filter(flight => flight?.depTimeAct)
    .some(flight => companyLiveryLiveFlightAircraftId(flight) === id);
}
function companyLiveIdleTopItems(sourceCards, blockedCards = null) {
  return sourceCards.map(companyLiveIdleItemForCard).filter(Boolean)
    .filter(companyLiveBuildCandidateAllowed)
    .filter(item => !blockedCards?.has(item.card))
    .sort((a, b) => {
      if (!Number.isFinite(a.idleDays) && Number.isFinite(b.idleDays)) return -1;
      if (Number.isFinite(a.idleDays) && !Number.isFinite(b.idleDays)) return 1;
      return b.idleDays - a.idleDays || a.title.localeCompare(b.title, 'uk');
    })
    .slice(0, 6);
}

function companyLiveReturnTopItems(sourceCards, blockedCards = null) {
  return sourceCards.map(companyLiveReturnScheduleOfferForCard).filter(Boolean)
    .filter(companyLiveBuildCandidateAllowed)
    .filter(item => !blockedCards?.has(item.card))
    .sort((a, b) => (a.returnPriority ?? 2) - (b.returnPriority ?? 2) || a.minutes - b.minutes || a.title.localeCompare(b.title, 'uk'))
    .slice(0, 6);
}

function companyLiveEarnTopItems(sourceCards, blockedCards = null) {
  const scheduleItems = sourceCards.map(companyLiveScheduleOfferForCard).filter(Boolean)
    .filter(companyLiveBuildCandidateAllowed)
    .sort((a, b) => b.rate - a.rate || a.minutes - b.minutes || a.title.localeCompare(b.title, 'uk'));
  const fallbackItems = sourceCards.map(companyLiveAnyPremiumOfferForCard).filter(Boolean)
    .filter(companyLiveBuildCandidateAllowed)
    .sort((a, b) => b.rate - a.rate || a.minutes - b.minutes || a.title.localeCompare(b.title, 'uk'));
  const items = [];
  companyLivePushUniqueOffers(items, scheduleItems, 6, blockedCards);
  companyLivePushUniqueOffers(items, fallbackItems, 6, blockedCards);
  return items.sort((a, b) => b.rate - a.rate || a.minutes - b.minutes || a.title.localeCompare(b.title, 'uk')).slice(0, 6);
}

function companyLiveQuickCompare(a, b) {
  return a.minutes - b.minutes || b.rate - a.rate || a.title.localeCompare(b.title, 'uk');
}

function companyLiveIsUkraineIcao(icao) {
  return /^(UK|UR)/.test(String(icao || '').trim().toUpperCase());
}

function companyLiveQuickDirection(item) {
  const fromUkraine = companyLiveIsUkraineIcao(item?.origin);
  const toUkraine = companyLiveIsUkraineIcao(item?.destination);
  if (fromUkraine && !toUkraine) return 'outbound';
  if (!fromUkraine && toUkraine) return 'inbound';
  return '';
}

function companyLiveQuickOfferPriority(item) {
  const classes = item?.badgeClasses || [];
  const isShort = Number(item?.minutes) > 0 && Number(item?.minutes) <= 210;
  if (isShort && classes.includes('flight-number-schedule')) return 0;
  if (isShort && classes.includes('flight-number-free')) return 1;
  return 2;
}
function companyLiveQuickProposalKey(item) {
  return [
    item?.aircraftId || '',
    item?.proposalType || '',
    item?.flightNumber || '',
    item?.origin || '',
    item?.destination || ''
  ].map(value => String(value || '').replace(/\s+/g, ' ').trim().toUpperCase()).join('|');
}

function companyLivePreviousQuickKeys() {
  const keys = Array.isArray(window.UCAA_TOP_POOL_PREVIOUS_QUICK_KEYS) ? window.UCAA_TOP_POOL_PREVIOUS_QUICK_KEYS : [];
  return new Set(keys.map(key => String(key || '').trim().toUpperCase()).filter(Boolean));
}

function companyLiveRotateQuickItems(items, candidates, blockedCards = null) {
  const previousKeys = companyLivePreviousQuickKeys();
  if (!previousKeys.size) return items;
  const currentNewCount = items.filter(item => !previousKeys.has(companyLiveQuickProposalKey(item))).length;
  if (currentNewCount >= 3) return items;
  const usedCards = new Set();
  const fresh = [];
  const repeated = [];
  candidates
    .filter(item => item && !blockedCards?.has(item.card))
    .sort(companyLiveQuickCompare)
    .forEach(item => {
      if (usedCards.has(item.card)) return;
      usedCards.add(item.card);
      (previousKeys.has(companyLiveQuickProposalKey(item)) ? repeated : fresh).push(item);
    });
  if (fresh.length < 3) return items;
  const rotated = [];
  companyLivePushUniqueOffers(rotated, fresh, 6);
  companyLivePushUniqueOffers(rotated, repeated, 6);
  items.splice(0, items.length, ...rotated.slice(0, 6));
  return items;
}


function companyLiveUniqueOfferCandidates(...groups) {
  const used = new Set();
  const result = [];
  groups.flat().forEach(item => {
    if (!item || used.has(item.card)) return;
    used.add(item.card);
    result.push(item);
  });
  return result;
}

function companyLiveQuickDiversityCandidate(candidates, direction, usedCards, blockedCards = null) {
  return candidates
    .filter(item => companyLiveQuickDirection(item) === direction)
    .filter(item => !usedCards.has(item.card) && !blockedCards?.has(item.card))
    .sort((a, b) => companyLiveQuickOfferPriority(a) - companyLiveQuickOfferPriority(b) || companyLiveQuickCompare(a, b))[0] || null;
}

function companyLiveEnsureQuickDiversity(items, candidates, blockedCards = null) {
  const used = new Set(items.map(item => item.card));
  ['outbound', 'inbound'].forEach(direction => {
    if (items.some(item => companyLiveQuickDirection(item) === direction)) return;
    const candidate = companyLiveQuickDiversityCandidate(candidates, direction, used, blockedCards)
      || companyLiveQuickDiversityCandidate(candidates, direction, used, null);
    if (!candidate) return;
    if (items.length < 6) {
      items.push(candidate);
    } else {
      const otherDirection = direction === 'outbound' ? 'inbound' : 'outbound';
      let replaceIndex = -1;
      for (let index = items.length - 1; index >= 0; index -= 1) {
        const itemDirection = companyLiveQuickDirection(items[index]);
        if (itemDirection !== otherDirection) {
          replaceIndex = index;
          break;
        }
      }
      items[replaceIndex >= 0 ? replaceIndex : items.length - 1] = candidate;
    }
    used.add(candidate.card);
  });
  return items;
}

function companyLiveHotCardAllowed(card) {
  const section = card?.closest('.company-section');
  return Boolean(section && ['wetlease-section', 'sublease-section', 'fictional-section']
    .some(name => section.classList.contains(name)));
}

function companyLiveHotOfferAllowed(item) {
  return Boolean(item && companyLiveHotCardAllowed(item.card)
    && (item.proposalType === 'schedule'
      || (item.proposalType === 'free' && item.badgeClasses?.includes('company-livery-free-demand')))
    && /^[A-Z]{4}$/.test(item.origin || '') && /^[A-Z]{4}$/.test(item.destination || '')
    && item.origin !== item.destination && Number(item.premium) > 0
    && Number(item.minutes) > 0 && Number(item.minutes) <= 210);
}

function companyLiveQuickTopItems(sourceCards, blockedCards = null) {
  const allowedCards = sourceCards.filter(companyLiveHotCardAllowed);
  const scheduleItems = allowedCards.map(companyLiveScheduleOfferForCard).filter(companyLiveHotOfferAllowed)
    .filter(companyLiveBuildCandidateAllowed)
    .sort(companyLiveQuickCompare);
  const fallbackItems = allowedCards.map(card => companyLiveOfferForCard(card, '.flight-number-free'))
    .filter(companyLiveHotOfferAllowed)
    .filter(companyLiveBuildCandidateAllowed)
    .filter(item => !item.isUkraineDomestic)
    .sort(companyLiveQuickCompare);
  const items = [];
  companyLivePushUniqueOffers(items, scheduleItems, 6, blockedCards);
  companyLivePushUniqueOffers(items, fallbackItems, 6, blockedCards);
  return items.slice(0, 6);
}

function companyLiveReservedCardsBeforeMode(sourceCards, mode) {
  const blocked = new Set();
  if (mode === 'idle') return blocked;
  companyLiveAddCardsToSet(blocked, companyLiveIdleTopItems(sourceCards));
  if (mode === 'return') return blocked;
  companyLiveAddCardsToSet(blocked, companyLiveReturnTopItems(sourceCards, blocked));
  if (mode === 'earn') return blocked;
  companyLiveAddCardsToSet(blocked, companyLiveEarnTopItems(sourceCards, blocked));
  return blocked;
}
function cloneCompanyLiveExtractCard(card) {
  const clone = card.cloneNode(true);
  const sourceSection = card.closest('.company-section');
  const sourceClass = ['wetlease-section', 'sublease-section', 'drylease-section', 'waiting-section', 'fictional-section', 'historical-section']
    .find(name => sourceSection?.classList.contains(name));
  clone.classList.add('company-livery-live-extract-card');
  if (sourceClass) clone.classList.add(`company-livery-source-${sourceClass.replace('-section', '')}`);
  clone.removeAttribute('data-livery-ready');
  clone.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  const modalTitle = card.dataset.liveryModalTitle || card.dataset.liveryDisplayTitle || card.dataset.liveryTitle || card.querySelector('.company-livery-name')?.textContent?.trim() || card.querySelector('.company-livery-title')?.textContent?.trim() || 'Ліврея UCAA';
  const specialIndex = Number(card.dataset.liverySpecialIndex ?? -1);
  const wrap = clone.querySelector(':scope > .company-livery-image-wrap');
  if (wrap) {
    wrap.addEventListener('click', event => {
      if (event.target.closest('button:not(.company-livery-download-overlay),a')) return;
      event.preventDefault();
      event.stopPropagation();
      openCompanyLiveryDialog(clone, modalTitle, specialIndex);
    });
  }
  const overlay = clone.querySelector('.company-livery-download-overlay');
  if (overlay) {
    overlay.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openCompanyLiveryDialog(clone, modalTitle, specialIndex);
    });
  }
  return clone;
}

function companyLiveCloneStatus(clone) {
  let status = clone.querySelector('.company-livery-status');
  if (!status) {
    status = document.createElement('div');
    status.className = 'company-livery-status';
    clone.appendChild(status);
  }
  return status;
}

function renderCompanyLiveDashboardItems(grid, label, items, noteHtml) {
  items.forEach((item, index) => {
    const clone = cloneCompanyLiveExtractCard(item.card);
    const status = companyLiveCloneStatus(clone);
    const note = document.createElement('div');
    note.className = 'company-live-dashboard-pick-note';
    note.innerHTML = noteHtml(item, index, label);
    status.prepend(note);
    grid.appendChild(clone);
  });
}

function renderCompanyLiveEmpty(grid, text) {
  const empty = document.createElement('div');
  empty.className = 'company-live-dashboard-empty';
  empty.textContent = text;
  grid.appendChild(empty);
}

function companyFixedTopPoolCategory(mode) {
  const categories = app.companyTopPool?.categories || null;
  return categories ? categories[mode] || null : null;
}

function companyFixedTopPoolCardForItem(item, sourceCards) {
  const id = String(item?.aircraftId || '').trim();
  if (!id) return null;
  return sourceCards.find(card => companyLiveryCardAircraftIds(card).includes(id)
    || String(card.dataset.aircraftId || '').trim() === id) || null;
}

function companyFixedTopPoolNearestScheduleTooltip(proposal) {
  const raw = `${proposal?.flightNumber || ''} ${proposal?.routeText || ''} ${proposal?.offerText || ''}`;
  const match = raw.match(/Найближчий SCHEDULE[^:]*:\s*[^A-ZА-ЯІЇЄҐ]*(?:[A-Z0-9]{3,4}\s+)?[A-Z]{4}\s*→\s*[A-Z]{4}/i)
    || raw.match(/Найближчий SCHEDULE[^:]*:\s*[^\n]+?(?=\s+[A-Z]{4}\s*-\s*[A-Z]{4}|\s*\(~?\d{1,2}:\d{2}\)|$)/i);
  return match ? match[0].trim() : '';
}

function companyFixedTopPoolFreeBadgeMeta(proposal) {
  const raw = `${proposal?.flightNumber || ''} ${proposal?.routeText || ''} ${proposal?.offerText || ''}`;
  const text = raw.toLowerCase();
  const nearest = companyFixedTopPoolNearestScheduleTooltip(proposal);
  if (['charter-demand', 'inbound-demand'].includes(proposal?.reason)) return {badgeClass: 'company-livery-free-demand', title: 'FREE flight by NewSky demand'};
  if (text.includes('подальшого schedule')) return {badgeClass: 'company-livery-free-schedule', title: ['FREE flight для подальшого SCHEDULE.', nearest].filter(Boolean).join('\n')};
  if (text.includes('тех.обслугов') || text.includes('maintenance')) return {badgeClass: 'company-livery-free-maintenance', title: ['FREE flight to maintenance / base', nearest].filter(Boolean).join('\n')};
  if (text.includes('попитом newsky') || text.includes('demand')) return {badgeClass: 'company-livery-free-demand', title: 'FREE flight by NewSky demand'};
  if (text.includes('на базу') || text.includes('base')) return {badgeClass: 'company-livery-free-base', title: 'FREE flight на базу'};
  return {badgeClass: 'company-livery-free-base', title: 'FREE flight'};
}

function companyFixedTopPoolRouteHtml(item) {
  const proposal = item?.proposal || {};
  const dep = String(proposal.depIcao || '').trim().toUpperCase();
  const arr = String(proposal.arrIcao || '').trim().toUpperCase();
  if (!dep || !arr) return esc(proposal.routeText || '—');
  const type = String(proposal.type || '').trim().toLowerCase();
  const rawNumber = String(proposal.flightNumber || '').trim();
  const number = type === 'free' || /^FREE/i.test(rawNumber) ? 'FREE' : rawNumber;
  const badge = number
    ? (type === 'free'
      ? `${liveryProposalBadge('free', 'FREE', companyFixedTopPoolFreeBadgeMeta(proposal))} `
      : `${liveryProposalBadge(type === 'schedule' ? 'schedule' : 'free', number)} `)
    : '';
  const duration = proposal.durationText ? ` (~${esc(proposal.durationText)})` : '';
  return `${badge}${liveryAirportWithFlag({icao:dep})} - ${liveryAirportWithFlag({icao:arr})}${duration}`;
}
function companyFixedTopPoolPremiumHtml(item) {
  const value = Number(item?.proposal?.premiumUsd);
  return Number.isFinite(value) && value > 0 ? companyGiftPremiumHtml(`<strong>${money(Math.round(value)).replace(/\s/g, '')}</strong>`) : '&mdash;';
}
function companyFixedTopPoolFleetRouteHtmlForClone(clone, proposal) {
  const dep = String(proposal?.depIcao || '').trim().toUpperCase();
  const arr = String(proposal?.arrIcao || '').trim().toUpperCase();
  if (!clone || !dep || !arr) return '';
  const routeEl = clone.querySelector('.company-livery-offer-route');
  const text = routeEl?.innerText || '';
  const routeRe = new RegExp(`\\b${dep}\\b\\s*-\\s*\\b${arr}\\b`, 'i');
  if (!routeRe.test(text)) return '';
  return routeEl?.innerHTML || '';
}

function applyCompanyFixedTopPoolStatus(clone, item, mode = '') {
  const proposal = item?.proposal || {};
  const fleetRouteHtml = companyFixedTopPoolFleetRouteHtmlForClone(clone, proposal);
  const fleetTime = /(<span class="company-route-block-time"[^>]*>)[^<]*(<\/span>)/;
  const routeHtml = fleetRouteHtml && proposal.durationText && fleetTime.test(fleetRouteHtml)
    ? fleetRouteHtml.replace(fleetTime, `$1(~${esc(proposal.durationText)})$2`)
    : companyFixedTopPoolRouteHtml(item);
  if (!routeHtml || routeHtml === '—') return;
  let offer = clone.querySelector('.company-livery-status-offer');
  if (!offer && mode === 'quick') {
    offer = document.createElement('div');
    offer.className = 'company-livery-status-line company-livery-status-offer';
    companyLiveCloneStatus(clone).appendChild(offer);
  }
  if (!offer) return;
  offer.classList.remove('company-livery-status-offer-muted');
  offer.innerHTML = `💰 Гарантована премія ${companyFixedTopPoolPremiumHtml(item)} за рейс:<div class="company-livery-offer-route">${routeHtml}</div>`;
}

function companyFixedTopPoolNormalizeIcao(value) {
  return String(value || '').trim().toUpperCase();
}

function companyFixedTopPoolNormalizeFlightNumber(value) {
  return String(value || '').trim().toUpperCase().replace(/^UKL\s*/i, '').replace(/\s+/g, '');
}

function companyFixedTopPoolLiveFlightForItem(item) {
  const id = String(item?.aircraftId || '').trim();
  if (!id) return null;
  const flights = (app.liveNewSkyFlights || [])
    .filter(flight => flight?.depTimeAct && companyLiveryLiveFlightAircraftId(flight) === id);
  const needed = companyFixedTopPoolProposalRoute(item);
  return flights.find(flight => {
    const live = companyFixedTopPoolFlightRoute(flight);
    const routeMatches = needed.dep && needed.arr && live.dep === needed.dep && live.arr === needed.arr;
    const operationMatches = !needed.operation || live.operation === needed.operation;
    const numberMatches = needed.operation !== 'schedule' || !needed.number || live.number === needed.number;
    return routeMatches && operationMatches && numberMatches;
  }) || flights[0] || null;
}

function companyFixedTopPoolGeneratedDate(item = null) {
  const raw = item?.generatedAt || app.companyTopPool?.generatedAtLocal || app.companyTopPool?.generatedAt || '';
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date : null;
}

function companyFixedTopPoolFlightAircraftId(flight) {
  return String(flight?.aircraft?.id || flight?.aircraft?._id || flight?.aircraftId || flight?.aircraftID || '').trim();
}

function companyFixedTopPoolBuildMode() {
  try {
    return Boolean(window.UCAA_TOP_POOL_BUILD)
      || new URLSearchParams(location.search).get('ucaaTopPoolBuild') === '1';
  } catch (_) {
    return false;
  }
}

function companyFixedTopPoolCompletedRoute(flight) {
  const dep = liveAirportObject(flight?.dep || flight?.departure);
  const arr = liveAirportObject(flight?.arr || flight?.arrival);
  return {
    dep: companyFixedTopPoolNormalizeIcao(dep.icao || flight?.depIcao || flight?.departureIcao || flight?.departure || flight?.dep),
    arr: companyFixedTopPoolNormalizeIcao(arr.icao || flight?.arrIcao || flight?.arrivalIcao || flight?.arrival || flight?.arr),
    number: companyFixedTopPoolNormalizeFlightNumber(flight?.flightNumber || flight?.number),
    operation: flight?.charter ? 'charter' : flight?.schedule ? 'schedule' : 'free'
  };
}

function companyFixedTopPoolCompletedMatchesItem(flight, item, mode) {
  const done = companyFixedTopPoolCompletedRoute(flight);
  const needed = companyFixedTopPoolProposalRoute(item);
  const routeMatches = needed.dep && needed.arr && done.dep === needed.dep && done.arr === needed.arr;
  const numberMatches = needed.operation !== 'schedule' || !needed.number || done.number === needed.number;
  const operationMatches = needed.operation === 'schedule'
    ? numberMatches
    : (!needed.operation || done.operation === needed.operation);
  return routeMatches && operationMatches && numberMatches;
}

// A flight may have started under the previous pool and landed after a refresh.
// Only a paid bonus tied to the exact NewSky flight ID can bridge that refresh.
// Never carry the result into a pool generated after the flight was completed.
function companyFixedTopPoolCompletedClaimAcrossRefresh(item, mode = '') {
  if (companyFixedTopPoolBuildMode()) return null;
  const poolAt = companyFixedTopPoolGeneratedDate(item)?.getTime();
  const aircraftId = String(item?.aircraftId || '').trim();
  const expected = companyFixedTopPoolProposalRoute(item);
  if (!Number.isFinite(poolAt) || !aircraftId) return null;
  const source = app.guaranteedBonuses || {};
  const records = source.flights && typeof source.flights === 'object' ? source.flights : source;
  return (app.flights || [])
    .filter(flight => flight?.status === 'completed'
      && companyFixedTopPoolFlightAircraftId(flight) === aircraftId
      && companyFixedTopPoolCompletedMatchesItem(flight, item, mode))
    .filter(flight => {
      const flightId = String(flight.id || flight._id || '').trim();
      const record = flightId && records?.[flightId];
      if (!record || record.state !== 'DONE' || record.status !== 'earned'
          || record.pie !== true || record.aircraftId !== aircraftId
          || companyFixedTopPoolModeForPieType(record.pieType) !== mode
          || !record.piePoolId || record.proposalType !== expected.operation
          || companyFixedTopPoolNormalizeIcao(record.depIcao) !== expected.dep
          || companyFixedTopPoolNormalizeIcao(record.arrIcao) !== expected.arr
          || (expected.operation === 'schedule'
            && companyFixedTopPoolNormalizeFlightNumber(record.flightNumber) !== expected.number)
          || Math.round(Number(record.amount)) !== Math.round(Number(item.proposal?.premiumUsd))) return false;
      const started = flightStartDateForDisplay(flight).getTime();
      const finished = flightEndDateForDisplay(flight).getTime();
      const claimStart = new Date(record.piePoolGeneratedAt || '').getTime();
      const claimUntil = new Date(record.piePoolClaimableUntil || '').getTime();
      return [started, finished, claimStart, claimUntil].every(Number.isFinite)
        && claimStart <= started && started <= claimUntil
        && started < poolAt && poolAt <= finished;
    })
    .sort((a, b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))[0] || null;
}

function companyFixedTopPoolConsumedFlight(item, mode = '') {
  if (companyFixedTopPoolBuildMode()) return null;
  const poolDate = companyFixedTopPoolGeneratedDate(item);
  const id = String(item?.aircraftId || '').trim();
  if (!poolDate || !id) return null;
  return (app.flights || [])
    .filter(flight => flight?.status === 'completed')
    .filter(flight => companyFixedTopPoolFlightAircraftId(flight) === id)
    .filter(flight => {
      const started = flightStartDateForDisplay(flight);
      const ended = flightEndDateForDisplay(flight);
      return Number.isFinite(started.getTime())
        && Number.isFinite(ended.getTime())
        && started > poolDate
        && ended > poolDate
        && companyFixedTopPoolCompletedMatchesItem(flight, item, mode)
        && (mode !== 'quick' || !companyFixedTopPoolOfferInterrupted(item, flight));
    })
    .sort((a, b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))[0]
    || companyFixedTopPoolCompletedClaimAcrossRefresh(item, mode);
}

function companyFixedTopPoolItemConsumed(item, mode = '') {
  return Boolean(companyFixedTopPoolConsumedFlight(item, mode));
}

function companyFixedTopPoolLatestPostPoolFlight(item) {
  if (companyFixedTopPoolBuildMode()) return null;
  const poolDate = companyFixedTopPoolGeneratedDate(item);
  const id = String(item?.aircraftId || '').trim();
  if (!poolDate || !id) return null;
  return (app.flights || [])
    .filter(flight => flight?.status === 'completed')
    .filter(flight => companyFixedTopPoolFlightAircraftId(flight) === id)
    .filter(flight => {
      const started = flightStartDateForDisplay(flight);
      const ended = flightEndDateForDisplay(flight);
      return Number.isFinite(started.getTime())
        && Number.isFinite(ended.getTime())
        && ended > poolDate;
    })
    .sort((a, b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))[0] || null;
}

function companyFixedTopPoolInterceptedFlight(item, mode = '') {
  if (companyFixedTopPoolConsumedFlight(item, mode)) return null;
  if (companyFixedTopPoolItemStillAtDeparture(item, mode)) return null;
  return companyFixedTopPoolLatestPostPoolFlight(item);
}

function companyFixedTopPoolFlightBriefHtml(flight) {
  const route = companyFixedTopPoolCompletedRoute(flight);
  const number = route.number || companyFixedTopPoolNormalizeFlightNumber(flight?.flightNumber || flight?.number) || 'рейс';
  const routeText = route.dep && route.arr ? ` ${esc(route.dep)}-${esc(route.arr)}` : '';
  const ended = flightEndDateForDisplay(flight);
  const dateText = Number.isFinite(ended.getTime())
    ? ended.toLocaleDateString('uk-UA', {timeZone:'Europe/Kiev', day:'2-digit', month:'2-digit', year:'2-digit'})
    : '';
  return `${esc(number)}${routeText}${dateText ? ` — ${esc(dateText)}` : ''}`;
}

function companyFixedTopPoolConsumedDurationText(flight) {
  let minutes = Number(flight?.times?.durationMinutes || flight?.durationMinutes || 0);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    const started = flightStartDateForDisplay(flight);
    const ended = flightEndDateForDisplay(flight);
    if (Number.isFinite(started.getTime()) && Number.isFinite(ended.getTime()) && ended > started) {
      minutes = Math.round((ended - started) / 60000);
    }
  }
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const value = Math.round(minutes);
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

function companyFixedTopPoolApplyConsumedDuration(clone, flight) {
  const duration = companyFixedTopPoolConsumedDurationText(flight);
  const route = clone.querySelector('.company-livery-offer-route');
  if (!route) return;
  if (duration) {
    const html = route.innerHTML;
    if (/\(~?\d{1,2}:\d{2}\)/.test(html)) {
      route.innerHTML = html.replace(/\(~?\d{1,2}:\d{2}\)/, `(${esc(duration)})`);
    } else {
      route.insertAdjacentHTML('beforeend', ` (${esc(duration)})`);
    }
  }
  route.insertAdjacentHTML('beforeend', ' <strong>виплачена</strong>');
}
function companyFixedTopPoolConsumedPilotDateHtml(flight) {
  const pilot = flight?.pilot || {};
  const name = String(pilot.name || pilot.fullname || pilot.fullName || 'Пілот').trim();
  const id = String(pilot.id || pilot._id || '').trim();
  const ended = flightEndDateForDisplay(flight);
  const dateText = Number.isFinite(ended.getTime())
    ? ended.toLocaleDateString('uk-UA', {timeZone:'Europe/Kiev', day:'2-digit', month:'2-digit', year:'2-digit'})
    : '';
  const timeText = Number.isFinite(ended.getTime())
    ? ended.toLocaleTimeString('uk-UA', {timeZone:'UTC', hour:'2-digit', minute:'2-digit', hour12:false}) + ' UTC'
    : '';
  const pilotHtml = id ? `<a href="${esc(pilotProfileUrl(id))}">${esc(name)}</a>` : esc(name);
  const landedText = [dateText, timeText].filter(Boolean).join(' ');
  return `${pilotHtml}${landedText ? ` — ${esc(landedText)}` : ''}`;
}

function companyFixedTopPoolCurrentLocationIcao(item) {
  const id = String(item?.aircraftId || '').trim();
  if (!id) return '';
  const aircraft = companyLiveryAircraftById(id) || {id};
  return companyLiveryMatchingIcao(aircraft, ['lastflightlocationICAO', 'lastFlightLocationIcao', 'lastFlightLocationICAO', 'locationIcao']);
}

function companyFixedTopPoolItemStillAtDeparture(item, mode = '') {
  if (companyFixedTopPoolBuildMode()) return true;
  const needed = companyFixedTopPoolProposalRoute(item);
  if (!needed.dep) return true;
  const current = companyFixedTopPoolCurrentLocationIcao(item);
  if (!current) return true;
  return current === needed.dep;
}

function companyFixedTopPoolFlightRoute(flight) {
  const dep = liveAirportObject(flight?.dep);
  const arr = liveAirportObject(flight?.arr);
  return {
    dep: companyFixedTopPoolNormalizeIcao(dep.icao),
    arr: companyFixedTopPoolNormalizeIcao(arr.icao),
    number: companyFixedTopPoolNormalizeFlightNumber(flight?.flightNumber || flight?.number),
    operation: liveFlightOperation(flight).key,
    pilot: knownPilotForLiveFlight(flight)
  };
}

function companyFixedTopPoolProposalRoute(item) {
  const proposal = item?.proposal || {};
  return {
    dep: companyFixedTopPoolNormalizeIcao(proposal.depIcao),
    arr: companyFixedTopPoolNormalizeIcao(proposal.arrIcao),
    number: companyFixedTopPoolNormalizeFlightNumber(proposal.flightNumber),
    operation: String(proposal.type || '').trim().toLowerCase() || 'free'
  };
}

function companyFixedTopPoolOfferInterrupted(item, flight) {
  const generated = companyFixedTopPoolGeneratedDate(item);
  const started = flightStartDateForDisplay(flight);
  if (!generated || !Number.isFinite(started.getTime())) return false;
  const id = String(flight?.id || flight?._id || '');
  return (app.flights || []).some(other => {
    if (other.status !== 'completed' || String(other.id || other._id || '') === id) return false;
    if (companyFixedTopPoolFlightAircraftId(other) !== String(item.aircraftId || '')) return false;
    const ended = flightEndDateForDisplay(other);
    return ended >= generated && ended <= started;
  });
}

function companyFixedTopPoolLiveMatchFlight(item, mode) {
  const flight = companyFixedTopPoolLiveFlightForItem(item);
  if (!flight) return null;
  if (mode === 'quick' && companyFixedTopPoolOfferInterrupted(item, flight)) return null;
  const live = companyFixedTopPoolFlightRoute(flight);
  const needed = companyFixedTopPoolProposalRoute(item);
  const routeMatches = needed.dep && needed.arr && live.dep === needed.dep && live.arr === needed.arr;
  const operationMatches = !needed.operation || live.operation === needed.operation;
  const numberMatches = needed.operation !== 'schedule' || !needed.number || live.number === needed.number;
  return routeMatches && operationMatches && numberMatches ? flight : null;
}

function companyFixedTopPoolLivePayoutRecord(flight, item = null) {
  const live = companyLiveryLiveRecordFromFlight(flight);
  if (!live) return null;
  const saved = guaranteedBonusRecordForFlight(flight);
  if (saved) {
    return saved.state === 'LIVE' && saved.status === 'matched' && Number(saved.amount) > 0
      ? {...live, ...saved, pilotName:live.pilotName || saved.pilotName || ''} : null;
  }
  return {...live, amount:Number(item?.proposal?.premiumUsd) || 1, status:'matched'};
}
function companyFixedTopPoolLiveStatus(item, mode) {
  const flight = companyFixedTopPoolLiveFlightForItem(item);
  if (!flight) return null;
  const live = companyFixedTopPoolFlightRoute(flight);
  const needed = companyFixedTopPoolProposalRoute(item);
  const liveLabel = `${live.number || 'LIVE'} ${live.dep || '????'}→${live.arr || '????'}`;
  const neededLabel = needed.dep && needed.arr
    ? `${needed.number || (needed.operation === 'free' ? 'FREE' : 'рейс')} ${needed.dep}→${needed.arr}`
    : '';
  const pilotName = live.pilot?.name ? ` · <span data-kpg-name="${esc(live.pilot.id||live.pilot._id||'')}">${esc(live.pilot.name)}</span>` : '';



  const routeMatches = needed.dep && needed.arr && live.dep === needed.dep && live.arr === needed.arr;
  const operationMatches = !needed.operation || live.operation === needed.operation;
  const numberMatches = needed.operation !== 'schedule' || !needed.number || live.number === needed.number;
  if (routeMatches && operationMatches && numberMatches) {
    return {state: 'ok', html: `<span class="company-top-pool-live-state company-top-pool-live-ok">✓ зараз виконується</span>`};
  }

  const reasons = [];
  if (!routeMatches) reasons.push(`маршрут ${esc(liveLabel)} замість ${esc(neededLabel || 'потрібного')}`);
  if (routeMatches && !operationMatches) reasons.push(`${esc(live.operation.toUpperCase())} замість ${esc(needed.operation.toUpperCase())}`);
  if (routeMatches && operationMatches && !numberMatches) reasons.push(`номер ${esc(live.number || '—')} замість ${esc(needed.number || '—')}`);
  return {state: 'warn', html: `<span class="company-top-pool-live-state company-top-pool-live-warn">⚠ маршрут/тип рейса не співпадає</span>`};
}

function companyPiesRewardHtml(item, consumed, live) {
  const rulesVersion = item?.pieRewardRulesVersion || item?.livePieRecord?.pieRewardRulesVersion
    || (typeof app !== 'undefined' ? app.companyTopPool?.pieRewardRulesVersion : null) || 1;
  let reward = window.UCAAPieRewards.rewardForRank(item?.rank, rulesVersion);
  if (!reward) return '';
  const confirmedLive = companyFixedTopPoolConfirmedLivePieRecord(item);
  if (!consumed && !confirmedLive && item.currentOfferUnavailable) {
    return `<span class="company-pies-reward">${item.currentOfferPending
      ? 'Перевіряємо нарахування пиріжків…'
      : 'За цим рейсом пиріжки не передбачені'}</span>`;
  }
  let record = null;
  let pilot = null;
  let awarded = false;
  if (consumed) {
    const entry = window.UCAAPieRewards.earningForFlight(app.piesLedger, consumed);
    if (entry) {
      reward = entry.delta;
      pilot = consumed.pilot;
      awarded = true;
    } else {
      record = guaranteedBonusRecordForFlight(consumed);
      const activated = new Date(app.piesLedger?.activatedAt || '').getTime();
      const started = new Date(consumed.times?.actualDeparture || consumed.times?.takeoff || '').getTime();
      if (record?.state !== 'DONE' || record?.status !== 'earned'
          || record?.pie !== true || record?.pieType !== 'hot'
          || !window.UCAAPieRewards.snapshotMatchesFlight(record, consumed)
          || !Number.isFinite(activated) || started < activated) record = null;
      if (record) pilot = consumed.pilot;
      else return '<span class="company-pies-reward">Перевіряємо нарахування пиріжків…</span>';
    }
  } else if (confirmedLive) {
    record = confirmedLive;
    pilot = {id:record.pilotId, name:companyLiveryLivePilotName(record)};
  } else if (live) {
    const savedRecord = item.livePieRecord || guaranteedBonusRecordForFlight(live);
    // A monetary record may arrive before the updater attaches the hot offer.
    // Preserve an existing pool claim; infer a new one only inside its window.
    record = savedRecord?.pie === true ? savedRecord
      : {...companyFixedTopPoolLivePayoutRecord(live, item), pie:true, pieType:'hot', pieRank:item.rank, pieRewardRulesVersion:rulesVersion};
    const activated = new Date(app.piesLedger?.activatedAt || '').getTime();
    const started = new Date(live.depTimeAct || '').getTime();
    const generated = new Date(record?.piePoolGeneratedAt || item.generatedAt || app.companyTopPool?.generatedAt || '').getTime();
    const claimableUntil = new Date(record?.piePoolClaimableUntil || item.claimableUntil || '').getTime();
    let reason = '';
    if (![activated,started,generated,claimableUntil].every(Number.isFinite)) {
      reason = 'Перевіряємо нарахування пиріжків…';
    } else if (started < activated) {
      reason = 'Без пиріжків: рейс почався до запуску нагород.';
    } else if (started < generated) {
      reason = 'Без пиріжків: рейс почався до появи пропозиції.';
    } else if (started > claimableUntil) {
      reason = 'Без пиріжків: рейс почався після завершення пропозиції.';
    } else if (record?.state !== 'LIVE' || record?.status !== 'matched') {
      reason = 'Перевіряємо нарахування пиріжків…';
    } else if (record?.pieType !== 'hot') {
      reason = 'Без пиріжків: за рейсом закріплена інша бонусна пропозиція.';
    }
    if (reason) return `<span class="company-pies-reward">${reason}</span>`;
    if (record) pilot = {id:record.pilotId, name:companyLiveryLivePilotName(record)};
  }
  if (record) reward = window.UCAAPieRewards.rewardForRank(record.pieRank, record.pieRewardRulesVersion || 1);
  if (!reward) return '';
  const icon = '<img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжки">';
  const quantity = `${reward} ${reward === 1 ? 'пиріжок' : 'пиріжки'}`;
  if (!pilot) return `<span class="company-pies-reward">Нагорода: ${reward} ${icon}</span>`;
  const id = String(pilot?.id || '').trim();
  const name = String(pilot?.name || 'Пілот').trim();
  const recipient = id ? `<a href="${esc(pilotProfileUrl(id))}">${esc(name)}</a>` : esc(name);
  const text = `${quantity} ${awarded ? 'нараховано' : 'буде видано'} пілоту ${recipient}`;
  return `<span class="company-pies-reward">${icon} ${text}</span>`;
}

function companyFixedTopPoolConfirmedLivePieRecord(item) {
  const record = item?.livePieRecord;
  const proposal = item?.proposal || {};
  if (record?.state !== 'LIVE' || record?.status !== 'matched'
      || record?.pie !== true || record?.pieType !== 'hot' || !record.pilotId
      || !item.aircraftId || String(record.aircraftId || '') !== String(item.aircraftId)
      || Number(record.pieRank) !== Number(item.rank)
      || !proposal.depIcao || !proposal.arrIcao
      || record.depIcao !== proposal.depIcao || record.arrIcao !== proposal.arrIcao
      || record.proposalType !== proposal.type
      || (proposal.type === 'schedule' && String(record.flightNumber || '') !== String(proposal.flightNumber || ''))) return null;
  return record;
}

function companyFixedTopPoolNoteHtml(item, category, mode, index) {
  const rank = Number(item?.rank);
  const consumed = companyFixedTopPoolConsumedFlight(item, mode);
  const rewardHtml = mode === 'quick'
    ? companyPiesRewardHtml(item, consumed, companyFixedTopPoolLiveMatchFlight(item, mode)) : '';
  const quickLabel = mode === 'quick'
    ? `<strong>ТОП <img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true">${Number.isInteger(rank) && rank > 0 ? ` #${rank}` : ''}</strong>${rewardHtml ? `<br>${rewardHtml}` : ''}`
    : '';
  const withQuickLabel = html => quickLabel ? `${quickLabel}<br>${html}` : html;
  if (consumed) return withQuickLabel(`<span class="company-top-pool-live-state company-top-pool-live-ok">✅ Бонусний рейс виконано!</span>`);
  const intercepted = companyFixedTopPoolInterceptedFlight(item, mode);
  if (intercepted) return withQuickLabel(`<span class="company-top-pool-live-state company-top-pool-live-warn">⚠ Літак вже недоступний для бонусів</span>`);
  const liveStatus = companyFixedTopPoolLiveStatus(item, mode);
  if (liveStatus) return withQuickLabel(liveStatus.html);
  if (mode === 'quick') return quickLabel;
  const rawBase = item.categoryNote || `${category.label || mode} #${index + 1}`;
  let baseText = mode === 'idle' ? String(rawBase).replace(/\s*[·•]\s*останній\s+\d{1,2}\.\d{1,2}\s*$/iu, '') : String(rawBase);
  if (mode === 'earn') {
    baseText = baseText.replace(/^ТОП\s+\$\/год/u, 'ТОП 💸 $/год');
    const rate = Math.round(Number(item?.ratePerHour) || 0);
    if (rate > 0 && !/\$\s*\d+[\s\u00A0]*\/\s*год/u.test(baseText)) baseText += ` · $${rate}/год`;
  }
  if (mode === 'return') baseText = baseText.replace(/^На маршрут(?!\s*🔁)/u, 'На маршрут 🔁');
  if (mode === 'idle') {
    baseText = baseText.replace(/^Простій(?!\s*🧰)/u, 'Простій 🧰');
    const idleText = Number.isFinite(item?.idleDays) ? `${item.idleDays} дн. без рейсів` : 'ще не літав';
    baseText += ` · ${idleText}`;
  }
  const base = esc(baseText).replace(/🧰/g, '<span class="company-toolbox-icon">🧰</span>');
  return `<strong>${base}</strong>`;
}

function companyFixedTopPoolModeForPieType(value) {
  return {
    hot: 'quick',
    cash: 'earn',
    returnRoute: 'return',
    idle: 'idle'
  }[String(value || '').trim()] || '';
}

function companyFixedTopPoolLivePieItems(mode, sourceCards) {
  const records = guaranteedBonusLiveRecords();
  return records
    .filter(({record}) => record?.pie === true)
    .filter(({record}) => String(record?.status || '').trim().toLowerCase() === 'matched')
    .filter(({record}) => Number(record?.amount || 0) > 0)
    .filter(({record}) => companyFixedTopPoolModeForPieType(record?.pieType) === mode)
    .map(({key, record}) => {
      const aircraftId = String(record.aircraftId || '').trim();
      const card = companyFixedTopPoolCardForItem({aircraftId}, sourceCards);
      if (!aircraftId || !card) return null;
      const type = String(record.proposalType || '').trim().toLowerCase() || 'free';
      const dep = String(record.depIcao || '').trim().toUpperCase();
      const arr = String(record.arrIcao || '').trim().toUpperCase();
      if (!dep || !arr) return null;
      return {
        item: {
          mode,
          rank: Number(record.pieRank) || 0,
          pieRewardRulesVersion: Number(record.pieRewardRulesVersion) || 1,
          generatedAt: record.piePoolGeneratedAt,
          activeUntil: record.piePoolActiveUntil,
          claimableUntil: record.piePoolClaimableUntil,
          categoryNote: '',
          aircraftId,
          aircraftTitle: liveryCardTitle(card),
          proposal: {
            type,
            flightNumber: String(record.flightNumber || '').trim() || (type === 'free' ? 'FREE' : ''),
            depIcao: dep,
            arrIcao: arr,
            premiumUsd: Number(record.amount || 0) || null,
            routeText: record.route || `${dep}-${arr}`,
            offerText: ''
          },
          livePieCarryover: true,
          livePieRecordKey: key,
          livePieRecord: record
        },
        card,
        livePieCarryover: true,
        sortTime: new Date(record.updatedAt || 0).getTime() || 0
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.sortTime - a.sortTime || (a.item.rank || 99) - (b.item.rank || 99));
}
function companyFixedTopPoolHotItemAllowed(item) {
  const proposal = item?.proposal || {};
  const duration = String(proposal.durationText || '').match(/^(\d+):(\d{2})$/);
  const minutes = Number(item?.blockMinutes || proposal.durationMinutes)
    || (duration ? Number(duration[1]) * 60 + Number(duration[2]) : 0);
  return Boolean(item && item.group !== 'dry'
    && !/dry\s*lease/i.test(item.aircraftTitle || '')
    && (proposal.type === 'schedule'
      || (proposal.type === 'free' && ['charter-demand', 'inbound-demand'].includes(item.proposalReason || proposal.reason)))
    && /^[A-Z]{4}$/.test(proposal.depIcao || '') && /^[A-Z]{4}$/.test(proposal.arrIcao || '')
    && proposal.depIcao !== proposal.arrIcao && Number(proposal.premiumUsd) > 0
    && minutes > 0 && minutes <= 210);
}

function companyFixedTopPoolCurrentOfferMatches(item, card) {
  const offer = companyLiveAnyPremiumOfferForCard(card);
  const proposal = item.proposal || {};
  if (!offer) return null;
  return offer.minutes > 0 && offer.minutes <= 210
    && offer.origin === proposal.depIcao && offer.destination === proposal.arrIcao
    && offer.proposalType === proposal.type
    && (proposal.type !== 'schedule' || companyFixedTopPoolNormalizeFlightNumber(offer.flightNumber)
      === companyFixedTopPoolNormalizeFlightNumber(proposal.flightNumber))
    && Math.round(offer.premium) === Math.round(Number(proposal.premiumUsd));
}

function companyFixedTopPoolLiveOfferKnown(item) {
  const flight = companyFixedTopPoolLiveFlightForItem(item);
  if (!flight) return false;
  const route = companyFixedTopPoolFlightRoute(flight);
  return Boolean(route.dep && route.arr
    && [flight.schedule, flight.free, flight.charter].some(value => typeof value === 'boolean')
    && (item.proposal?.type !== 'schedule' || route.number));
}

function renderCompanyFixedTopPoolItems(grid, mode, sourceCards, headingTitle, mobileTitle) {
  const category = companyFixedTopPoolCategory(mode);
  const items = Array.isArray(category?.items) ? category.items : [];
  if (!category || (!items.length && mode !== 'quick')) return false;
  const activeItems = mode === 'quick' ? items.filter(companyFixedTopPoolHotItemAllowed) : items;
  const livePieRows = mode === 'idle' ? [] : companyFixedTopPoolLivePieItems(mode, sourceCards)
    .filter(row => mode !== 'quick' || companyLiveHotCardAllowed(row.card));
  // A claim may have several NewSky flight IDs; the TOP shows one card per aircraft.
  const uniqueLivePieRows = [];
  const seenLiveAircraft = new Set();
  for (const row of livePieRows) {
    const aircraftId = String(row.item?.aircraftId || '').trim();
    if (!aircraftId || seenLiveAircraft.has(aircraftId)) continue;
    seenLiveAircraft.add(aircraftId);
    uniqueLivePieRows.push(row);
  }
  const livePieAircraft = new Set(uniqueLivePieRows.map(row => String(row.item.aircraftId || '').trim()).filter(Boolean));
  const regularRows = activeItems
    .filter(item => !livePieAircraft.has(String(item?.aircraftId || '').trim()))
    .map(item => ({item, card: companyFixedTopPoolCardForItem(item, sourceCards)}))
    .filter(row => row.card && (mode !== 'quick' || companyLiveHotCardAllowed(row.card)));
  const cards = [...uniqueLivePieRows, ...regularRows].slice(0, 6);
  if (mode === 'quick') cards.sort((a, b) => (Number(a.item.rank) || 99) - (Number(b.item.rank) || 99));
  const titles = {
    quick: ['Гарячі пиріжки <img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true">', '<img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true">'],
    earn: ['ТОП 💸 $/год', '💸 $/год'],
    return: ['Повернути на маршрут 🔁', 'Маршрут 🔁'],
    idle: ['Вивести з простоя <span class="company-toolbox-icon">🧰</span>', 'Простій <span class="company-toolbox-icon">🧰</span>']
  };
  const [titleText, mobileText] = titles[mode] || [category.label || mode, category.label || mode];
  if (headingTitle) {
    if (mode === 'quick' || mode === 'idle') headingTitle.innerHTML = `${titleText} - ${cards.length} ${mode === 'idle' ? 'літаків' : 'пропозицій'}`;
    else headingTitle.textContent = `${titleText} - ${cards.length} ${mode === 'idle' ? 'літаків' : 'пропозицій'}`;
  }
  if (mobileTitle) {
    if (mode === 'quick' || mode === 'idle') mobileTitle.innerHTML = `${mobileText}: ${cards.length}`;
    else mobileTitle.textContent = `${mobileText}: ${cards.length}`;
  }
  cards.forEach(({item, card}, index) => {
    const clone = cloneCompanyLiveExtractCard(card);
    const status = companyLiveCloneStatus(clone);
    const liveMatch = companyFixedTopPoolLiveMatchFlight(item, mode);
    const consumed = companyFixedTopPoolConsumedFlight(item, mode);
    const confirmedLive = companyFixedTopPoolConfirmedLivePieRecord(item);
    const intercepted = companyFixedTopPoolInterceptedFlight(item, mode);
    const currentOfferMatches = mode === 'quick' ? companyFixedTopPoolCurrentOfferMatches(item, card) : true;
    const currentOfferUnavailable = mode === 'quick' && !confirmedLive && !liveMatch && !consumed
      && !currentOfferMatches;
    const currentOfferPending = currentOfferUnavailable && currentOfferMatches === null
      && !intercepted && !companyFixedTopPoolLiveOfferKnown(item);
    item = {...item, currentOfferUnavailable, currentOfferPending};
    if (!currentOfferUnavailable) applyCompanyFixedTopPoolStatus(clone, item, mode);
    if (liveMatch || confirmedLive) {
      const offerRoute = clone.querySelector('.company-livery-offer-route');
      const payoutRecord = confirmedLive || companyFixedTopPoolLivePayoutRecord(liveMatch, item);
      if (offerRoute && payoutRecord) offerRoute.innerHTML = companyLiveryLivePayoutText(payoutRecord);
    }
    if (consumed) {
      const location = clone.querySelector('.company-livery-status-location');
      if (location) location.innerHTML = `👨‍✈️ ${companyFixedTopPoolConsumedPilotDateHtml(consumed)}`;
      companyFixedTopPoolApplyConsumedDuration(clone, consumed);
    } else if (intercepted && !currentOfferUnavailable) {
      const location = clone.querySelector('.company-livery-status-location');
      const pilot = intercepted?.pilot || {};
      const name = String(pilot.name || pilot.fullname || pilot.fullName || 'Пілот').trim();
      const id = String(pilot.id || pilot._id || '').trim();
      const pilotHtml = id ? `<a href="${esc(pilotProfileUrl(id))}">${esc(name)}</a>` : esc(name);
      if (location) location.innerHTML = `👨‍✈️ ${pilotHtml} перехопив літак`;
      const offerRoute = clone.querySelector('.company-livery-offer-route');
      if (offerRoute) offerRoute.innerHTML = '<strong>не застосовується</strong>';
    }
    const note = document.createElement('div');
    note.className = 'company-live-dashboard-pick-note';
    note.innerHTML = companyFixedTopPoolNoteHtml(item, category, mode, index);
    status.prepend(note);
    grid.appendChild(clone);
  });
  if (!cards.length) renderCompanyLiveEmpty(grid, mode === 'quick'
    ? 'Зараз немає доступних пропозицій до 3 год 30 хв'
    : 'Зараз немає доступних пропозицій');
  return true;
}
function renderCompanyLiveFleetExtract() {
  const section = document.querySelector('#companyView .liveair-section');
  const grid = section?.querySelector(':scope > .company-fleet-liveries');
  const headingTitle = section?.querySelector(':scope > .company-heading .company-livery-heading-title');
  const mobileTitle = section?.querySelector(':scope > .company-heading .company-livery-heading-mobile-title');
  if (!section || !grid) return;
  const mode = section.dataset.liveMode || 'live';
  const sourceCards = companyLiveExtractSourceCards();
  const liveCards = sourceCards.filter(card => card.classList.contains('company-livery-live'));
  section.hidden = false;
  const liveButtonLabel = section.querySelector('[data-company-live-mode="live"] .company-live-mode-label');
  if (liveButtonLabel) liveButtonLabel.innerHTML = `LIVE NOW <span class="company-live-mode-secondary">- ${liveCards.length} рейсів</span>`;
  section.querySelectorAll('[data-company-live-mode]').forEach(button => {
    const active = button.dataset.companyLiveMode === mode;
    button.classList.toggle('active', active && !grid.hidden);
    const arrow = button.querySelector('.company-live-mode-arrow');
    if (arrow) arrow.textContent = active && !grid.hidden ? '▼' : '▶';
  });
  grid.innerHTML = '';

  if (mode !== 'live' && !companyFixedTopPoolBuildMode() && renderCompanyFixedTopPoolItems(grid, mode, sourceCards, headingTitle, mobileTitle)) return;

  if (mode === 'quick') {
    const items = companyLiveQuickTopItems(sourceCards, companyLiveReservedCardsBeforeMode(sourceCards, 'quick'));
    if (headingTitle) headingTitle.innerHTML = `Гарячі пиріжки <img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true"> - ${items.length} пропозицій`;
    if (mobileTitle) mobileTitle.innerHTML = `<img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true">: ${items.length}`;
    renderCompanyLiveDashboardItems(grid, 'Гарячі пиріжки', items, (item, index) => `<strong>ТОП <img class="company-pyrih-icon" src="assets/icons/pyrih.png" alt="пиріжок" aria-hidden="true"> #${index + 1}</strong>`);
    if (!items.length) renderCompanyLiveEmpty(grid, 'Гарячих пиріжків зараз немає');
    return;
  }

  if (mode === 'earn') {
    const items = companyLiveEarnTopItems(sourceCards, companyLiveReservedCardsBeforeMode(sourceCards, 'earn'));
    if (headingTitle) headingTitle.textContent = `ТОП 💸 $/год - ${items.length} пропозицій`;
    if (mobileTitle) mobileTitle.textContent = `💸 $/год: ${items.length}`;
    renderCompanyLiveDashboardItems(grid, 'ТОП 💸 $/год', items, (item, index) => `<strong>ТОП 💸 $/год #${index + 1}</strong> · ${money(Math.round(item.rate))}/год`);
    if (!items.length) renderCompanyLiveEmpty(grid, 'Schedule-пропозицій із премією зараз немає');
    return;
  }

  if (mode === 'idle') {
    const items = companyLiveIdleTopItems(sourceCards, companyLiveReservedCardsBeforeMode(sourceCards, 'idle'));
    if (headingTitle) headingTitle.innerHTML = `Витягти з простоя <span class="company-toolbox-icon">🧰</span> - ${items.length} літаків`;
    if (mobileTitle) mobileTitle.innerHTML = `Простій <span class="company-toolbox-icon">🧰</span>: ${items.length}`;
    renderCompanyLiveDashboardItems(grid, 'Витягти з простоя 🧰', items, (item, index) => {
      const idleText = Number.isFinite(item.idleDays) ? `${item.idleDays} дн. без рейсів` : 'ще не літав';
      return `<strong>Простій <span class="company-toolbox-icon">🧰</span> #${index + 1}</strong> · ${esc(idleText)}`;
    });
    if (!items.length) renderCompanyLiveEmpty(grid, 'Немає даних для рейтингу простою');
    return;
  }

  if (mode === 'return') {
    const items = companyLiveReturnTopItems(sourceCards, companyLiveReservedCardsBeforeMode(sourceCards, 'return'));
    if (headingTitle) headingTitle.textContent = `Повернути на маршрут 🔁 - ${items.length} пропозицій`;
    if (mobileTitle) mobileTitle.textContent = `Маршрут 🔁: ${items.length}`;
    renderCompanyLiveDashboardItems(grid, 'Повернути на маршрут 🔁', items, (item, index) => `<strong>На маршрут 🔁 #${index + 1}</strong>`);
    if (!items.length) renderCompanyLiveEmpty(grid, 'FREE flight для подальшого SCHEDULE зараз немає');
    return;
  }
  if (headingTitle) headingTitle.textContent = `LIVE NOW - ${liveCards.length} рейсів`;
  if (mobileTitle) mobileTitle.textContent = `LIVE: ${liveCards.length}`;
  liveCards.forEach(card => grid.appendChild(cloneCompanyLiveExtractCard(card)));
}
function updateCompanyLiveryStatus() {
  const completedFlights = app.flights.filter(flight => flight.status === 'completed');
  $$('.company-livery-card').forEach((card, cardIndex) => {
    const title = liveryCardTitle(card);
    const matcher = liveryMatcherForCard(card, title);
    const old = card.querySelector('.company-livery-status');
    if (old) old.remove();
    const status = document.createElement('div');
    status.className = 'company-livery-status';
    updateCompanyLiveryLiveBadge(card, null);
    const isDryLeaseCard = Boolean(card.closest('.drylease-section'));
    const isWaitingCard = Boolean(card.closest('.waiting-section'));
    if (isDryLeaseCard || isWaitingCard) {
      if (isDryLeaseCard || card.dataset.waitingLogbook === '1') ensureDryLeaseTitleLogbook(card, cardIndex);
      card.dataset.liveryHours = '0';
      let dryFlights = [];
      if (matcher) {
        dryFlights = completedFlights.filter(matcher);
        card.dataset.liveryHours = String(dryFlights.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0));
      }
      updateCompanyLiveryAircraftStatsBadge(card, dryFlights, cardIndex);
      if (isDryLeaseCard) updateCompanyLiveryLiveBadge(card, companyLiveryAnyLiveRecordForCard(card));
      return;
    }
    if (!matcher) {
      card.dataset.liveryHours = '0';
      updateCompanyLiveryAircraftStatsBadge(card, [], cardIndex);
      status.innerHTML = '<div class="muted">Дані по борту ще не привʼязані</div>';
      card.appendChild(status);
      return;
    }
    const groupedFlights = completedFlights.filter(matcher).sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a));
    const headline = liveryHeadlineForCard(card, completedFlights, groupedFlights);
    const displayRegistration = headline.registration || liveryRegistrationFromTitle(title);
    const flights = headline.flights || groupedFlights;
    const premiumLiveRecord = companyLiveryLiveRecordForCard(card, headline);
    const anyLiveRecord = companyLiveryAnyLiveRecordForCard(card, headline);
    updateCompanyLiveryLiveBadge(card, anyLiveRecord);
    card.dataset.liveryHours = String(groupedFlights.reduce((sum, flight) => sum + (Number(flight.times?.durationMinutes) || 0), 0));
    updateCompanyLiveryAircraftStatsBadge(card, flights, cardIndex, headline.id || '');
    const latest = flights[0];
    const fallbackAirport = liveryCardFallbackAirport(card);
    if (!latest) {
      card.dataset.liveryHours = '0';
      const headlinePrefix = displayRegistration ? `${esc(displayRegistration)} ` : '';
      const fallbackAircraft = companyLiveryAircraftForCard(card, flights, null, headline);
      const airport = liveryEffectiveCurrentAirport(fallbackAircraft, null, fallbackAirport);
      const currentLine = airport
        ? `${headlinePrefix}в ${liveryAirportStatusText(airport)}`
        : 'локація уточнюється';
      const suggestedProposal = liverySuggestedRouteData(card, title, flights, null, headline);
      const suggestedText = typeof suggestedProposal === 'string' ? suggestedProposal : suggestedProposal?.html || '&mdash;';
      const offerText = premiumLiveRecord ? companyLiveryLivePayoutText(premiumLiveRecord) : suggestedText;
      const premiumText = premiumLiveRecord ? companyGiftPremiumHtml(`<strong>${money(Number(premiumLiveRecord.amount))}</strong>`) : isDryLeaseCard ? '&mdash;' : liveryProposalPremiumHtml(suggestedProposal);
      const offerMutedClass = anyLiveRecord && !premiumLiveRecord ? ' company-livery-status-offer-muted' : '';
      const locationLine = anyLiveRecord
        ? `<div class="company-livery-status-line company-livery-status-location company-livery-status-live">${companyLiveryLiveStatusHtml(anyLiveRecord)}</div>`
        : `<div class="company-livery-status-line company-livery-status-location">\u{1F4CC} ${currentLine}</div>`;
      status.innerHTML = `${locationLine}<div class="company-livery-status-rule"></div><div class="company-livery-status-line company-livery-status-offer${offerMutedClass}">\u{1F4B0} \u0413\u0430\u0440\u0430\u043D\u0442\u043E\u0432\u0430\u043D\u0430 \u043F\u0440\u0435\u043C\u0456\u044F ${offerMutedClass ? premiumText.replace(/ <strong class="company-flight-gift"[^>]*>.*?<\/strong>/, "") : premiumText.replace(/\$(\d{1,3})[\s\u00a0\u202f](?=\d{3}\b)/g, '$$$1')} \u0437\u0430 \u0440\u0435\u0439\u0441:<div class="company-livery-offer-route">${offerText}</div></div><div class="company-livery-status-top">\u0422\u041E\u041F \u043D\u0430\u043B\u0456\u0442: &mdash;</div>`;
      const logButton = status.querySelector('[data-livery-log-index]');
      if (logButton) {
        logButton.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          openCompanyLiveryFlightLog(card, title, flights);
        });
      }
      card.appendChild(status);
      return;
    }
    const airport = liveryEffectiveCurrentAirport(companyLiveryAircraftForCard(card, flights, latest, headline), latest, fallbackAirport) || {};
    const latestDate = flightEndDateForDisplay(latest);
    const latestDateText = Number.isFinite(latestDate.getTime())
      ? latestDate.toLocaleDateString('uk-UA', {timeZone:'UTC', day:'2-digit', month:'2-digit'})
      : '—';
    const pilotMinutes = new Map();
    const pilotNames = new Map();
    flights.forEach(flight => {
      const id = String(flight.pilot?.id || flight.pilot?.name || '');
      if (!id) return;
      pilotNames.set(id, flight.pilot?.name || 'Pilot');
      pilotMinutes.set(id, (pilotMinutes.get(id) || 0) + (Number(flight.times?.durationMinutes) || 0));
    });
    const topPilot = [...pilotMinutes.entries()].sort((a,b) => b[1] - a[1])[0];
    const topPilotText = topPilot ? `<a href="${esc(pilotProfileUrl(topPilot[0]))}">${esc(pilotNames.get(topPilot[0]) || 'Pilot')}</a> | ${formatLiveryMinutesCompact(topPilot[1])}` : '—';
    const isInactiveSubleaseOnly = String(title || '').includes('UR-SFS');
    const suggestedProposal = liverySuggestedRouteData(card, title, flights, latest, headline);
    const suggestedText = typeof suggestedProposal === 'string' ? suggestedProposal : suggestedProposal?.html || '&mdash;';
    const offerText = premiumLiveRecord ? companyLiveryLivePayoutText(premiumLiveRecord) : suggestedText;
    const premiumText = premiumLiveRecord ? companyGiftPremiumHtml(`<strong>${money(Number(premiumLiveRecord.amount))}</strong>`) : (isInactiveSubleaseOnly || isDryLeaseCard) ? '&mdash;' : liveryProposalPremiumHtml(suggestedProposal);
    const offerMutedClass = anyLiveRecord && !premiumLiveRecord ? ' company-livery-status-offer-muted' : '';
    const headlinePrefix = displayRegistration ? `${esc(displayRegistration)} ` : '';
    const locationLine = anyLiveRecord
      ? `<div class="company-livery-status-line company-livery-status-location company-livery-status-live">${companyLiveryLiveStatusHtml(anyLiveRecord)}</div>`
      : `<div class="company-livery-status-line company-livery-status-location">\u{1F4CC} ${headlinePrefix}\u0432 ${liveryAirportStatusText(airport)} \u0437 ${latestDateText}</div>`;
    status.innerHTML = `${locationLine}<div class="company-livery-status-rule"></div><div class="company-livery-status-line company-livery-status-offer${offerMutedClass}">\u{1F4B0} \u0413\u0430\u0440\u0430\u043D\u0442\u043E\u0432\u0430\u043D\u0430 \u043F\u0440\u0435\u043C\u0456\u044F ${offerMutedClass ? premiumText.replace(/ <strong class="company-flight-gift"[^>]*>.*?<\/strong>/, "") : premiumText.replace(/\$(\d{1,3})[\s\u00a0\u202f](?=\d{3}\b)/g, '$$$1')} \u0437\u0430 \u0440\u0435\u0439\u0441:<div class="company-livery-offer-route">${offerText}</div></div><div class="company-livery-status-top">\u0422\u041E\u041F \u043D\u0430\u043B\u0456\u0442: ${topPilotText}</div>`;
    const logButton = status.querySelector('[data-livery-log-index]');
    if (logButton) {
      logButton.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        openCompanyLiveryFlightLog(card, title, flights);
      });
    }
    card.appendChild(status);
  });
  renderCompanyLiveFleetExtract();
  applyCompanyLiverySortModes();
}

const COMPANY_ROUTE_MAP_DAYS = [
  ['mon', 'Пн'], ['tue', 'Вт'], ['wed', 'Ср'], ['thu', 'Чт'], ['fri', 'Пт'], ['sat', 'Сб'], ['sun', 'Нд']
];

function liveryRouteMapRouteRuns(route, mode) {
  if (!route) return false;
  if (mode === 'all') return true;
  if (mode === 'today') return liveryRouteRunsToday(route);
  return route?.[mode] === true || (Array.isArray(route?.days) && route.days.includes(mode));
}

function liveryRouteMapAirport(icao) {
  const code = String(icao || '').trim().toUpperCase();
  if (!code) return null;
  return liveryAirportWithKnownLocation(liveryAirportObjectByIcao(code) || {icao: code, name: code});
}

function liveryRouteMapAirportPoint(icao) {
  const airport = liveryRouteMapAirport(icao);
  const point = liveryAirportLatLon(airport);
  return point ? {...point, airport, icao: String(airport?.icao || icao || '').trim().toUpperCase()} : null;
}

function liveryRouteMapAirportTitle(airport) {
  const code = String(airport?.icao || '').trim().toUpperCase();
  return String(airport?.name || airport?.city || code || 'Аеропорт');
}

function liveryRouteMapContext(card) {
  const title = liveryCardTitle(card);
  const matcher = liveryMatcherForCard(card, title);
  const completedFlights = (app.flights || []).filter(flight => flight.status === 'completed');
  const groupedFlights = matcher
    ? completedFlights.filter(matcher).sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))
    : [];
  const headline = liveryHeadlineForCard(card, completedFlights, groupedFlights);
  const flights = headline.flights || groupedFlights;
  const latest = flights[0] || null;
  const aircraft = companyLiveryAircraftForCard(card, flights, latest, headline);
  const fullTitle = newskyAircraftName(aircraft?.id) || companyLiveryMatchingNameByAircraftId(aircraft?.id) || title;
  const currentAirport = liveryEffectiveCurrentAirport(aircraft, latest, liveryCardFallbackAirport(card));
  const proposal = liverySuggestedRouteData(card, title, flights, latest, headline);
  const proposalHtml = typeof proposal === 'string'
    ? proposal
    : card.querySelector('.company-livery-status-offer')?.innerHTML || proposal?.html || '&mdash;';
  const scheduleRoutes = liveryScheduleRoutesForAircraft(aircraft);
  const scheduleBaseIcao = companyLiveryMatchingIcao(aircraft, ['locationIcao']);
  const proposalTargetIcao = typeof proposal === 'object' ? String(proposal?.destination || '').trim().toUpperCase() : '';
  const currentIcao = String(currentAirport?.icao || '').trim().toUpperCase();
  const isScheduleStuck = liveryIsScheduleStuck(aircraft, scheduleRoutes, currentIcao);
  return {
    title,
    fullTitle,
    aircraft,
    currentAirport: liveryAirportWithKnownLocation(currentAirport),
    scheduleBaseIcao,
    routes: scheduleRoutes,
    isScheduleStuck,
    stuckIcao: currentIcao,
    proposal: typeof proposal === 'object' ? proposal : null,
    proposalHtml
  };
}

function openCompanyLiveryRouteMap(card) {
  const dialog = $('#liveryInfoDialog');
  const titleNode = $('#liveryInfoTitle');
  const body = $('#liveryInfoBody');
  if (!dialog || !titleNode || !body) return;
  const context = liveryRouteMapContext(card);
  dialog.classList.add('company-route-map-dialog');
  dialog.style.width = 'min(96vw,980px)';
  titleNode.textContent = `\u041a\u0430\u0440\u0442\u0430 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0456\u0432 - ${context.fullTitle || context.title || '\u043b\u0456\u0442\u0430\u043a'}`;
  const hasScheduleRoutes = (context.routes || []).some(route => route?.active !== false);
  const routeFilterState = mode => {
    const count = (context.routes || []).filter(route => liveryRouteMapRouteRuns(route, mode)).length;
    return {count, disabled: count ? '' : ' disabled title="\u0440\u0435\u0439\u0441\u0438 \u0432\u0456\u0434\u0441\u0443\u0442\u043d\u0456"'};
  };
  const todayFilter = routeFilterState('today');
  const allFilter = routeFilterState('all');
  const dayButtonsHtml = COMPANY_ROUTE_MAP_DAYS.map(([key, label]) => {
    const state = routeFilterState(key);
    return `<button type="button" data-route-filter="${key}"${state.disabled}>${label}</button>`;
  }).join('');
  body.innerHTML = `
    <div class="company-route-map-shell">
      <div id="companyRouteMap" class="company-route-map"></div>
      ${context.isScheduleStuck ? `<div class="company-route-map-warning">${liveryScheduleStuckMessage(context.stuckIcao)}</div>` : ''}
      <div class="company-route-map-warning company-route-map-mission-tip" hidden></div>
      <div class="company-route-map-filter">
        <div class="company-route-schedule-box">
          ${hasScheduleRoutes ? `<div class="company-route-map-filter-main">
            <span class="flight-number-link flight-number-schedule company-route-schedule-badge">SCHEDULE</span>
            <button type="button" data-route-filter="today"${todayFilter.disabled}>\u0441\u044c\u043e\u0433\u043e\u0434\u043d\u0456</button>
            <button type="button" data-route-filter="all" class="active"${allFilter.disabled}>\u0432\u0441\u0456 \u0440\u0435\u0439\u0441\u0438</button>
          </div>
          <div class="company-route-map-filter-days">${dayButtonsHtml}</div>` : `<div class="company-route-map-filter-main company-route-no-schedule"><span class="flight-number-link flight-number-schedule company-route-schedule-badge">SCHEDULE</span><span>\u0412\u0406\u0414\u0421\u0423\u0422\u041d\u0406. \u0412\u0438\u043a\u043e\u043d\u0443\u0454 \u0447\u0430\u0440\u0442\u0435\u0440\u0438</span></div>`}
        </div>
      </div>
      <div class="company-route-map-panel company-route-map-list"${hasScheduleRoutes ? '' : ' hidden'}>
        <div class="company-route-map-list-head"><button type="button" class="company-route-list-toggle" data-route-list-toggle title="Згорнути список">−</button><span class="company-route-map-list-title">SCHEDULE рейси:</span></div>
        <div class="company-route-flight-list" data-route-list></div>
      </div>
    </div>`;
  showCompanyLiveryDialog(dialog);
  setTimeout(() => initCompanyLiveryRouteMap(body, context), 0);
}

function liveryRouteMissionRecord(routeOrNumber) {
  const number = String(typeof routeOrNumber === 'object' ? routeOrNumber?.number : routeOrNumber || '').trim();
  if (!number) return null;
  return app.routeMissions?.routes?.[number] || app.routeMissions?.[number] || null;
}

function liveryRouteMissionHtml(routeOrNumber) {
  const mission = liveryRouteMissionRecord(routeOrNumber);
  if (!mission) return '';
  const number = String(typeof routeOrNumber === 'object' ? routeOrNumber?.number : routeOrNumber || '').trim();
  const dep = String(mission.dep || routeOrNumber?.dep || '').trim().toUpperCase();
  const arr = String(mission.arr || routeOrNumber?.arr || '').trim().toUpperCase();
  const title = String(mission.title || '').trim();
  const body = String(mission.mission || '').trim();
  const type = String(mission.type || '').trim();
  const route = dep && arr ? `${dep} → ${arr}` : '';
  if (!title && !body) return '';
  return `<strong>${esc(title || `Рейс ${number}`)}</strong><span>${esc([number ? `№${number}` : '', route, type].filter(Boolean).join(' · '))}</span>${body ? `<p>${esc(body)}</p>` : ''}`;
}

function initCompanyLiveryRouteMap(container, context) {
  const mapEl = container.querySelector('#companyRouteMap');
  const listEl = container.querySelector('[data-route-list]');
  const listTitleEl = container.querySelector('.company-route-map-list-title');
  const listPanelEl = container.querySelector('.company-route-map-list');
  const listToggleEl = container.querySelector('[data-route-list-toggle]');
  const missionTipEl = container.querySelector('.company-route-map-mission-tip');
  const filterButtons = [...container.querySelectorAll('[data-route-filter]')];
  if (!mapEl || !listEl) return;
  if (typeof L === 'undefined') {
    mapEl.innerHTML = '<div class="company-route-empty">Карта не завантажилась: Leaflet недоступний.</div>';
    return;
  }
  // багато рейсів не влазять у список справа — вікно вище (до +20%, але не більше за екран)
  const filterEl = container.querySelector('.company-route-map-filter');
  if (listPanelEl && !listPanelEl.hidden && filterEl) {
    const listTop = filterEl.offsetTop + filterEl.offsetHeight + 6;
    const need = listTop + 66 + (context.routes || []).length * 27;
    const height = Math.max(535, Math.min(need, 642, window.innerHeight - 120));
    mapEl.style.height = height + 'px';
    mapEl.parentElement.style.height = height + 'px';
    listPanelEl.style.top = listTop + 'px';
    listPanelEl.style.maxHeight = (height - listTop - 6) + 'px';
    listEl.style.maxHeight = (height - listTop - 56) + 'px';
  }
  // на телефоні список закрив би пів карти — спершу згорнутий, «+» розгортає
  const narrow = mapEl.clientWidth < 600;
  if (narrow && listPanelEl && listToggleEl) {
    listPanelEl.classList.add('company-route-map-list-collapsed');
    listToggleEl.textContent = '+';
    listToggleEl.title = 'Розгорнути список';
  }
  const map = L.map(mapEl, {scrollWheelZoom: true, zoomSnap: 0.25});
  map.on('movestart zoomstart', () => {
    if (!map._companyRouteFitting) map._companyRouteAtHome = false;
  });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/light_nolabels/{z}/{x}/{y}{r}.png?key=cb1_3ru0_1_a901fffcbed84bfbb252eede', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(map);
  let visibleBounds = [];
  const currentPoint = liveryRouteMapAirportPoint(context.currentAirport?.icao);
  // праворуч лежить список рейсів — центруємо маршрути у вільній частині карти
  const listWidth = () => (listPanelEl && !listPanelEl.hidden && !listPanelEl.classList.contains('company-route-map-list-collapsed') ? listPanelEl.offsetWidth + 8 : 0);
  const fitRouteMapHome = () => {
    const bounds = visibleBounds || [];
    map.invalidateSize({animate: false});
    map._companyRouteFitting = true;
    if (!bounds.length) {
      map.setView([49, 31], 5, {animate: false});
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 6, {animate: false});
      map.panBy([listWidth() / 2, 0], {animate: false});
    } else {
      // підпис аеропорту стоїть праворуч від точки, тому справа запас більший
      map.fitBounds(bounds, {
        paddingTopLeft: [narrow ? 50 : 60, narrow ? 110 : 76],
        paddingBottomRight: [listWidth() + (narrow ? 45 : 60), 40],
        maxZoom: 6,
        animate: false
      });
    }
    setTimeout(() => {
      map._companyRouteFitting = false;
      map._companyRouteAtHome = true;
    }, 80);
  };
  const fitRouteMapAircraft = () => {
    if (!currentPoint) return;
    map._companyRouteFitting = true;
    map.setView([currentPoint.lat, currentPoint.lon], 7, {animate: false});
    map.panBy([listWidth() / 2, 0], {animate: false});
    setTimeout(() => {
      map._companyRouteFitting = false;
      map._companyRouteAtHome = false;
    }, 80);
  };
  const homeControl = L.Control.extend({
    options: {position: 'topleft'},
    onAdd() {
      const link = L.DomUtil.create('a', 'company-route-home-control');
      link.href = '#';
      link.title = 'Показати всі маршрути';
      link.setAttribute('aria-label', 'Показати всі маршрути');
      link.innerHTML = '<span aria-hidden="true">⌂</span>';
      L.DomEvent.disableClickPropagation(link);
      L.DomEvent.on(link, 'click', event => {
        L.DomEvent.preventDefault(event);
        if (map._companyRouteHomeLocked || map._companyRouteAtHome) return;
        map._companyRouteHomeLocked = true;
        fitRouteMapHome();
        setTimeout(() => { map._companyRouteHomeLocked = false; }, 120);
      });
      return link;
    }
  });
  map.addControl(new homeControl());
  const planeControl = L.Control.extend({
    options: {position: 'topleft'},
    onAdd() {
      const link = L.DomUtil.create('a', 'company-route-home-control company-route-plane-control');
      link.href = '#';
      link.title = 'Центрувати на літаку';
      link.setAttribute('aria-label', 'Центрувати на літаку');
      link.innerHTML = '<span aria-hidden="true">✈</span>';
      L.DomEvent.disableClickPropagation(link);
      L.DomEvent.on(link, 'click', event => {
        L.DomEvent.preventDefault(event);
        fitRouteMapAircraft();
      });
      return link;
    }
  });
  map.addControl(new planeControl());
  const layers = [];
  const clear = () => {
    while (layers.length) map.removeLayer(layers.pop());
  };
  const addLayer = layer => {
    layer.addTo(map);
    layers.push(layer);
    return layer;
  };
  const scheduleBaseIcao = String(context.scheduleBaseIcao || '').trim().toUpperCase();
  const airportIcon = airport => {
    const icao = String(airport?.icao || '').trim().toUpperCase();
    const country = countryForAirport(icao);
    const airportTitle = liveryRouteMapAirportTitle(airport || {icao});
    const flag = country
      ? `<img src="https://flagcdn.com/w20/${esc(country.cc)}.png" class="airport-flag" title="${esc(country.name)}" alt="${esc(country.name)}">`
      : '';
    const baseClass = icao && icao === scheduleBaseIcao ? ' company-route-airport-base' : '';
    return L.divIcon({
    className: `company-route-airport-label${baseClass}`,
    html: `<span title="${esc(airportTitle)}">${esc(icao)}</span>${flag}`,
    title: airportTitle,
    iconSize: null,
    iconAnchor: [18, 0]
    });
  };
  const currentIcon = L.divIcon({
    className: 'company-route-current-marker',
    html: '<span class="ukraine-flight-marker newsky company-route-aircraft-marker"><span class="ukraine-flight-icon-wrap"><span class="ukraine-flight-icon">🛪</span></span></span>',
    iconSize: [52, 28],
    iconAnchor: [54, 3]
  });
  const badgeClass = () => 'flight-number-schedule';
  let currentMode = 'all';
  let selectedNumber = '';
  const draw = (shouldFit = true) => {
    if (missionTipEl) {
      const missionRoute = selectedNumber
        ? (context.routes || []).find(route => String(route.number) === selectedNumber)
        : null;
      const missionHtml = liveryRouteMissionHtml(missionRoute);
      missionTipEl.innerHTML = missionHtml;
      missionTipEl.hidden = !missionHtml;
    }
    clear();
    const bounds = [];
    const airportSeen = new Set();
    const addAirport = (icao, current = false, includeInBounds = true) => {
      const point = liveryRouteMapAirportPoint(icao);
      if (!point) return null;
      if (includeInBounds) bounds.push([point.lat, point.lon]);
      if (current) {
        addLayer(L.marker([point.lat, point.lon], {icon: currentIcon, zIndexOffset: 800}));
      }
      if (!airportSeen.has(point.icao)) {
        airportSeen.add(point.icao);
        const airport = point.airport || {icao: point.icao};
        const marker = L.marker([point.lat, point.lon], {icon: airportIcon(airport), zIndexOffset: 600});
        marker.bindTooltip(liveryRouteMapAirportTitle(airport), {direction: 'top', offset: [0, -8], opacity: 0.95});
        addLayer(marker);
      }
      return point;
    };
    const currentIcao = String(context.currentAirport?.icao || '').trim().toUpperCase();
    if (scheduleBaseIcao) addAirport(scheduleBaseIcao, false, false);
    if (currentIcao) addAirport(currentIcao, true, false);
    const listRoutes = (context.routes || []).filter(route => liveryRouteMapRouteRuns(route, currentMode));
    if (listTitleEl) listTitleEl.textContent = `${listRoutes.length} SCHEDULE ${liveryFlightsWord(listRoutes.length)}:`;
    const mapRoutes = selectedNumber
      ? listRoutes.filter(route => String(route.number) === selectedNumber)
      : listRoutes;
    listEl.innerHTML = listRoutes.length
      ? listRoutes.map(route => `<button type="button" data-route-number="${esc(route.number)}" class="${String(route.number) === selectedNumber ? 'active' : ''}"><span class="flight-number-link ${badgeClass(route)}">${esc(route.number || '—')}</span> ${esc(route.dep)}→${esc(route.arr)}</button>`).join('')
      : '<span class="muted">Немає рейсів для цього фільтра</span>';
    mapRoutes.forEach(route => {
      const dep = addAirport(route.dep);
      const arr = addAirport(route.arr);
      if (!dep || !arr) return;
      const line = addLayer(L.polyline([[dep.lat, dep.lon], [arr.lat, arr.lon]], {
        color: selectedNumber ? '#f29f05' : '#2468b2',
        weight: selectedNumber ? 5 : 2,
        opacity: selectedNumber ? 0.95 : 0.55
      }));
    });
    // рейсів нема (чартерний борт) — показуємо, де стоїть літак і де його база
    if (!bounds.length) [currentIcao, scheduleBaseIcao].forEach(icao => {
      const point = icao && liveryRouteMapAirportPoint(icao);
      if (point) bounds.push([point.lat, point.lon]);
    });
    visibleBounds = bounds.slice();
    if (!bounds.length) {
      if (shouldFit) fitRouteMapHome();
      addLayer(L.marker([49, 31], {icon: L.divIcon({className:'company-route-empty', html:'Немає координат для карти', iconSize:null})}));
    } else if (shouldFit) {
      fitRouteMapHome();
    }
    setTimeout(() => map.invalidateSize(), 50);
  };
  listEl.addEventListener('click', event => {
    const button = event.target.closest('[data-route-number]');
    if (!button) return;
    const nextNumber = button.dataset.routeNumber || '';
    if (nextNumber === selectedNumber) return;
    selectedNumber = nextNumber;
    draw(false);
  });
  listToggleEl?.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const collapsed = !listPanelEl?.classList.contains('company-route-map-list-collapsed');
    listPanelEl?.classList.toggle('company-route-map-list-collapsed', collapsed);
    listToggleEl.textContent = collapsed ? '+' : '−';
    listToggleEl.title = collapsed ? 'Розгорнути список' : 'Згорнути список';
  });
  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (button.disabled) return;
      if ((button.dataset.routeFilter || 'all') === currentMode) return;
      currentMode = button.dataset.routeFilter || 'all';
      selectedNumber = '';
      filterButtons.forEach(item => item.classList.toggle('active', item === button));
      draw();
    });
  });
  draw();
}

// клік по запропонованому маршруту - те саме, що клік по картинці борта
document.addEventListener('click', event => {
  const route = event.target.closest('#companyView .company-livery-offer-route');
  if (!route || event.target.closest('a,button')) return;
  route.closest('.company-livery-card')?.querySelector(':scope > .company-livery-image-wrap')?.click();
});

document.addEventListener('click', event => {
  const mapButton = event.target.closest('[data-livery-map]');
  if (mapButton) {
    const card = mapButton.closest('.company-livery-card');
    if (card) {
      event.preventDefault();
      event.stopPropagation();
      openCompanyLiveryRouteMap(card);
      return;
    }
  }
  const groupButton = event.target.closest('.company-livery-group-button');
  if (groupButton) {
    const card = groupButton.closest('.company-livery-card');
    if (card) {
      event.preventDefault();
      event.stopPropagation();
      openCompanyLiveryGroupDialogSafe(card);
      return;
    }
  }
  const logButton = event.target.closest('[data-livery-log-index]');
  if (!logButton) return;
  const card = logButton.closest('.company-livery-card');
  if (!card) return;
  event.preventDefault();
  event.stopPropagation();
  const title = liveryCardTitle(card);
  const matcher = liveryMatcherForCard(card, title);
  const aircraftId = String(logButton.dataset.liveryLogAircraftId || '').trim();
  const completedFlights = app.flights.filter(flight => flight.status === 'completed');
  const flights = aircraftId
    ? completedFlights
      .filter(flight => String(flight?.aircraft?.id || '').trim() === aircraftId)
      .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))
    : matcher
      ? completedFlights
        .filter(matcher)
        .sort((a,b) => flightEndDateForDisplay(b) - flightEndDateForDisplay(a))
      : [];
  openCompanyLiveryFlightLog(card, title, flights);
});

document.addEventListener('click', event => {
  if (event.target.closest('.dashboard-filter-head')) return;
  const pilotList = $('#dashboardPilotFilterList');
  const pilotButton = $('#dashboardPilotFilterButton');
  const aircraftList = $('#dashboardAircraftFilterList');
  const aircraftButton = $('#dashboardAircraftFilterButton');
  if (pilotList) pilotList.hidden = true;
  if (pilotButton) pilotButton.setAttribute('aria-expanded', 'false');
  if (aircraftList) aircraftList.hidden = true;
  if (aircraftButton) aircraftButton.setAttribute('aria-expanded', 'false');
});

function configureDashboardSortableHeaders() {
  const headers = $$('.dashboard-flight-table thead th');
  const sortIcon = '<span class="dashboard-sort-icon" aria-hidden="true"><span class="dashboard-sort-up">▲</span><span class="dashboard-sort-down">▼</span></span>';
  const configure = (index, field, label) => {
    const header = headers[index];
    if (!header) return;
    header.className = 'dashboard-sort-head';
    header.innerHTML = `<button type="button" class="dashboard-sort-button" data-dashboard-sort="${field}" aria-pressed="false"><span class="dashboard-sort-label">${label}</span>${sortIcon}</button>`;
  };
  configure(2, 'duration', 'Маршрут /<br>Тривалість');
  configure(4, 'payload', 'Пейлоад');
}

configureDashboardSortableHeaders();
bindDashboardLiveToggle();

$$('[data-dashboard-sort]').forEach(button => button.onclick = () => {
  const field = button.dataset.dashboardSort;
  if (app.dashboardFlightSort.field === field) {
    app.dashboardFlightSort.direction = app.dashboardFlightSort.direction === 'desc' ? 'asc' : 'desc';
  } else {
    app.dashboardFlightSort = {field, direction: 'desc'};
  }
  render();
});

$$('#pilotsView [data-metric]').forEach(button => button.onclick = () => {
  app.metric = button.dataset.metric;
  $$('#pilotsView [data-metric]').forEach(x => x.classList.toggle('active', x === button));
  render();
});

bindVersionModeButton();
bindManualRefreshButtonClean();
bindCompanyLiveryDialogs();
autoMobileCabinetMode();
addEventListener('resize', autoMobileCabinetMode);
addEventListener('resize', syncDashboardLiveToggle);
loadNewskyRankSubtitle();
loadDatabases();

addEventListener('ucaa-flights-updated', event => {
  const loaded = event.detail;
  app.archive = loaded.archive;
  app.current = loaded.current;
  app.flights = loaded.flights;
  app.liveNewSkyLoaded = false;
  app.liveNewSkyFlights = [];
  app.liveNewSkyError = '';
  pilotCardsMonthlyCache = null;
  pilotInsuranceCoverage = window.UCAAInsurance.coverageMap(app.flights);
  const latest = loaded.latest || [...app.flights].sort((a,b) => dateOf(b)-dateOf(a))[0];
  app.referenceNow = referenceDate(latest);
  window.UCAAPilotProfile.setGuaranteedBonuses?.(app.guaranteedBonuses);
  window.UCAAPilotProfile.setFlights(app.flights);
  $('#dataStatus').innerHTML = formatLiveDataStatusClean(loaded.current, loaded.archive, latest);
  render();
  updateCompanyLiveryStatus();
  loadDashboardLiveNewSkyFlights(true);
});

addEventListener('ucaa-profile-awards-updated', () => {
  if (location.hash === '#pilots') renderPilotsCardsPage();
});

addEventListener('hashchange', () => {
  if (location.hash === '#pilots') renderPilotsCardsPage();
  const requestedPilot = profileHashPilotId();
  if (requestedPilot && app.flights.length) showPilotProfile(requestedPilot);
});
