# Depot-Windowshopper

Jeden Tag fünf Beispiel-Depots und wie sie in den letzten 12 Monaten gelaufen wären.
**Keine Anlageberatung.** Rückblicke sagen nichts über die Zukunft.

## Lokal starten

Braucht Node 22.

```bash
npm ci
npm run dev        # Adresse steht im Terminal
npm test           # Unit-Tests der Berechnung und Depot-Erzeugung
npm run build      # Ergebnis liegt in dist/
```

## Simulationstest

```bash
npm i --no-save playwright && npx playwright install chromium   # einmalig
npm run simulate
LIVE_URL=https://cedricorth-cmyk.github.io/Depot-windowshoper/ npm run simulate   # auch gegen die Live-Seite
```

Der Prüfauftrag steht in `TESTPROMPT.md`, das letzte Ergebnis in `docs/PRUEFBERICHT.md`.

## Kurse aktualisieren

Die Kurse liegen in `public/data/prices.json`. Der Browser fragt nie bei Yahoo an.

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r scripts/requirements.txt
python scripts/fetch_prices.py
python -m unittest discover -s scripts   # Tests des Abrufs
```

Scheitert ein Ticker, bleibt sein letzter guter Stand erhalten. Es werden nie Kurse erfunden.
Abgelehnt werden auch unplausible Werte: ein Tagessprung um mehr als Faktor 3 oder eine um rund Faktor 100
verschobene Reihe (Einheitenfehler).

## Veröffentlichen auf GitHub Pages

1. Den Code auf den Branch `main` bringen. Erst dort läuft die geplante Action.
2. Im Repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Unter **Actions → Kurse holen und veröffentlichen → Run workflow** den ersten Lauf starten.

Danach läuft die Action werktags um 23:17 UTC und bei jedem Push auf `main`. Bei einem Push holt sie nur dann Kurse,
wenn einem Ticker noch welche fehlen. Pull Requests werden mit Tests und Build geprüft (`ci.yml`).

Gut zu wissen:

- GitHub Pages braucht bei **privaten** Repositories einen bezahlten Plan. Die veröffentlichte Seite ist öffentlich.
- Die Action schreibt neue Kurse als Commit auf `main`. Ein Branch-Schutz muss das erlauben. Vor eigenen Pushes also erst `git pull`.
- Yahoo drosselt Abrufe von GitHub-Servern gelegentlich. Dann ist der Lauf rot, die Seite bleibt mit dem alten Stand online.
- GitHub kann geplante Actions in lange unbenutzten Repositories abschalten; unter **Actions** lassen sie sich wieder aktivieren.

## Anlage-Universum ändern

`src/config/universe.json` bearbeiten:

| Feld | Bedeutung |
|---|---|
| `ticker` | Yahoo-Ticker |
| `group` | `world`, `etf`, `bond`, `money`, `gold`, `stock`, `crypto` |
| `currency` | Handelswährung. Neue Währung: auch unter `fx` eintragen |
| `style` | nur bei `etf`: `ruhig` (alle Varianten) oder `mutig` (Offensiv, Zocker) |

Danach `python scripts/fetch_prices.py --check` (Name und Währung prüfen) und `python scripts/fetch_prices.py`.
Ein neuer Ticker braucht gut 13 Monate Historie, sonst schreibt das Skript nichts. Ein Test verhindert, dass ein
Ticker ohne Kurse veröffentlicht wird.

Bei `bond`, `money` und `gold` wird der jeweils erste Eintrag verwendet. Eine Änderung am Universum ändert auch
die Vorschläge früherer Tage und damit alte geteilte Links.

Die Aufteilungen der Varianten stehen in `src/lib/variants.ts`.

## Wie gerechnet wird

- **Zeitraum:** endet am letzten Tag, für den alle Börsenwerte und Wechselkurse vorliegen, und beginnt 12 Monate davor.
  Reihen, die mehr als 14 Tage zurückliegen (z. B. delistet), werden ausgelassen und auf der Seite genannt.
  Dann kann sich auch ein Tagesvorschlag ändern.
  Fehlende Tage (Feiertage, Lücken bei der Quelle) bekommen den letzten bekannten Kurs.
- **Kurse:** um Dividenden und Splits bereinigt, in Euro zum Tageskurs.
- **Einmalanlage:** Kauf am ersten Tag, kein Rebalancing.
- **Sparplan:** 12 Raten im Monatsabstand ab dem ersten Tag, jede nach Zielgewichten aufgeteilt.
- **Max Drawdown, Schwankung, Monatsrenditen:** zeitgewichtet, Einzahlungen verfälschen sie nicht.
  Der erste und letzte Kalendermonat sind meist nur angebrochen.
- **Schwankung:** Standardabweichung der Tagesrenditen mal √252.
- **Vergleich:** 100 % iShares Core MSCI World (EUNL.DE).
- **Steuern und Ordergebühren** fehlen. Laufende ETF-Kosten stecken im Kurs.

## Entscheidungen beim Bau

- Schwellenländer und Europa gelten als ruhige Beimischung; Small Caps, Nasdaq 100 und Halbleiter nur in Offensiv und Zocker.
- Jedes Depot hat genau einen Welt-ETF.
- Krypto (10 %) ist entweder ein Coin oder je 5 % Bitcoin und Ethereum.
- Das Depot des Tages wechselt reihum durch die fünf Varianten.
- Der Donut fasst Anleihen und Geldmarkt zusammen, damit die Farben auch bei Farbfehlsichtigkeit unterscheidbar bleiben.

## Als App aufs Handy

Die Seite im Browser öffnen und „Zum Home-Bildschirm“ (iPhone: Teilen-Menü) bzw. „App installieren“ wählen.

## Aufbau

```
scripts/fetch_prices.py   Kursabruf
src/config/universe.json  Anlage-Universum
src/lib/                  Berechnung und Depot-Erzeugung (reine Funktionen, getestet)
src/components/, App.tsx  Oberfläche
.github/workflows/        nächtlicher Abruf und Deployment
```
