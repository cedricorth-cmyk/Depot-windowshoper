#!/usr/bin/env python3
"""Holt Tagesschlusskurse von Yahoo Finance und schreibt public/data/prices.json.

Grundsatz: nie etwas erfinden. Scheitert ein Ticker, bleibt sein letzter guter
Stand stehen. Hat ein Ticker gar keine Daten, wird nichts geschrieben.

  python3 scripts/fetch_prices.py          Kurse holen
  python3 scripts/fetch_prices.py --only-if-missing
                                           nur holen, wenn einem Ticker Kurse fehlen
  python3 scripts/fetch_prices.py --check  Name und Währung aller Ticker prüfen
"""

import json
import math
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UNIVERSE = ROOT / "src" / "config" / "universe.json"
OUTPUT = ROOT / "public" / "data" / "prices.json"

KEEP_DAYS = 430        # gut 14 Monate
MIN_HISTORY_DAYS = 390  # 12 Monate plus Puffer
MAX_AGE_DAYS = 10
MAX_DAILY_FACTOR = 3    # mehr als Verdreifachung oder Drittelung an einem Tag ist ein Datenfehler
RETRY_WAITS = (30, 90, 180)
BATCH_SIZE = 12


def is_complete_bar(day, now, crypto):
    """Ein Kurs von heute zählt erst, wenn alle Börsen geschlossen haben."""
    if day < now.date():
        return True
    if day > now.date() or crypto:
        return False
    return now.hour >= 22


def clean(points, now, crypto=False):
    """points: [(date, float)] -> gefiltert, sortiert, nur die letzten KEEP_DAYS."""
    first = now.date() - timedelta(days=KEEP_DAYS)
    result = {}
    for day, value in points:
        if value is None or not math.isfinite(value) or value <= 0:
            continue
        if day < first or not is_complete_bar(day, now, crypto):
            continue
        result[day] = float(f"{value:.7g}")
    return sorted(result.items())


def problem(points, now):
    """Gibt einen Grund zurück, warum die Reihe unbrauchbar ist, sonst None."""
    if not points:
        return "keine Daten"
    today = now.date()
    if (today - points[0][0]).days < MIN_HISTORY_DAYS:
        return f"Historie erst ab {points[0][0]}"
    if (today - points[-1][0]).days > MAX_AGE_DAYS:
        return f"letzter Kurs vom {points[-1][0]}"
    for (a, before), (b, after) in zip(points, points[1:]):
        if (b - a).days > 15:
            return f"Lücke zwischen {a} und {b}"
        if not 1 / MAX_DAILY_FACTOR < after / before < MAX_DAILY_FACTOR:
            return f"unplausibler Kurssprung am {b}"
    return None


def unit_error(points, old):
    """Ganze Reihe um rund Faktor 100 verschoben (z. B. Pence statt Pfund)?

    Bewusst eng gefasst: Aktiensplits verschieben die bereinigte Historie ebenfalls.
    """
    stored = dict(zip(old["dates"], old["close"]))
    for day, value in reversed(points):
        previous = stored.get(day.isoformat())
        if previous:
            factor = max(value / previous, previous / value)
            return 80 < factor < 125
    return False


def to_entry(points, currency):
    return {
        "currency": currency,
        "dates": [d.isoformat() for d, _ in points],
        "close": [v for _, v in points],
    }


def merge(wanted, fetched, previous, now):
    """wanted: {symbol: (currency, crypto)}.

    Liefert (einträge, behaltene, fehlende). 'behalten' = alter Stand, weil der
    neue fehlt, unbrauchbar oder älter ist.
    """
    entries, kept, missing = {}, {}, {}
    for symbol, (currency, crypto) in wanted.items():
        points = clean(fetched.get(symbol, []), now, crypto)
        reason = problem(points, now)
        old = previous.get(symbol)
        if old and old.get("currency") != currency:
            old = None
        if reason is None and old and old["dates"] and points[-1][0].isoformat() < old["dates"][-1]:
            reason = "neuer Abruf ist älter als der gespeicherte Stand"
        if reason is None and old and unit_error(points, old):
            reason = "Kurse um rund Faktor 100 verschoben"
        if reason is None:
            entries[symbol] = to_entry(points, currency)
        elif old:
            entries[symbol] = old
            kept[symbol] = reason
        else:
            missing[symbol] = reason
    return entries, kept, missing


def uncovered(wanted, previous):
    """Symbole aus dem Universum, für die noch keine passenden Kurse gespeichert sind."""
    return [s for s, (currency, _) in wanted.items()
            if previous.get(s, {}).get("currency") != currency]


def download(symbols):
    import yfinance as yf

    result = {}
    pending = list(symbols)
    for attempt, wait in enumerate((0,) + RETRY_WAITS):
        if not pending:
            break
        if wait:
            print(f"Warte {wait}s, Versuch {attempt + 1} für {len(pending)} Ticker", flush=True)
            time.sleep(wait)
        for start in range(0, len(pending), BATCH_SIZE):
            batch = pending[start:start + BATCH_SIZE]
            try:
                frame = yf.download(batch, period="2y", interval="1d", auto_adjust=True,
                                    group_by="ticker", progress=False, threads=False)
            except Exception as error:  # Netz- oder Drosselungsfehler
                print(f"Abruf fehlgeschlagen: {error}", flush=True)
                continue
            for symbol in batch:
                try:
                    closes = frame[symbol]["Close"].dropna()
                except KeyError:
                    continue
                if len(closes):
                    result[symbol] = [(i.date(), float(v)) for i, v in closes.items()]
            time.sleep(2)
        pending = [s for s in symbols if s not in result]
    return result


def check(universe):
    import yfinance as yf

    expected = {a["ticker"]: a["currency"] for a in universe["assets"]}
    expected.update({symbol: code for code, symbol in universe["fx"].items()})
    bad = 0
    for symbol, currency in expected.items():
        ticker = yf.Ticker(symbol)
        ticker.history(period="5d")
        meta = ticker.history_metadata or {}
        ok = meta.get("currency") == currency
        bad += not ok
        print(f"{'ok ' if ok else 'ABWEICHUNG'} {symbol:10} {meta.get('currency')} (erwartet {currency}) {meta.get('longName')}")
        time.sleep(1)
    return 1 if bad else 0


def main(argv):
    universe = json.loads(UNIVERSE.read_text(encoding="utf-8"))
    if "--check" in argv:
        return check(universe)

    wanted = {a["ticker"]: (a["currency"], a["group"] == "crypto") for a in universe["assets"]}
    fx_symbols = {symbol: code for code, symbol in universe["fx"].items()}
    wanted.update({symbol: (code, False) for symbol, code in fx_symbols.items()})

    previous = {}
    if OUTPUT.exists():
        old = json.loads(OUTPUT.read_text(encoding="utf-8"))
        previous = dict(old.get("series", {}))
        previous.update({universe["fx"][c]: e for c, e in old.get("fx", {}).items() if c in universe["fx"]})

    if "--only-if-missing" in argv and not uncovered(wanted, previous):
        print("Alle Ticker haben Kurse, nichts zu holen.")
        return 0

    now = datetime.now(timezone.utc)
    entries, kept, missing = merge(wanted, download(list(wanted)), previous, now)

    for symbol, reason in kept.items():
        print(f"::warning::{symbol}: alter Stand behalten ({reason})")
    for symbol, reason in missing.items():
        print(f"::error::{symbol}: keine brauchbaren Daten ({reason})")
    if missing:
        print("Nichts geschrieben.")
        return 1
    if len(kept) == len(wanted):
        print("::error::Kein einziger Ticker aktualisiert, nichts geschrieben.")
        return 1

    data = {
        "generatedAt": now.isoformat(timespec="seconds"),
        "series": {s: e for s, e in entries.items() if s not in fx_symbols},
        "fx": {fx_symbols[s]: e for s, e in entries.items() if s in fx_symbols},
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    temp.replace(OUTPUT)
    print(f"{len(entries) - len(kept)} aktualisiert, {len(kept)} behalten -> {OUTPUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
