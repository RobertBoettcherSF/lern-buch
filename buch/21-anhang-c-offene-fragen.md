# Anhang C: Offene Fragen

Die Fragen aus Entwurf v1 hat Robert größtenteils beantwortet; sie sind in den Text eingearbeitet (siehe Anhang B.4). Übrig bleiben diese **wirklich offenen** Punkte, nach Wichtigkeit.

## Währung und Ausweis

1. **Name der Währung [NAME OFFEN].** Nicht „Kredite“. Kandidaten in Kapitel 8.2 (Isar-Taler, LERN-Taler, Kreuzer, Batzen, Heller, Anteil, Credits, Einheit). Welcher?
2. **„F9 Report“-Dateien.** Was sind sie genau (Format, Inhalt: Geldsystem-Berichte? Simulationsdaten?), und wann kommen sie? Sie sollen für die Simulation des Geldsystems dienen.
3. **Parameterwerte.** Die **Struktur** ist entschieden: jede Ebene hat eigene Credits (L1-Credits bis L4-Credits), Beach folgend; alle Parameter ändert das Gremium der Ebene per Beschluss (Kapitel 8.12, 8.14). Offen sind die **Startwerte** von Willkommensgeld, Grundzuteilung, Abschreibungssatz und Freibetrag, Dispo und Preisliste. Die Simulation soll Vorschläge liefern. (Kapitel 8.5–8.8)
4. **Umtausch zwischen den Ebenen:** Reicht der Vorschlag einer Wechselstelle mit Referenzkurs, Spread und Tageslimits (Kapitel 8.12)? Beach nennt nur „fließende, selbststabilisierende“ Kurse. Und: Was nehmen **Anbieter außerhalb des LERN** (Brennstoff, Hardware) tatsächlich an: höhere Credits, Naturalien, Euro-Reste? (Kapitel 8.13)
5. **Ausweis- und Kontonummer:** Ist das Format `Kennung-Laufnummer-Prüfziffer` (z. B. RG-044-8) so recht? Sollen Kontostände **für alle sichtbar** oder **nur für das Mitglied und die Kontoführung** sein? (Kapitel 7.5, 7.8)
6. **Erste Hilfe ohne Ausweis:** Wir nehmen an, dass Notversorgung (Wasser, Erste Hilfe) auch Menschen ohne Konto gewährt wird. Bestätigen? (Kapitel 7.3)

## Größen und Region

7. **Obergrenze 200:** Gelten die 200 für **Wahlberechtigte** (wie bei Beach) oder für **Menschen insgesamt**? (Ziel: 150 Menschen insgesamt.)
8. **Landshut-Zuschnitt:** Stadt ≈ ein L4, Landkreis ≈ ein bis zwei L4 – ist das die gewünschte Gliederung? Aktuelle Einwohnerzahlen müssen noch nachgeschlagen werden. (Kapitel 3.2)
9. **Beispielort:** Mara und Tobias wohnen in einem erfundenen Mehrfamilienhaus im Stadtteil Nikola; soll ein realer Stadtteil bleiben oder ein erfundener Ort?

## Verfahren

10. **Wer leitet die Versammlung?** Das Gremium (Kap. 14) oder die Versammlung selbst (Kap. 36)? (Kapitel 6.5)
11. **Eigene Vorschläge, noch nicht bestätigt:** Würfelgrenzen (kein d4 bei Leben, Gesundheit, erheblichen Vorräten; Kapitel 9.3); vorläufiges Dreier-Gremium im Keim (Kapitel 9.4); außerordentliche Versammlung auf Antrag eines Zehntels oder Fünftels der Mitglieder (Kapitel 16.5); Aussetzen der Aufnahme eines L1 bei Verstoß gegen Mindeststandards (Kapitel 16.6); Wegzehrung bei Verweisung (Kapitel 16.7).
12. **Ab wann braucht der Keim die Währung?** Vorschlag: ab etwa zehn Menschen (Kapitel 9.2); Simulation prüfen.
13. **Eigene Verfahrensvorschläge zur Währung, noch nicht bestätigt:** Wirksamkeit von Parameteränderungen nach sieben Tagen; Verfallsdatum von drei Monaten; Eilverfahren mit Zweidrittelmehrheit für Grundzuteilung und Haushaltstitel (Kapitel 8.14); Freibetrag und Ausnahmen bei der Abschreibung (Kapitel 8.8); Generalerlass als Gremiumsbeschluss (Kapitel 8.6).

## Rechtliches und Formales

14. **Rechte und Erlaubnis.** Beach hat mündlich zugestimmt (Zoom-Gespräche). Im Impressum von *Society After Doomsday* steht jedoch, dass der Verlag das Copyright behält und nur im Fall der „Großen Katastrophe“ frei vervielfältigt werden darf. Beach ist 2021 gestorben. Soll für das öffentliche Repository (MIT-Lizenz) die Rechtelage (Verlag, Erben) geklärt werden? Die Rechtsfrage wurde noch nicht geprüft.
15. **Ponerologie-Zahlen im Buch.** Für die Simulation übernehmen wir Beachs Zahlen (5–10 %, 40 %); im endgültigen Buch? (Kapitel 13.4)
16. **Rechtlicher Rahmen der Ernstfallregeln.** Requisition, Ausschluss und Verweisung sind in normalen Zeiten nach deutschem Recht nicht zulässig; das Buch gilt sie nur für den Ernstfall. Soll ein ausdrücklicher Hinweis „keine Rechtsberatung“ ins Buch?
17. **Bestehende Überprüfungen [PRÜFEN] im Text:** Beachs Biografie (nur Selbstauskunft), Wikipedia-Zahlen zum Bunker, Todesdatum, Quelle von Łobaczewskis Ponerologie.

## Erledigt (zur Information)

LERN = Recovery (dann Reconstruction); Duzen; 80 = Erwachsene; 150 = insgesamt; neun Gewählte; d4 bei zwei Menschen; Aufsteiger wird durch den Nachrücker ersetzt; Hinrichtung und Zwangsarbeit nein, Ausschluss und Verweisung ja; Landshut als Bezugsregion; **Währung je Ebene** (L1-Credits … L4-Credits, L8 als Weltwährungs-Skala) mit Umtausch; Willkommensgeld, Grundzuteilung, Negativzins (Abschreibung) und Dispo als Parameter; Parameteränderung per Gremiumsbeschluss; Autor „Robert B.“; MIT-Lizenz; nur Deutsch; Diagramme ja; Ordnerstruktur mit eigenem `src`-Ordner für die Simulation.
