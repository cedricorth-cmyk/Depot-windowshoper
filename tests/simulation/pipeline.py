"""Simuliert Yahoo mit erfundenen Kursen. Schreibt nur in ein temporäres Verzeichnis.

Aufruf: python3 pipeline.py <ausgabeordner>. Legt je Szenario die erzeugte prices.json ab,
die calendar.sim.ts anschließend mit der App-Logik öffnet.
"""
import contextlib
import io
import json
import random
import shutil
import sys
import types
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import fetch_prices  # noqa: E402

universe = json.loads(fetch_prices.UNIVERSE.read_text())
SYMBOLS = [a["ticker"] for a in universe["assets"]] + list(universe["fx"].values())
CRYPTO = {a["ticker"] for a in universe["assets"] if a["group"] == "crypto"}
OUT = Path(sys.argv[1])
START = date(2026, 12, 22)


class Clock(datetime):
    today_ = START

    @classmethod
    def now(cls, tz=None):
        return datetime(cls.today_.year, cls.today_.month, cls.today_.day, 23, 17, tzinfo=timezone.utc)


class Closes:
    def __init__(self, points):
        self.points = points

    def dropna(self):
        return self

    def __len__(self):
        return len(self.points)

    def items(self):
        return [(datetime(d.year, d.month, d.day), v) for d, v in self.points]


def history(symbol, end, days=730):
    """Erfundener, aber reproduzierbarer Kursverlauf."""
    rng = random.Random(symbol)
    value, points = 100.0, []
    day = date(2024, 1, 1)
    while day <= end:
        value *= 1 + rng.uniform(-0.02, 0.021)
        if symbol in CRYPTO or day.weekday() < 5:
            if (end - day).days <= days:
                points.append((day, value))
        day += timedelta(1)
    return points


def fake_yahoo(behaviour):
    """behaviour(symbol, punkte, versuch) -> punkte oder None (keine Antwort)."""
    calls = {}

    def download(batch, **_):
        frame = {}
        for symbol in batch:
            calls[symbol] = calls.get(symbol, 0) + 1
            points = behaviour(symbol, history(symbol, Clock.today_), calls[symbol])
            if points is not None:
                frame[symbol] = {"Close": Closes(points)}
        return frame

    return types.SimpleNamespace(download=download)


def run(behaviour, output, day=START):
    Clock.today_ = day
    sys.modules["yfinance"] = fake_yahoo(behaviour)
    fetch_prices.datetime = Clock
    fetch_prices.OUTPUT = output
    fetch_prices.ROOT = output.parent
    fetch_prices.time.sleep = lambda _: None
    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        code = fetch_prices.main([])
    return code, log.getvalue()


def load(path):
    return json.loads(path.read_text()) if path.exists() else None


def entries(data):
    return {**data["series"], **{universe["fx"][c]: e for c, e in data["fx"].items()}}


def check(name, ok, detail):
    print(f"RESULT|C|{name}|{'PASS' if ok else 'FAIL'}|{detail}")


def ok_all(_s, points, _n):
    return points


def only(symbol, change):
    return lambda s, p, n: change(p) if s == symbol else p


good = OUT / "normal.json"
code, _ = run(ok_all, good)
check("Normaler Abruf", code == 0 and len(entries(load(good))) == len(SYMBOLS), f"Exit {code}, {len(entries(load(good)))} Reihen")


def scenario(name, behaviour, verify, day=START + timedelta(1), base=good):
    path = OUT / f"{name}.json"
    if base:
        shutil.copy(base, path)
    before = load(path)
    code, log = run(behaviour, path, day)
    after = load(path)
    ok, detail = verify(code, before, after, log)
    check(name, ok, detail)


def unchanged(code, before, after, _log):
    return code == 1 and before == after, f"Exit {code}, Datei unverändert: {before == after}"


def kept(symbol):
    def verify(code, before, after, _log):
        same = entries(after)[symbol] == entries(before)[symbol]
        return code == 0 and same, f"Exit {code}, alter Stand von {symbol} behalten: {same}"
    return verify


scenario("Totalausfall", lambda *_: None, unchanged)
scenario("Teilausfall", only("SAP.DE", lambda _: None), kept("SAP.DE"))
scenario("Drosselung, dritter Versuch klappt", lambda s, p, n: p if n >= 3 else None,
         lambda c, b, a, _l: (c == 0 and entries(a)["SAP.DE"]["dates"][-1] > entries(b)["SAP.DE"]["dates"][-1],
                              f"Exit {c}, neuer Stand {entries(a)['SAP.DE']['dates'][-1]}"))
scenario("Müllwerte (NaN, 0, negativ)", only("AAPL", lambda p: p[:-3] + [(p[-3][0], float("nan")), (p[-2][0], 0), (p[-1][0], -5)]),
         lambda c, b, a, _l: (c == 0 and all(v > 0 for v in entries(a)["AAPL"]["close"]), f"Exit {c}, alle Werte positiv"))
scenario("Einheitenfehler Faktor 100 am letzten Tag", only("SIE.DE", lambda p: p[:-1] + [(p[-1][0], p[-1][1] * 100)]), kept("SIE.DE"))
scenario("Einheitenfehler Faktor 100 ab der Mitte", only("MSFT", lambda p: p[:-60] + [(d, v / 100) for d, v in p[-60:]]), kept("MSFT"))
scenario("Ganze Reihe um Faktor 100 verschoben", only("ASML.AS", lambda p: [(d, v * 100) for d, v in p]), kept("ASML.AS"))
scenario("Aktiensplit 10:1 wird akzeptiert", only("NVDA", lambda p: [(d, v / 10) for d, v in p]),
         lambda c, b, a, _l: (c == 0 and entries(a)["NVDA"]["dates"][-1] > entries(b)["NVDA"]["dates"][-1],
                              f"Exit {c}, bereinigte Reihe übernommen"))
scenario("Echter Tagessturz um 45 % wird akzeptiert", only("TSLA", lambda p: p[:-1] + [(p[-1][0], p[-1][1] * 0.55)]),
         lambda c, b, a, _l: (c == 0 and entries(a)["TSLA"]["dates"][-1] > entries(b)["TSLA"]["dates"][-1], f"Exit {c}, Kurs übernommen"))
scenario("Veraltete Daten", only("KO", lambda p: p[:-30]), kept("KO"))
scenario("Zu kurze Historie", only("V", lambda p: p[-100:]), kept("V"))
scenario("Neuer Ticker ohne Daten", only("SAP.DE", lambda _: None), unchanged, base=None)

# Währungswechsel: gespeicherter Stand in falscher Währung darf nicht weiterverwendet werden
wrong = load(good)
wrong["series"]["NESN.SW"]["currency"] = "EUR"
(OUT / "waehrung-alt.json").write_text(json.dumps(wrong))
scenario("Währungswechsel ohne neue Daten", only("NESN.SW", lambda _: None), unchanged, base=OUT / "waehrung-alt.json")

# Abgemeldeter Ticker: liefert ab heute für immer nichts, 150 Tage lang jede Nacht
gone = OUT / "abgemeldet.json"
shutil.copy(good, gone)
for offset in range(1, 151, 7):
    code, _ = run(only("META", lambda _: None), gone, START + timedelta(offset))
data = load(gone)
check("Abgemeldeter Ticker über 150 Tage", code == 0 and data["series"]["SAP.DE"]["dates"][-1] > data["series"]["META"]["dates"][-1],
      f"Exit {code}, übrige Kurse bis {data['series']['SAP.DE']['dates'][-1]}, META bis {data['series']['META']['dates'][-1]}")

# Ein Jahr mit zufälligen Ausfällen
year = OUT / "jahr.json"
shutil.copy(good, year)
rng = random.Random(7)
backwards, invalid, writes, nights = 0, 0, 0, 0
for offset in range(1, 366):
    day = START + timedelta(offset)
    if day.weekday() >= 5:
        continue
    nights += 1
    mood = rng.random()

    def chaos(_s, points, _n, mood=mood):
        if mood < 0.05:
            return None                      # Totalausfall
        roll = rng.random()
        if roll < 0.04:
            return None                      # einzelner Ausfall
        if roll < 0.05:
            return points[:-20]              # veraltet
        if roll < 0.06:
            return points[:-1] + [(points[-1][0], points[-1][1] * 100)]
        return points

    before = load(year)
    code, _ = run(chaos, year, day)
    after = load(year)
    writes += before != after
    for symbol, entry in entries(after).items():
        backwards += entry["dates"][-1] < entries(before)[symbol]["dates"][-1]
        values = entry["close"]
        invalid += any(v <= 0 for v in values) or any(not 1 / 3 < b / a < 3 for a, b in zip(values, values[1:]))
    if offset % 30 < 1 or offset in (3, 65, 364):
        shutil.copy(year, OUT / f"jahr-tag{offset}.json")
check("Ein Jahr mit zufälligen Ausfällen", backwards == 0 and invalid == 0,
      f"{nights} Nächte, {writes} Aktualisierungen, {backwards} Rückschritte, {invalid} unplausible Reihen")
