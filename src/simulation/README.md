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
4. F9 oder „Bericht (F9)“ lädt eine JSON-Datei für den einzelnen Lauf herunter.
5. „Auto“ rechts neben dem Status startet einen Stapel im Hintergrund, auch wenn der Tab nicht vorn liegt. Stillstand, Scheitern und Erfolg werden aufgeschrieben, der nächste Lauf beginnt von allein. Ein zweiter Klick stoppt und öffnet den Speicherdialog. Bricht der ab oder fehlt er, startet ein normaler Download. Die Läufe bleiben im Speicher, bis eine Datei erzeugt wurde; „Auto speichern“ versucht es noch einmal. Die Modellversion steht im Kopf der Seite und in jedem Bericht.

Die Oberfläche ist auf Deutsch, in der Du-Form.

## Bericht teilen

Die Datei heißt `lern-bericht-saat-<Saat>-woche-<Woche>.json`.

Darin stehen Saat, alle Parameter, die Zeitreihe, die Ereignisse, die Gremien, der Ausgang (Woche und Tag von L1, L2, L3, L4 oder der Grund für Scheitern oder Stillstand) und eine lesbare Zusammenfassung im Feld `zusammenfassung_markdown`.

Schick die Datei so, wie der Browser sie speichert. Zum Lesen reicht ein Texteditor: die Zusammenfassung steht am Ende des JSON.

## Auto: untere Schwelle und Sättigung

„Auto“ neben dem Status spielt Lauf um Lauf bis zum Ende und speichert beim zweiten Klick alles in eine `.lernsim`-Datei. Die Saat jedes Laufs ist zufällig. Die Parameter folgen einem festen Plan, abwechselnd:

1. **Einzel-Sweep.** Ein Parameter läuft seine ganze Skala ab, inklusive der Ränder (zum Beispiel 0 Vorratstage, 0 Selbstlose, 35 % Widersacher, 20 % Lesekundige, Ernteschock 3). Alle anderen stehen auf der Voreinstellung.
2. **Latin Hypercube.** Alle Sweep-Parameter zugleich, jede Stufe gleich oft, die Kombinationen über den Laufindex versetzt.

Jeder zweite Einzel-Sweep ist, sobald schon Läufe vorliegen, eine **Grenzprobe**. Sie sucht die Widrigkeit, deren Erfolgsquote am unklarsten ist, und legt den nächsten Wert dorthin: noch einmal in das Band zwischen 10 % und 90 %, sonst in die Lücke zwischen einem bestandenen und einem gerissenen Nachbarwert, sonst auf die noch nicht geprüfte harte Seite. Diese Läufe zielen auf L4, damit ein früher Abbruch bei L1 nicht als Scheitern von L4 zählt. Auf der Auswertungsseite steht das unter **Belastbarkeit**: je Widrigkeit der härteste Wert mit noch mindestens 90 % und noch mindestens 50 % L4, plus die härtesten Läufe, die L4 trotzdem erreichen.

Die **Zielebene** (Voreinstellung L4, wählbar L1 bis L6) sagt, wann ein Lauf Erfolg hat und endet. Auto übernimmt den Wert aus dem Formular und kann ihn im Sweep zwischen L1 und L6 variieren. Je Lauf liegen in der Datei die **tatsächlich verwendete** Zielebene, der Bevölkerungsdeckel, der Ausgang, und die Zielzahlen: ob die Zielebene erreicht wurde, die Woche bis dorthin, L1 bis L6, die Hunger-Spitze, die Mitglieder am Ende, der Grund.

L5 braucht ungefähr neun L4, L6 ungefähr neun L5. Das synthetische Landshut (Stadt und Landkreis, Mitmach-Anteil 0,64) stellt rund 150.000 bereite Menschen. Das reicht für L4, nicht für L5 oder L6. Die Oberfläche sagt das neben der Zielebene, der Bericht und der Stillstand nennen den Deckel. Der Lauf tut nicht so, als käme die Ebene noch.

[auswertung.html](auswertung.html) liest die Datei. Du wählst die Zielebene; nur Läufe mit dieser Zielebene zählen. Erfolg heißt: diese Ebene ist erreicht. Die Kurven zeigen die Erfolgsquote und die Woche bis zur Zielebene.

- **Untere Schwelle:** die Werte der Erfolgsquote werden der Größe nach gelegt. Die Schwelle ist der lineare Schnitt mit 50 %. Liegt der kleinste Wert schon darüber, ist er die Schwelle. Ein Schnitt von oben nach unten ist die Grenze, ab der es scheitert.
- **Sättigung:** Median der Woche bis zur Zielebene. In der Richtung, in der die Woche sinkt, ist der Sättigungspunkt der erste Wert, dessen Verbesserung gegenüber dem vorherigen höchstens 5 % beträgt. Darüber (oder darunter, wenn kleinere Werte besser sind) bringt mehr kaum noch etwas.

Abgebrochene Läufe zählen nicht mit. Wenige Punkte je Stufe machen die Schätzung grob; der Stapel ist dafür da, sie zu füllen.

Dieselbe Seite stellt die Keimgrößen 2, 3, 4 und 5 nebeneinander. Das sind gepaarte Läufe: gleiche Saat, gleiche Parameter, nur die Startzahl ändert sich. Verglichen werden Erfolgsquote, Wochen bis L1 und L3, Patts, W4-Niederlagen, Konflikte, frühe Abbrüche ohne L1, und wie oft auf eine W4-Niederlage in den folgenden acht Wochen ein Konflikt folgt. Die Annahme dazu steht in der Tabelle auf der Seite und oben bei den Wahlregeln.

## Auto-Paket (.lernsim)

Der Stapel schreibt eine Datei `lern-auto-<Anzahl>.lernsim`. Das ist gzip-komprimiertes JSON, Format `lernsim` Version 2, nicht zum Durchlesen gedacht. Öffnen kannst du sie mit [decode.html](decode.html): Saat, Ausgang und die Woche von L1 bis L4. Oder im Browser:

```js
const text = await new Response(
  datei.stream().pipeThrough(new DecompressionStream("gzip"))
).text();
const paket = JSON.parse(text);
```

Je Lauf stehen darin `saat`, `parameter` (darin `zielEbene`), `deckel` (Einwohner, bereite Menschen, Bedarf der Zielebene, ob das reicht), `ausgang`, `meilen` (Woche und Tag von L1 bis L8), `kennzahlen` (`zielErreicht`, `wocheZiel`), `oekonomie` (Umlauf, Schöpfung und Vernichtung je Ebene, Kurse, Kredite, Beschaffung, Beschlüsse, Monatsreihe), eine verdichtete `reihe` (`w` Woche, `m` Mitglieder, `e` Keim bis L6, `u` Umlauf, `h` Hunger, `v` Vorratstage, `k` Konflikte der Woche) und `konflikt` (Typen, Stufen, Währung). `abgebrochen` ist wahr, wenn du den Stapel mitten im Lauf gestoppt hast.

## Was die Regeln tun

Die Stellschrauben liegen in `js/regeln.js`. Kommentare dort verweisen auf die Kapitel. Kurz:

- Mitgliedschaft vergibt eine Nummer im Format Kennung-Laufnummer-Prüfziffer (Beispiel RG-020-2). Dieselbe Nummer ist Ausweis und Konto. 001–019 sind Gemeinschaftskonten, Personen beginnen bei 020. Die Nummer wird nicht wiederverwendet. Ohne Konto gibt es keinen Lohn und keinen Vorrat; Erste Hilfe gibt es auch ohne Konto.
- Der Name der Währung bleibt offen. Im Lauf heißen die Gelder L1-Credits bis L4-Credits. Jede Ebene schöpft und vernichtet nur ihre eigenen. Startwerte in der Oberfläche: Willkommensgeld, Grundzuteilung, Abschreibung (Negativzins), Dispo. Das Gremium ändert sie im Lauf per Beschluss (eine Woche Frist, Verfall nach 13 Wochen; Grundzuteilung auch im Eilweg). Dazu Kredite ohne Zins mit Teilerlass, Etats (darunter Altenpflege), Wechselkurse in Mahlzeiten und der Kauf von Büchern, Treibstoff und Hardware mit Credits der passenden Ebene. Die Buchungen stehen in `js/waehrung.js`. Bericht und Auto-Datei führen Umlauf, Schöpfung, Vernichtung, Kurse, Vertrauen, Kredite, Beschaffung und die letzten Beschlüsse.
- Es gibt kein Einladungstempo. Mitglieder gehen als Werber los (Werber-Anteil). Jeder Nicht-Mitglied hat eine Starrheit aus einer Verteilung: Empfängliche sitzen im leichten Gipfel, die anderen um die Mitte, plus/minus die Streuung. Ein Besuch gelingt nach Aufwand der Werberin, Nachbarschaft, Hunger und danach, ob die Gruppe sichtbar funktioniert (Rat, Vorrat, keine Übernahme).
- Im Notfall können gehortete Vorräte beschlagnahmt werden. Die Entschädigung geht auf das Konto.
- Zwei Menschen: ein Patt wird mit einem W4 entschieden (1–2 vorsichtig, 3–4 der Antrag). Wer unterliegt, ist acht Wochen unzufriedener; in der Frist liegt die Konfliktchance 12 Prozentpunkte höher. Ein Keim aus 3 oder 5 vermeidet den Würfel, solange niemand fehlt. Auto vergleicht 2, 3, 4 und 5 mit derselben Saat. Die Auswertung steht in [auswertung.html](auswertung.html).
- Wer in die nächste Ebene aufsteigt, verlässt das untere Gremium. Die nächste Ersatzperson rückt nach.
- Sieben Typen interner Widersacher, der siebte ist der Währungsmissbraucher. Eskalation in acht Stufen (0 bis 7). Ausschluss auf Zeit und Verweisung nur als letzte Stufe und nur, wenn ein L2 mitentscheidet. Keine Zwangsarbeit, keine Hinrichtung.
- Wer die Zettelwahl nicht lesen kann, bekommt einen Lesekurs oder geht in eine andere Gruppe. Ohne Lesen keine Stimme und kein Aufstieg der Gemeinschaft.
- L1: Ziel 150 Menschen, mindestens 50 Wahlberechtigte, höchstens 200. Danach Teilung. Unter 80 Wahlberechtigten sieben Sitze, sonst neun. Ein L1 steigt erst ab 110 Menschen auf, außer das Gebiet ist klein und ausgeschöpft (Birkenau).
- L2 und höher entstehen aus ideal neun benachbarten LERNs der Ebene darunter (erlaubt sind 5 bis 11, angestrebt werden 9). Die Zielebene, Voreinstellung L4, beendet den Lauf als Erfolg. L5 und L6 sind wählbar; liegt ihr Bedarf über dem bereiten Pool, sagt die Oberfläche das.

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
