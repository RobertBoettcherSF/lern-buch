/*
 * Währungsmodell „lx-credits“, docs/oekonomie-spec.md (Buch v2.1, Beach Kap. 39–43).
 *
 * Jede Ebene schöpft und vernichtet nur ihre eigenen LX-Credits.
 * Der Umlauf einer Ebene ist geschaffen minus vernichtet.
 * Positive Guthaben müssen denselben Umlauf ergeben. Dispo (negativ) zählt als
 * schöpftes Geld, weil der Empfänger es gutgeschrieben bekommt.
 * Ein Tick der Simulation ist eine Woche: Frist 1 Woche = 7 Tage, Monat = 4 Wochen,
 * Verfall 13 Wochen ≈ 90 Tage.
 *
 * Das Gremium ändert Parameter nur über Beschluss (Frist, Verfall, Eilweg).
 * Die Zufallszahlen der Wirtschaft kommen aus einer eigenen Saat, damit der
 * soziale Lauf nicht mit jedem Kredit umsortiert wird.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  var TITEL = ["security", "food", "employment", "education", "fire", "elderCare", "medical", "business", "allowance"];

  function zahlSicher(n) {
    return typeof n === "number" && Number.isFinite(n) ? n : 0;
  }

  function leerGruende() {
    return {
      lohn: 0, zuteilung: 0, willkommen: 0, kredit: 0, dispo: 0,
      zuschuss: 0, entschaedigung: 0, etat: 0,
      abschreibung: 0, rueckzahlung: 0, spread: 0, einzug: 0
    };
  }

  function paramsAus(parameter) {
    return {
      willkommensgeld: parameter.startguthaben,
      grundzuteilung: parameter.grundzuteilung,
      abschreibungMonat: parameter.abschreibungMonat,
      freibetrag: 100,
      dispo: parameter.erlaubtesMinus,
      monatsausgabe: Math.max(0, Math.round(parameter.grundzuteilung * 2)),
      spread: 0.02,
      tageslimit: 50,
      wechselGesperrt: false,
      erlassAnteil: 0.5,
      risiko: 0.4,
      kreditMax: 80,
      lohnPflege: 8,
      budgetAnteile: {
        security: 0.05, food: 0.2, employment: 0.15, education: 0.1, fire: 0.05,
        elderCare: 0.15, medical: 0.1, business: 0.1, allowance: 0.1
      }
    };
  }

  function erstelleWaehrung(sim, parameter, melde) {
    const rng = LERN.zufall((parameter.saat || 1) + 7919);
    const kurseStart = { 1: 0.2, 2: 0.6, 3: 1.2, 4: 2.4 };
    const oeko = {
      modell: "lx-credits",
      hinweis: "Eine Woche ist ein Tick. LX-Credits je Ebene, Umlauf = geschaffen − vernichtet.",
      kurse: { 1: 0.2, 2: 0.6, 3: 1.2, 4: 2.4 },
      kursVor3Monaten: { 1: 0.2, 2: 0.6, 3: 1.2, 4: 2.4 },
      kursHistorie: [],
      geschaffen: { 1: 0, 2: 0, 3: 0, 4: 0 },
      vernichtet: { 1: 0, 2: 0, 3: 0, 4: 0 },
      positiv: { 1: 0, 2: 0, 3: 0, 4: 0 },
      gruende: { 1: leerGruende(), 2: leerGruende(), 3: leerGruende(), 4: leerGruende() },
      monatGeschaffen: { 1: 0, 2: 0, 3: 0, 4: 0 },
      monatVernichtet: { 1: 0, 2: 0, 3: 0, 4: 0 },
      nachfrage: { 1: 0, 2: 0, 3: 0, 4: 0 },
      angebot: { 1: 0, 2: 0, 3: 0, 4: 0 },
      preis: { 1: 5, 2: 15, 3: 30, 4: 60 },
      vertrauen: { 1: 0.75, 2: 0.75, 3: 0.75, 4: 0.75 },
      kredite: { offen: 0, volumen: 0, erlassen: 0, erlassenVolumen: 0, zurueck: 0, ausgefallen: 0 },
      wechsel: { volumenMA: 0, spreadVernichtet: 0, gesperrt: 0 },
      beschaffung: { auftraege: 0, gelungen: 0, gescheitert: 0, naturaltausch: 0 },
      beschluesse: [],
      hinweise: 0,
      monatsreihe: [],
      invariantOk: true,
      aussenMindestEbene: parameter.aussenMindestEbene,
      ratPasstAn: parameter.ratPasstAn !== false
    };
    sim.oekonomie = oeko;

    function umlauf(ebene) {
      return zahlSicher(oeko.geschaffen[ebene] - oeko.vernichtet[ebene]);
    }

    function syncUmlauf() {
      sim.umlauf = umlauf(1);
      sim.schoepfung = zahlSicher(oeko.geschaffen[1]);
    }

    function buchGrund(ebene, grund, betrag, schaffen) {
      const topf = oeko.gruende[ebene];
      if (!topf || !(grund in topf)) return;
      topf[grund] = zahlSicher(topf[grund] + betrag);
      if (schaffen) oeko.monatGeschaffen[ebene] = zahlSicher(oeko.monatGeschaffen[ebene] + betrag);
      else oeko.monatVernichtet[ebene] = zahlSicher(oeko.monatVernichtet[ebene] + betrag);
    }

    function schaffen(ebene, betrag, grund) {
      betrag = zahlSicher(betrag);
      if (betrag <= 0 || ebene < 1 || ebene > 4) return 0;
      oeko.geschaffen[ebene] = zahlSicher(oeko.geschaffen[ebene] + betrag);
      buchGrund(ebene, grund, betrag, true);
      oeko.angebot[ebene] = zahlSicher(oeko.angebot[ebene] + betrag);
      syncUmlauf();
      return betrag;
    }

    function vernichtenMenge(ebene, betrag, grund) {
      betrag = zahlSicher(betrag);
      if (betrag <= 0 || ebene < 1 || ebene > 4) return 0;
      oeko.vernichtet[ebene] = zahlSicher(oeko.vernichtet[ebene] + betrag);
      buchGrund(ebene, grund, betrag, false);
      syncUmlauf();
      return betrag;
    }

    function boerse(person) {
      if (!person.boerse) person.boerse = { 1: 0, 2: 0, 3: 0, 4: 0 };
      return person.boerse;
    }

    function kasse(lern) {
      if (!lern.kasseBoerse) lern.kasseBoerse = { 1: 0, 2: 0, 3: 0, 4: 0 };
      return lern.kasseBoerse;
    }

    function setze(halter, ebene, neu) {
      neu = zahlSicher(neu);
      const alt = zahlSicher(halter[ebene]);
      oeko.positiv[ebene] = zahlSicher(oeko.positiv[ebene] + Math.max(0, neu) - Math.max(0, alt));
      halter[ebene] = neu;
    }

    function spiegel(person) {
      person.guthaben = zahlSicher(boerse(person)[1]);
    }

    function kreditEbene(lern) {
      if (!lern) return 1;
      return Math.min(4, Math.max(1, lern.ebene || 1));
    }

    function dispoVon(person, lern) {
      const p = lern && lern.oeko ? lern.oeko.params : paramsAus(parameter);
      if (!person || person.alter < 15) return 0;
      return Math.max(0, p.dispo || 0);
    }

    function gutschriftAuf(person, ebene, betrag, grund) {
      const stand = boerse(person);
      const vorher = zahlSicher(stand[ebene]);
      betrag = schaffen(ebene, betrag, grund);
      if (betrag <= 0) return 0;
      const tilgung = Math.min(betrag, Math.max(0, -vorher));
      if (tilgung > 0) vernichtenMenge(ebene, tilgung, "rueckzahlung");
      setze(stand, ebene, vorher + betrag);
      spiegel(person);
      return betrag;
    }

    /* Umbuchung. Was ein Minus auffüllt, wird vernichtet, sonst bleibt der Umlauf zu hoch. */
    function ueberweisen(von, nachPerson, ebene, betrag) {
      betrag = Math.min(zahlSicher(betrag), Math.max(0, zahlSicher(von[ebene])));
      if (betrag <= 0) return 0;
      setze(von, ebene, zahlSicher(von[ebene]) - betrag);
      const stand = boerse(nachPerson);
      const vorher = zahlSicher(stand[ebene]);
      const tilgung = Math.min(betrag, Math.max(0, -vorher));
      if (tilgung > 0) vernichtenMenge(ebene, tilgung, "rueckzahlung");
      setze(stand, ebene, vorher + betrag);
      spiegel(nachPerson);
      return betrag;
    }

    function zahlVon(person, ebene, betrag, zielHalter, lern) {
      betrag = zahlSicher(betrag);
      if (betrag <= 0 || ebene < 1 || ebene > 4) return 0;
      const stand = boerse(person);
      const vorher = zahlSicher(stand[ebene]);
      const raum = vorher + dispoVon(person, lern);
      const zahl = Math.min(betrag, Math.max(0, raum));
      if (zahl <= 0) return 0;
      const ausDispo = Math.max(0, zahl - Math.max(0, vorher));
      setze(stand, ebene, vorher - zahl);
      if (ausDispo > 0) schaffen(ebene, ausDispo, "dispo");
      if (zielHalter) {
        const zielVor = zahlSicher(zielHalter[ebene]);
        const loch = Math.min(zahl, Math.max(0, -zielVor));
        if (loch > 0) vernichtenMenge(ebene, loch, "rueckzahlung");
        setze(zielHalter, ebene, zielVor + zahl);
      } else vernichtenMenge(ebene, zahl, "einzug");
      spiegel(person);
      oeko.nachfrage[ebene] = zahlSicher(oeko.nachfrage[ebene] + zahl);
      return zahl;
    }

    function gruendeRat(lern) {
      const ebene = kreditEbene(lern);
      const basis = paramsAus(parameter);
      lern.oeko = {
        ebene: ebene,
        params: JSON.parse(JSON.stringify(basis)),
        basis: basis,
        pending: [],
        notfall: null,
        zuletzt: {},
        budgets: {},
        kredite: [],
        naechste: 1,
        unmetCare: 0,
        ruhig: 0,
        wechselVolumen: 0
      };
      TITEL.forEach(function (titel) { lern.oeko.budgets[titel] = 0; });
      kasse(lern);
    }

    function willkommen(person, lern) {
      if (!person || !lern || person.begruesst) return false;
      if (!lern.oeko) gruendeRat(lern);
      const reif = lern.ebene >= 1 || lern.mitglieder.length >= 10;
      if (!reif) return false;
      const betrag = lern.oeko.params.willkommensgeld;
      person.begruesst = true;
      person.kontoEbene = kreditEbene(lern);
      if (betrag > 0) gutschriftAuf(person, person.kontoEbene, betrag, "willkommen");
      return true;
    }

    function gutschreiben(person, betrag, grund, zugang) {
      if (!zugang(person) || !Number.isFinite(betrag) || betrag <= 0) return false;
      const ebene = person.kontoEbene || 1;
      const art = grund === "entschaedigung" ? "entschaedigung" : (grund === "start" ? "willkommen" : "lohn");
      if (art !== "willkommen" && art !== "entschaedigung") {
        const rest = Math.max(0, parameter.anspruchLimit - (person.anspruch || 0));
        betrag = Math.min(betrag, rest);
        if (betrag <= 0) return false;
        person.anspruch = zahlSicher(person.anspruch) + betrag;
      }
      gutschriftAuf(person, ebene, betrag, art);
      return true;
    }

    function vernichten(person, betrag) {
      betrag = zahlSicher(betrag);
      if (!person || betrag <= 0) return 0;
      const stand = boerse(person);
      const weg = Math.min(betrag, Math.max(0, stand[1]));
      if (weg <= 0) return 0;
      setze(stand, 1, stand[1] - weg);
      vernichtenMenge(1, weg, "einzug");
      spiegel(person);
      return weg;
    }

    function abgang(person) {
      if (!person) return;
      const stand = boerse(person);
      for (let ebene = 1; ebene <= 4; ebene++) {
        const pos = Math.max(0, stand[ebene]);
        if (pos > 0) {
          setze(stand, ebene, 0);
          vernichtenMenge(ebene, pos, "einzug");
        } else if (stand[ebene] < 0) {
          setze(stand, ebene, 0);
        }
      }
      spiegel(person);
    }

    function kontoSchliessen(person) {
      abgang(person);
    }

    function transferAusKasse(lern, person, betrag) {
      if (!lern || !person || !Number.isFinite(betrag) || betrag <= 0) return false;
      const ebene = kreditEbene(lern);
      const topf = kasse(lern);
      if (topf[ebene] < betrag) return false;
      const ok = ueberweisen(topf, person, ebene, betrag) > 0;
      lern.kasse = zahlSicher(topf[1]);
      return ok;
    }

    function wechsle(halter, von, nach, betrag) {
      betrag = zahlSicher(betrag);
      if (betrag <= 0 || von === nach || !(oeko.kurse[nach] > 0) || !(oeko.kurse[von] > 0)) return 0;
      const maxCredits = 50 / oeko.kurse[von];
      betrag = Math.min(betrag, maxCredits, Math.max(0, halter[von]));
      if (betrag <= 0) return 0;
      const spread = 0.02;
      const aus = betrag * oeko.kurse[von] / oeko.kurse[nach] * (1 - spread);
      setze(halter, von, halter[von] - betrag);
      vernichtenMenge(von, betrag * spread, "spread");
      /* Der Rest wechselt die Ebene: vernichten bei von, schöpfen bei nach. */
      vernichtenMenge(von, betrag * (1 - spread), "spread");
      oeko.gruende[von].spread = zahlSicher(oeko.gruende[von].spread - betrag * (1 - spread));
      const gut = schaffen(nach, aus, "zuschuss");
      setze(halter, nach, halter[nach] + gut);
      oeko.wechsel.volumenMA = zahlSicher(oeko.wechsel.volumenMA + betrag * oeko.kurse[von] * (1 - spread));
      oeko.wechsel.spreadVernichtet = zahlSicher(oeko.wechsel.spreadVernichtet + betrag * spread * oeko.kurse[von]);
      return gut;
    }

    function beschliessen(lern, feld, neu, grund, notfall) {
      if (!lern.oeko || !oeko.ratPasstAn) return;
      const alt = lern.oeko.params[feld];
      if (typeof alt === "number" && Math.abs(alt - neu) < 1e-6) return;
      if (lern.oeko.zuletzt[feld] != null && sim.woche - lern.oeko.zuletzt[feld] < 4) return;
      const eintrag = {
        woche: sim.woche,
        rat: lern.name,
        ebene: kreditEbene(lern),
        feld: feld,
        alt: alt,
        neu: neu,
        grund: grund,
        weg: notfall ? "eil" : "normal",
        sonne: sim.woche + (notfall ? 1 : 14)
      };
      if (notfall) {
        lern.oeko.notfall = { feld: feld, alt: alt, bis: sim.woche + 1, grund: grund };
        lern.oeko.params[feld] = neu;
        lern.oeko.zuletzt[feld] = sim.woche;
        oeko.vertrauen[kreditEbene(lern)] = Math.max(0.05, oeko.vertrauen[kreditEbene(lern)] - 0.02);
      } else {
        lern.oeko.pending.push({
          feld: feld,
          neu: neu,
          alt: alt,
          grund: grund,
          wirksam: sim.woche + 1,
          sonne: sim.woche + 14
        });
      }
      if (oeko.beschluesse.length < 40) oeko.beschluesse.push(eintrag);
      if (oeko.hinweise < 10 && typeof melde === "function") {
        oeko.hinweise += 1;
        melde(lern.name + " beschließt " + feld + " " + alt + " → " + neu + " (" + grund + (notfall ? ", Eilweg" : ", in einer Woche") + ").");
      }
    }

    function wendePending(lern) {
      if (!lern.oeko) return;
      const bleiben = [];
      lern.oeko.pending.forEach(function (eintrag) {
        if (sim.woche < eintrag.wirksam) {
          bleiben.push(eintrag);
          return;
        }
        lern.oeko.params[eintrag.feld] = eintrag.neu;
        lern.oeko.zuletzt[eintrag.feld] = sim.woche;
        eintrag.sonneOffen = eintrag.sonne;
      });
      lern.oeko.pending = bleiben;
      if (lern.oeko.notfall && sim.woche >= lern.oeko.notfall.bis) {
        const hunger = (lern.hunger || 0) / 100;
        if (hunger > 0.05 && lern.oeko.notfall.feld === "grundzuteilung") {
          lern.oeko.notfall = null;
        } else {
          const alt = lern.oeko.notfall.alt;
          lern.oeko.params[lern.oeko.notfall.feld] = alt;
          lern.oeko.notfall = null;
        }
      }
      Object.keys(lern.oeko.zuletzt).forEach(function (feld) {
        const seit = lern.oeko.zuletzt[feld];
        if (seit != null && sim.woche - seit >= 13 && lern.oeko.basis[feld] != null && !lern.oeko.notfall) {
          lern.oeko.params[feld] = lern.oeko.basis[feld];
          lern.oeko.zuletzt[feld] = sim.woche;
        }
      });
    }

    function regeln(lern, leute) {
      if (!oeko.ratPasstAn || !lern.oeko) return;
      const p = lern.oeko.params;
      const basis = lern.oeko.basis;
      const hunger = (lern.hunger || 0) / 100;
      let hort = 0;
      let dispoLeute = 0;
      let erwachsen = 0;
      let muessig = 0;
      (leute || []).forEach(function (person) {
        if (!person) return;
        const ebene = person.kontoEbene || kreditEbene(lern);
        const stand = boerse(person)[ebene];
        if (stand > p.freibetrag * 2) hort += 1;
        if (stand < 0) dispoLeute += 1;
        if (person.alter >= 15) {
          erwachsen += 1;
          if (person.verweigert || person.sanktion >= 2) muessig += 1;
        }
      });
      const n = Math.max(1, (leute || []).length);
      const hortAnteil = hort / n;
      const muessigAnteil = erwachsen ? muessig / erwachsen : 0;
      const ebene = kreditEbene(lern);
      const vorher = oeko.kursVor3Monaten[ebene] || oeko.kurse[ebene];
      const gefallen = vorher > 0 && oeko.kurse[ebene] < vorher * 0.85;
      const preisAlt = oeko.preis[ebene];
      const real = Math.max(1, (lern.vorratTage || 0) * Math.max(1, lern.mitglieder.length));
      const neuPreis = 5 * ebene * Math.pow(Math.max(0.2, umlauf(ebene) / real), 0.4);
      oeko.preis[ebene] = zahlSicher(Math.max(1, Math.min(80, neuPreis)));
      lern.preisIndex = oeko.preis[ebene] / (5 * ebene);
      const inflation = preisAlt > 0 ? (oeko.preis[ebene] - preisAlt) / preisAlt : 0;
      if (hunger > 0.05) {
        beschliessen(lern, "grundzuteilung", Math.min(basis.grundzuteilung * 3, Math.round(p.grundzuteilung * 1.25)), "Hunger über 5 %", true);
        p.budgetAnteile.food = Math.min(0.4, p.budgetAnteile.food + 0.05);
      }
      if (hortAnteil > 0.2) {
        beschliessen(lern, "abschreibungMonat", Math.min(0.1, Math.round((p.abschreibungMonat + 0.01) * 100) / 100), "Hortung über 20 %", false);
        beschliessen(lern, "freibetrag", Math.max(20, Math.round(p.freibetrag * 0.9)), "Freibetrag bei Hortung", false);
      }
      if (inflation > 0.03 && oeko.monatGeschaffen[ebene] > oeko.monatVernichtet[ebene]) {
        beschliessen(lern, "monatsausgabe", Math.max(0, Math.round(p.monatsausgabe * 0.9)), "Inflation", false);
        beschliessen(lern, "dispo", Math.max(0, Math.round(p.dispo * 0.9)), "Inflation, Dispo", false);
      }
      if (muessigAnteil > 0.1) {
        beschliessen(lern, "monatsausgabe", Math.round(p.monatsausgabe * 1.1), "ungenutzte Arbeit", false);
      }
      if (lern.oeko.unmetCare > 0) {
        beschliessen(lern, "lohnPflege", Math.round(p.lohnPflege * 1.1), "Pflege ungedeckt, mehr Lohn statt mehr Geld", false);
      }
      if (gefallen) {
        beschliessen(lern, "tageslimit", Math.max(10, Math.round(p.tageslimit * 0.5)), "Kursverlust über 15 %", false);
        beschliessen(lern, "monatsausgabe", Math.max(0, Math.round(p.monatsausgabe * 0.9)), "Kursverlust", false);
      }
      const ausfall = oeko.kredite.ausgefallen;
      const entscheidungen = ausfall + oeko.kredite.zurueck;
      if (entscheidungen > 4 && ausfall / entscheidungen > 0.3) {
        beschliessen(lern, "risiko", Math.max(0.1, Math.round(p.risiko * 0.8 * 100) / 100), "viele Kreditausfälle", false);
      }
      const ruhig = hunger <= 0.05 && hortAnteil <= 0.2 && inflation <= 0.03 && muessigAnteil <= 0.1 && !gefallen;
      lern.oeko.ruhig = ruhig ? lern.oeko.ruhig + 1 : 0;
      if (lern.oeko.ruhig >= 3) {
        if (p.abschreibungMonat > basis.abschreibungMonat) {
          beschliessen(lern, "abschreibungMonat", Math.max(basis.abschreibungMonat, Math.round((p.abschreibungMonat - 0.01) * 100) / 100), "drei ruhige Monate", false);
        }
        if (p.grundzuteilung > basis.grundzuteilung) {
          beschliessen(lern, "grundzuteilung", Math.max(basis.grundzuteilung, Math.round(p.grundzuteilung * 0.9)), "Grundzuteilung zurück", false);
        }
        oeko.vertrauen[ebene] = Math.min(1, oeko.vertrauen[ebene] + 0.01);
      }
    }

    function monatsEtat(lern) {
      const p = lern.oeko.params;
      const ebene = kreditEbene(lern);
      const summe = schaffen(ebene, p.monatsausgabe, "etat");
      if (summe <= 0) return;
      const topf = kasse(lern);
      setze(topf, ebene, topf[ebene] + summe);
      TITEL.forEach(function (titel) {
        lern.oeko.budgets[titel] = zahlSicher(summe * (p.budgetAnteile[titel] || 0));
      });
      lern.kasse = zahlSicher(topf[1]);
    }

    function pflegeUndBildung(lern, leute) {
      const ebene = kreditEbene(lern);
      let alte = 0;
      let kinder = 0;
      const pflegerListe = [];
      (leute || []).forEach(function (person) {
        if (!person) return;
        if (person.alter >= 70) alte += 1;
        if (person.alter < 15) kinder += 1;
        if (person.alter >= 15 && person.art === "selbstlos") pflegerListe.push(person);
      });
      const pfleger = pflegerListe.length;
      const bedarf = alte * 2;
      const stunden = pfleger * 4;
      lern.oeko.unmetCare = bedarf > 0 ? Math.max(0, (bedarf - stunden) / bedarf) : 0;
      const lohn = Math.min(lern.oeko.budgets.elderCare || 0, pfleger * lern.oeko.params.lohnPflege);
      if (lohn > 0 && pfleger > 0) {
        const topf = kasse(lern);
        const zahl = Math.min(lohn, Math.max(0, topf[ebene]));
        if (zahl > 0) {
          let rest = zahl;
          pflegerListe.forEach(function (person, index) {
            const teil = index === pfleger - 1 ? rest : zahl / pfleger;
            rest -= teil;
            ueberweisen(topf, person, ebene, teil);
          });
        }
      }
      const bildung = Math.min(lern.oeko.budgets.education || 0, kinder * 2);
      if (bildung > 0) {
        const topf = kasse(lern);
        const zahl = Math.min(bildung, Math.max(0, topf[ebene]));
        if (zahl > 0) {
          setze(topf, ebene, topf[ebene] - zahl);
          vernichtenMenge(ebene, zahl, "einzug");
        }
        lern.oeko.budgets.education = 0;
      }
      lern.kasse = zahlSicher(kasse(lern)[1]);
    }

    function krediteBedienen(lern, leute) {
      if (!lern.oeko || kreditEbene(lern) !== 1) return;
      const p = lern.oeko.params;
      const offen = lern.oeko.kredite.filter(function (k) { return k.status === "offen"; });
      if (rng.next() < 0.12 && (leute || []).length > 12) {
        const schuldner = (leute || []).filter(function (person) {
          return person && person.alter >= 15 && person.konto && !person.gesperrt;
        })[0];
        if (schuldner && (schuldner.kreditSperre || 0) < sim.woche) {
          const schon = offen.some(function (k) { return k.schuldner === schuldner.uid; });
          const wuerde = !schuldner.ausgefallen || rng.next() < p.risiko;
          if (!schon && wuerde) {
            const betrag = p.kreditMax;
            gutschriftAuf(schuldner, 1, betrag, "kredit");
            lern.oeko.kredite.push({
              id: lern.oeko.naechste++,
              schuldner: schuldner.uid,
              betrag: betrag,
              offen: betrag,
              faellig: sim.woche + 16,
              status: "offen",
              zweck: "workshop"
            });
            oeko.kredite.offen += 1;
            oeko.kredite.volumen = zahlSicher(oeko.kredite.volumen + betrag);
          }
        }
      }
      lern.oeko.kredite.forEach(function (kredit) {
        if (kredit.status !== "offen") return;
        const person = (leute || []).filter(function (eintrag) { return eintrag && eintrag.uid === kredit.schuldner; })[0];
        const rate = Math.max(1, Math.round(kredit.offen * 0.1));
        if (person && boerse(person)[1] >= rate) {
          const stand = boerse(person);
          setze(stand, 1, stand[1] - rate);
          vernichtenMenge(1, rate, "rueckzahlung");
          spiegel(person);
          kredit.offen = zahlSicher(kredit.offen - rate);
          if (kredit.offen <= 1) {
            kredit.status = "zurueck";
            oeko.kredite.zurueck += 1;
            oeko.kredite.offen = Math.max(0, oeko.kredite.offen - 1);
          }
          return;
        }
        if (sim.woche >= kredit.faellig || (lern.hunger || 0) > 60) {
          const erlass = kredit.offen * p.erlassAnteil;
          kredit.offen = zahlSicher(kredit.offen - erlass);
          kredit.status = kredit.offen <= 1 ? "erlassen" : "teil";
          oeko.kredite.erlassen += 1;
          oeko.kredite.erlassenVolumen = zahlSicher(oeko.kredite.erlassenVolumen + erlass);
          oeko.kredite.ausgefallen += 1;
          oeko.kredite.offen = Math.max(0, oeko.kredite.offen - 1);
          if (person) {
            person.ausgefallen = true;
            person.kreditSperre = sim.woche + 8;
          }
        }
      });
    }

    function beschaffen(lern) {
      if (!lern.oeko || lern.mitglieder.length < 20) return;
      const ebene = kreditEbene(lern);
      oeko.beschaffung.auftraege += 1;
      const topf = kasse(lern);
      const zielEbene = 3;
      const preisL3 = 20;
      const kurs = oeko.kurse[ebene] > 0 ? oeko.kurse[zielEbene] / oeko.kurse[ebene] : 6;
      const kosten = preisL3 * kurs;
      if (!lern.oeko.params.wechselGesperrt && topf[ebene] >= kosten) {
        wechsle(topf, ebene, zielEbene, kosten);
        const da = Math.min(preisL3, Math.max(0, topf[zielEbene]));
        if (da > 0) {
          setze(topf, zielEbene, topf[zielEbene] - da);
          vernichtenMenge(zielEbene, da, "einzug");
          lern.oeko.budgets.education = zahlSicher((lern.oeko.budgets.education || 0) + 1);
          oeko.beschaffung.gelungen += 1;
        } else oeko.beschaffung.gescheitert += 1;
      } else oeko.beschaffung.gescheitert += 1;
      const minAussen = parameter.aussenMindestEbene || 0;
      if (minAussen > 0 && ebene >= minAussen && topf[ebene] >= 15) {
        setze(topf, ebene, topf[ebene] - 15);
        vernichtenMenge(ebene, 15, "einzug");
        oeko.beschaffung.gelungen += 1;
      } else if (rng.next() < 0.25) {
        oeko.beschaffung.naturaltausch += 1;
        oeko.beschaffung.gescheitert += 1;
      }
      lern.kasse = zahlSicher(topf[1]);
    }

    function kurseNachziehen() {
      for (let ebene = 1; ebene <= 4; ebene++) {
        const angebot = oeko.angebot[ebene];
        const nachfrage = oeko.nachfrage[ebene];
        const druck = (nachfrage - angebot) / (nachfrage + angebot + 1);
        const faktor = 1 + 0.05 * Math.max(-1, Math.min(1, druck));
        oeko.kurse[ebene] = zahlSicher(Math.max(kurseStart[ebene] * 0.25, Math.min(kurseStart[ebene] * 4, oeko.kurse[ebene] * faktor)));
        oeko.angebot[ebene] = 0;
        oeko.nachfrage[ebene] = 0;
        oeko.monatGeschaffen[ebene] = 0;
        oeko.monatVernichtet[ebene] = 0;
      }
      oeko.kursHistorie.push({ woche: sim.woche, kurse: { 1: oeko.kurse[1], 2: oeko.kurse[2], 3: oeko.kurse[3], 4: oeko.kurse[4] } });
      const alt = oeko.kursHistorie.filter(function (punkt) { return sim.woche - punkt.woche >= 12; }).pop();
      if (alt) oeko.kursVor3Monaten = alt.kurse;
    }

    function monatsSnapshot() {
      const punkt = { w: sim.woche, ebene: {} };
      for (let ebene = 1; ebene <= 4; ebene++) {
        punkt.ebene[ebene] = {
          u: Math.round(umlauf(ebene)),
          geschaffen: Math.round(oeko.geschaffen[ebene]),
          vernichtet: Math.round(oeko.vernichtet[ebene]),
          preis: Math.round(oeko.preis[ebene] * 10) / 10,
          kurs: Math.round(oeko.kurse[ebene] * 1000) / 1000,
          vertrauen: Math.round(oeko.vertrauen[ebene] * 100) / 100
        };
      }
      punkt.kredite = {
        offen: oeko.kredite.offen,
        erlassen: oeko.kredite.erlassen,
        zurueck: oeko.kredite.zurueck
      };
      punkt.beschaffung = {
        gelungen: oeko.beschaffung.gelungen,
        gescheitert: oeko.beschaffung.gescheitert
      };
      oeko.monatsreihe.push(punkt);
      let abweichung = 0;
      for (let ebene = 1; ebene <= 4; ebene++) abweichung += Math.abs(oeko.positiv[ebene] - umlauf(ebene));
      oeko.invariantOk = abweichung < 1.5 && Number.isFinite(sim.umlauf);
    }

    function ratswoche(lern, leute) {
      if (!lern || lern.aufgeloest) return;
      if (!lern.oeko) gruendeRat(lern);
      wendePending(lern);
      const monat = sim.woche > 0 && sim.woche % 4 === 0;
      if (!monat) return;
      monatsEtat(lern);
      pflegeUndBildung(lern, leute || []);
      krediteBedienen(lern, leute || []);
      beschaffen(lern);
      regeln(lern, leute || []);
    }

    function wochenabschluss(lern, leute, zugang) {
      if (!lern || lern.aufgeloest) return;
      if (!lern.oeko) gruendeRat(lern);
      const ebene = kreditEbene(lern);
      const p = lern.oeko.params;
      const monat = sim.woche > 0 && sim.woche % 4 === 0;
      (leute || []).forEach(function (person) {
        if (!person) return;
        if (!person.begruesst) willkommen(person, lern);
        if (!person.begruesst) return;
        if (monat) person.anspruch = 0;
        const arbeitet = zugang(person) && !person.verweigert && person.krankBis < sim.woche && person.alter >= 15 && person.bildungRest <= 0;
        if (arbeitet && parameter.wochenlohn > 0) gutschriftAuf(person, person.kontoEbene || ebene, parameter.wochenlohn, "lohn");
        if (monat && p.grundzuteilung > 0 && zugang(person)) {
          const betrag = person.alter < 15 ? p.grundzuteilung * 0.5 : p.grundzuteilung;
          gutschriftAuf(person, person.kontoEbene || ebene, betrag, "zuteilung");
        }
        const mahlzeit = (parameter.preis || 5) * (lern.preisIndex || 1);
        if (zugang(person) && mahlzeit > 0) zahlVon(person, person.kontoEbene || ebene, mahlzeit, kasse(lern), lern);
        if (monat && p.abschreibungMonat > 0 && zugang(person)) {
          const stand = boerse(person);
          const ueber = stand[ebene] - p.freibetrag;
          if (ueber > 0) {
            const weg = ueber * p.abschreibungMonat;
            setze(stand, ebene, stand[ebene] - weg);
            vernichtenMenge(ebene, weg, "abschreibung");
            spiegel(person);
          }
        }
      });
      lern.kasse = zahlSicher(kasse(lern)[1]);
      ratswoche(lern, leute);
    }

    function monatsabschluss() {
      if (!(sim.woche > 0 && sim.woche % 4 === 0)) return;
      if (oeko.letzterMonat === sim.woche) return;
      oeko.letzterMonat = sim.woche;
      kurseNachziehen();
      monatsSnapshot();
    }

    return {
      modell: "lx-credits",
      gruendeRat: gruendeRat,
      willkommen: willkommen,
      gutschreiben: gutschreiben,
      vernichten: vernichten,
      abgang: abgang,
      kontoSchliessen: kontoSchliessen,
      transferAusKasse: transferAusKasse,
      wochenabschluss: wochenabschluss,
      ratswoche: ratswoche,
      monatsabschluss: monatsabschluss,
      umlauf: umlauf
    };
  }

  LERN.erstelleWaehrung = erstelleWaehrung;
})(globalThis.LERN);
