(function () {
  const weeks = window.UCAAFlightWeeks;

  // id рейсу NewSky → правильний борт (як aircraft у normalizeFlight)
  const FLIGHT_AIRCRAFT_FIXES = {
    // 12.12.2026 Kazuar Avia, № 335 UKDD → UKLN: виконано на UR-LUF, а в NewSky записано на SkyUp UR-SQE
    '6b1d86eb5516042e48955110': {id: '6b218472d962ff40f14df0f9', icao: 'B737', name: 'Boeing 737-700', fleetName: 'Boeing 737-700'}
  };


  function routeType(dep, arr) {
    const depUA = String(dep || '').startsWith('UK');
    const arrUA = String(arr || '').startsWith('UK');
    if (depUA && arrUA) return 'UA-UA';
    if (depUA !== arrUA) return 'UA-INT';
    return 'INT-INT';
  }

  function touchdownWeather(flight) {
    const violations = Array.isArray(flight.result?.violations) ? flight.result.violations : [];
    const hasWeather = violation => {
      const value = violation?.entry?.payload?.weather;
      return value && Number.isFinite(Number(value.windDir)) && Number.isFinite(Number(value.windSpd));
    };
    const landingViolation = violations.find(violation => hasWeather(violation) && (
      violation?.entry?.payload?.touchDown || /touchdown|landing/i.test(String(violation?.title || ''))
    ));
    const weather = (landingViolation || violations.find(hasWeather))?.entry?.payload?.weather;
    if (!weather) return null;
    return {
      windDir: Number(weather.windDir),
      windSpd: Number(weather.windSpd),
      crosswind: Number.isFinite(Number(weather.windX)) ? Math.abs(Number(weather.windX)) : null
    };
  }

  function airportLocation(airport) {
    const location = airport?.location || {};
    const lat = Number(location.lat);
    const lon = Number(location.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? {lat, lon, elev:Number(location.elev)||0} : null;
  }

  function normalizeAirport(airport) {
    const location = airportLocation(airport);
    return {
      icao: String(airport?.icao || ''),
      name: String(airport?.name || ''),
      city: String(airport?.city || ''),
      ...(location ? {location} : {})
    };
  }

  function normalizeFlight(flight, pilot, weekKey) {
    const week = Number(weekKey.slice(-2));
    const idWeek = weekKey.startsWith("2026-") ? week : weekKey;
    const totals = flight.result?.totals || {};
    const durationMinutes = Number(flight.durationAct) || 0;
    const completed = durationMinutes > 0 && Boolean(flight.arrTimeAct || flight.close);
    const dep = flight.dep || {};
    const arr = flight.arr || {};
    return {
      id: String(flight._id || `${idWeek}-${pilot.pilot_id}-${flight.flightNumber}-${flight.depTime}`),
      sourceWeek: week,
      sourceWeekKey: weekKey,
      status: completed ? 'completed' : 'failed',
      pilot: {
        id: String(pilot.pilot_id),
        name: String(pilot.fullname || 'Pilot'),
        avatar: pilot.avatar || null
      },
      flightNumber: String(flight.flightNumber || ''),
      flightType: String(flight.type || ''),
      aircraft: {
        id: flight.aircraft?._id || null,
        icao: String(flight.aircraft?.icao || ''),
        name: String(flight.aircraft?.name || flight.aircraft?.icao || 'Unknown aircraft'),
        fleetName: String(flight.aircraft?.name || '')
      },
      departure: normalizeAirport(dep),
      arrival: normalizeAirport(arr),
      actualArrival: flight.actArr ? normalizeAirport(flight.actArr) : null,
      routeType: routeType(dep.icao, arr.icao),
      times: {
        scheduledDeparture: flight.depTime || null,
        scheduledArrival: flight.arrTime || null,
        actualDeparture: flight.depTimeAct || null,
        takeoff: flight.takeoffTimeAct || null,
        actualArrival: flight.arrTimeAct || null,
        closed: flight.close || null,
        durationMinutes
      },
      rating: flight.rating == null ? null : Number(flight.rating),
      finance: {
        revenue: Number(totals.revenue) || 0,
        expenses: Number(totals.expenses) || 0,
        penalties: Number(totals.penalties) || 0,
        balance: Number(totals.balance) || 0,
        details: {
          tickets: Number(flight.result?.revenue?.tickets) || 0,
          cargo: Number(flight.result?.revenue?.cargo) || 0,
          fuel: Number(flight.result?.expenses?.fuel) || 0,
          aircraft: Number(flight.result?.expenses?.aircraft) || 0,
          handling: Number(flight.result?.expenses?.handling) || 0,
          landing: Number(flight.result?.expenses?.landing) || 0
        },
        pilotPay: null,
        payRuleVersion: null
      },
      operations: {
        distance: Number(totals.distance) || 0,
        fuel: Number(totals.fuel) || 0,
        passengers: Number(flight.payload?.pax) || 0,
        passengersByClass: flight.result?.totals?.payload?.paxByClass || null,
        cargo: Number(flight.payload?.cargo) || 0,
        cargoWeightKg: Number(flight.payload?.weights?.cargo) || 0,
        ticketPrice: Number(flight.result?.totals?.prices?.ticketPrice) || 0,
        cargoUnitPrice: Number(flight.result?.totals?.prices?.cargoUnitPrice) || 0,
        simulator: String(flight.simulator || ''),
        network: String(flight.network?.name || ''),
        emergency: Boolean(flight.emergency),
        free: Boolean(flight.free),
        scheduled: Boolean(flight.schedule),
        charter: Boolean(flight.charter),
        touchdownWeather: touchdownWeather(flight),
        violations: Array.isArray(flight.result?.violations) ? flight.result.violations : []
      }
    };
  }

  function normalizeWeek(data, week) {
    const flights = [];
    (Array.isArray(data) ? data : []).forEach(pilot => {
      (Array.isArray(pilot.flights) ? pilot.flights : []).forEach(flight => {
        flights.push(normalizeFlight(flight, pilot, week));
      });
    });
    return flights;
  }

  let loadPromise = null;
  let historyComplete = false;
  let generation = 0;

  async function fetchJson(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
  }

  async function fetchOptionalJson(url, options) {
    const response = await fetch(url, options);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
  }

  function collectAirportLocations(data, target) {
    (Array.isArray(data) ? data : []).forEach(pilot => {
      (Array.isArray(pilot.flights) ? pilot.flights : []).forEach(flight => {
        [flight.dep, flight.arr, flight.actArr].forEach(airport => {
          const code = String(airport?.icao || '').toUpperCase();
          const location = airportLocation(airport);
          if (code && location && !target.has(code)) target.set(code, location);
        });
      });
    });
  }

  function enrichAirportLocation(airport, lookup) {
    const code = String(airport?.icao || '').toUpperCase();
    if (!code || airport?.location || !lookup.has(code)) return;
    airport.location = lookup.get(code);
  }

  function enrichFlightAirportLocations(flights, lookup) {
    flights.forEach(flight => {
      enrichAirportLocation(flight.departure, lookup);
      enrichAirportLocation(flight.arrival, lookup);
      enrichAirportLocation(flight.actualArrival, lookup);
      enrichAirportLocation(flight.plannedArrival, lookup);
    });
  }

  function collectAirportLocationsFromFlights(flights, target) {
    (Array.isArray(flights) ? flights : []).forEach(flight => {
      [flight.departure, flight.arrival, flight.actualArrival].forEach(airport => {
        const code = String(airport?.icao || '').toUpperCase();
        const location = airportLocation(airport);
        if (!code || !location) return;
        if (!target.has(code)) {
          target.set(code, {
            lat: location.lat,
            lon: location.lon,
            name: airport.name || code,
            city: airport.city || ''
          });
        }
      });
    });
  }

  async function loadBundle(onProgress) {
    onProgress?.('Завантаження переліку польотів…');
    const manifest = await fetchJson(`FLIGHTS/manifest.json?v=${Date.now()}`, {cache: 'no-store'});
    onProgress?.(`Завантаження архіву до W${manifest.archiveThroughWeek}…`);
    const archiveData = await fetchJson(`FLIGHTS/${manifest.archiveFile}?v=${encodeURIComponent(manifest.generatedAt)}`, {cache: 'default'});
    const {liveWeekKey, weekKeys} = weeks.weekPlan(manifest, archiveData);
    const liveWeek = Number(liveWeekKey.slice(-2));
    const baseArchiveFlights = archiveData.flights.map(flight => ({
      ...flight,
      sourceWeekKey: flight.sourceWeekKey || `${manifest.year}-W${String(flight.sourceWeek).padStart(2, '0')}`
    }));
    const supplementalArchiveFlights = [];
    const airportLocations = new Map();
    collectAirportLocationsFromFlights(baseArchiveFlights, airportLocations);
    onProgress?.(`Завантаження ${weekKeys[0]}–${liveWeekKey}…`);
    const data = await Promise.all(weekKeys.map(key =>
      fetchOptionalJson(`FLIGHTS/${key}.json?v=${Date.now()}`, {cache:'no-store'})
    ));
    let complete = true;
    weekKeys.slice(0, -1).forEach((key, index) => {
      const weekData = data[index];
      if (weekData === null) { complete = false; return; }
      if (!Array.isArray(weekData)) throw new Error('Invalid flight week: ' + key);
      collectAirportLocations(weekData, airportLocations);
      supplementalArchiveFlights.push(...normalizeWeek(weekData, key));
    });
    const liveData = data[data.length - 1];
    if (liveData !== null && !Array.isArray(liveData)) throw new Error('Invalid flight week: ' + liveWeekKey);
    collectAirportLocations(liveData || [], airportLocations);
    const archiveUnique = new Map();
    baseArchiveFlights.forEach(flight => archiveUnique.set(flight.id, flight));
    supplementalArchiveFlights.forEach(flight => archiveUnique.set(flight.id, flight));
    const archiveFlights = [...archiveUnique.values()];
    const currentFlights = normalizeWeek(liveData || [], liveWeekKey);
    const unique = new Map();
    archiveFlights.forEach(flight => unique.set(flight.id, flight));
    currentFlights.forEach(flight => unique.set(flight.id, flight));
    const flights = [...unique.values()];
    // Рейс сів не там, куди планували (запасний / повернення): «прибуття» для таблиць, карти, статистики й нагород —
    // ФАКТИЧНИЙ аеропорт (actArr → actualArrival). Плановий лишається в plannedArrival, позначка diverted.
    flights.forEach(flight => {
      const act = flight.actualArrival, plan = flight.arrival;
      if (!act?.icao || !plan || String(act.icao).toUpperCase() === String(plan.icao || '').toUpperCase()) return;
      flight.plannedArrival = plan;
      flight.arrival = act;
      flight.diverted = true;
      flight.routeType = routeType(flight.departure?.icao, act.icao);
    });
    // Ручні виправлення борта (у NewSky рейс записаний не на той літак). Діє і для тижневих файлів, і для архіву.
    flights.forEach(flight => {
      const fix = FLIGHT_AIRCRAFT_FIXES[flight.id];
      if (!fix) return;
      flight.recordedAircraft = flight.aircraft;
      flight.aircraft = {...flight.aircraft, ...fix};
    });
    enrichFlightAirportLocations(flights, airportLocations);
    const latestPilotIdentity = new Map();
    flights.forEach(flight => {
      const pilotId = String(flight.pilot?.id || '');
      if (!pilotId) return;
      const timestamp = new Date(
        flight.times?.closed
        || flight.times?.actualArrival
        || flight.times?.takeoff
        || flight.times?.actualDeparture
        || flight.times?.scheduledDeparture
        || 0
      ).getTime();
      const known = latestPilotIdentity.get(pilotId);
      if (!known || timestamp > known.timestamp) {
        latestPilotIdentity.set(pilotId,{
          timestamp,
          name:flight.pilot?.name || known?.name || 'Pilot',
          avatar:flight.pilot?.avatar || known?.avatar || null
        });
      }
    });
    flights.forEach(flight => {
      const identity = latestPilotIdentity.get(String(flight.pilot?.id || ''));
      if (!identity) return;
      flight.pilot.name = identity.name;
      if (identity.avatar) flight.pilot.avatar = identity.avatar;
    });
    const latest = [...currentFlights].sort((a, b) => new Date(b.times.actualArrival || b.times.closed) - new Date(a.times.actualArrival || a.times.closed))[0] || null;

    return {
      archive: {flights: archiveFlights},
      current: {flights: currentFlights},
      flights,
      airportLocations: Object.fromEntries([...airportLocations.entries()]),
      weeks: [...new Set([...archiveFlights.map(flight => Number(flight.sourceWeek)), liveWeek])].filter(Number.isFinite).sort((a,b) => a-b),
      currentWeek: liveWeek,
      currentWeekKey: liveWeekKey,
      weekKeys: [...new Set([...archiveFlights.map(flight => flight.sourceWeekKey), liveWeekKey])].sort(),
      historyComplete: complete,
      latest
    };
  }

  function reloadWeeklyFlights(onProgress) {
    historyComplete = false;
    const request = ++generation;
    loadPromise = loadBundle(onProgress).then(bundle => {
      if (request === generation) historyComplete = bundle.historyComplete;
      return bundle;
    }).catch(error => {
      if (request === generation) loadPromise = null;
      throw error;
    });
    return loadPromise;
  }

  function loadWeeklyFlights(onProgress) {
    return loadPromise || reloadWeeklyFlights(onProgress);
  }

  window.UCAAFlightData = {loadWeeklyFlights, reloadWeeklyFlights, isHistoryComplete: () => historyComplete};
})();
