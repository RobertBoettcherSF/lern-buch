/*
 * Alle Stellschrauben der Simulation.
 * Beim Start wird dieses Objekt kopiert. Der Bericht speichert die Kopie.
 *
 * Herkunft der Vorgaben:
 * - Kapitel 3: Ebenen L1–L4, 5–11 LERNs je Stufe (ideal 9), Ersatz beim Aufstieg
 * - Kapitel 4 und 6: geheime Wahl, Mehrheit, neun Sitze, drei Ersatzleute, drei Jahre
 * - Kapitel 7: Keim aus zwei (oder drei) Menschen, Patt, W4 nach Roberts Festlegung
 * - Kapitel 8: 80 Menschen, sieben Sitze unter 80 Wahlberechtigten
 * - Kapitel 9: Ziel 150 Menschen, Obergrenze 200 Wahlberechtigte
 * - Kapitel 11: sechs Typen, Glocke Selbstlose / Normale / Widersacher (etwa 5–10 %)
 * - Kapitel 14: Warnung, Ausschluss, Exil. Keine Zwangsarbeit, keine Hinrichtung.
 * - Beach, Geld und Ausweis: Kontonummer = Ausweisnummer; die LERNed schöpfen die Währung.
 * - Beach, Hortung: im Notfall Beschlagnahme, Eigentümerin oder Eigentümer wird entschädigt.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  const STANDARD = {
    /* Lauf */
    saat: 20261214,
    schrittTage: 7,
    horizontWochen: 170,
    /* Erfolg und Ende des Laufs. L5/L6 nur, wenn das Gebiet genug Menschen hat. */
    zielEbene: 4,
    wochenProAmtsjahr: 52,

    /* Größen, Kapitel 7–9 */
    keimGroesse: 2,
    minWaehlerL1: 50,
    maxWaehlerL1: 200,
    zielMenschen: 150,
    gremium: 9,
    /* Unter dieser Zahl Wahlberechtigter: sieben Sitze (Kapitel 8). 0 schaltet das aus. */
    dorfSiebenUnter: 80,
    ersatzleute: 3,
    /* Erst ab dieser Mitgliederzahl darf ein L1 in einen L2 aufsteigen. Volle Beispielorte wie Birkenau dürfen auch früher, wenn ihr Pool leer ist. */
    minMenschenFuerAufstieg: 110,
    minKinderFuerHoeher: 5,
    idealKinderFuerHoeher: 9,
    maxKinderFuerHoeher: 11,

    /* Menschen, Kapitel 11. Anteile der Erwachsenen. */
    anteilSelbstlos: 0.08,
    anteilWidersacher: 0.07,
    /* Anteil der Normalen, die für Charm und Druck empfänglich sind (Beach: etwa 40 %). */
    anteilEmpfaenglich: 0.4,
    anteilLesekundig: 0.92,
    anteilKinder: 0.18,
    bildungAnbieten: true,
    bildungWochen: 8,
    /* Anteil der nicht ausdrücklich gezählten Einwohner, der mitmacht. */
    mitmachAnteil: 0.64,

    /*
     * Gewichte der sieben Typen aus Kapitel 13.3.
     * Index 0 bleibt 0. 1 Machtübernehmer, 2 Trittbrettfahrer, 3 Spalter,
     * 4 Verweigerer, 5 gutwilliger Schaden, 6 Eingeschleuster, 7 Währungsmissbraucher.
     */
    typGewichte: [0, 0.16, 0.18, 0.14, 0.12, 0.2, 0.07, 0.13],

    /*
     * Währung, Kapitel 8. Der Name ist offen; bis dahin „LERN-Währung“ und „Einheit“.
     * Startguthaben, Grundzuteilung, Abschreibung und erlaubtes Minus sind Vorschläge.
     * Robert hat sie noch nicht festgelegt; die Oberfläche kann sie ändern.
     */
    waehrungName: "LERN-Währung",
    waehrungKuerzel: "E",
    /* Startwerte der Ökonomie-Spec. Das Gremium kann sie im Lauf per Beschluss ändern. */
    startguthaben: 50,
    grundzuteilung: 30,
    abschreibungMonat: 0,
    erlaubtesMinus: 50,
    /* 0 = Anbieter draußen nehmen keine LERN-Credits. Sonst die niedrigste Ebene, die sie annehmen. */
    aussenMindestEbene: 4,
    ratPasstAn: true,
    /* Obergrenze neuer Gutschriften je Mitglied in vier Wochen, ohne Startguthaben und ohne Entschädigung. */
    anspruchLimit: 250,
    wochenlohn: 24,
    preis: 8,

    /* Vorrat und Hortung */
    anfangsvorratTage: 34,
    /* Unter so vielen Vorratstagen gilt ein Mensch als unterversorgt. Hunger im Bericht ist der Anteil dieser Menschen in Prozent. */
    rationstage: 7,
    /* 1 = normale Ernteausfälle, höher verschärft Nachschub- und Plünderungsereignisse. */
    ernteSchock: 1,
    /* 1 = die voreingestellte Häufigkeit. 0 schaltet Ausfälle und Plünderung aus, höher macht sie häufiger. */
    ausfallRate: 1,
    /* 1 = die voreingestellte Häufigkeit von Krankheit. 0 keine Wellen, höher mehr Ausfall der Arbeit. */
    krankheitsRate: 1,
    beschlagnahme: true,
    beschlagnahmeUnterTage: 8,
    haushaltBehaeltTage: 8,
    entschaedigungJeRation: 4,

    /*
     * Werben statt eines Temposchiebers.
     * anteilWerber: Anteil der tauglichen Erwachsenen, die jede Woche losgehen.
     * starrheitMitte: Mitte der Starrheit bei den nicht Empfänglichen (0 offen, 1 stur).
     * starrheitStreuung: halbe Breite dieser Verteilung.
     * anteilEmpfaenglich legt den leichten Gipfel fest (etwa 35 % der Mitte).
     */
    anteilWerber: 0.14,
    starrheitMitte: 0.62,
    starrheitStreuung: 0.18,
    maxNeueKeime: 32,

    /* Nahrung. Stadtteile holen über die Reife (Gärten) auf, Dörfer starten höher. */
    /* Stadt startet knapp unter dem Bedarf und holt über Gärten auf. Land hat Überschuss. */
    ertragBasis: 0.98,
    ertragAcker: 0.6,
    reifeProWoche: 0.06,
    reifeMaxStadt: 0.62,
    reifeMaxLand: 0.25,

    /* Abbruch */
    hungerGrenze: 82,
    hungerWochenBisBruch: 8,
    kaperWochenBisBruch: 10,
    stillstandWochen: 28,
  };

  const TYP_NAMEN = [
    "",
    "Machtübernehmer",
    "Trittbrettfahrer",
    "Spalter",
    "Verweigerer",
    "Gutwilliger Schaden",
    "Eingeschleuster",
    "Währungsmissbraucher",
  ];

  function klone(wert) {
    return JSON.parse(JSON.stringify(wert));
  }

  function begrenz(zahl, unten, oben, ersatz) {
    const n = Number(zahl);
    if (!Number.isFinite(n)) return ersatz;
    return Math.min(oben, Math.max(unten, n));
  }

  /* Formularwerte auf zulässige Bereiche ziehen. Die Kopie geht in den Lauf und in den Bericht. */
  function normalisiere(roh) {
    const p = klone(STANDARD);
    const q = roh || {};
    Object.keys(p).forEach(function (schluessel) {
      if (q[schluessel] !== undefined) p[schluessel] = q[schluessel];
    });

    p.saat = Math.max(1, Math.floor(Number(p.saat) || STANDARD.saat));
    p.schrittTage = Math.round(begrenz(p.schrittTage, 1, 28, 7));
    p.horizontWochen = Math.round(begrenz(p.horizontWochen, 20, 400, 170));
    p.zielEbene = Math.round(begrenz(p.zielEbene, 1, 8, 4));
    p.wochenProAmtsjahr = Math.round(begrenz(p.wochenProAmtsjahr, 12, 52, 52));
    p.keimGroesse = Math.round(begrenz(p.keimGroesse, 2, 5, 2));
    p.minWaehlerL1 = Math.round(begrenz(p.minWaehlerL1, 20, 80, 50));
    p.maxWaehlerL1 = Math.round(begrenz(p.maxWaehlerL1, p.minWaehlerL1 + 10, 400, 200));
    p.zielMenschen = Math.round(begrenz(p.zielMenschen, 60, 220, 150));
    p.gremium = Math.round(begrenz(p.gremium, 5, 15, 9));
    if (p.gremium % 2 === 0) p.gremium += 1;
    p.dorfSiebenUnter = Math.round(begrenz(p.dorfSiebenUnter, 0, 120, 80));
    p.ersatzleute = Math.round(begrenz(p.ersatzleute, 1, 6, 3));
    p.minKinderFuerHoeher = Math.round(begrenz(p.minKinderFuerHoeher, 3, 9, 5));
    p.idealKinderFuerHoeher = Math.round(begrenz(p.idealKinderFuerHoeher, p.minKinderFuerHoeher, 11, 9));
    p.maxKinderFuerHoeher = Math.round(begrenz(p.maxKinderFuerHoeher, p.idealKinderFuerHoeher, 15, 11));

    p.anteilSelbstlos = begrenz(p.anteilSelbstlos, 0, 0.3, 0.08);
    p.anteilWidersacher = begrenz(p.anteilWidersacher, 0, 0.4, 0.07);
    if (p.anteilSelbstlos + p.anteilWidersacher > 0.9) {
      p.anteilWidersacher = Math.max(0.01, 0.9 - p.anteilSelbstlos);
    }
    p.anteilEmpfaenglich = begrenz(p.anteilEmpfaenglich, 0, 0.8, 0.4);
    p.anteilLesekundig = begrenz(p.anteilLesekundig, 0.2, 1, 0.92);
    p.anteilKinder = begrenz(p.anteilKinder, 0.05, 0.4, 0.18);
    p.bildungAnbieten = !!p.bildungAnbieten;
    p.bildungWochen = Math.round(begrenz(p.bildungWochen, 1, 30, 8));
    p.mitmachAnteil = begrenz(p.mitmachAnteil, 0.25, 1, 0.64);

    const gewichte = Array.isArray(p.typGewichte) ? p.typGewichte.slice(0, 8) : STANDARD.typGewichte.slice();
    while (gewichte.length < 8) gewichte.push(0);
    gewichte[0] = 0;
    let summe = 0;
    for (let i = 1; i <= 7; i++) {
      gewichte[i] = begrenz(gewichte[i], 0, 1, STANDARD.typGewichte[i] || 0);
      summe += gewichte[i];
    }
    if (summe <= 0) {
      p.typGewichte = STANDARD.typGewichte.slice();
    } else {
      for (let i = 1; i <= 7; i++) gewichte[i] /= summe;
      p.typGewichte = gewichte;
    }

    p.waehrungName = String(p.waehrungName || "LERN-Währung").slice(0, 40);
    p.waehrungKuerzel = String(p.waehrungKuerzel || "E").slice(0, 8);
    p.startguthaben = Math.round(begrenz(p.startguthaben, 0, 500, 50));
    p.grundzuteilung = Math.round(begrenz(p.grundzuteilung, 0, 200, 30));
    p.abschreibungMonat = begrenz(p.abschreibungMonat, 0, 0.1, 0);
    p.erlaubtesMinus = Math.round(begrenz(p.erlaubtesMinus, 0, 200, 50));
    p.ratPasstAn = p.ratPasstAn !== false;
    p.aussenMindestEbene = Math.round(begrenz(p.aussenMindestEbene, 0, 4, 4));
    p.anspruchLimit = Math.round(begrenz(p.anspruchLimit, 20, 2000, 250));
    p.wochenlohn = Math.round(begrenz(p.wochenlohn, 0, 200, 24));
    p.preis = Math.round(begrenz(p.preis, 1, 100, 8));

    p.anfangsvorratTage = begrenz(p.anfangsvorratTage, 0, 180, 34);
    p.rationstage = begrenz(p.rationstage, 1, 30, 7);
    p.ernteSchock = begrenz(p.ernteSchock, 0.5, 3, 1);
    p.ausfallRate = begrenz(p.ausfallRate, 0, 4, 1);
    p.krankheitsRate = begrenz(p.krankheitsRate, 0, 4, 1);
    p.beschlagnahme = !!p.beschlagnahme;
    p.beschlagnahmeUnterTage = begrenz(p.beschlagnahmeUnterTage, 3, 40, 14);
    p.haushaltBehaeltTage = begrenz(p.haushaltBehaeltTage, 0, 30, 7);
    p.entschaedigungJeRation = begrenz(p.entschaedigungJeRation, 0, 30, 4);

    p.anteilWerber = begrenz(p.anteilWerber, 0, 0.4, 0.14);
    p.starrheitMitte = begrenz(p.starrheitMitte, 0, 1, 0.62);
    p.starrheitStreuung = begrenz(p.starrheitStreuung, 0, 0.5, 0.18);
    p.minMenschenFuerAufstieg = Math.round(begrenz(p.minMenschenFuerAufstieg, 50, 200, 110));
    p.maxNeueKeime = Math.round(begrenz(p.maxNeueKeime, 1, 48, 32));

    p.ertragBasis = begrenz(p.ertragBasis, 0.2, 1.2, 0.58);
    p.ertragAcker = begrenz(p.ertragAcker, 0.2, 2, 1.05);
    p.reifeProWoche = begrenz(p.reifeProWoche, 0, 0.1, 0.045);
    p.reifeMaxStadt = begrenz(p.reifeMaxStadt, 0, 1.2, 0.95);
    p.reifeMaxLand = begrenz(p.reifeMaxLand, 0, 1.2, 0.45);

    p.hungerGrenze = begrenz(p.hungerGrenze, 50, 100, 82);
    p.hungerWochenBisBruch = Math.round(begrenz(p.hungerWochenBisBruch, 3, 30, 8));
    p.kaperWochenBisBruch = Math.round(begrenz(p.kaperWochenBisBruch, 3, 40, 10));
    p.stillstandWochen = Math.round(begrenz(p.stillstandWochen, 8, 80, 28));
    p.anpassungen = anpassungenAus(roh, p);
    return p;
  }

  /* Nur Felder, die der Aufruf wirklich gesetzt hat und die danach anders sind. */
  function anpassungenAus(roh, p) {
    const liste = [];
    if (!roh) return liste;
    Object.keys(roh).forEach(function (schluessel) {
      if (roh[schluessel] === undefined || roh[schluessel] === "") return;
      const verwendet = p[schluessel];
      if (typeof verwendet === "number") {
        const eingegeben = Number(roh[schluessel]);
        if (!Number.isFinite(eingegeben)) return;
        if (Math.abs(eingegeben - verwendet) > 0.0001) {
          liste.push({ feld: schluessel, eingegeben: eingegeben, verwendet: verwendet });
        }
      } else if (typeof verwendet === "boolean") {
        const eingegeben = !!roh[schluessel];
        if (eingegeben !== verwendet) liste.push({ feld: schluessel, eingegeben: eingegeben, verwendet: verwendet });
      }
    });
    return liste;
  }

  LERN.MODELL = "2.0.0";
  LERN.STANDARD = STANDARD;
  LERN.TYP_NAMEN = TYP_NAMEN;
  LERN.normalisiere = normalisiere;
  LERN.klone = klone;
})(globalThis.LERN);
