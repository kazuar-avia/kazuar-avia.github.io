"""
Kazuar Avia — збирає FLIGHTS/archive.json з минулих тижнів (FLIGHTS/2026-Wxx.json).

Логіка нормалізації — точна копія normalizeFlight() з flights-loader.js,
тому кабінет пілота отримує ті самі дані, що й раніше, тільки одним файлом.

Запуск (з кореня репозиторію або будь-звідки):
         python scripts/build_flight_archive.py            -> архів до позаминулого тижня (минулий і поточний сайт качає окремо)
         python scripts/build_flight_archive.py --check 39 -> тільки перевірка: зібрати до W39 і порівняти з наявним archive.json
Автоматично — дія GitHub .github/workflows/build-flight-archive.yml (щопонеділка, і вручну кнопкою «Run workflow»).
"""
import json
import os
import math
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

# скрипт лежить у scripts/ репозиторію сайту → корінь репозиторію на рівень вище (можна перевизначити FLIGHTS_DIR)
SITE = Path(__file__).resolve().parent.parent
FLIGHTS = Path(os.environ.get("FLIGHTS_DIR") or SITE / "FLIGHTS")


# ---------- JS-семантика ----------
def truthy(v):
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v != 0 and not (isinstance(v, float) and math.isnan(v))
    if isinstance(v, str):
        return v != ""
    return True  # dict / list завжди truthy, як у JS


def js_or(*values):
    for v in values[:-1]:
        if truthy(v):
            return v
    return values[-1]


def to_number(v):
    """JS Number(v); NaN повертається як float('nan')."""
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        s = v.strip()
        if s == "":
            return 0
        try:
            return int(s) if re.fullmatch(r"[+-]?\d+", s) else float(s)
        except ValueError:
            return float("nan")
    return float("nan")


def finite(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def num_or0(v):
    n = to_number(v)
    return n if finite(n) and n != 0 else 0


def clean(n):
    """Числа як у JSON.stringify: 5.0 -> 5, NaN -> None."""
    if isinstance(n, float):
        if not math.isfinite(n):
            return None
        if n.is_integer():
            return int(n)
    return n


def js_str(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def get(obj, *keys):
    for k in keys:
        if not isinstance(obj, dict):
            return None
        obj = obj.get(k)
    return obj


# ---------- копія flights-loader.js ----------
def route_type(dep, arr):
    dep_ua = js_str(js_or(dep, "")).startswith("UK")
    arr_ua = js_str(js_or(arr, "")).startswith("UK")
    if dep_ua and arr_ua:
        return "UA-UA"
    if dep_ua != arr_ua:
        return "UA-INT"
    return "INT-INT"


def touchdown_weather(flight):
    violations = get(flight, "result", "violations")
    violations = violations if isinstance(violations, list) else []

    def has_weather(v):
        w = get(v, "entry", "payload", "weather")
        return truthy(w) and finite(to_number(get(w, "windDir"))) and finite(to_number(get(w, "windSpd")))

    landing = next((v for v in violations if has_weather(v) and (
        truthy(get(v, "entry", "payload", "touchDown"))
        or re.search(r"touchdown|landing", js_str(js_or(get(v, "title"), "")), re.I)
    )), None)
    src = landing if landing is not None else next((v for v in violations if has_weather(v)), None)
    weather = get(src, "entry", "payload", "weather")
    if not truthy(weather):
        return None
    wx = to_number(weather.get("windX"))
    return {
        "windDir": clean(to_number(weather.get("windDir"))),
        "windSpd": clean(to_number(weather.get("windSpd"))),
        "crosswind": clean(abs(wx)) if finite(wx) else None,
    }


def airport_location(airport):
    location = js_or(get(airport, "location"), {})
    lat = to_number(get(location, "lat"))
    lon = to_number(get(location, "lon"))
    if finite(lat) and finite(lon):
        return {"lat": clean(lat), "lon": clean(lon), "elev": clean(num_or0(get(location, "elev")))}
    return None


def normalize_airport(airport):
    loc = airport_location(airport)
    out = {
        "icao": js_str(js_or(get(airport, "icao"), "")),
        "name": js_str(js_or(get(airport, "name"), "")),
        "city": js_str(js_or(get(airport, "city"), "")),
    }
    if loc:
        out["location"] = loc
    return out


def normalize_flight(flight, pilot, week_key):
    week = int(week_key[-2:])
    id_week = week if week_key.startswith("2026-") else week_key
    totals = js_or(get(flight, "result", "totals"), {})
    duration = num_or0(flight.get("durationAct"))
    completed = duration > 0 and truthy(js_or(flight.get("arrTimeAct"), flight.get("close")))
    dep = js_or(flight.get("dep"), {})
    arr = js_or(flight.get("arr"), {})
    aircraft = flight.get("aircraft")
    rating = flight.get("rating")
    violations = get(flight, "result", "violations")
    fid = flight.get("_id")
    if not truthy(fid):
        fid = f"{id_week}-{js_str(pilot.get('pilot_id'))}-{js_str(flight.get('flightNumber'))}-{js_str(flight.get('depTime'))}"
    return {
        "id": js_str(fid),
        "sourceWeek": week,
        "sourceWeekKey": week_key,
        "status": "completed" if completed else "failed",
        "pilot": {
            "id": js_str(pilot.get("pilot_id")),
            "name": js_str(js_or(pilot.get("fullname"), "Pilot")),
            "avatar": js_or(pilot.get("avatar"), None),
        },
        "flightNumber": js_str(js_or(flight.get("flightNumber"), "")),
        "flightType": js_str(js_or(flight.get("type"), "")),
        "aircraft": {
            "id": js_or(get(aircraft, "_id"), None),
            "icao": js_str(js_or(get(aircraft, "icao"), "")),
            "name": js_str(js_or(get(aircraft, "name"), get(aircraft, "icao"), "Unknown aircraft")),
            "fleetName": js_str(js_or(get(aircraft, "name"), "")),
        },
        "departure": normalize_airport(dep),
        "arrival": normalize_airport(arr),
        "actualArrival": normalize_airport(flight["actArr"]) if truthy(flight.get("actArr")) else None,
        "routeType": route_type(get(dep, "icao"), get(arr, "icao")),
        "times": {
            "scheduledDeparture": js_or(flight.get("depTime"), None),
            "scheduledArrival": js_or(flight.get("arrTime"), None),
            "actualDeparture": js_or(flight.get("depTimeAct"), None),
            "takeoff": js_or(flight.get("takeoffTimeAct"), None),
            "actualArrival": js_or(flight.get("arrTimeAct"), None),
            "closed": js_or(flight.get("close"), None),
            "durationMinutes": clean(duration),
        },
        "rating": None if rating is None else clean(to_number(rating)),
        "finance": {
            "revenue": clean(num_or0(totals.get("revenue") if isinstance(totals, dict) else None)),
            "expenses": clean(num_or0(get(totals, "expenses"))),
            "penalties": clean(num_or0(get(totals, "penalties"))),
            "balance": clean(num_or0(get(totals, "balance"))),
            "details": {
                "tickets": clean(num_or0(get(flight, "result", "revenue", "tickets"))),
                "cargo": clean(num_or0(get(flight, "result", "revenue", "cargo"))),
                "fuel": clean(num_or0(get(flight, "result", "expenses", "fuel"))),
                "aircraft": clean(num_or0(get(flight, "result", "expenses", "aircraft"))),
                "handling": clean(num_or0(get(flight, "result", "expenses", "handling"))),
                "landing": clean(num_or0(get(flight, "result", "expenses", "landing"))),
            },
            "pilotPay": None,
            "payRuleVersion": None,
        },
        "operations": {
            "distance": clean(num_or0(get(totals, "distance"))),
            "fuel": clean(num_or0(get(totals, "fuel"))),
            "passengers": clean(num_or0(get(flight, "payload", "pax"))),
            "passengersByClass": js_or(get(flight, "result", "totals", "payload", "paxByClass"), None),
            "cargo": clean(num_or0(get(flight, "payload", "cargo"))),
            "cargoWeightKg": clean(num_or0(get(flight, "payload", "weights", "cargo"))),
            "ticketPrice": clean(num_or0(get(flight, "result", "totals", "prices", "ticketPrice"))),
            "cargoUnitPrice": clean(num_or0(get(flight, "result", "totals", "prices", "cargoUnitPrice"))),
            "simulator": js_str(js_or(flight.get("simulator"), "")),
            "network": js_str(js_or(get(flight, "network", "name"), "")),
            "emergency": truthy(flight.get("emergency")),
            "free": truthy(flight.get("free")),
            "scheduled": truthy(flight.get("schedule")),
            "charter": truthy(flight.get("charter")),
            "touchdownWeather": touchdown_weather(flight),
            "violations": violations if isinstance(violations, list) else [],
        },
    }


def week_key(day):
    year, week, _ = day.isocalendar()
    return f"{year}-W{week:02d}"


def monday(key):
    match = re.fullmatch(r"(\d{4})-W(\d{2})", key)
    if not match:
        raise ValueError(f"Invalid ISO week: {key}")
    return date.fromisocalendar(int(match[1]), int(match[2]), 1)


def week_files():
    files = {}
    for f in FLIGHTS.glob("*-W*.json"):
        if re.fullmatch(r"\d{4}-W\d{2}\.json", f.name):
            monday(f.stem)
            files[f.stem] = f
    return dict(sorted(files.items()))


def build(through, files=None):
    flights = {}
    for key, f in (week_files() if files is None else files).items():
        if key > through:
            continue
        data = json.loads(f.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError(f"Invalid weekly file: {f}")
        for pilot in data:
            for flight in pilot.get("flights") or []:
                nf = normalize_flight(flight, pilot, key)
                flights[nf["id"]] = nf
    return list(flights.values())


def rebuild(now=None):
    now = now or datetime.now(timezone.utc)
    live = week_key(now)
    lag = int(os.environ.get("ARCHIVE_LAG_WEEKS") or 2)
    if lag < 1:
        raise ValueError("ARCHIVE_LAG_WEEKS must be positive")
    through = week_key(monday(live) - timedelta(weeks=lag))
    files = week_files()
    selected = [key for key in files if key <= through]
    archive_path, manifest_path = FLIGHTS / "archive.json", FLIGHTS / "manifest.json"
    old = old_man = None
    if archive_path.exists() or manifest_path.exists():
        # Never replace a valid archive with a partial rebuild or a mismatched generation.
        old = json.loads(archive_path.read_text(encoding="utf-8"))
        old_man = json.loads(manifest_path.read_text(encoding="utf-8"))
        if old["generatedAt"] != old_man["generatedAt"] or len(old["flights"]) != old_man["archiveFlights"]:
            raise ValueError("Existing archive/manifest mismatch")
        old_through = old_man.get("archiveThrough") or f'{old_man["year"]}-W{old_man["archiveThroughWeek"]:02d}'
        if through < old_through:
            raise ValueError("Refusing to move archive cutoff backwards")
        historical = set(old_man.get("archivedWeeks") or [])
        historical.update(f.get("sourceWeekKey") or f'{old_man["year"]}-W{int(f["sourceWeek"]):02d}' for f in old["flights"])
        if historical - set(selected):
            raise ValueError(f"Missing historical weekly files: {sorted(historical - set(selected))}")
    flights = build(through, files)
    if old is not None and set(f["id"] for f in old["flights"]) - set(f["id"] for f in flights):
        raise ValueError("Refusing to remove archived flight IDs; verify weekly sources")
    if old_man and old_man.get("archiveThrough") == through and old_man.get("liveWeekKey") == live and old_man.get("archivedWeeks") == selected and old["flights"] == flights:
        print(f"Без змін: архів до {through} ({len(flights)} рейсів).")
        return
    generated = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")
    archive = {"schemaVersion": 2, "generatedAt": generated, "throughWeek": int(through[-2:]), "throughWeekKey": through, "flights": flights}
    manifest = {"schemaVersion": 2, "generatedAt": generated, "year": int(live[:4]), "archiveFile": "archive.json",
                "archiveThroughWeek": int(through[-2:]), "archiveThrough": through, "archivedWeeks": selected,
                "archiveFlights": len(flights), "liveWeek": int(live[-2:]), "liveWeekKey": live, "liveFile": live + ".json"}
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    for path, data in ((archive_path, archive), (manifest_path, manifest)):
        tmp = path.with_suffix(".json.tmp")
        tmp.write_text(dump(data), encoding="utf-8")
        tmp.replace(path)
    print(f"Готово: архів до {through}, польотів: {len(flights)}. Live-тиждень: {live}.")


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--check":
        through = sys.argv[2]
        if through.isdigit():
            through = f"{datetime.now(timezone.utc).isocalendar().year}-W{int(through):02d}"
        monday(through)
        built = {f["id"]: f for f in build(through)}
        old = json.loads((FLIGHTS / "archive.json").read_text(encoding="utf-8"))
        old_map = {f["id"]: f for f in old["flights"]}
        print(f"старий архів: {len(old_map)}, зібрано: {len(built)}, "
              f"нема в новому: {len(set(old_map) - set(built))}, нема в старому: {len(set(built) - set(old_map))}")
        return
    rebuild()


if __name__ == "__main__":
    main()
