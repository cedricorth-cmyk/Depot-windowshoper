# Bau-Prompt: Depot-Windowshopper

Baue in diesem Repository die Web-App „Depot-Windowshopper“ komplett fertig: lauffähig, getestet, mit Deployment. Triff offene Entscheidungen selbst und dokumentiere sie im README, statt nachzufragen.

## Worum es geht

Ich bekomme jeden Tag realistische Beispiel-Depots vorgeschlagen und sehe, wie sie in den letzten 12 Monaten gelaufen wären. Es ist „Schaufensterbummeln“ für Depots: „Ach, das wäre spannend gewesen, hätte man das so gemacht.“ Keine Anlageberatung, kein Handel, keine Anmeldung.

Die Oberfläche ist auf Deutsch, Zahlen und Daten im deutschen Format, mobil zuerst.

## Die Depot-Varianten

Jeden Tag gibt es zu jeder Variante einen konkreten Vorschlag:

| Variante | Zusammensetzung |
|---|---|
| Vorsichtig | 40 % Aktien-ETF, 35 % Staatsanleihen-ETF, 15 % Geldmarkt-ETF, 10 % Gold |
| Ausgewogen | 60 % Aktien-ETF, 20 % Staatsanleihen-ETF, 10 % Gold, 10 % Einzelaktien (2 Stück) |
| Klassiker 80/20 | 80 % ETF, 20 % Einzelaktien (4 Stück) |
| Offensiv | 60 % ETF (auch Nasdaq 100, Small Caps, Halbleiter), 40 % Einzelaktien (8 Stück) |
| Zocker | 40 % ETF, 50 % Einzelaktien (10 Stück), 10 % Krypto |

Regeln, damit die Depots realistisch bleiben:

- Jede Einzelaktie bekommt genau 5 %.
- Mindestens die Hälfte des Aktien-ETF-Anteils steckt in einem breiten Welt-ETF (MSCI World oder FTSE All-World).
- Nicht MSCI World und FTSE All-World im selben Depot.
- Keine Hebel- oder Short-Produkte.
- Die Auswahl ist zufällig aus dem festen Universum unten und schaut **nie** auf die vergangene Performance.
- Der Zufall hängt nur am Datum (Zeitzone Europe/Berlin) und an der Variante: Am selben Tag sehen alle dasselbe, morgen etwas Neues.

## Anlage-Universum

Als Konfigurationsdatei anlegen, damit ich sie leicht ändern kann. Ticker im Yahoo-Format:

- **Welt-ETF:** EUNL.DE (MSCI World), VWCE.DE (FTSE All-World)
- **Weitere Aktien-ETF:** IS3N.DE (Schwellenländer), EXSA.DE (Europa 600), IUSN.DE (World Small Cap), SXRV.DE (Nasdaq 100), VVSM.DE (Halbleiter)
- **Anleihen / Geldmarkt / Gold:** EUNH.DE, XEON.DE, 4GLD.DE
- **Aktien:** SAP.DE, SIE.DE, ALV.DE, DTE.DE, MUV2.DE, RHM.DE, ASML.AS, MC.PA, NESN.SW, NOVO-B.CO, AAPL, MSFT, NVDA, GOOGL, AMZN, META, TSLA, LLY, JNJ, KO, PG, JPM, V, BRK-B
- **Krypto:** BTC-EUR, ETH-EUR

Prüfe beim Bauen jeden Ticker gegen die Datenquelle (Name, Währung, Historie). Nenne mir jeden, der nicht passt, und was du stattdessen genommen hast.

## Kursdaten

- Echte Tagesschlusskurse, um Dividenden und Splits bereinigt, mindestens die letzten 13 Monate.
- Ein Python-Skript mit `yfinance` holt die Daten und schreibt sie als JSON ins Projekt. Die Web-App liest nur dieses JSON, der Browser fragt nie direkt bei Yahoo an.
- Eine GitHub Action führt das Skript werktags nachts aus (nach US-Börsenschluss), auch manuell startbar, und veröffentlicht die Seite neu.
- Yahoo drosselt Abrufe, gerade von GitHub-Servern: gebündelt abrufen, mit Wartezeit wiederholen und bei Fehlern den letzten guten Datenstand behalten.
- Alles in Euro umrechnen, mit den Tageskursen der Wechselkurse (USD, CHF, DKK). Feiertage mit dem letzten bekannten Kurs auffüllen.
- **Erfinde niemals Kurse.** Kannst du beim Bauen keine echten Daten abrufen, sag es mir deutlich. Testdaten gehören nur in die Tests und nie in die veröffentlichte Seite.
- Die Seite zeigt sichtbar den Stand der Daten und warnt, wenn er älter als 4 Tage ist.

## Berechnung

- Startkapital 10.000 € (änderbar), Kauf vor genau 12 Monaten, danach nichts anfassen (kein Rebalancing).
- Umschaltbar: Einmalanlage oder Sparplan (500 € pro Monat, änderbar).
- Kennzahlen: Endwert, Gewinn/Verlust in € und %, größter zwischenzeitlicher Verlust (Max Drawdown), Schwankung (Volatilität, annualisiert), bester und schlechtester Monat.
- Beim Sparplan die Rendite auf das eingezahlte Geld beziehen.
- Vergleichsmaßstab: 100 % EUNL.DE.
- Steuern und Ordergebühren bleiben außen vor; das steht auch auf der Seite.

## Oberfläche

1. **Depot des Tages:** eine Variante groß hervorgehoben (wechselt täglich), mit dem Ergebnis in einem Satz („Aus 10.000 € wären X € geworden“), Verlaufskurve gegen den Vergleichsmaßstab und Aufteilung als Donut.
2. **Alle Varianten im Vergleich:** fünf Karten mit Rendite und Max Drawdown, dazu ein gemeinsames Liniendiagramm.
3. **Detailansicht:** jede Position mit Name, Ticker, Gewicht, eigener Rendite und Beitrag zum Gesamtergebnis in €. Top- und Flop-Position markieren.
4. **Nochmal würfeln:** ein neues Zufallsdepot derselben Variante.
5. **Selbst mischen:** Gewichte und Positionen ändern, Ergebnis sofort sehen. Die Summe muss 100 % ergeben.
6. **Datum wählen:** nachsehen, was an einem früheren Tag vorgeschlagen wurde (Performance immer mit aktuellem Datenstand).
7. Depot per Link teilbar (Zustand in der URL).

Gestaltung: ruhig und klar, heller und dunkler Modus, Gewinne und Verluste nicht nur über Farbe unterscheidbar.

Dauerhaft sichtbarer Hinweis: „Keine Anlageberatung. Rückblicke sagen nichts über die Zukunft. Die Auswahlliste wurde aus heutiger Sicht zusammengestellt und enthält eher die Gewinner von gestern.“

## Technik

- Vite, React, TypeScript; Diagramme mit Recharts. Kein eigener Server, keine Datenbank, keine API-Keys.
- Deployment auf GitHub Pages per GitHub Action.
- Berechnung und Depot-Erzeugung als reine Funktionen, getrennt von der Oberfläche.

## Fertig ist es, wenn

- Unit-Tests belegen: Gewichte ergeben immer 100 %, alle Regeln oben werden über viele Zufallsdaten hinweg eingehalten, gleiches Datum ergibt gleiches Depot, Rendite, Drawdown, Währungsumrechnung und Sparplan stimmen an nachgerechneten Beispielen.
- Build und Tests fehlerfrei laufen.
- Du die App im Browser geprüft hast (Handy- und Desktop-Breite) und mir Screenshots zeigst.
- Das README erklärt, wie ich die App lokal starte, die Daten aktualisiere, GitHub Pages einschalte und das Universum ändere, und dass die geplante Action erst läuft, wenn der Code auf `main` liegt.

Sag mir am Ende ehrlich, was funktioniert, was du nicht prüfen konntest und was ich selbst noch tun muss.
