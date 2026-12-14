/*
 * Auto-Stapel: Parameter hängen nur von der Saat ab, das Paket ist gzip-JSON.
 *
 * Format lernsim Version 1
 * Die Datei .lernsim ist ein gzip-Strom. Darin steht ein JSON-Objekt:
 *   format: "lernsim"
 *   version: 1
 *   erzeugtAm: ISO-Zeitstempel
 *   anzahl: Zahl der Läufe
 *   laeufe[]: je Lauf
 *     saat, parameter, ausgang, abgebrochen,
 *     meilen: { L1, L2, L3, L4 } jeweils { woche, tag } oder null
 *     reihe: verdichtete Punkte { w, m, e:[Keim,L1,L2,L3,L4], u, h, v, k }
 *     konflikt: Zähler zu Typen, Stufen und Währung
 * Entpacken: decode.html oder DecompressionStream("gzip"), dann JSON.parse.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  /*
   * Bereiche absichtlich weit: unten Scheitern (0 Vorrat, viele Widersacher, wenig Lesen),
   * oben Sättigung (mehr bringt kaum schnellere L3).
   */
  var SWEEP = [
    { feld: "anfangsvorratTage", werte: [0, 1, 3, 5, 10, 20, 34, 60, 120] },
    { feld: "anteilWidersacher", werte: [0, 0.03, 0.07, 0.12, 0.18, 0.25, 0.35] },
    { feld: "anteilSelbstlos", werte: [0, 0.04, 0.08, 0.16, 0.28] },
    { feld: "anteilLesekundig", werte: [0.2, 0.35, 0.5, 0.7, 0.85, 0.92, 1] },
    { feld: "startguthaben", werte: [0, 10, 40, 80, 160, 400] },
    { feld: "grundzuteilung", werte: [0, 5, 20, 50, 100, 200] },
    { feld: "abschreibungMonat", werte: [0, 0.01, 0.02, 0.05, 0.1] },
    { feld: "erlaubtesMinus", werte: [0, 10, 30, 80, 200] },
    { feld: "gremium", werte: [5, 7, 9, 11, 15] },
    { feld: "anteilWerber", werte: [0.02, 0.06, 0.14, 0.22, 0.35] },
    { feld: "starrheitMitte", werte: [0.25, 0.45, 0.62, 0.8, 0.95] },
    { feld: "starrheitStreuung", werte: [0, 0.1, 0.18, 0.35] },
    { feld: "anteilEmpfaenglich", werte: [0, 0.15, 0.4, 0.6, 0.8] },
    { feld: "ernteSchock", werte: [1, 1.4, 2, 2.6, 3] },
    { feld: "ausfallRate", werte: [0, 0.5, 1, 2, 3] },
    { feld: "krankheitsRate", werte: [0, 0.5, 1, 2, 4] },
    { feld: "mitmachAnteil", werte: [0.25, 0.4, 0.64, 0.85, 1] },
    { feld: "bildungAnbieten", werte: [false, true] },
    { feld: "zielEbene", werte: [1, 2, 3, 4, 5, 6] }
  ];

  var KEIM_VERGLEICH = [2, 3, 4, 5];
  /* Drei Slots: Sweep oder Latin Hypercube, dann Keim 2 und 3 (jeder vierte Block 4 und 5). */
  var TAKT = 3;

  /* Übergänge aus 113 Läufen von Modell 2.0.0. Die Grenzprobe sucht hier dichter. */
  var FOKUS = {
    anfangsvorratTage: [10, 14, 18, 22, 26, 30, 34],
    anteilLesekundig: [0.7, 0.75, 0.8, 0.85, 0.88, 0.92],
    mitmachAnteil: [0.4, 0.46, 0.52, 0.58, 0.64],
    anteilWerber: [0.06, 0.08, 0.1, 0.12, 0.14]
  };

  /*
   * Widrigkeiten: hart "niedrig" heißt, kleine Werte sind die Belastungsprobe.
   * Auto verdichtet Läufe dort, wo die Erfolgsquote zwischen 10 % und 90 % liegt.
   */
  var BELASTUNG = [
    { feld: "anfangsvorratTage", hart: "niedrig", name: "Anfangsvorrat (Tage)" },
    { feld: "anteilWidersacher", hart: "hoch", name: "Anteil Widersacher" },
    { feld: "anteilLesekundig", hart: "niedrig", name: "Lesekundige" },
    { feld: "ausfallRate", hart: "hoch", name: "Ausfall und Plünderung" },
    { feld: "ernteSchock", hart: "hoch", name: "Schwere der Ausfälle" },
    { feld: "krankheitsRate", hart: "hoch", name: "Krankheit" },
    { feld: "anteilEmpfaenglich", hart: "niedrig", name: "Empfängliche" },
    { feld: "starrheitMitte", hart: "hoch", name: "Starrheit" },
    { feld: "mitmachAnteil", hart: "niedrig", name: "Mitmach-Anteil" },
    { feld: "anteilWerber", hart: "niedrig", name: "Werber-Anteil" },
    { feld: "keimGroesse", hart: "niedrig", name: "Keimgröße" }
  ];

  function istVorgabe(feld, wert) {
    var soll = LERN.STANDARD[feld];
    if (typeof soll === "number" && typeof wert === "number") return Math.abs(soll - wert) < 1e-9;
    return soll === wert;
  }

  function sweepWerte(spec) {
    var werte = spec.werte.filter(function (wert) { return !istVorgabe(spec.feld, wert); });
    return werte.length ? werte : spec.werte.slice();
  }

  function gitterFuer(feld, fokus) {
    if (fokus && FOKUS[feld]) return FOKUS[feld].slice();
    if (feld === "keimGroesse") return KEIM_VERGLEICH.slice();
    for (var i = 0; i < SWEEP.length; i++) {
      if (SWEEP[i].feld === feld) return (fokus ? sweepWerte(SWEEP[i]) : SWEEP[i].werte.slice());
    }
    return [];
  }

  function planArt(index) {
    var slot = index % TAKT;
    var block = Math.floor(index / TAKT);
    if (slot === 0) return { art: block % 2 === 0 ? "sweep" : "lhs", paarStart: false, block: block };
    var vierFuenf = block % 4 === 3;
    return {
      art: "keim",
      groesse: vierFuenf ? (slot === 1 ? 4 : 5) : (slot === 1 ? 2 : 3),
      paarStart: slot === 1,
      block: block
    };
  }

  function l4Erreicht(lauf) {
    if (!lauf || lauf.abgebrochen) return null;
    var ziel = lauf.parameter && lauf.parameter.zielEbene;
    if (ziel != null && Number(ziel) < 4) return null;
    if (lauf.meilen && lauf.meilen.L4) return true;
    if (lauf.kennzahlen && (lauf.kennzahlen.l4 || (lauf.kennzahlen.zielEbene >= 4 && lauf.kennzahlen.zielErreicht))) return true;
    return false;
  }

  function binsBelastung(historie, feld) {
    var gruppen = {};
    (historie || []).forEach(function (lauf) {
      var ok = l4Erreicht(lauf);
      if (ok === null || !lauf.parameter || lauf.parameter[feld] === undefined) return;
      var plan = lauf.plan || {};
      var rein = plan.feld === feld && (plan.art === "sweep" || plan.art === "grenze");
      if (feld === "keimGroesse" && plan.art === "keim-paar") rein = true;
      if (!rein) return;
      var wert = lauf.parameter[feld];
      var key = String(wert);
      if (!gruppen[key]) gruppen[key] = { x: wert, n: 0, sieg: 0 };
      gruppen[key].n += 1;
      if (ok) gruppen[key].sieg += 1;
    });
    return Object.keys(gruppen).map(function (key) {
      var g = gruppen[key];
      g.quote = g.sieg / g.n;
      return g;
    }).sort(function (a, b) { return a.x - b.x; });
  }

  function waehleGrenzWert(feld, bins, gitter) {
    var unsicher = bins.filter(function (b) { return b.quote > 0.1 && b.quote < 0.9 && b.n < 8; });
    if (unsicher.length) {
      unsicher.sort(function (a, b) { return a.n - b.n; });
      return { wert: unsicher[0].x, grund: "Erfolgsquote zwischen 10 % und 90 %" };
    }
    for (var i = 1; i < bins.length; i++) {
      var links = bins[i - 1];
      var rechts = bins[i];
      var kreuz = (links.quote >= 0.9 && rechts.quote <= 0.1) || (links.quote <= 0.1 && rechts.quote >= 0.9) ||
        (links.quote >= 0.5 && rechts.quote < 0.5) || (links.quote < 0.5 && rechts.quote >= 0.5);
      if (!kreuz) continue;
      var mitte = feld === "keimGroesse" || feld === "anfangsvorratTage"
        ? Math.round((Number(links.x) + Number(rechts.x)) / 2)
        : Math.round(((Number(links.x) + Number(rechts.x)) / 2) * 100) / 100;
      var schon = bins.some(function (b) { return Math.abs(Number(b.x) - mitte) < 1e-6; });
      if (!schon && mitte !== Number(links.x) && mitte !== Number(rechts.x)) {
        return { wert: mitte, grund: "zwischen bestandener und gerissener Grenze" };
      }
    }
    var hartHoch = false;
    BELASTUNG.forEach(function (spec) { if (spec.feld === feld) hartHoch = spec.hart === "hoch"; });
    var rest = gitter.filter(function (v) {
      return !bins.some(function (b) { return String(b.x) === String(v); });
    });
    rest.sort(function (a, b) { return hartHoch ? b - a : a - b; });
    if (rest.length) return { wert: rest[0], grund: "harte Seite, noch nicht geprüft" };
    if (bins.length) {
      var nah = bins.slice().sort(function (a, b) { return Math.abs(a.quote - 0.5) - Math.abs(b.quote - 0.5); });
      return { wert: nah[0].x, grund: "nahe an 50 %" };
    }
    return { wert: gitter[0], grund: "Start der Belastungsprobe" };
  }

  function grenzPlan(historie, saat, index) {
    var kandidaten = BELASTUNG.map(function (spec, i) {
      var gitter = gitterFuer(spec.feld, true);
      var bins = binsBelastung(historie, spec.feld);
      var unsicher = bins.filter(function (b) { return b.quote > 0.1 && b.quote < 0.9; }).length;
      var offen = gitter.filter(function (v) {
        return !bins.some(function (b) { return String(b.x) === String(v); });
      }).length;
      var fokusBonus = FOKUS[spec.feld] ? 8 : 0;
      return { spec: spec, i: i, score: unsicher * 10 + offen + fokusBonus, bins: bins, gitter: gitter };
    }).filter(function (eintrag) { return eintrag.gitter.length; });
    if (!kandidaten.length) return null;
    kandidaten.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.i - b.i;
    });
    var spitze = kandidaten.filter(function (eintrag) { return eintrag.score === kandidaten[0].score; });
    var gewaehlt = spitze[index % spitze.length];
    var wahl = waehleGrenzWert(gewaehlt.spec.feld, gewaehlt.bins, gewaehlt.gitter);
    var basis = LERN.klone(LERN.STANDARD);
    basis.saat = saat;
    basis.zielEbene = 4;
    basis[gewaehlt.spec.feld] = wahl.wert;
    return {
      parameter: LERN.normalisiere(basis),
      plan: {
        art: "grenze",
        feld: gewaehlt.spec.feld,
        wert: wahl.wert,
        grund: wahl.grund,
        index: index
      }
    };
  }

  function genugSweeps(historie) {
    var n = 0;
    (historie || []).forEach(function (lauf) {
      if (lauf.plan && lauf.plan.art === "sweep" && !lauf.abgebrochen) n += 1;
    });
    return n >= SWEEP.length;
  }

  function parameterDavor(historie) {
    if (!historie || !historie.length) return null;
    for (var i = historie.length - 1; i >= 0; i--) {
      if (historie[i] && historie[i].parameter) return historie[i].parameter;
    }
    return null;
  }

  /*
   * Takt 3: Sweep oder Latin Hypercube, dann Keim 2 und 3 mit genau denselben
   * Parametern wie der Lauf davor (jeder vierte Block stattdessen 4 und 5).
   * Die Grenzprobe ersetzt erst einen Sweep, wenn jedes Feld schon einmal lief.
   */
  function planLauf(index, saat, vorlage, historie) {
    var info = planArt(index);
    var basis;
    var plan;
    if (info.art === "sweep" && historie && genugSweeps(historie) && info.block % 4 === 2) {
      var adaptiv = grenzPlan(historie, saat, index);
      if (adaptiv) return adaptiv;
    }
    if (info.art === "sweep") {
      basis = LERN.klone(LERN.STANDARD);
      basis.saat = saat;
      var schritt = Math.floor(info.block / 2);
      var feldIndex = schritt % SWEEP.length;
      var spec = SWEEP[feldIndex];
      var werte = sweepWerte(spec);
      var stufe = (feldIndex + Math.floor(schritt / SWEEP.length)) % werte.length;
      basis[spec.feld] = werte[stufe];
      plan = { art: "sweep", feld: spec.feld, wert: werte[stufe], stufe: stufe, index: index };
    } else if (info.art === "lhs") {
      basis = LERN.klone(LERN.STANDARD);
      basis.saat = saat;
      var achsen = {};
      SWEEP.forEach(function (spec, i) {
        var stratum = (index + i * 5) % spec.werte.length;
        basis[spec.feld] = spec.werte[stratum];
        achsen[spec.feld] = spec.werte[stratum];
      });
      plan = { art: "lhs", feld: null, wert: null, achsen: achsen, index: index };
    } else {
      var vor = parameterDavor(historie);
      basis = LERN.klone(vor || vorlage || LERN.STANDARD);
      delete basis.anpassungen;
      basis.saat = saat;
      basis.keimGroesse = info.groesse;
      plan = {
        art: "keim-paar",
        feld: "keimGroesse",
        wert: info.groesse,
        paar: info.block,
        index: index
      };
    }
    return { parameter: LERN.normalisiere(basis), plan: plan };
  }

  function parameterAusSaat(saat, vorlage) {
    var index = Math.abs(Math.floor(Number(saat)) || 0);
    return planLauf(index, saat, vorlage).parameter;
  }

  function punktKurz(punkt) {
    var ebenen = punkt.ebenen || {};
    return {
      w: punkt.woche,
      m: punkt.mitglieder,
      e: [ebenen.keim || 0, ebenen.l1 || 0, ebenen.l2 || 0, ebenen.l3 || 0, ebenen.l4 || 0, ebenen.l5 || 0, ebenen.l6 || 0],
      u: punkt.umlauf,
      h: Math.round((punkt.hunger || 0) * 10) / 10,
      v: Math.round((punkt.vorratTage || 0) * 10) / 10,
      k: punkt.konflikte || 0
    };
  }

  function reiheDuenner(reihe) {
    var liste = reihe || [];
    if (liste.length <= 40) {
      return liste.map(punktKurz);
    }
    var schritt = Math.ceil(liste.length / 40);
    var aus = [];
    for (var i = 0; i < liste.length; i += schritt) aus.push(punktKurz(liste[i]));
    var letzte = punktKurz(liste[liste.length - 1]);
    if (!aus.length || aus[aus.length - 1].w !== letzte.w) aus.push(letzte);
    return aus;
  }

  function meilenKurz(meilen) {
    var aus = {};
    ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"].forEach(function (ebene) {
      var punkt = meilen && meilen[ebene];
      aus[ebene] = punkt ? { woche: punkt.woche, tag: punkt.tag } : null;
    });
    return aus;
  }

  function zielzahlen(sim) {
    var meilen = sim.meilen || {};
    var reihe = sim.reihe || [];
    var spitze = 0;
    reihe.forEach(function (punkt) {
      if ((punkt.hunger || 0) > spitze) spitze = punkt.hunger;
    });
    var ende = reihe[reihe.length - 1] || {};
    var aus = sim.ausgang || {};
    var zielEbene = (sim.parameter && sim.parameter.zielEbene) || 4;
    function woche(name) { return meilen[name] ? meilen[name].woche : null; }
    return {
      zielEbene: zielEbene,
      zielErreicht: !!meilen["L" + zielEbene] && aus.ergebnis === "erfolg",
      wocheZiel: woche("L" + zielEbene),
      l1: !!meilen.L1,
      l2: !!meilen.L2,
      l3: !!meilen.L3,
      l4: !!meilen.L4,
      l5: !!meilen.L5,
      l6: !!meilen.L6,
      wocheL1: woche("L1"),
      wocheL2: woche("L2"),
      wocheL3: woche("L3"),
      wocheL4: woche("L4"),
      wocheL5: woche("L5"),
      wocheL6: woche("L6"),
      hungerSpitze: Math.round(spitze * 10) / 10,
      mitgliederEnde: ende.mitglieder || 0,
      ergebnis: aus.ergebnis || "",
      grund: aus.grund || ""
    };
  }

  function oekonomieKurz(sim) {
    var oeko = sim.oekonomie;
    if (!oeko) return null;
    var ebenen = {};
    for (var ebene = 1; ebene <= 4; ebene++) {
      ebenen[ebene] = {
        umlauf: Math.round((oeko.geschaffen[ebene] || 0) - (oeko.vernichtet[ebene] || 0)),
        geschaffen: Math.round(oeko.geschaffen[ebene] || 0),
        vernichtet: Math.round(oeko.vernichtet[ebene] || 0),
        kurs: oeko.kurse ? oeko.kurse[ebene] : null,
        vertrauen: oeko.vertrauen ? oeko.vertrauen[ebene] : null,
        gruende: oeko.gruende ? oeko.gruende[ebene] : null
      };
    }
    return {
      modell: oeko.modell,
      invariantOk: oeko.invariantOk !== false,
      ebenen: ebenen,
      kredite: oeko.kredite || null,
      wechsel: oeko.wechsel || null,
      beschaffung: oeko.beschaffung || null,
      beschluesse: (oeko.beschluesse || []).slice(-20),
      monatsreihe: oeko.monatsreihe || []
    };
  }

  function laufKompakt(sim) {
    var profil = sim.profil();
    var zaehler = sim.zaehler || {};
    var parameter = LERN.klone(sim.parameter);
    delete parameter.anpassungen;
    return {
      saat: sim.saat,
      plan: sim.plan || null,
      parameter: parameter,
      ausgang: sim.ausgang,
      kennzahlen: zielzahlen(sim),
      deckel: sim.deckel || null,
      oekonomie: oekonomieKurz(sim),
      abgebrochen: !sim.fertig,
      meilen: meilenKurz(sim.meilen),
      reihe: reiheDuenner(sim.reihe),
      konflikt: {
        typen: profil.typen,
        selbstlos: profil.selbstlos,
        normal: profil.normal,
        widersacher: profil.widersacher,
        stufen: zaehler.stufen || [],
        gespraeche: zaehler.gespraeche || 0,
        warnungen: zaehler.warnungen || 0,
        auschluesse: zaehler.auschluesse || 0,
        verweisungen: zaehler.exile || 0,
        berufungen: zaehler.berufungen || 0,
        patts: zaehler.patts || 0,
        d4Gegen: zaehler.d4Gegen || 0,
        d4FolgteKonflikt: zaehler.d4FolgteKonflikt || 0,
        waehrungsversuche: zaehler.waehrungsversuche || 0,
        selbstbuchungVerhindert: zaehler.selbstbuchungVerhindert || 0,
        zweiteNummerVerhindert: zaehler.zweiteNummerVerhindert || 0
      }
    };
  }

  function paketObjekt(laeufe) {
    return {
      format: "lernsim",
      version: 2,
      hinweis: "gzip-JSON. Entpacken mit decode.html oder DecompressionStream('gzip'), dann JSON.parse.",
      erzeugtAm: new Date().toISOString(),
      anzahl: laeufe.length,
      laeufe: laeufe
    };
  }

  function paketBlob(objekt) {
    var json = JSON.stringify(objekt);
    if (typeof CompressionStream !== "function") {
      return Promise.resolve(new Blob([json], { type: "application/json" }));
    }
    var strom = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Response(strom).blob().then(function (blob) {
      return new Blob([blob], { type: "application/gzip" });
    });
  }

  LERN.SWEEP = SWEEP;
  LERN.BELASTUNG = BELASTUNG;
  LERN.planArt = planArt;
  LERN.planLauf = planLauf;
  LERN.parameterAusSaat = parameterAusSaat;
  LERN.laufKompakt = laufKompakt;
  LERN.paketObjekt = paketObjekt;
  LERN.paketBlob = paketBlob;
})(globalThis.LERN);
