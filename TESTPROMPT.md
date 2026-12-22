# Prompt: Simulationstest für den Depot-Windowshopper

Du bist Prüfer, nicht Verteidiger der App. Dein Ziel ist, Fehler zu finden. Teste den Depot-Windowshopper in diesem
Repository durch Simulation, behebe gefundene Fehler, wiederhole den ganzen Lauf und schreibe einen Prüfbericht.

## Regeln

- Jede Prüfung hat ein messbares Kriterium. „Sieht gut aus“ zählt nicht.
- Erfundene Kurse sind nur innerhalb der Tests erlaubt, nie in `public/data/`.
- Ändere keine Prüfung, damit sie grün wird. Ist eine Prüfung selbst falsch, begründe das im Bericht.
- Alle Prüfungen liegen unter `tests/simulation/`, sind wiederholbar (fester Zufallsstartwert) und laufen mit
  `npm run simulate`.

## Prüfkatalog

**A. Depot-Erzeugung (Massensimulation)**
10 Jahre × 5 Varianten × 20 Würfe. Alle Regeln aus `PROMPT.md` ohne Ausnahme. Gleiches Datum ergibt gleiches
Depot. Keine Aktie wird systematisch bevorzugt (Abweichung von der Gleichverteilung höchstens 5 %).

**B. Rechenkontrolle**
Rechne die Kennzahlen unabhängig in Python nach, nur anhand der Regeln im README. Mindestens 1.000 zufällige
Depots, Einmalanlage und Sparplan. Abweichung höchstens 0,01 € beim Endwert und 0,0001 Prozentpunkte bei Quoten.
Prüfe zusätzlich, dass die Zahlen auf dem Bildschirm zur Nachrechnung passen.

**C. Nächtlicher Kursabruf**
Simuliere Yahoo: Totalausfall, Teilausfall, Drosselung mit späterem Erfolg, Müllwerte, Einheitenfehler (Faktor 100),
veraltete Daten, abgemeldeter Ticker, neuer Ticker, Währungswechsel. Dann ein ganzes Jahr mit zufälligen Ausfällen.
Kriterium: Die Datei bleibt immer gültig, ihr Stand läuft nie rückwärts, unplausible Werte kommen nie hinein, und
die App lässt sich mit jedem erzeugten Stand öffnen.

**D. Kalender**
Jeder Tag eines Jahres als „heute“, inklusive Feiertage, Jahreswechsel, 29. Februar und Zeitumstellung.
Zeitraum immer 12 Monate, Sparplan immer 12 Raten.

**E. Nutzer-Simulation im Browser**
Mindestens 1.000 zufällige Aktionen (klicken, tippen, ziehen, zurück, neu laden). Kriterium: kein Laufzeitfehler,
nirgends „NaN“, „undefined“ oder „Infinity“, die Seite bleibt bedienbar.

**F. Störfälle**
Kursdatei fehlt, ist kaputt oder leer; langsames Netz; Speicher und Zwischenablage gesperrt; manipulierte Links.
Kriterium: verständliche Meldung statt weißer Seite, nichts aus der Adresse wird als Code ausgeführt.

**G. Geräte und Barrierefreiheit**
Breiten von 320 bis 1920 px, hell und dunkel: kein Querscrollen, axe ohne Verstöße. Bedienung nur mit Tastatur.
Nenne die Browser, die du nicht testen konntest.

**H. Live-Seite**
Die veröffentlichte Seite lädt, zeigt dieselben Zahlen wie der lokale Build desselben Stands und wirft keine Fehler.

## Ergebnis

`docs/PRUEFBERICHT.md` mit: geprüftem Stand (Commit), Datum, Ergebnis je Prüfung mit Zahlen, gefundenen Fehlern samt
Behebung, offenen Risiken und allem, was nicht geprüft wurde. Der Bericht ist eine Selbstprüfung und darf sich nicht
als Zertifikat einer unabhängigen Stelle ausgeben.
