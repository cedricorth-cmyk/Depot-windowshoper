"""Unabhängige Nachrechnung nach den Regeln im README, ohne Blick in den TypeScript-Code."""
import calendar
import json
import math
import statistics
import sys
from bisect import bisect_right
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
universe = json.loads((ROOT / "src/config/universe.json").read_text())
data = json.loads((ROOT / "public/data/prices.json").read_text())
crypto = {a["ticker"] for a in universe["assets"] if a["group"] == "crypto"}
currency = {a["ticker"]: a["currency"] for a in universe["assets"]}


def add_months(iso, months):
    d = date.fromisoformat(iso)
    month = d.month - 1 + months
    year, month = d.year + month // 12, month % 12 + 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1])).isoformat()


exchange = [s for t, s in data["series"].items() if t not in crypto]
last = [s["dates"][-1] for s in exchange + list(data["fx"].values())]
# Reihen, die mehr als 14 Tage zurückliegen, gelten als tot und zählen nicht
END = min(d for d in last if (date.fromisoformat(max(last)) - date.fromisoformat(d)).days <= 14)
days = sorted({d for s in exchange for d in s["dates"] if d <= END})
target = add_months(END, -12)
first = max([i for i, d in enumerate(days) if d <= target] or [0])
GRID = days[first:]


def on_grid(series):
    out = []
    for day in GRID:
        i = bisect_right(series["dates"], day)
        out.append(series["close"][i - 1])
    return out


FX = {code: on_grid(s) for code, s in data["fx"].items()}


def euro_prices(ticker):
    prices = on_grid(data["series"][ticker])
    if currency[ticker] == "EUR":
        return prices
    return [p / r for p, r in zip(prices, FX[currency[ticker]])]


CACHE = {}


def evaluate(positions, settings):
    n = len(GRID)
    prices = [CACHE.setdefault(p["ticker"], euro_prices(p["ticker"])) for p in positions]
    pay = [0.0] * n
    if settings["mode"] == "lump":
        pay[0] = settings["capital"]
    else:
        for month in range(12):
            wanted = add_months(GRID[0], month)
            pay[next(i for i, d in enumerate(GRID) if d >= wanted)] += settings["rate"]
    units = [0.0] * len(positions)
    index, previous, value = [], 0.0, 0.0
    for day in range(n):
        value = sum(u * prices[k][day] for k, u in enumerate(units))
        index.append(1.0 if day == 0 else index[-1] * value / previous)
        for k, p in enumerate(positions):
            units[k] += pay[day] * p["weight"] / 100 / prices[k][day]
        previous = value + pay[day]
    invested = sum(pay)
    peak, drawdown = index[0], 0.0
    for x in index:
        peak = max(peak, x)
        drawdown = min(drawdown, x / peak - 1)
    daily = [b / a - 1 for a, b in zip(index, index[1:])]
    months, base = [], index[0]
    for i in range(1, n):
        if i == n - 1 or GRID[i + 1][:7] != GRID[i][:7]:
            months.append(index[i] / base - 1)
            base = index[i]
    return {
        "start": GRID[0], "end": GRID[-1], "invested": invested, "endValue": previous,
        "totalReturn": previous / invested - 1, "maxDrawdown": drawdown,
        "volatility": statistics.stdev(daily) * math.sqrt(252),
        "best": max(months), "worst": min(months), "contributions": previous - invested,
    }


def compare_screen(cases):
    """Vergleicht die am Bildschirm abgelesenen, gerundeten Zahlen mit der Nachrechnung."""
    bad = []
    for case in cases:
        mine, shown = evaluate(case["positions"], case["settings"]), case["shown"]
        if abs(mine["endValue"] - shown["endValue"]) > 0.51:
            bad.append(f"Endwert {shown['endValue']} statt {mine['endValue']:.2f}")
        for key in ("totalReturn", "maxDrawdown", "volatility"):
            if abs(mine[key] * 100 - shown[key]) > 0.051:
                bad.append(f"{key} {shown[key]} statt {mine[key] * 100:.3f}")
    print(f"RESULT|B|Zahlen auf dem Bildschirm|{'FAIL' if bad else 'PASS'}|{len(cases)} Ansichten mit {4 * len(cases)} Kennzahlen, {len(bad)} Abweichungen {'; '.join(bad[:3])}")


def main(path):
    cases = json.loads(Path(path).read_text())
    worst = {"euro": 0.0, "ratio": 0.0}
    wrong_dates = 0
    for case in cases:
        mine, got = evaluate(case["positions"], case["settings"]), case["got"]
        wrong_dates += (mine["start"], mine["end"]) != (got["start"], got["end"])
        for key in ("invested", "endValue", "contributions"):
            worst["euro"] = max(worst["euro"], abs(mine[key] - got[key]))
        for key in ("totalReturn", "maxDrawdown", "volatility", "best", "worst"):
            worst["ratio"] = max(worst["ratio"], abs(mine[key] - got[key]))
    ok = lambda flag: "PASS" if flag else "FAIL"
    print(f"RESULT|B|Zeitraum|{ok(not wrong_dates)}|{GRID[0]} bis {END}, {wrong_dates} Abweichungen in {len(cases)} Fällen")
    print(f"RESULT|B|Eurobeträge|{ok(worst['euro'] <= 0.01)}|{len(cases)} Depots, größte Abweichung {worst['euro']:.2e} € (Grenze 0,01 €)")
    print(f"RESULT|B|Rendite, Drawdown, Schwankung, Monate|{ok(worst['ratio'] <= 1e-6)}|größte Abweichung {worst['ratio'] * 100:.2e} Prozentpunkte (Grenze 0,0001)")


if __name__ == "__main__":
    if "--ui" in sys.argv:
        compare_screen(json.loads(Path(sys.argv[1]).read_text()))
    else:
        main(sys.argv[1])
