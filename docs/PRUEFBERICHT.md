# Prüfbericht Depot-Windowshopper

> **Selbstprüfung, kein Zertifikat.** Code, Tests und Bericht stammen vom selben Autor (einem KI-Assistenten).
> Keine unabhängige Stelle hat diese App geprüft oder zertifiziert.

| | |
|---|---|
| Geprüfter Stand | Commit `4a431fa` |
| Datum | 22.12.2026, 19:55 UTC |
| Ergebnis | **43 von 43 Prüfungen bestanden** |
| Prüfauftrag | `TESTPROMPT.md` |
| Wiederholen | `npm run simulate` |

**Die Live-Seite enthält die beiden unten genannten Korrekturen erst, wenn dieser Stand nach `main` gemergt ist.**

## Gefundene und behobene Fehler

| Schwere | Fehler | Behebung |
|---|---|---|
| Hoch | Ein Einheitenfehler der Quelle (Kurs mal 100) wurde ungeprüft veröffentlicht | Tagessprünge über Faktor 3 und um Faktor 100 verschobene Reihen werden abgelehnt; ein Aktiensplit geht weiter durch |
| Hoch | Eine von der Börse genommene Aktie fror den Zeitraum ein und ließ die App nach einigen Wochen abstürzen | Reihen mit mehr als 14 Tagen Rückstand werden ausgelassen und auf der Seite genannt |

## Ergebnisse

### Grundlagen

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Unit-Tests | bestanden | `npx vitest run src` |
| Tests des Kursabrufs | bestanden | `python3 -m unittest discover -s scripts` |
| Typprüfung und Build | bestanden | `npm run build` |
| Bekannte Sicherheitslücken (npm audit) | bestanden | `npm audit --audit-level=moderate` |

### A. Depot-Erzeugung

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Alle Depot-Regeln | bestanden | 365.300 Depots, 0 Verstöße |
| Gleiches Datum, gleiches Depot | bestanden | 0 Abweichungen |
| Keine Aktie bevorzugt | bestanden | größte Abweichung von der Gleichverteilung 2.9 % (Grenze 5 %) |
| Variante des Tages gleich verteilt | bestanden | Unterschied 1 Tage über 10 Jahre |

### B. Rechenkontrolle

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Zeitraum | bestanden | 2025-12-17 bis 2026-12-17, 0 Abweichungen in 2000 Fällen |
| Eurobeträge | bestanden | 2000 Depots, größte Abweichung 3.49e-10 € (Grenze 0,01 €) |
| Rendite, Drawdown, Schwankung, Monate | bestanden | größte Abweichung 2.78e-13 Prozentpunkte (Grenze 0,0001) |
| Zahlen auf dem Bildschirm | bestanden | 60 Ansichten mit 240 Kennzahlen, 0 Abweichungen |
| Keine Fehler beim Ablesen | bestanden | 60 Seitenaufrufe |

### C. Nächtlicher Kursabruf

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Normaler Abruf | bestanden | Exit 0, 39 Reihen |
| Totalausfall | bestanden | Exit 1, Datei unverändert: True |
| Teilausfall | bestanden | Exit 0, alter Stand von SAP.DE behalten: True |
| Drosselung, dritter Versuch klappt | bestanden | Exit 0, neuer Stand 2026-12-23 |
| Müllwerte (NaN, 0, negativ) | bestanden | Exit 0, alle Werte positiv |
| Einheitenfehler Faktor 100 am letzten Tag | bestanden | Exit 0, alter Stand von SIE.DE behalten: True |
| Einheitenfehler Faktor 100 ab der Mitte | bestanden | Exit 0, alter Stand von MSFT behalten: True |
| Ganze Reihe um Faktor 100 verschoben | bestanden | Exit 0, alter Stand von ASML.AS behalten: True |
| Aktiensplit 10:1 wird akzeptiert | bestanden | Exit 0, bereinigte Reihe übernommen |
| Echter Tagessturz um 45 % wird akzeptiert | bestanden | Exit 0, Kurs übernommen |
| Veraltete Daten | bestanden | Exit 0, alter Stand von KO behalten: True |
| Zu kurze Historie | bestanden | Exit 0, alter Stand von V behalten: True |
| Neuer Ticker ohne Daten | bestanden | Exit 1, Datei unverändert: True |
| Währungswechsel ohne neue Daten | bestanden | Exit 1, Datei unverändert: True |
| Abgemeldeter Ticker über 150 Tage | bestanden | Exit 0, übrige Kurse bis 2027-05-19, META bis 2026-12-22 |
| Ein Jahr mit zufälligen Ausfällen | bestanden | 261 Nächte, 241 Aktualisierungen, 0 Rückschritte, 0 unplausible Reihen |
| App öffnet jeden erzeugten Stand | bestanden | 27 Stände, 0 Fehler |

### D. Kalender

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Zeitraum immer 12 Monate, 12 Sparraten | bestanden | 399 Stichtage inkl. 29.02.2028, 0 Abweichungen |
| Tageswechsel in deutscher Zeit | bestanden | 9 Grenzfälle, 0 falsch |

### E. Nutzer-Simulation

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| 1500 zufällige Aktionen | bestanden | 1236 ausgeführt, 0 Laufzeitfehler, 0 Auffälligkeiten |
| 300-mal würfeln | bestanden | je Klick 71 ms am Anfang, 62 ms am Ende; Speicher 12 → 13 MB |

### F. Störfälle

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Kaputte oder fehlende Kurse zeigen eine Meldung | bestanden | 9 Fälle, 0 Fehler |
| Delistete Aktie: App läuft weiter und sagt es | bestanden | SAP ausgelassen und genannt |
| Langsames Netz | bestanden | Ladehinweis true, danach Inhalt true |
| Speicher und Zwischenablage gesperrt | bestanden | Dunkelmodus und Teilen ohne Fehler |
| Manipulierte Links | bestanden | 15 Links, 0 Fehler |

### G. Geräte und Barrierefreiheit

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Kein Querscrollen von 320 bis 1920 px | bestanden | 12 Ansichten, 0 mit Überlauf |
| axe ohne Verstöße | bestanden | 12 Ansichten mit offenen Tabellen und Mixer, 0 Verstöße |
| Bedienung nur mit Tastatur | bestanden | 20 Elemente per Tab erreicht, würfeln true, Sparplan per Pfeiltaste true, ohne sichtbaren Fokus: keine |

### H. Live-Seite

| Prüfung | Ergebnis | Messwert |
|---|---|---|
| Live-Seite zeigt dieselben Zahlen wie lokal | bestanden | Aus 10.000 € wären 10.840 € geworden. Kurse bis 17.12.2026, 0 Fehler |

## Änderungen an Prüfungen

Zwei Prüfungen waren selbst falsch und wurden korrigiert:

- Ein Unit-Test des Kursabrufs verwendete als „alten Stand“ den Wert 1,0 bei neuen Kursen um 104. Das ist selbst ein
  Faktor-100-Fehler, den die neue Kontrolle zu Recht meldete. Der Testwert ist jetzt 103.
- Die Tastaturprüfung meldete im Datumsfeld einen fehlenden Fokusrahmen. Dort steht der Fokus auf dem
  Kalendersymbol, um das Chromium selbst einen Rahmen zeichnet (per Bildschirmfoto bestätigt).

## Nicht geprüft

- **Richtigkeit der Kurse selbst.** Es gibt nur eine Quelle (Yahoo); ein Vergleich mit einer zweiten fand nicht statt.
- **Safari, Firefox, echte Handys, Screenreader.** Getestet wurde nur in Chromium, mit simulierten Bildschirmbreiten.
- **Der zeitgesteuerte Nachtlauf auf GitHub.** Ein von Hand gestarteter Lauf war erfolgreich, ein planmäßiger wurde
  noch nicht beobachtet. Der Abruf wurde hier mit erfundenen Kursen simuliert, nicht mit Yahoo.
- **Steuern, Gebühren, rechtliche Anforderungen** (z. B. Impressum, Datenschutz, Aufsichtsrecht zu Anlageinformationen).

## Offene Risiken

- Fällt der einzige Anleihen-, Geldmarkt- oder Gold-ETF weg oder ein ganzer Wechselkurs, zeigt die App statt der
  Depots eine Fehlermeldung. Das ist aus dem Code abgeleitet, nicht simuliert.
- Ein echter Kurssprung um mehr als Faktor 3 an einem Tag würde als Datenfehler abgelehnt.
- Die Nachrechnung in Python ist getrennt geschrieben, stammt aber vom selben Autor. Ein gemeinsames
  Missverständnis der Rechenregeln würde sie nicht finden.
- axe deckt nur einen Teil möglicher Barrieren ab.
