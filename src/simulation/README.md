# LERN-Simulation

Eine Simulation im Browser: vom Keim aus zwei Nachbarn in Landshut bis zu einem L4 über Stadt und Landkreis. Nur HTML, CSS und JavaScript, ohne Build und ohne Server.

Die Personen sind erfunden. Die Einwohnerzahlen in den Gebietsdaten sind gerundete Orientierungswerte, keine Melderegisterauszüge.

## Im Browser öffnen

Nach dem Merge auf `main`:

[https://raw.githack.com/RobertBoettcherSF/lern-buch/main/src/simulation/index.html](https://raw.githack.com/RobertBoettcherSF/lern-buch/main/src/simulation/index.html)

Vor dem Merge, auf diesem Branch:

[https://raw.githack.com/RobertBoettcherSF/lern-buch/cursor/lern-simulation-88f1/src/simulation/index.html](https://raw.githack.com/RobertBoettcherSF/lern-buch/cursor/lern-simulation-88f1/src/simulation/index.html)

Beim ersten Aufruf holt raw.githack die Dateien von GitHub. Das kann einen Moment dauern. Die Seite als `file://` zu öffnen funktioniert nicht, weil der Browser die JSON-Daten dann blockiert.

Eine Saat in der Adresse: `index.html?saat=11`

## So läuft ein Versuch

1. Saat stehen lassen oder „Neue Saat würfeln“. Dieselbe Saat ergibt denselben Lauf.
2. „Neu starten“, dann „Eine Woche“ oder „Lauf“.
3. Die Zeitachse unter den Diagrammen zeigt Tag und Woche. Du kannst in einem fertigen oder pausierten Lauf zurückblättern.
4. F9 oder „Bericht (F9)“ lädt eine JSON-Datei herunter.

Die Oberfläche ist auf Deutsch, in der Du-Form.

## Bericht teilen

Die Datei heißt `lern-bericht-saat-<Saat>-woche-<Woche>.json`.

Darin stehen Saat, alle Parameter, die Zeitreihe, die Ereignisse, die Gremien, der Ausgang (Woche und Tag von L1, L2, L3, L4 oder der Grund für Scheitern oder Stillstand) und eine lesbare Zusammenfassung im Feld `zusammenfassung_markdown`.

Schick die Datei so, wie der Browser sie speichert. Zum Lesen reicht ein Texteditor: die Zusammenfassung steht am Ende des JSON.

## Was die Regeln tun

Die Stellschrauben liegen in `js/regeln.js`. Kommentare dort verweisen auf die Kapitel. Kurz:

- Mitgliedschaft vergibt eine Nummer im Format Kennung-Laufnummer-Prüfziffer (Beispiel RG-020-2). Dieselbe Nummer ist Ausweis und Konto. 001–019 sind Gemeinschaftskonten, Personen beginnen bei 020. Die Nummer wird nicht wiederverwendet. Ohne Konto gibt es keinen Lohn und keinen Vorrat; Erste Hilfe gibt es auch ohne Konto.
- Der Name der Währung ist offen. Voreinstellung: LERN-Währung, Kürzel E. Startguthaben, Grundzuteilung, Abschreibung pro Monat und erlaubtes Minus stellst du in der Oberfläche ein. Die Schöpfung ist durch Vorräte und ein persönliches Limit gedrosselt. Gehortetes Guthaben wird abgeschreiben. Beanspruchte Vorräte werden in der Währung entschädigt.
- Im Notfall können gehortete Vorräte beschlagnahmt werden. Die Entschädigung geht auf das Konto.
- Zwei Menschen: ein Patt wird mit einem W4 entschieden (1–2 vorsichtig, 3–4 der Antrag). Gremien haben eine ungerade Größe, damit Patts selten bleiben.
- Wer in die nächste Ebene aufsteigt, verlässt das untere Gremium. Die nächste Ersatzperson rückt nach.
- Sieben Typen interner Widersacher, der siebte ist der Währungsmissbraucher. Eskalation in acht Stufen (0 bis 7). Ausschluss auf Zeit und Verweisung nur als letzte Stufe und nur, wenn ein L2 mitentscheidet. Keine Zwangsarbeit, keine Hinrichtung.
- Wer die Zettelwahl nicht lesen kann, bekommt einen Lesekurs oder geht in eine andere Gruppe. Ohne Lesen keine Stimme und kein Aufstieg der Gemeinschaft.
- L1: Ziel 150 Menschen, mindestens 50 Wahlberechtigte, höchstens 200. Danach Teilung. Unter 80 Wahlberechtigten sieben Sitze, sonst neun. Ein L1 steigt erst ab 110 Menschen auf, außer das Gebiet ist klein und ausgeschöpft (Birkenau).
- L2, L3 und L4 entstehen aus ideal neun benachbarten LERNs der Ebene darunter (erlaubt sind 5 bis 11, angestrebt werden 9). L4 ist der Erfolg.

`node js/prueflauf.js` (aus dem Ordner `src/simulation`) prüft Saatgleichheit, Konten und ein paar volle Läufe. Das dauert etwa eine Minute.

## Echte Landshut-Daten einsetzen

`data/landshut-synthetisch.json` folgt Datenvertrag 1. Dieselbe Struktur ersetzt du später durch echte Zahlen. Laden im Formular oder die Datei austauschen.

Pflicht: `datenvertrag` ist `1`, `gebiete[]`, `start.ortId`.

Ein Gebiet hat `id`, `name`, `art`, `orte[]`. Ein Ort hat `id`, `name` und mindestens eines von `einwohner`, `scheiben` oder `strassen`. `kanten` sind Paare von Ort-Ids und gelten in beide Richtungen. `acker` liegt zwischen 0 (dicht bebaut) und 1 (ländlich) und steuert den Ertrag.

Haushalte auf einer Straße, so wie in `data/beispiel-eine-strasse.json`:

```json
{
  "id": "rosenweg",
  "name": "Rosenweg",
  "haushalte": [
    {
      "id": "haus-1",
      "vorratTage": 18,
      "personen": [
        { "name": "Robert", "alter": 45, "faehigkeit": "vernetzung", "art": "normal" }
      ]
    },
    { "erwachsene": 2, "kinder": 1, "vorratTage": 12, "faehigkeiten": ["acker"] }
  ]
}
```

`mitmachen: false` lässt einen Haushalt draußen. Benannte Personen im Start-Haushalt werden der Keim und stehen nicht noch einmal im Pool. Fehlen Straßen, erzeugt die Simulation die Menschen aus `einwohner` und dem Mitmach-Anteil. Beispielstraßen wie Am Rosengarten zählen vollständig.

Die Karte der Nachbarschaften ist ein Modell für die Ausbreitung, keine amtliche Grenzbeschreibung.
