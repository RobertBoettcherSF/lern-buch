# Kapitel 3: Die Ebenen – von L1 bis L4 (und darüber)

*Herkunft: Beach, Kap. 17–20, 22, 33–35 (Ebenentabelle in Kap. 33, Aufbau in Kap. 34). Erläuterungen und Rechenbeispiele: eigene Ausarbeitung.*

## 3.1 Warum es Ebenen gibt

Ein einzelnes LERN mit 50 bis 200 Wahlberechtigten kann viel – aber nicht alles. Es kann gemeinsam kochen, Wachen einteilen und Felder bestellen. Es kann kein Krankenhaus betreiben, keine Werkstatt für Ersatzteile unterhalten und keine Verbindungen zu entfernten Orten halten. Dafür braucht es mehr Menschen, mehr Fähigkeiten und mehr Fläche. Beach löst das, indem er die LERN **übereinander stapelt**: Jede höhere Ebene besteht aus Vertretern der Ebene darunter.

Die Abkürzungen **L1, L2, L3 …** stehen einfach für „Level 1“, „Level 2“, „Level 3“. Beach erklärt, er hätte stattdessen auch Wörter wie „lokal, Kreis, Region“ verwenden können, habe sich aber für die Nummern entschieden, weil sie die Beziehung der Ebenen zueinander direkter ausdrücken. Man spricht also von einem „L1“, einem „L2“ und so fort.

## 3.2 Die Tabelle

Beach gibt in Kapitel 35 eine Übersicht, die wir hier übernehmen:

| Ebene | Ungefähre Einwohnerzahl | Entspricht etwa … |
|---|---|---|
| L1 | 100 | Nachbarschaft |
| L2 | 1.000 | Dorf oder Gemeinde |
| L3 | 10.000 | Kleinstadt oder Bezirk |
| L4 | 100.000 | Stadt oder Landkreis |
| L5 | 1.000.000 | Bundesland bzw. Provinz |
| L6 | 10.000.000 | Land oder Großregion |
| L7 | 100.000.000 | Kontinent |
| L8 | 1.000.000.000 | Welt |

Beach nimmt an, dass L8 nach einem Atomkrieg etwa der gesamten Weltbevölkerung entspräche. **Für dieses Buch denken wir bis L4**; höhere Ebenen sind Zukunftsmusik. Beachs Zahlen sind Richtgrößen. Er selbst sagt für die unterste Ebene, sie liege zwischen **50 und 200 Wahlberechtigten**, im Beispiel meist bei etwa 100. Die Tabelle nennt „Einwohner“, die Wahlregel zählt Menschen ab 15 Jahren; wir halten beides auseinander: **L1 = 50–200 Wahlberechtigte**, Ziel etwa **150 Menschen insgesamt** (Kapitel 11).

**Unsere Rechnung mit 150 Menschen pro L1 und neun Einheiten pro Ebene** (die Neunerstruktur ist Beachs bevorzugte Wahl):

| Ebene | Aufbau | Menschen (ca.) |
|---|---|---|
| L1 | 1 Gemeinschaft | 150 |
| L2 | 9 L1 | 1.350 |
| L3 | 81 L1 (9 L2) | 12.150 |
| L4 | 729 L1 (9 L3) | 109.350 |

### Bezugsregion Landshut

Für dieses Buch ist **Landshut (Stadt und Landkreis)** die Beispielregion. Grobe Größenordnung [PRÜFEN: aktuelle Einwohnerzahlen nachschlagen]: Stadt Landshut etwa 75.000, Landkreis Landshut etwa 165.000 Einwohner. Das bedeutet:

- **Stadt Landshut** ≈ 500 L1 ≈ 55 L2 ≈ 6 L3 → ungefähr **ein L4**, der noch nicht ganz voll ist.
- **Landkreis Landshut** ≈ 1.100 L1 ≈ 120 L2 ≈ 13 L3 → ein bis zwei L4. [PRÜFEN: Zuschnitt in der Simulation entscheiden.]
- Wir gehen davon aus, dass Landshut im Ernstfall **keine unmittelbaren Kriegsfolgen** erleidet, wohl aber Versorgungsausfälle und den Ausfall der zentralen Steuerung (Annahme von Robert). Die Simulation (Kapitel 4.7) soll zeigen, wie man statistisch am besten **bis zum L4** kommt.

```mermaid
flowchart BT
    A1[🏠 L1 · rund 150 Menschen · 9 Gewählte]
    A2[🏘️ L2 · 9 L1 · rund 1.350]
    A3[🏙️ L3 · 9 L2 · rund 12.000]
    A4[🏰 L4 · 9 L3 · rund 109.000 · Stadt oder Landkreis Landshut]
    A1 -- "jedes L1-Gremium wählt 1 Person" --> A2
    A2 -- "jedes L2-Gremium wählt 1 Person" --> A3
    A3 -- "jedes L3-Gremium wählt 1 Person" --> A4
```

## 3.3 Wie aus L1 ein L2 wird

Der Aufbau ist immer derselbe, deshalb genügt es, ihn einmal zu verstehen.

1. **Mehrere L1 bestehen nebeneinander.** Beach nennt fünf bis elf, am besten neun.
2. **Jedes L1-Gremium wählt aus seiner Mitte eine Person** für die nächsthöhere Ebene, ebenfalls in geheimer Wahl. Die dadurch frei gewordene Stelle im L1-Gremium wird mit dem nächsten Ersatzmitglied („Alternate“) besetzt.
3. **Diese gewählten Personen bilden das L2-Gremium.** Beim Start losen sie, wer ein, zwei oder drei Jahre bleibt, damit nicht alle gleichzeitig ausscheiden. Aus ihrer Mitte wählen sie eine Vorsitzende oder einen Vorsitzenden, der die Sitzungen leitet.
4. **Das L2-Gremium legt sein Gebiet fest** und darf auch die Gebiete der L1 darunter neu zuschneiden.
5. **Es beruft eine Versammlung ein**, zu der alle Mitglieder der L1-Gremien kommen. Bei neun L1 mit je neun Gewählten sind das 81 Personen plus die neun Gewählten des L2: **90 Menschen**. Jedes L1-Gremium sitzt zusammen an einem Tisch. Wenn jemand von einem Tisch spricht, steht das zugehörige L2-Mitglied auf, damit alle sehen, wer wen vertritt.

Derselbe Mechanismus wiederholt sich für L3: Gewählte aus den L2-Gremien bilden das L3-Gremium. Beach: „L3 wird gebildet und arbeitet genauso wie ein L2.“

Wichtige Regeln für die höheren Ebenen:

- Höhere Gremien haben ebenfalls **neun Mitglieder** und eine **Amtszeit von drei Jahren**, versetzt, sodass jedes Jahr etwa ein Drittel neu bestimmt wird.
- **„Up or out“** (hoch oder raus): Niemand bleibt länger als drei Jahre auf derselben Ebene. Entweder die Person wird in die nächste Ebene gewählt, oder sie tritt ab.
- Entscheidungen eines höheren Gremiums haben **absolute Autorität** über die LERN darunter. Die unteren Ebenen unterstehen den oberen. Das **Währungssystem** (Kapitel 8) ist dabei das wichtigste Steuerungsinstrument jeder Ebene: **Jede Ebene gibt ihre eigenen Credits aus** (L1-Credits, L2-Credits …), die immer weiter reichen, je höher die Ebene liegt (L8-Credits wären so etwas wie € oder USD).
- Gleichzeitig gilt das **Subsidiaritätsprinzip** (Beach, Kap. 22): Aufgaben sollen immer **auf der niedrigsten möglichen Ebene** erledigt werden – erst beim Einzelnen und der Familie, dann in der kleinsten Gemeinschaft. Höhere Ebenen sollen nur das übernehmen, was die untere nicht leisten kann. Beach warnt ausdrücklich vor Überzentralisierung und Bürokratie.
- **Einzelne Personen** haben nirgendwo Macht. Es entscheidet immer das Gremium.
- Wer sich ungerecht behandelt fühlt, kann sich an die höhere Ebene wenden (Berufung).

## 3.4 Was die höheren Ebenen bringen

Beach beschreibt, wie sich die Möglichkeiten mit jeder Ebene verändern:

- **L1 (rund 100 Erwachsene):** gemeinsame Küche, Wachdienst, Latrinen, Wasser, erste Landwirtschaft, Aufnahme von Flüchtlingen und deren Prüfung (Triage).
- **L2 (rund 1.000):** größerer Schutzbereich, Menschen mit besonderen Fähigkeiten (zum Beispiel Lehrer des Systems, Transportteams, Handwerker), Versorgung über größere Entfernungen.
- **L3 (rund 10.000):** Beach nennt das den „Kindling Point“, den **Zündpunkt**, an dem das System „abhebt“. Jetzt gibt es genügend Fachleute (Technik, Funk, Medizin, Landwirtschaft), Spezialisierung und Handel. Hier kann auch ein Funkamateur Kontakt zu anderen Netzen aufnehmen.
- **L4 (rund 100.000):** eine größere Industrie wird wieder denkbar (bei Beach zum Beispiel einfache Fertigung).

Seine Zeitangaben im Szenario (L2 nach etwa zwei Monaten, L3 nach etwa drei Monaten, L4 nach etwa einem Jahr) sind **Beispielannahmen für seinen Atomkriegsfall**, keine Vorhersagen. Er sagt selbst, dass es vielerorts länger dauern wird. Wir nutzen sie als **Startannahmen der Simulation** und testen, ob und wie schnell L4 in Landshut erreichbar ist.

## 3.5 Wer in ein höheres LERN aufgenommen wird

Beach sieht voraus, dass ein L1 sich weigern könnte, in ein höheres LERN einzutreten – oder ein höheres LERN einen niedrigeren nicht aufnehmen will, weil dessen Werte nicht stimmen. Er schlägt deshalb **Mindeststandards** vor, die jede Gemeinschaft erfüllen soll, bevor sie in ein höheres LERN aufgenommen wird (Kap. 19/20):

- Religionsfreiheit wird eingehalten.
- Geschützte, ehrliche Wahlen werden durchgeführt und respektiert.
- Herkunft, Rasse, Religion, Geschlecht usw. dürfen nicht diskriminiert werden.
- Ein ausreichendes Maß an Lesen, Schreiben und Bildung ist vorhanden.
- Die Gemeinschaft sorgt für wirtschaftliche Gerechtigkeit.
- Wissenschaft und kreative technische Lösungen werden unterstützt.
- Die Gemeinschaft unterstützt andere Gemeinschaften außerhalb ihrer selbst.

> **Lesen und Schreiben (Roberts Ergänzung).** Fehlende Lese- und Schreibfähigkeit ist ein Hindernis, aber **nicht die Schuld des LERN** und kein Grund, Menschen auszuschließen. Das LERN bietet **Leseunterricht und Schreibunterricht** an und ermöglicht in Härtefällen eine **individuelle Mitgliedschaft in einem anderen LERN**. Kann ein L1 jemanden nicht integrieren, sucht es **individuelle Alternativen** (Patenschaft, Vorlesen und Mitschreiben durch eine Vertrauensperson, Handzeichen- oder Bildverfahren bei der Wahl), soweit möglich.

> Das ist für Teil IV wichtig: Die Standards sind zugleich ein Schutz vor „Kaperung“. Ein LERN, das beispielsweise Wahlen fälscht oder eine Minderheit unterdrückt, soll **keinen Platz** im Netzwerk haben.

## 3.6 Zwei kleine Rechenbeispiele (eigene Ausarbeitung)

*Fiktive Zahlen zur Veranschaulichung.*

**Beispiel A: Wie viele Menschen sind beteiligt?** Neun L1 mit je 110 Wahlberechtigten haben zusammen etwa 990 Wahlberechtigte – das ist ein L2. Jedes L1 hat neun Gewählte, also gibt es 81 Gewählte in den L1-Gremien. Aus diesen 81 wählen die L1-Gremien neun für das L2-Gremium. Neun von knapp tausend Menschen entscheiden also auf der zweiten Ebene – aber jeder dieser neun wurde zuvor von seinem eigenen L1-Gremium aus acht Mitgliedern ausgesucht, die ihn alle gut kennen.

**Beispiel B: Warum ein L1 nicht beliebig groß werden soll.** Bei 400 Wahlberechtigten kennt niemand mehr alle Gewählten und umgekehrt. Beach sieht deshalb vor, das LERN zu teilen, sobald es über 200 Wahlberechtigte wächst. **200 ist die Obergrenze eines L1, 50 die Untergrenze; ein gutes Maß liegt bei etwa 150 Menschen** (Kapitel 11). Zwei L1 mit je 200 sind besser als ein L1 mit 400, weil die Wahl auf persönlicher Kenntnis beruht.
