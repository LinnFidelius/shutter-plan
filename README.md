<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/banner-dark.svg">
    <img src="assets/logo/banner.svg" alt="Shutter Plan" width="520">
  </picture>
</p>

# Shutter Plan (Rollladen-Zeitplan)

Home-Assistant-Integration mit Karte: Rollläden nach Sonne und Zeitfenster, Regeln je Fenster, ohne Helfer und ohne YAML.

## Funktionen
- Zeitfenster morgens und abends je Wochentag
- Je Fenster morgens und abends: automatisch, zu einer frei wählbaren Uhrzeit, teilweise oder nur manuell
- Fenstertypen (ein- und zweiflügelig, klein, Tür, Terrassentür), siehe `icons/`
- Anwesenheitsregel getrennt für morgens und abends: alle weg, jemand weg, jemand da, alle da oder immer
- Je Fenster Knöpfe und Slider, nach Stockwerken, 1 bis 6 je Zeile; bei 1 oder 2 je Zeile flache einzeilige Zeilen wie die Etagentasten, ab 3 Kacheln
- Slider überall greifbar (senkrechte Slider: Griff kurz halten), Blase mit dem Prozentwert beim Schieben; Finger deutlich vom Slider wegziehen (quer oder weit über ein Ende hinaus) bricht ab
- Etagenschalter in der Etage oder oben gesammelt (sichtbar bei offener, geschlossener Karte oder immer)
- Wahlweise Klick auf die Kopfkachel oder auf Etagenzeilen klappt auf und zu (Etagen merkt sich jedes Gerät)
- Kopfzeile antippen (wählbar): klappt alles darunter (Standard) oder nur den Favoritenbereich, der nächste Tipp holt die vorige Ansicht zurück; Einzelne Fenster klappt immer nur die Etagen
- Flache Zeilen (1 oder 2 Fenster je Zeile) zeigen immer den Stand: Prozentzahl, bei schmalen Zeilen mit Slider zusätzlich ein Streifen wie der Slider ohne Knopf
- Favoriten sind immer farbig hervorgehoben: Schalter im Editor oder (einschaltbarer) Stern am Fenster, beides dasselbe und für alle Geräte; ganz oben (eigene Zahl Felder je Zeile) oder oben in der Etage; je Favorit wählbar, ob er im Favoritenbereich steht (sonst nur in seiner Etage hervorgehoben)
- Stärke der Hervorhebung einstellbar: Slider, Scrollrad und freie Zahleneingabe
- Popup eines Fensters (einschaltbar): Automation nur für dieses Fenster direkt in der Karte einstellen (morgens, abends, Uhrzeit per Scrollrad, Teilweise per Slider, Scrollrad oder Zahl, Verhalten bei Alle- und Etagentasten); bedienbar wie der Automatik-Schalter (nur Administratoren oder alle Benutzer)
- Etagen wahlweise fortlaufend in der Reihe, jede Etage mit eigenem Rahmen und Namen; geht eine Etage über mehrere Zeilen, bilden die Teile einen durchgehenden Rahmen (abschaltbar), die letzte Zeile je Etage wahlweise rechtsbündig, die unvollständige Zeile wahlweise oben rechts (zwei Etagen greifen dann wie zwei L ineinander) (Rahmenfarbe wechselnd oder einheitlich; je Etage wählbar, ob sie fortlaufend oder in einer neuen Zeile beginnt); erweiterte Optionen je Etage: Reihenfolge, Fenster je Zeile, Rahmenfarbe
- Alle- und Etagentasten: je Fenster Normal, Nicht hoch, Nicht runter, Nie oder Teilweise (fährt wie die Automation nur bis zu den Teilweise-Werten); Morgens und Abends gelten nur für die Automation; Etagen-Slider lassen Fenster mit Sonderverhalten immer aus
- Pulsieren beim Fahren folgt der Meldung aus Home Assistant (öffnet, schließt)
- Automatik-Schalter wahlweise nur für Administratoren oder für alle Benutzer
- Optionaler Tastenschutz (halten, zweimal tippen, wahlweise eines davon oder beides nacheinander); der Automatik-Schalter hat eine eigene Schutz-Auswahl (Wie oben, Aus oder eine der Stufen); frei wählbare Hervorhebungsfarbe
- Beliebige cover-Entitäten per Suche hinzufügen
- Alle Einstellungen im Karteneditor; nicht erkannte Fenster manuell hinzufügbar
- Karte `custom:shutter-plan-card`; die Automatik ist nach der Einrichtung ausgeschaltet

## Installation
HACS, benutzerdefiniertes Repository (Typ Integration), danach unter Geräte & Dienste "Shutter Plan" hinzufügen.

## Weitere Karten dieser Reihe

- [Energiefluss Card](https://github.com/LinnFidelius/energiefluss-card): Energiefluss im SMA-Stil
- [Server Card](https://github.com/LinnFidelius/server-card): Hypervisor und NAS auf einen Blick
- [Room Climate Card](https://github.com/LinnFidelius/room-climate-card): Raumklima nach Stockwerken
- [Smart-Home-Icons](https://github.com/LinnFidelius/smart-home-icons): Symbole im einheitlichen Stil

## Hinweis
Frühe Version. Dieses Projekt wurde mit Claude (KI) erstellt. Rollläden ohne Hinderniserkennung nicht unbeaufsichtigt automatisch schließen; Nutzung auf eigenes Risiko.
