# Shutter Plan (Rollladen-Zeitplan)

Home-Assistant-Integration mit Karte: Rollläden nach Sonne und Zeitfenster, Regeln je Fenster, ohne Helfer und ohne YAML.

## Funktionen
- Zeitfenster morgens und abends je Wochentag
- Je Fenster morgens und abends: automatisch, zu einer frei wählbaren Uhrzeit, teilweise oder nur manuell
- Fenstertypen (ein- und zweiflügelig, klein, Tür, Terrassentür), siehe `icons/`
- Automatik nur, wenn alle gewählten Personen abwesend sind
- Je Fenster Knöpfe und Positionsregler, nach Stockwerken, 2 bis 4 je Zeile, einzelne hervorhebbar
- Alle Einstellungen im Karteneditor; nicht erkannte Fenster manuell hinzufügbar
- Karte `custom:shutter-plan-card`; die Automatik ist nach der Einrichtung ausgeschaltet

## Installation
HACS, benutzerdefiniertes Repository (Typ Integration), danach unter Geräte & Dienste "Shutter Plan" hinzufügen.

## Hinweis
Frühe Version. Dieses Projekt wurde mit Claude (KI) erstellt. Rollläden ohne Hinderniserkennung nicht unbeaufsichtigt automatisch schließen; Nutzung auf eigenes Risiko.
