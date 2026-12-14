/*
 * Datenvertrag Version 1.
 *
 * Eine Gebietsdatei beschreibt Stadt, Landkreis, Orte, optional Straßen und Haushalte.
 * Fehlen Straßen, erzeugt die Simulation die Menschen aus den Einwohnerzahlen.
 * Echte Daten später: dieselbe Struktur, Datei ersetzen oder im Formular laden.
 *
 * Pflichtfelder: datenvertrag (1), gebiete[], start.ortId
 * Gebiet: id, name, art, orte[]
 * Ort: id, name und mindestens eines von einwohner, scheiben, strassen
 * Kanten: [ortId, ortId], werden in beide Richtungen gelesen.
 * Person in einem Haushalt: name, alter, faehigkeit, art (selbstlos|normal|widersacher)
 * Haushalt ohne Namen: erwachsene, kinder, vorratTage, faehigkeiten[]
 * mitmachen: false lässt einen Haushalt draußen.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  function pruefeDaten(daten) {
    const fehler = [];
    if (!daten || typeof daten !== "object") {
      return ["Die Datei ist kein JSON-Objekt."];
    }
    if (daten.datenvertrag !== 1) fehler.push("datenvertrag muss 1 sein.");
    if (!Array.isArray(daten.gebiete) || !daten.gebiete.length) {
      fehler.push("gebiete fehlt.");
      return fehler;
    }
    const ids = new Set();
    daten.gebiete.forEach(function (gebiet) {
      if (!gebiet || !gebiet.id || !gebiet.name) fehler.push("Jedes Gebiet braucht id und name.");
      (gebiet.orte || []).forEach(function (ort) {
        if (!ort || !ort.id || !ort.name) {
          fehler.push("Jeder Ort braucht id und name.");
          return;
        }
        if (ids.has(ort.id)) fehler.push("Ort-Id doppelt: " + ort.id);
        ids.add(ort.id);
        const hatZahl = typeof ort.einwohner === "number" && ort.einwohner > 0;
        const hatScheiben = Array.isArray(ort.scheiben) && ort.scheiben.length > 0;
        const hatStrassen = Array.isArray(ort.strassen) && ort.strassen.length > 0;
        if (!hatZahl && !hatScheiben && !hatStrassen) {
          fehler.push(ort.id + " braucht einwohner, scheiben oder strassen.");
        }
      });
    });
    (daten.kanten || []).forEach(function (kante) {
      if (!Array.isArray(kante) || kante.length !== 2) {
        fehler.push("Jede Kante ist ein Paar aus zwei Ort-Ids.");
        return;
      }
      if (!ids.has(kante[0])) fehler.push("Unbekannter Ort in einer Kante: " + kante[0]);
      if (!ids.has(kante[1])) fehler.push("Unbekannter Ort in einer Kante: " + kante[1]);
    });
    if (!daten.start || !ids.has(daten.start.ortId)) {
      fehler.push("start.ortId fehlt oder ist kein Ort aus der Datei.");
    }
    return fehler;
  }

  function leererEimer(art, rest, extra) {
    const eimer = {
      art: art,
      rest: rest,
      einzelnerHaushalt: false,
      vorratTage: null,
      kinderFest: 0,
      faehigkeiten: [],
      haushalteZiel: null,
      haushalteErzeugt: 0,
    };
    if (extra) Object.keys(extra).forEach(function (k) { eimer[k] = extra[k]; });
    return eimer;
  }

  function baueWelt(daten, parameter) {
    const fehler = pruefeDaten(daten);
    if (fehler.length) {
      const err = new Error(fehler.join(" "));
      err.fehler = fehler;
      throw err;
    }
    const p = parameter || LERN.normalisiere({});
    const orte = {};
    const ortListe = [];

    const keimRoh = liesKeimRoh(daten);
    daten.gebiete.forEach(function (gebiet) {
      (gebiet.orte || []).forEach(function (roh) {
        const ort = {
          id: roh.id,
          name: roh.name,
          gebietId: gebiet.id,
          gebietName: gebiet.name,
          art: gebiet.art || "",
          einwohner: typeof roh.einwohner === "number" ? roh.einwohner : 0,
          acker: typeof roh.acker === "number" ? roh.acker : 0.4,
          fiktiv: !!roh.fiktiv,
          vollesBeispiel: !!roh.vollesBeispiel || !!roh.fiktiv,
          herkunft: roh.herkunft || "",
          gruendungsnotiz: roh.gruendungsnotiz || "",
          haushalteZiel: roh.haushalteZiel || null,
          haushalteErzeugt: 0,
          eimer: [],
          explizit: [],
          poolRest: 0,
          poolAnfang: 0,
        };
        orte[ort.id] = ort;
        ortListe.push(ort);
        fuelleOrt(ort, roh, p, keimRoh);
      });
    });

    const nachbarn = {};
    ortListe.forEach(function (ort) { nachbarn[ort.id] = []; });
    (daten.kanten || []).forEach(function (kante) {
      if (nachbarn[kante[0]].indexOf(kante[1]) < 0) nachbarn[kante[0]].push(kante[1]);
      if (nachbarn[kante[1]].indexOf(kante[0]) < 0) nachbarn[kante[1]].push(kante[0]);
    });
    Object.keys(nachbarn).forEach(function (id) {
      nachbarn[id].sort();
    });

    const keim = keimRoh;
    const distanz = baueDistanzen(ortListe, nachbarn);

    return {
      id: daten.id || "unbenannt",
      titel: daten.titel || "Gebietsdaten",
      hinweis: daten.hinweis || "",
      start: daten.start,
      orte: orte,
      ortListe: ortListe,
      nachbarn: nachbarn,
      keim: keim,
      distanz: distanz,
      entnimm: function (ortId, anzahl) {
        return entnimm(orte[ortId], anzahl);
      },
    };
  }

  function liesKeimRoh(daten) {
    const start = daten.start || {};
    let personen = [];
    let strassenName = "";
    let hausName = "Keim";
    let vorratTage = null;
    let herkunft = "";
    (daten.gebiete || []).forEach(function (gebiet) {
      (gebiet.orte || []).forEach(function (ortRoh) {
        if (ortRoh.id !== start.ortId) return;
        strassenName = ortRoh.name;
        (ortRoh.scheiben || []).forEach(function (scheibe) {
          if (personen.length) return;
          if (start.scheibeId && scheibe.id !== start.scheibeId) return;
          if (scheibe.keim && Array.isArray(scheibe.keim.personen) && scheibe.keim.personen.length) {
            personen = scheibe.keim.personen.map(function (person) { return Object.assign({}, person); });
            strassenName = scheibe.name || strassenName;
            hausName = scheibe.keim.id || hausName;
            vorratTage = scheibe.keim.vorratTage;
            herkunft = scheibe.keim.herkunft || scheibe.herkunft || "";
          }
        });
        (ortRoh.strassen || []).forEach(function (strasse) {
          (strasse.haushalte || []).forEach(function (haus) {
            if (personen.length || !haus.personen || !haus.personen.length) return;
            if (start.haushaltId && haus.id !== start.haushaltId) return;
            personen = haus.personen.map(function (person) { return Object.assign({}, person); });
            strassenName = strasse.name || strassenName;
            hausName = haus.id || hausName;
            vorratTage = haus.vorratTage;
            herkunft = haus.herkunft || "";
          });
        });
      });
    });
    return {
      ortId: start.ortId,
      strassenName: strassenName,
      hausName: hausName,
      vorratTage: vorratTage,
      herkunft: herkunft,
      personen: personen,
    };
  }

  function istKeimPerson(person, keimRoh, ortId) {
    if (!keimRoh || keimRoh.ortId !== ortId || !person || !person.name) return false;
    return keimRoh.personen.some(function (keimPerson) { return keimPerson.name === person.name; });
  }

  function fuelleOrt(ort, roh, parameter, keimRoh) {
    let gebunden = 0;

    (roh.scheiben || []).forEach(function (scheibe) {
      const keim = scheibe.keim || null;
      const benannt = keim && Array.isArray(keim.personen) ? keim.personen.length : 0;
      const imHaus = keim && keim.menschenImHaus ? keim.menschenImHaus : benannt;
      const weitereImHaus = Math.max(0, imHaus - benannt);
      if (weitereImHaus > 0) {
        ort.eimer.push(leererEimer("haus", weitereImHaus, {
          einzelnerHaushalt: true,
          vorratTage: keim.vorratTage != null ? keim.vorratTage : null,
          kinderFest: Math.max(0, (keim.kinderImHaus || 0) - zaehleKinder(keim.personen)),
        }));
      }
      const scheibeRest = Math.max(0, (scheibe.menschen || 0) - Math.max(imHaus, benannt));
      if (scheibeRest > 0) {
        const haushalte = scheibe.haushalte ? Math.max(1, scheibe.haushalte - (imHaus > 0 ? 1 : 0)) : null;
        ort.eimer.push(leererEimer("scheibe", scheibeRest, { haushalteZiel: haushalte }));
      }
      gebunden += scheibe.menschen || Math.max(imHaus, benannt);
    });

    (roh.strassen || []).forEach(function (strasse) {
      (strasse.haushalte || []).forEach(function (haus) {
        if (haus.mitmachen === false) return;
        if (Array.isArray(haus.personen) && haus.personen.length) {
          haus.personen.forEach(function (person) {
            if (istKeimPerson(person, keimRoh, ort.id)) return;
            ort.explizit.push(personMitHaus(person, haus));
          });
          const extra = haus.weiterePersonen || 0;
          if (extra > 0) {
            ort.eimer.push(leererEimer("haus", extra, {
              einzelnerHaushalt: true,
              vorratTage: haus.vorratTage != null ? haus.vorratTage : null,
              faehigkeiten: haus.faehigkeiten || [],
            }));
          }
          const keimImHaus = haus.personen.filter(function (person) {
            return istKeimPerson(person, keimRoh, ort.id);
          }).length;
          gebunden += haus.personen.length - keimImHaus + extra;
          return;
        }
        const erwachsen = haus.erwachsene || 0;
        const kinder = haus.kinder || 0;
        const zahl = erwachsen + kinder;
        if (zahl <= 0) return;
        ort.eimer.push(leererEimer("strasse", zahl, {
          einzelnerHaushalt: true,
          kinderFest: kinder,
          vorratTage: haus.vorratTage != null ? haus.vorratTage : null,
          faehigkeiten: haus.faehigkeiten || [],
        }));
        gebunden += zahl;
      });
    });

    const basis = ort.einwohner > 0 ? ort.einwohner : gebunden;
    if (!ort.einwohner) ort.einwohner = basis;
    const uebrig = Math.max(0, basis - gebunden);
    const voll = ort.vollesBeispiel || ort.fiktiv;
    const faktor = voll ? 1 : parameter.mitmachAnteil;
    const rest = Math.round(uebrig * faktor);
    if (rest > 0) {
      ort.eimer.push(leererEimer("rest", rest, {
        haushalteZiel: gebunden === 0 ? ort.haushalteZiel : null,
      }));
    }
    ort.poolRest = ort.explizit.length + ort.eimer.reduce(function (summe, eimer) {
      return summe + eimer.rest;
    }, 0);
    ort.poolAnfang = ort.poolRest;
  }

  function zaehleKinder(personen) {
    if (!personen) return 0;
    return personen.filter(function (person) { return person.alter != null && person.alter < 15; }).length;
  }

  function personMitHaus(person, haus) {
    return {
      name: person.name || "",
      alter: person.alter,
      art: person.art || "",
      typ: person.typ || 0,
      faehigkeit: person.faehigkeit || ((haus.faehigkeiten || [])[0] || ""),
      charakter: person.charakter,
      lesekundig: person.lesekundig,
      vorratTage: haus.vorratTage,
    };
  }

  function entnimm(ort, anzahl) {
    const stuecke = [];
    if (!ort || anzahl <= 0) return stuecke;
    let rest = anzahl;
    while (rest > 0 && ort.explizit.length) {
      stuecke.push({ fest: ort.explizit.shift() });
      rest -= 1;
      ort.poolRest -= 1;
    }
    for (let i = 0; i < ort.eimer.length && rest > 0; i++) {
      const eimer = ort.eimer[i];
      if (eimer.rest <= 0) continue;
      const nimm = Math.min(rest, eimer.rest);
      const kinder = Math.min(eimer.kinderFest || 0, nimm);
      eimer.kinderFest = Math.max(0, (eimer.kinderFest || 0) - kinder);
      eimer.rest -= nimm;
      ort.poolRest -= nimm;
      rest -= nimm;
      stuecke.push({
        anzahl: nimm,
        kinderFest: kinder,
        einzelnerHaushalt: !!eimer.einzelnerHaushalt,
        vorratTage: eimer.vorratTage,
        faehigkeiten: eimer.faehigkeiten || [],
        haushalteZiel: eimer.haushalteZiel,
        eimer: eimer,
      });
    }
    return stuecke;
  }

  function baueDistanzen(ortListe, nachbarn) {
    const index = {};
    ortListe.forEach(function (ort, i) { index[ort.id] = i; });
    const n = ortListe.length;
    const matrix = [];
    for (let i = 0; i < n; i++) {
      matrix.push([]);
      for (let j = 0; j < n; j++) matrix[i].push(i === j ? 0 : 99);
    }
    ortListe.forEach(function (ort) {
      (nachbarn[ort.id] || []).forEach(function (nachbar) {
        const a = index[ort.id];
        const b = index[nachbar];
        if (a == null || b == null) return;
        matrix[a][b] = 1;
        matrix[b][a] = 1;
      });
    });
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const weg = matrix[i][k] + matrix[k][j];
          if (weg < matrix[i][j]) matrix[i][j] = weg;
        }
      }
    }
    return {
      index: index,
      zwischen: function (von, nach) {
        const a = index[von];
        const b = index[nach];
        if (a == null || b == null) return 99;
        return matrix[a][b];
      },
    };
  }

  function bevoelkerungsdeckel(daten, parameter) {
    const welt = baueWelt(daten, parameter || LERN.normalisiere({}));
    let einwohner = 0;
    let pool = 0;
    welt.ortListe.forEach(function (ort) {
      einwohner += ort.einwohner || 0;
      pool += ort.poolAnfang || 0;
    });
    return { einwohner: einwohner, pool: pool };
  }

  function bedarfEbene(ebene, parameter) {
    const p = parameter || LERN.normalisiere({});
    const stufe = Math.max(1, Math.round(Number(ebene) || 1));
    if (stufe <= 1) return p.zielMenschen;
    return Math.round(Math.pow(p.idealKinderFuerHoeher, stufe - 1) * p.zielMenschen);
  }

  LERN.pruefeDaten = pruefeDaten;
  LERN.baueWelt = baueWelt;
  LERN.bevoelkerungsdeckel = bevoelkerungsdeckel;
  LERN.bedarfEbene = bedarfEbene;
})(globalThis.LERN);
