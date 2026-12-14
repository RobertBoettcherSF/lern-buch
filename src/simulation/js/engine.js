/*
 * Wochenmodell der LERN-Simulation.
 *
 * Reihenfolge in jeder Woche (schritt):
 * 1. Zufallsereignis (Nachschub, Neuankömmlinge, Streit, Krankheit)
 * 2. Keim-Beratung oder Ratssitzung, Patt per W4
 * 3. Nahrung, Lohn, Preise
 * 4. Ausgleich über die nächsthöhere Ebene
 * 5. Notbeschlagnahme gehorteter Vorräte, Entschädigung in der Währung
 * 6. Widersacher, normale Konflikte, Sanktionen
 * 7. Lesekurse
 * 8. Einladungen und neue Keime in Nachbarorten
 * 9. Wahl, Teilung, Zusammenschluss
 * 10. Aufstieg L2, L3, L4. Wer aufsteigt, wird im unteren Gremium durch die Ersatzperson ersetzt.
 * 11. Ausgang prüfen
 *
 * Mitgliedschaft vergibt die Ausweisnummer. Dieselbe Zahl ist die Kontonummer.
 * Ohne Konto gibt es keinen Lohn, keine Entschädigung und keinen Vorrat aus dem LERN.
 * Sanktionen: Gespräch, Warnung, Ausschluss, Exil. Nichts davon ist Zwangsarbeit oder Hinrichtung.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  const ART_SELBSTLOS = "selbstlos";
  const ART_NORMAL = "normal";
  const ART_WIDER = "widersacher";

  function erstelleSimulation(daten, rohParameter) {
    const parameter = LERN.normalisiere(rohParameter || {});
    const anpassungen = parameter.anpassungen || [];
    delete parameter.anpassungen;
    const deckelBasis = LERN.bevoelkerungsdeckel(daten, parameter);
    const bedarfZiel = LERN.bedarfEbene(parameter.zielEbene, parameter);
    const rng = LERN.zufall(parameter.saat);
    /* Eine Saat, ein Klima: Einladungen und neue Keime bleiben den ganzen Lauf schneller oder langsamer. */
    const klima = Math.round((0.68 + rng.next() * 0.64) * 100) / 100;
    const welt = LERN.baueWelt(daten, parameter);
    const personen = [null];
    const haushalte = [null];
    const lerns = [];
    const namenZaehler = {};

    const sim = {
      parameter: parameter,
      saat: parameter.saat,
      witterung: klima,
      woche: 0,
      tag: 0,
      fertig: false,
      weltId: welt.id,
      weltTitel: welt.titel,
      weltHinweis: welt.hinweis,
      startOrt: welt.orte[welt.keim.ortId] ? welt.orte[welt.keim.ortId].name : "",
      startStrasse: welt.keim.strassenName,
      anpassungen: anpassungen,
      deckel: {
        einwohner: deckelBasis.einwohner,
        pool: deckelBasis.pool,
        bedarf: bedarfZiel,
        zielEbene: parameter.zielEbene,
        reicht: deckelBasis.pool + parameter.keimGroesse >= bedarfZiel
      },
      umlauf: 0,
      schoepfung: 0,
      konflikteWoche: 0,
      hungerStreak: 0,
      wochenOhneWachstum: 0,
      mitgliederCache: 0,
      reihe: [],
      ereignisse: [],
      meilen: { L1: null, L2: null, L3: null, L4: null, L5: null, L6: null, L7: null, L8: null },
      ausgang: { ergebnis: "laeuft", grund: "", woche: 0, tag: 0, hoechsteEbene: 0 },
      zaehler: {
        patts: 0,
        d4Gegen: 0,
        d4FolgteKonflikt: 0,
        warnungen: 0,
        auschluesse: 0,
        exile: 0,
        gespraeche: 0,
        berufungen: 0,
        beschlagnahmen: 0,
        entschaedigung: 0,
        bildung: 0,
        anderswo: 0,
        aufstiege: 0,
        ohneMehrheit: 0,
        neuankoemmlinge: 0,
        abweisungen: 0,
        stufen: [0, 0, 0, 0, 0, 0, 0, 0],
        ersteHilfeOhneKonto: 0,
        waehrungsversuche: 0,
        selbstbuchungVerhindert: 0,
        zweiteNummerVerhindert: 0,
        hungerAbgaenge: 0,
        besuche: 0,
        absagen: 0,
        kranke: 0,
      },
    };

    const geld = LERN.erstelleWaehrung(sim, parameter, function (text) {
      protokoll("versorgung", text, true);
    });
    sim.waehrungModell = geld.modell;

    const vergebeneKennungen = {};
    let kennungZaehler = 0;
    const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    /* Kapitel 7.5: immer drei Buchstaben (26³ = 17576), dann Laufnummer und Prüfziffer. */
    function kennungAusIndex(index) {
      const n = index % 17576;
      return ALPHA.charAt(Math.floor(n / 676)) + ALPHA.charAt(Math.floor(n / 26) % 26) + ALPHA.charAt(n % 26);
    }

    function neueKennung(bevorzugt) {
      if (bevorzugt && bevorzugt.length === 3 && !vergebeneKennungen[bevorzugt]) {
        vergebeneKennungen[bevorzugt] = true;
        return bevorzugt;
      }
      let kennung = "";
      do {
        kennung = kennungAusIndex(kennungZaehler);
        kennungZaehler += 1;
      } while (vergebeneKennungen[kennung]);
      vergebeneKennungen[kennung] = true;
      return kennung;
    }

    function zahlSicher(n) {
      return typeof n === "number" && Number.isFinite(n) ? n : 0;
    }

    function formatiereNummer(kennung, lauf) {
      const stellen = lauf > 999 ? 4 : 3;
      let text = String(lauf);
      while (text.length < stellen) text = "0" + text;
      let summe = 0;
      for (let i = 0; i < text.length; i++) summe += Number(text.charAt(i));
      return kennung + "-" + text + "-" + (summe % 10);
    }

    function protokoll(art, text, wichtig) {
      if (!wichtig && sim.ereignisse.length > 1800) return;
      sim.ereignisse.push({
        woche: sim.woche,
        tag: sim.tag,
        art: art,
        text: text,
        wichtig: !!wichtig,
      });
    }

    function person(uid) {
      return personen[uid] || null;
    }

    function bez(p) {
      if (!p) return "unbekannt";
      if (p.name && p.konto) return p.name + " (Konto " + p.konto + ")";
      if (p.name) return p.name;
      if (p.konto) return "Konto " + p.konto;
      return "ohne Konto";
    }

    function zugang(p) {
      return !!(p && p.konto && !p.gesperrt && p.sanktion < 2 && p.lernId);
    }

    /* Buchungen laufen nur über das Währungsmodell. Siehe js/waehrung.js. */
    function gutschreiben(p, betrag, grund) {
      return geld.gutschreiben(p, betrag, grund, zugang);
    }

    function vernichtenBetrag(p, betrag) {
      return geld.vernichten(p, betrag);
    }

    function zieheArt() {
      const w = rng.next();
      if (w < parameter.anteilSelbstlos) return ART_SELBSTLOS;
      if (w < parameter.anteilSelbstlos + parameter.anteilWidersacher) return ART_WIDER;
      return ART_NORMAL;
    }

    function zieheTyp() {
      const g = parameter.typGewichte;
      const w = rng.next();
      let summe = 0;
      for (let t = 1; t <= 7; t++) {
        summe += g[t] || 0;
        if (w <= summe) return t;
      }
      return 7;
    }

    function charakterFuer(art) {
      if (art === ART_SELBSTLOS) return rng.int(72, 96);
      if (art === ART_WIDER) return rng.int(18, 55);
      return rng.int(42, 78);
    }

    function neuerMensch(vorlage, ortId, haushaltId) {
      const vor = vorlage || {};
      const uid = personen.length;
      const alter = vor.alter != null ? vor.alter : (rng.next() < parameter.anteilKinder ? rng.int(0, 14) : rng.int(15, 85));
      let art = vor.art || (alter < 15 ? ART_NORMAL : zieheArt());
      if (art !== ART_SELBSTLOS && art !== ART_NORMAL && art !== ART_WIDER) art = ART_NORMAL;
      if (alter < 15 && art === ART_WIDER) art = ART_NORMAL;
      const p = {
        uid: uid,
        konto: "",
        kontoart: "",
        anspruch: 0,
        ausschlussSchon: false,
        name: vor.name || "",
        alter: alter,
        art: art,
        typ: 0,
        empfaenglich: false,
        starrheit: 0,
        lesekundig: vor.lesekundig != null ? !!vor.lesekundig : (alter < 15 ? alter >= 10 : rng.next() < parameter.anteilLesekundig),
        faehigkeit: vor.faehigkeit || "",
        ortId: ortId,
        haushaltId: haushaltId,
        lernId: 0,
        guthaben: 0,
        gesperrt: false,
        sanktion: 0,
        sanktionBis: 0,
        stufe: 0,
        vorfaelle: 0,
        bildungRest: 0,
        anderswo: false,
        charakter: vor.charakter != null ? vor.charakter : charakterFuer(art),
        amtSperre: false,
        amtFreiAb: 0,
        imGremium: false,
        krankBis: 0,
        verweigert: false,
        wirbt: false,
        bekannt: Math.floor(haushaltId / 6),
        d4GegenBis: 0,
      };
      if (p.art === ART_WIDER && p.alter >= 15) {
        p.typ = vor.typ || zieheTyp();
        if (p.typ === 4) p.verweigert = true;
      } else if (p.art === ART_NORMAL && p.alter >= 15) {
        p.empfaenglich = rng.next() < parameter.anteilEmpfaenglich;
      }
      if (p.alter >= 15) p.starrheit = zieheStarrheit(p.art, p.empfaenglich);
      personen.push(p);
      return p;
    }

    function neuerHaushalt(ortId, vorratTage) {
      const id = haushalte.length;
      const haus = {
        id: id,
        ortId: ortId,
        personen: [],
        privat: 0,
        vorratTage: vorratTage == null ? null : vorratTage,
        eingebracht: false,
      };
      haushalte.push(haus);
      return haus;
    }

    function neuerLern(ortId, ebene, optionen) {
      const ort = welt.orte[ortId];
      const key = ebene + ":" + ortId;
      namenZaehler[key] = (namenZaehler[key] || 0) + 1;
      const n = namenZaehler[key];
      const name = ebene >= 2
        ? "L" + ebene + " · " + ort.name + (n > 1 ? " " + n : "")
        : ort.name + " " + n;
      const lern = {
        id: lerns.length + 1,
        name: name,
        ebene: ebene,
        ortId: ortId,
        status: ebene === 0 ? "keim" : "l" + ebene,
        mitglieder: [],
        haushaltIds: [],
        gremium: [],
        ersatz: [],
        gremiumKlasse: 0,
        kinder: [],
        elternId: 0,
        gegruendet: sim.woche,
        wochenAktiv: 0,
        vorrat: 0,
        vorratTage: 0,
        hunger: 0,
        preisIndex: 1,
        kasse: 0,
        konflikte: 0,
        sway: 0,
        spalt: 0,
        kaperWochen: 0,
        ernteFaktor: 1,
        aufgeloest: false,
        notizGezeigt: false,
        kennung: "",
        naechsteLaufnummer: 20,
        gemeinschaft: [],
      };
      if (ebene <= 1) {
        const wunsch = optionen && optionen.kennung;
        lern.kennung = neueKennung(wunsch || "");
        const konten = [];
        for (let nummer = 1; nummer <= 6; nummer++) konten.push(formatiereNummer(lern.kennung, nummer));
        lern.gemeinschaft = konten;
      }
      lerns.push(lern);
      geld.gruendeRat(lern);
      return lern;
    }

    function lernNachId(id) {
      for (let i = 0; i < lerns.length; i++) if (lerns[i].id === id) return lerns[i];
      return null;
    }

    function haushaltEinbringen(lern, haus) {
      if (!haus || haus.eingebracht) return;
      haus.eingebracht = true;
      const menschen = Math.max(1, haus.personen.length);
      let tage = haus.vorratTage;
      if (tage == null) {
        const acker = welt.orte[lern.ortId] ? welt.orte[lern.ortId].acker : 0.3;
        const land = acker > 0.45 ? 1.2 : 0.85;
        tage = parameter.anfangsvorratTage * land * (0.75 + rng.next() * 0.5);
      }
      haus.privat = tage * menschen * 0.35;
      lern.vorrat += tage * menschen * 0.65;
      lern.vorratTage = lern.mitglieder.length ? lern.vorrat / lern.mitglieder.length : 0;
      if (lern.haushaltIds.indexOf(haus.id) < 0) lern.haushaltIds.push(haus.id);
    }

    function aufnehmen(p, lern) {
      if (!p || p.lernId || p.sanktion === 3) return false;
      if (personen.length > 170000) return false;
      if (p.alter >= 15 && !p.lesekundig) {
        if (parameter.bildungAnbieten && rng.next() < 0.8) {
          p.bildungRest = parameter.bildungWochen;
        } else {
          p.anderswo = true;
          sim.zaehler.anderswo += 1;
          if (sim.zaehler.anderswo <= 12 || sim.zaehler.anderswo % 25 === 0) {
            protokoll("bildung", "Ein Mensch in " + lern.name + " kann die Zettelwahl nicht lesen. Angebot: Lesekurs oder Mitgliedschaft anderswo. Hier gibt es kein Konto.", false);
          }
          return false;
        }
      }
      if (p.typ === 4 && rng.next() < 0.45) return false;
      const lauf = lern.naechsteLaufnummer || 20;
      lern.naechsteLaufnummer = lauf + 1;
      p.kennung = lern.kennung;
      p.laufnummer = lauf;
      p.kontoart = p.alter < 15 ? "C" : "A";
      p.konto = formatiereNummer(lern.kennung || "XX", lauf);
      p.lernId = lern.id;
      p.sanktion = 0;
      p.gesperrt = false;
      p.anspruch = 0;
      lern.mitglieder.push(p.uid);
      sim.mitgliederCache += 1;
      if (lern.haushaltIds.indexOf(p.haushaltId) < 0) lern.haushaltIds.push(p.haushaltId);
      geld.willkommen(p, lern);
      return true;
    }

    function materialisiere(ort, stuecke) {
      const erzeugt = [];
      stuecke.forEach(function (stueck) {
        if (stueck.fest) {
          const haus = neuerHaushalt(ort.id, stueck.fest.vorratTage);
          const p = neuerMensch(stueck.fest, ort.id, haus.id);
          haus.personen.push(p.uid);
          erzeugt.push(p);
          return;
        }
        let uebrig = stueck.anzahl;
        let kinder = stueck.kinderFest || 0;
        const eimer = stueck.eimer;
        while (uebrig > 0) {
          let groesse = 1;
          if (stueck.einzelnerHaushalt) groesse = uebrig;
          else if (stueck.haushalteZiel) {
            const offenH = Math.max(1, stueck.haushalteZiel - (eimer ? eimer.haushalteErzeugt : 0));
            groesse = Math.max(1, Math.min(uebrig, Math.round(uebrig / offenH)));
            if (eimer) eimer.haushalteErzeugt += 1;
          } else if (ort.haushalteZiel && stueck.eimer && stueck.eimer.art === "rest") {
            const offenH = Math.max(1, ort.haushalteZiel - ort.haushalteErzeugt);
            groesse = Math.max(1, Math.min(uebrig, Math.round(uebrig / offenH)));
            ort.haushalteErzeugt += 1;
          } else {
            groesse = Math.min(uebrig, rng.int(1, 4));
          }
          const haus = neuerHaushalt(ort.id, stueck.vorratTage);
          for (let i = 0; i < groesse; i++) {
            const kind = kinder > 0;
            if (kind) kinder -= 1;
            const faehigkeit = !kind && stueck.faehigkeiten && stueck.faehigkeiten.length && i === 0
              ? stueck.faehigkeiten[rng.int(0, stueck.faehigkeiten.length - 1)]
              : "";
            const p = neuerMensch({
              alter: kind ? rng.int(0, 14) : null,
              faehigkeit: faehigkeit,
            }, ort.id, haus.id);
            haus.personen.push(p.uid);
            erzeugt.push(p);
          }
          uebrig -= groesse;
        }
      });
      return erzeugt;
    }

    function waehlerVon(lern) {
      const liste = [];
      for (let i = 0; i < lern.mitglieder.length; i++) {
        const p = person(lern.mitglieder[i]);
        if (!p || p.alter < 15 || p.sanktion >= 2 || p.bildungRest > 0 || !p.lesekundig) continue;
        if (!p.konto || p.gesperrt) continue;
        liste.push(p);
      }
      return liste;
    }

    function waehlbar(p, mitSperre) {
      if (!p || p.alter < 15 || p.sanktion >= 2 || p.bildungRest > 0 || !p.lesekundig) return false;
      if (!zugang(p) && p.sanktion !== 1) return false;
      if (p.sanktion >= 2) return false;
      if (p.imGremium) return false;
      if (mitSperre && p.amtSperre && p.amtFreiAb > sim.woche) return false;
      return true;
    }

    function punkte(waehler, kandidat) {
      let s = kandidat.charakter;
      if (waehler.bekannt === kandidat.bekannt) s += 14;
      if (waehler.haushaltId === kandidat.haushaltId) s += 6;
      if (kandidat.art === ART_SELBSTLOS) s += 12;
      if (kandidat.art === ART_NORMAL) s += 3;
      if (kandidat.typ === 1) s += waehler.empfaenglich || waehler.typ === 1 ? 18 : -26;
      else if (kandidat.typ === 5) s += 3;
      else if (kandidat.typ > 0) s -= 12;
      if (kandidat.wirbt) s += waehler.empfaenglich ? 14 : -20;
      s += ((waehler.uid * 3 + kandidat.uid) % 5) * 0.03;
      return s;
    }

    function geheimeWahl(waehler, kandidaten, plaetze) {
      const gewaehlt = [];
      let feld = kandidaten.slice();
      let hinweis = "";
      for (let runde = 1; runde <= 8 && gewaehlt.length < plaetze && feld.length; runde++) {
        const offen = plaetze - gewaehlt.length;
        const nNamen = Math.min(runde === 1 ? 5 : offen, feld.length);
        const stimmen = {};
        const geraeusch = {};
        feld.forEach(function (k) {
          stimmen[k.uid] = 0;
          geraeusch[k.uid] = rng.next() * 5;
        });
        let zettel = 0;
        waehler.forEach(function (v) {
          zettel += 1;
          const reihe = feld.slice().sort(function (a, b) {
            const diff = (punkte(v, b) + geraeusch[b.uid]) - (punkte(v, a) + geraeusch[a.uid]);
            if (diff !== 0) return diff;
            return a.uid - b.uid;
          });
          const gesehen = {};
          const bis = Math.min(nNamen, reihe.length);
          for (let i = 0; i < bis; i++) {
            if (gesehen[reihe[i].uid]) continue;
            gesehen[reihe[i].uid] = true;
            stimmen[reihe[i].uid] += 1;
          }
        });
        const huerde = Math.floor(zettel / 2) + 1;
        const reihe = feld.slice().sort(function (a, b) {
          return (stimmen[b.uid] || 0) - (stimmen[a.uid] || 0) || b.charakter - a.charakter || a.uid - b.uid;
        });
        const sieger = reihe.filter(function (k) { return (stimmen[k.uid] || 0) >= huerde; });
        if (sieger.length) {
          for (let i = 0; i < sieger.length && gewaehlt.length < plaetze; i++) gewaehlt.push(sieger[i]);
          const drin = {};
          gewaehlt.forEach(function (p) { drin[p.uid] = true; });
          feld = reihe.filter(function (k) { return !drin[k.uid]; });
        } else if (runde >= 4) {
          gewaehlt.push(reihe[0]);
          sim.zaehler.ohneMehrheit += 1;
          hinweis = "ohne Mehrheit in Runde " + runde + ", höchste Stimmenzahl";
          feld = reihe.slice(1);
        } else {
          feld = reihe.slice(0, Math.max(offen + 1, Math.min(reihe.length, offen * 3 + 2)));
        }
      }
      return { gewaehlt: gewaehlt, hinweis: hinweis, rest: feld };
    }

    function gremiumGroesse(lern) {
      const w = waehlerVon(lern).length;
      if (w < 3) return 0;
      if (w < 8) return 3;
      if (w < parameter.minWaehlerL1) return 5;
      if (parameter.dorfSiebenUnter > 0 && w < parameter.dorfSiebenUnter) return 7;
      return parameter.gremium;
    }

    function loseAmtszeiten(sitze) {
      const jahre = [];
      for (let i = 0; i < sitze.length; i++) jahre.push((i % 3) + 1);
      for (let i = jahre.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        const t = jahre[i];
        jahre[i] = jahre[j];
        jahre[j] = t;
      }
      sitze.forEach(function (sitz, i) {
        sitz.seit = sim.woche;
        sitz.bisWoche = sim.woche + jahre[i] * parameter.wochenProAmtsjahr;
      });
    }

    function sitzFrei(lern, uid, mitSperre) {
      const p = person(uid);
      lern.gremium = lern.gremium.filter(function (sitz) { return sitz.uid !== uid; });
      if (p) {
        p.imGremium = false;
        if (mitSperre) {
          p.amtSperre = true;
          p.amtFreiAb = sim.woche + 3 * parameter.wochenProAmtsjahr;
        }
      }
    }

    function setzeErsatz(lern, uid, grund) {
      let ersatzUid = 0;
      while (lern.ersatz.length && !ersatzUid) {
        const id = lern.ersatz.shift();
        const e = person(id);
        if (e && e.lernId === lern.id && e.sanktion < 2 && !e.imGremium && e.bildungRest <= 0 && e.alter >= 15) {
          ersatzUid = id;
        }
      }
      if (!ersatzUid) {
        const waehler = waehlerVon(lern);
        const kandidaten = waehler.filter(function (p) { return waehlbar(p, true); });
        if (kandidaten.length) {
          const wahl = geheimeWahl(waehler, kandidaten, 1);
          if (wahl.gewaehlt[0]) ersatzUid = wahl.gewaehlt[0].uid;
          protokoll("wahl", lern.name + ": Nachwahl, weil keine Ersatzperson mehr bereitstand.", true);
        }
      }
      sitzFrei(lern, uid, true);
      if (!ersatzUid) {
        protokoll("ebene", bez(person(uid)) + " verlässt " + lern.name + " (" + grund + "). Der Sitz bleibt vorerst leer.", true);
        return;
      }
      const e = person(ersatzUid);
      e.imGremium = true;
      lern.gremium.push({ uid: e.uid, seit: sim.woche, bisWoche: sim.woche + parameter.wochenProAmtsjahr });
      sim.zaehler.aufstiege += 1;
      protokoll("ebene", bez(person(uid)) + " verlässt " + lern.name + " (" + grund + "). Ersatz " + bez(e) + " rückt nach.", true);
    }

    function vollwahl(lern, soll) {
      const waehler = waehlerVon(lern);
      const sperre = lern.ebene >= 1;
      /* Vor der ersten vollen Wahl sitzen die Vorläufigen noch. Sie werden vorher gelöst. */
      lern.gremium.forEach(function (sitz) {
        const p = person(sitz.uid);
        if (p) p.imGremium = false;
      });
      lern.gremium = [];
      lern.ersatz = [];
      const feld = waehler.filter(function (p) { return waehlbar(p, sperre); });
      let plaetze = Math.min(soll, feld.length);
      if (plaetze > 0 && plaetze % 2 === 0) plaetze -= 1;
      if (plaetze < 1) return;
      const wahl = geheimeWahl(waehler, feld, plaetze);
      wahl.gewaehlt.forEach(function (p) {
        p.imGremium = true;
        lern.gremium.push({ uid: p.uid, seit: sim.woche, bisWoche: 0 });
      });
      loseAmtszeiten(lern.gremium);
      const restFeld = waehler.filter(function (p) { return waehlbar(p, sperre); });
      const ersatzSoll = lern.gremium.length >= 5 ? parameter.ersatzleute : 1;
      if (restFeld.length && ersatzSoll > 0) {
        const ersatzWahl = geheimeWahl(waehler, restFeld, Math.min(ersatzSoll, restFeld.length));
        ersatzWahl.gewaehlt.forEach(function (p) { lern.ersatz.push(p.uid); });
      }
      const konten = lern.gremium.map(function (sitz) { return person(sitz.uid).konto; }).join(", ");
      const ersatzText = lern.ersatz.length === 1 ? "1 Ersatzperson" : lern.ersatz.length + " Ersatzleute";
      protokoll("wahl", lern.name + ": geheime Wahl, öffentliche Zählung, " + lern.gremium.length + " Gewählte (Konten " + konten + "), " + ersatzText + ". Amtszeiten gelost." + (wahl.hinweis ? " " + wahl.hinweis + "." : ""), true);
    }

    function teilwahl(lern) {
      const faellig = lern.gremium.filter(function (sitz) { return sitz.bisWoche <= sim.woche; });
      if (!faellig.length) return;
      faellig.forEach(function (sitz) { sitzFrei(lern, sitz.uid, true); });
      const soll = lern.gremiumKlasse || gremiumGroesse(lern);
      const fehlen = Math.max(0, soll - lern.gremium.length);
      if (!fehlen) return;
      const waehler = waehlerVon(lern);
      const feld = waehler.filter(function (p) { return waehlbar(p, true); });
      let plaetze = Math.min(fehlen, feld.length);
      if (lern.gremium.length + plaetze > 0 && (lern.gremium.length + plaetze) % 2 === 0 && plaetze > 0) plaetze -= 1;
      if (plaetze < 1) return;
      const wahl = geheimeWahl(waehler, feld, plaetze);
      wahl.gewaehlt.forEach(function (p) {
        p.imGremium = true;
        lern.gremium.push({ uid: p.uid, seit: sim.woche, bisWoche: sim.woche + parameter.wochenProAmtsjahr });
      });
      const restFeld = waehler.filter(function (p) { return waehlbar(p, true); });
      lern.ersatz = [];
      if (restFeld.length) {
        const ersatzWahl = geheimeWahl(waehler, restFeld, Math.min(parameter.ersatzleute, restFeld.length));
        ersatzWahl.gewaehlt.forEach(function (p) { lern.ersatz.push(p.uid); });
      }
      protokoll("wahl", lern.name + ": ein Teil des Gremiums wird neu gewählt (" + wahl.gewaehlt.length + " Sitze). Wer ausgeschieden ist, pausiert drei Modelljahre.", true);
    }

    function aktualisiereGremium(lern) {
      if (lern.aufgeloest || lern.ebene >= 2) return;
      const soll = gremiumGroesse(lern);
      if (soll === 0) return;
      if (lern.gremiumKlasse !== soll) {
        vollwahl(lern, soll);
        lern.gremiumKlasse = soll;
      } else {
        teilwahl(lern);
      }
      const w = waehlerVon(lern).length;
      if (lern.ebene < 1 && w >= parameter.minWaehlerL1 && lern.gremium.length >= Math.min(soll, 5)) {
        lern.ebene = 1;
        lern.status = "l1";
        if (!sim.meilen.L1) sim.meilen.L1 = { woche: sim.woche, tag: sim.tag };
        const ort = welt.orte[lern.ortId];
        let extra = "";
        if (ort && ort.gruendungsnotiz && !ort.notizGezeigt) {
          ort.notizGezeigt = true;
          extra = " " + ort.gruendungsnotiz;
        }
        protokoll("ebene", lern.name + " ist ein L1: " + lern.mitglieder.length + " Menschen, " + w + " Wahlberechtigte, Gremium " + lern.gremium.length + "." + extra, true);
      } else if (lern.ebene === 0) {
        if (lern.mitglieder.length < 3) lern.status = "keim";
        else if (lern.mitglieder.length < 8) lern.status = "kreis";
        else lern.status = "wachsend";
      }
    }

    function arbeiterUndEsser(lern) {
      let arbeiter = 0;
      let esser = 0;
      let bonus = 0;
      for (let i = 0; i < lern.mitglieder.length; i++) {
        const p = person(lern.mitglieder[i]);
        if (!p || p.sanktion >= 2) continue;
        esser += 1;
        const krank = p.krankBis >= sim.woche;
        if (zugang(p) && !p.verweigert && !krank && p.alter >= 15 && p.bildungRest <= 0) {
          arbeiter += 1;
          if (p.faehigkeit === "acker" || p.faehigkeit === "landwirt" || p.faehigkeit === "elektro") bonus += 0.08;
        }
      }
      return { arbeiter: arbeiter, esser: esser, bonus: bonus };
    }

    function versorge(lern) {
      if (lern.ebene > 1 || lern.aufgeloest || !lern.mitglieder.length) return;
      lern.wochenAktiv += 1;
      const stand = arbeiterUndEsser(lern);
      const ort = welt.orte[lern.ortId];
      const ackerOrt = ort ? ort.acker : 0.3;
      const stadt = ackerOrt < 0.4;
      const reifeMax = stadt ? parameter.reifeMaxStadt : parameter.reifeMaxLand;
      const reife = Math.min(reifeMax, lern.wochenAktiv * parameter.reifeProWoche);
      const proArbeiter = parameter.ertragBasis + (ackerOrt + reife) * parameter.ertragAcker + stand.bonus / Math.max(1, stand.arbeiter);
      let ernte = stand.arbeiter * proArbeiter * parameter.schrittTage * (lern.ernteFaktor || 1);
      lern.ernteFaktor = 1;
      ernte = zahlSicher(ernte);
      const verbrauch = stand.esser * parameter.schrittTage;
      /* Ein Teil der Ernte wird privat gehortet und kann später beschlagnahmt werden. */
      const hort = ernte * 0.15;
      lern.vorrat = Math.max(0, zahlSicher(lern.vorrat + (ernte - hort) - verbrauch));
      if (hort > 0 && lern.haushaltIds.length) {
        const je = hort / lern.haushaltIds.length;
        lern.haushaltIds.forEach(function (id) {
          if (haushalte[id]) haushalte[id].privat = zahlSicher((haushalte[id].privat || 0) + je);
        });
      }
      const deckel = stand.esser * 70;
      if (lern.vorrat > deckel) lern.vorrat = deckel;
      lern.vorratTage = stand.esser ? lern.vorrat / stand.esser : 0;
      if (!Number.isFinite(lern.vorratTage)) lern.vorratTage = 0;
      const ration = parameter.rationstage;
      lern.hunger = lern.vorratTage >= ration ? 0 : Math.min(100, ((ration - lern.vorratTage) / ration) * 100);

      const leute = [];
      for (let i = 0; i < lern.mitglieder.length; i++) leute.push(person(lern.mitglieder[i]));
      geld.wochenabschluss(lern, leute, zugang);
      if (lern.vorratTage < 8) lern.preisIndex = Math.min(3.5, lern.preisIndex * 1.03);
      else if (lern.preisIndex > 1) lern.preisIndex = Math.max(1, lern.preisIndex * 0.985);
    }

    function sammleBlaetter(lern, ziel) {
      if (!lern || lern.aufgeloest) return;
      if (lern.ebene <= 1) {
        if (lern.mitglieder.length) ziel.push(lern);
        return;
      }
      lern.kinder.forEach(function (id) { sammleBlaetter(lernNachId(id), ziel); });
    }

    function gleicheAus(blaetter, verlust) {
      if (blaetter.length < 2) return;
      let summe = 0;
      let gewicht = 0;
      blaetter.forEach(function (lern) {
        summe += lern.vorrat;
        gewicht += lern.mitglieder.length;
      });
      if (gewicht <= 0) return;
      const je = summe / gewicht;
      blaetter.forEach(function (lern) {
        const ziel = je * lern.mitglieder.length;
        const delta = ziel - lern.vorrat;
        if (delta > 0) lern.vorrat += delta * (1 - verlust);
        else lern.vorrat += delta;
        const esser = Math.max(1, lern.mitglieder.length);
        lern.vorratTage = lern.vorrat / esser;
      });
    }

    function ausgleichHoeher() {
      const tops = [];
      let hoechste = 0;
      lerns.forEach(function (lern) {
        if (lern.aufgeloest || lern.ebene < 2) return;
        if (lern.ebene > hoechste) hoechste = lern.ebene;
      });
      if (hoechste < 2) return;
      lerns.forEach(function (lern) {
        if (!lern.aufgeloest && lern.ebene === hoechste) tops.push(lern);
      });
      const verlust = hoechste === 2 ? 0.08 : hoechste === 3 ? 0.06 : 0.04;
      const gesehen = {};
      tops.forEach(function (lern) {
        const blaetter = [];
        sammleBlaetter(lern, blaetter);
        const frisch = blaetter.filter(function (blatt) {
          if (gesehen[blatt.id]) return false;
          gesehen[blatt.id] = true;
          return true;
        });
        gleicheAus(frisch, verlust);
      });
    }

    function beschlagnahme(lern) {
      if (!parameter.beschlagnahme || lern.ebene > 1) return;
      if (!(lern.vorratTage < parameter.beschlagnahmeUnterTage)) return;
      for (let i = 0; i < lern.haushaltIds.length; i++) {
        const haus = haushalte[lern.haushaltIds[i]];
        if (!haus) continue;
        const menschen = Math.max(1, haus.personen.length);
        /* In der Not bleibt nur ein kleiner Boden, sonst liegt der Privatvorrat unter der Schonfrist und es wird nie beschlagnahmt. */
        const behaltTage = Math.min(parameter.haushaltBehaeltTage, 2);
        const behalt = behaltTage * menschen;
        let frei = haus.privat - behalt;
        if (frei <= 2) continue;
        const versteckt = haus.personen.some(function (uid) {
          const p = person(uid);
          return p && p.typ === 2 && p.lernId === lern.id;
        });
        if (versteckt) frei *= 0.5;
        const empfaenger = haus.personen.map(person).filter(function (p) {
          return p && zugang(p) && p.alter >= 15;
        })[0];
        if (!empfaenger) continue;
        haus.privat -= frei;
        lern.vorrat += frei;
        const geld = frei * parameter.entschaedigungJeRation;
        if (!gutschreiben(empfaenger, geld, "entschaedigung")) {
          haus.privat += frei;
          lern.vorrat -= frei;
          continue;
        }
        sim.zaehler.beschlagnahmen += 1;
        sim.zaehler.entschaedigung += geld;
        if (sim.zaehler.beschlagnahmen <= 8 || sim.zaehler.beschlagnahmen % 20 === 0) {
          protokoll("versorgung", "Notbeschlagnahme in " + lern.name + ": " + Math.round(frei) + " Rationen, " + Math.round(geld) + " " + parameter.waehrungKuerzel + " auf " + bez(empfaenger) + ".", true);
        }
      }
      const esser = Math.max(1, lern.mitglieder.length);
      lern.vorratTage = lern.vorrat / esser;
    }

    /* Kapitel 16.2: Stufen 0–7. Die meisten Fälle enden bei 1–3. Stufe 7 nur mit L2. */
    function sanktionieren(p, lern) {
      if (!p || p.sanktion >= 3) return;
      const schwer = p.typ === 1 || p.typ === 2 || p.typ === 6 || p.typ === 7;
      const schwelle = p.stufe >= 1 && schwer ? 1 : 3;
      if (p.vorfaelle < schwelle) return;
      const name = LERN.TYP_NAMEN[p.typ] || "Konflikt";
      function stufe(nummer) {
        p.stufe = nummer;
        p.vorfaelle = 0;
        sim.zaehler.stufen[nummer] += 1;
      }
      if (p.stufe <= 0) {
        stufe(1);
        sim.zaehler.gespraeche += 1;
        if (p.typ === 5 && rng.next() < 0.75) {
          p.stufe = 0;
          protokoll("sanktion", bez(p) + ": Stufe 1, Gespräch. Gutwilliger Schaden, die Aufgabe geht zurück.", false);
          return;
        }
        if (!schwer && rng.next() < 0.35) {
          p.stufe = 0;
          protokoll("sanktion", bez(p) + ": Stufe 1, Gespräch. Das Missverständnis ist geklärt.", false);
          return;
        }
        protokoll("sanktion", bez(p) + ": Stufe 1, direktes Gespräch (" + name + ").", false);
        return;
      }
      if (p.stufe === 1) {
        stufe(2);
        protokoll("sanktion", bez(p) + ": Stufe 2, Hinweis an die Vertrauensperson.", false);
        return;
      }
      if (p.stufe === 2) {
        stufe(3);
        if (!schwer && p.typ === 5) {
          p.stufe = 0;
          protokoll("sanktion", bez(p) + ": Stufe 3, Klärung im Gremium. Der Verdacht trägt nicht.", false);
          return;
        }
        protokoll("sanktion", bez(p) + ": Stufe 3, das Gremium prüft die Dreier-Regel (" + name + ").", false);
        return;
      }
      if (p.stufe === 3) {
        stufe(4);
        protokoll("sanktion", bez(p) + ": Stufe 4, Anhörung. Die Person hört den Vorwurf und kann antworten.", true);
        return;
      }
      if (p.stufe === 4) {
        stufe(5);
        p.sanktion = 1;
        sim.zaehler.warnungen += 1;
        if (p.imGremium && (p.typ === 1 || p.typ === 7)) setzeErsatz(lern, p.uid, "Aufgabenentzug");
        protokoll("sanktion", bez(p) + ": Stufe 5, Ermahnung und Auflage. Das Konto bleibt offen.", true);
        return;
      }
      if (p.stufe === 5) {
        stufe(6);
        sim.zaehler.berufungen += 1;
        if (lern.elternId && (p.typ === 5 || rng.next() < 0.4)) {
          p.sanktion = 0;
          p.stufe = 0;
          p.gesperrt = false;
          protokoll("sanktion", bez(p) + ": Stufe 6, Berufung. Die höhere Ebene hebt die Auflage auf.", true);
          return;
        }
        if (!lern.elternId) {
          protokoll("sanktion", bez(p) + ": Stufe 6, Berufung beantragt. Eine höhere Ebene fehlt noch.", true);
          return;
        }
        protokoll("sanktion", bez(p) + ": Stufe 6, die höhere Ebene bestätigt die Auflage.", true);
        return;
      }
      if (p.stufe === 6) {
        if (!lern.elternId) {
          p.vorfaelle = 0;
          return;
        }
        const schwer = p.typ === 1 || p.typ === 2 || p.typ === 6 || p.typ === 7;
        if (!schwer) {
          p.vorfaelle = 0;
          p.stufe = 5;
          return;
        }
        stufe(7);
        if (p.ausschlussSchon) verweisung(p, lern);
        else ausschlussAufZeit(p, lern);
      }
    }

    function ausschlussAufZeit(p, lern) {
      p.sanktion = 2;
      p.gesperrt = true;
      p.sanktionBis = sim.woche + 8;
      p.ausschlussSchon = true;
      sim.zaehler.auschluesse += 1;
      if (p.imGremium) setzeErsatz(lern, p.uid, "Ausschluss auf Zeit");
      if (lern.vorrat > 1) lern.vorrat -= 1;
      protokoll("sanktion", bez(p) + ": Stufe 7, Ausschluss auf Zeit bis Woche " + p.sanktionBis + ". Konto und Ausweis ruhen. Wegzehrung für einen Tag. Gremium und L2.", true);
    }

    function verweisung(p, lern) {
      if (p.imGremium) setzeErsatz(lern, p.uid, "Verweisung");
      p.sanktion = 3;
      p.gesperrt = true;
      p.stufe = 7;
      p.imGremium = false;
      geld.kontoSchliessen(p, lern);
      if (p.lernId) {
        lern.mitglieder = lern.mitglieder.filter(function (uid) { return uid !== p.uid; });
        if (sim.mitgliederCache > 0) sim.mitgliederCache -= 1;
      }
      p.lernId = 0;
      sim.zaehler.exile += 1;
      if (lern.vorrat > 1) lern.vorrat -= 1;
      protokoll("sanktion", bez(p) + ": Stufe 7, Verweisung. Die Nummer wird nicht neu vergeben. Wegzehrung für den ersten Tag.", true);
    }

    function waehrungsversuch(p, lern) {
      sim.zaehler.waehrungsversuche += 1;
      if (rng.next() < 0.35) {
        sim.zaehler.zweiteNummerVerhindert += 1;
        if (sim.zaehler.zweiteNummerVerhindert <= 8) {
          protokoll("konflikt", bez(p) + " will eine zweite Nummer. Abgelehnt: eine Nummer pro Mensch.", true);
        }
      }
      const betrag = parameter.wochenlohn;
      const gesperrt = p.imGremium || rng.next() < 0.65 || lern.kasse < betrag;
      if (gesperrt) {
        sim.zaehler.selbstbuchungVerhindert += 1;
        if (sim.zaehler.selbstbuchungVerhindert <= 8) {
          protokoll("konflikt", "Selbstbuchung auf " + (p.konto || "ohne Konto") + " abgelehnt. Vier Augen, keine Gutschrift ans eigene Gremium.", true);
        }
        return;
      }
      if (!geld.transferAusKasse(lern, p, betrag)) {
        sim.zaehler.selbstbuchungVerhindert += 1;
        return;
      }
      if (sim.zaehler.waehrungsversuche <= 10) {
        protokoll("konflikt", bez(p) + " zweigt " + betrag + " " + parameter.waehrungKuerzel + " vom Gemeinschaftskonto ab.", true);
      }
    }

    function konflikte(lern) {
      if (lern.aufgeloest || lern.ebene > 1 || !lern.mitglieder.length) return;
      const hungerStreit = lern.vorratTage < parameter.rationstage ? 0.018 : 0.006;
      const normale = Math.floor(lern.mitglieder.length * hungerStreit);
      if (normale > 0) {
        lern.konflikte += normale;
        sim.konflikteWoche += normale;
      }
      for (let i = 0; i < lern.mitglieder.length; i++) {
        const p = person(lern.mitglieder[i]);
        if (!p || p.sanktion >= 2 || p.typ === 0) continue;
        let chance = 0.08;
        if (p.typ === 1) chance = 0.16;
        else if (p.typ === 2) chance = 0.14;
        else if (p.typ === 3) chance = 0.13;
        else if (p.typ === 5) chance = 0.12;
        else if (p.typ === 6) chance = 0.09;
        else if (p.typ === 7) chance = 0.11;
        if (lern.vorratTage < parameter.rationstage) chance *= 1.8;
        if (lern.vorratTage < 3) chance *= 1.35;
        if (p.d4GegenBis >= sim.woche) chance += 0.12;
        if (rng.next() > chance) continue;
        p.vorfaelle += 1;
        if (p.d4GegenBis >= sim.woche) {
          sim.zaehler.d4FolgteKonflikt += 1;
          p.d4GegenBis = 0;
        }
        lern.konflikte += 1;
        sim.konflikteWoche += 1;
        if (p.typ === 1) {
          p.wirbt = true;
          lern.sway += p.imGremium ? 1.4 : 0.35;
        } else if (p.typ === 2) {
          lern.vorrat = Math.max(0, lern.vorrat - Math.max(1, lern.mitglieder.length * 0.08));
        } else if (p.typ === 3) {
          lern.spalt += 1;
        } else if (p.typ === 6 && rng.next() < 0.5) {
          lern.vorrat = Math.max(0, lern.vorrat * 0.97);
        } else if (p.typ === 7) {
          waehrungsversuch(p, lern);
        }
        sanktionieren(p, lern);
      }
      if (sim.woche % 4 === 0) lern.sway = Math.max(0, lern.sway - 1.2);
      let feindlich = 0;
      lern.gremium.forEach(function (sitz) {
        const p = person(sitz.uid);
        if (p && (p.typ === 1 || p.typ === 6 || p.typ === 7) && p.sanktion < 2) feindlich += 1;
      });
      if (lern.gremium.length && feindlich * 2 > lern.gremium.length) {
        lern.kaperWochen += 1;
        if (lern.kaperWochen === 3) {
          protokoll("konflikt", lern.name + ": Widersacher stellen die Mehrheit im Gremium.", true);
        }
      } else lern.kaperWochen = 0;
    }

    function merkeW4(verlierer) {
      verlierer.forEach(function (p) {
        /* Acht Wochen Unzufriedenheit. In der Frist steigt die Konfliktchance. */
        p.d4GegenBis = sim.woche + 8;
        sim.zaehler.d4Gegen += 1;
      });
    }

    function abstimmungMitW4(lern, leute, vorspann) {
      if (!leute || leute.length < 2) return;
      const jaLeute = [];
      const neinLeute = [];
      leute.forEach(function (p) {
        const dagegen = p.typ === 2 || p.typ === 4 || (p.typ === 1 && p.wirbt) || (p.d4GegenBis >= sim.woche && rng.next() < 0.55);
        if (dagegen) neinLeute.push(p);
        else jaLeute.push(p);
      });
      LERN.entscheidePatt(jaLeute.length, neinLeute.length, rng, function (wurf, annahme) {
        const verlierer = annahme ? neinLeute : jaLeute;
        merkeW4(verlierer);
        sim.zaehler.patts += 1;
        protokoll("wahl", vorspann + " Patt " + jaLeute.length + ":" + neinLeute.length + ". W4 = " + wurf + ". " + (annahme ? "Der Antrag gilt." : "Es bleibt bei der vorsichtigeren Variante.") + " Wer unterliegt, ist unzufrieden.", true);
      });
    }

    function ratssitzung(lern) {
      if (lern.aufgeloest || lern.gremium.length < 2) return;
      const anwesend = [];
      lern.gremium.forEach(function (sitz) {
        const p = person(sitz.uid);
        if (!p || p.sanktion >= 2) return;
        if (p.krankBis >= sim.woche) return;
        if (rng.next() < 0.025) {
          p.krankBis = sim.woche + rng.int(1, 2);
          return;
        }
        anwesend.push(p);
      });
      abstimmungMitW4(lern, anwesend, lern.name + ":");
    }

    function keimBeratung(lern) {
      if (lern.aufgeloest || lern.ebene > 0 || lern.mitglieder.length < 2) return;
      const leute = [];
      lern.mitglieder.forEach(function (uid) {
        const p = person(uid);
        if (!p || p.sanktion >= 2 || p.alter < 15) return;
        if (p.krankBis >= sim.woche) return;
        leute.push(p);
      });
      abstimmungMitW4(lern, leute, "Keim " + lern.name + ":");
    }

    function lageFaktor(lern) {
      let f = 1;
      const tage = lern.vorratTage || 0;
      if (tage < 21) f *= 0.7;
      if (tage < parameter.rationstage) f *= 0.45;
      if (tage < 3) f *= 0.4;
      if (lern.kaperWochen > 0) f *= 0.55;
      if (lern.spalt > 10) f *= 0.75;
      return Math.max(0.05, f);
    }

    function hungerAbgang(lern) {
      if (lern.aufgeloest || lern.ebene > 1 || lern.mitglieder.length < 4) return;
      if (lern.vorratTage >= parameter.rationstage) return;
      const druck = (parameter.rationstage - lern.vorratTage) / parameter.rationstage;
      const rate = 0.0008 + druck * 0.003;
      const ziel = Math.max(1, Math.round(lern.mitglieder.length * rate));
      const weg = [];
      for (let i = 0; i < lern.mitglieder.length && weg.length < ziel; i++) {
        const p = person(lern.mitglieder[i]);
        if (!p || p.imGremium || p.alter < 15 || p.sanktion >= 2) continue;
        if (rng.next() > 0.25) continue;
        weg.push(p);
      }
      if (!weg.length) return;
      const ids = {};
      weg.forEach(function (p) { ids[p.uid] = true; });
      lern.mitglieder = lern.mitglieder.filter(function (uid) { return !ids[uid]; });
      weg.forEach(function (p) {
        geld.abgang(p);
        p.lernId = 0;
        p.gesperrt = true;
        if (sim.mitgliederCache > 0) sim.mitgliederCache -= 1;
      });
      sim.zaehler.hungerAbgaenge += weg.length;
      if (sim.zaehler.hungerAbgaenge <= 12 || sim.zaehler.hungerAbgaenge % 40 === 0) {
        protokoll("versorgung", lern.name + ": " + weg.length + " Menschen gehen, weil der Vorrat unter " + parameter.rationstage + " Tagen liegt.", true);
      }
    }

    function nimmAuf(lern, ort, anzahl) {
      if (anzahl <= 0 || ort.poolRest <= 0) return 0;
      const stuecke = welt.entnimm(ort.id, anzahl);
      const leute = materialisiere(ort, stuecke);
      let dazu = 0;
      const haeuser = {};
      leute.forEach(function (p) {
        if (aufnehmen(p, lern)) {
          dazu += 1;
          haeuser[p.haushaltId] = true;
        }
      });
      Object.keys(haeuser).forEach(function (id) {
        haushaltEinbringen(lern, haushalte[Number(id)]);
      });
      return dazu;
    }

    /*
     * Starrheit 0 = leicht zu gewinnen, 1 = stur.
     * Anteil anteilEmpfaenglich sitzt im leichten Gipfel (etwa ein Drittel der Mitte),
     * der Rest um starrheitMitte, plus/minus starrheitStreuung.
     */
    function zieheStarrheit(art, empfaenglich) {
      let mitte = empfaenglich ? parameter.starrheitMitte * 0.35 : parameter.starrheitMitte;
      if (art === ART_SELBSTLOS) mitte *= 0.45;
      if (art === ART_WIDER) mitte = Math.min(1, mitte + 0.18);
      const wert = mitte + (rng.next() - 0.5) * 2 * parameter.starrheitStreuung;
      return Math.max(0, Math.min(1, wert));
    }

    /* Wie sichtbar die Gruppe funktioniert: Rat, Vorrat, keine Übernahme. */
    function sichtbarkeit(lern) {
      let s = 0.35;
      if (lern.gremium.length >= 3) s += 0.25;
      if (lern.ebene >= 1) s += 0.12;
      if (lern.wochenAktiv >= 6 && lern.vorratTage >= parameter.rationstage) s += 0.18;
      if (lern.kaperWochen > 0) s -= 0.35;
      if (lern.konflikte > 3) s -= 0.1;
      if (lern.spalt > 10) s -= 0.1;
      return Math.max(0, Math.min(1, s));
    }

    function waehleWerber(lern) {
      if (parameter.anteilWerber <= 0) return [];
      const tauglich = [];
      lern.mitglieder.forEach(function (uid) {
        const p = person(uid);
        if (!p || p.alter < 15 || p.sanktion >= 2 || p.gesperrt || p.verweigert) return;
        if (p.krankBis >= sim.woche) return;
        tauglich.push(p);
      });
      if (!tauglich.length) return [];
      tauglich.sort(function (a, b) {
        const pa = (a.art === ART_SELBSTLOS ? 2 : 0) + a.charakter / 100;
        const pb = (b.art === ART_SELBSTLOS ? 2 : 0) + b.charakter / 100;
        if (pb !== pa) return pb - pa;
        return a.uid - b.uid;
      });
      const soll = Math.max(1, Math.round(tauglich.length * parameter.anteilWerber));
      return tauglich.slice(0, soll);
    }

    /* Ein Besuch: Nachbarschaft, Aufwand der Werberin, Hunger, ob die Gruppe sichtbar trägt. */
    function besuchGelingt(lern, werber) {
      const empfaenglich = rng.next() < parameter.anteilEmpfaenglich;
      const art = rng.next() < parameter.anteilSelbstlos ? ART_SELBSTLOS : ART_NORMAL;
      const starrheit = zieheStarrheit(art, empfaenglich);
      const nachbar = rng.next() < 0.4;
      let staerke = 0.32 + sichtbarkeit(lern) * 0.45;
      staerke *= lageFaktor(lern);
      if (werber.art === ART_SELBSTLOS) staerke += 0.12;
      else if (werber.art === ART_WIDER) staerke -= 0.08;
      staerke += Math.max(-0.06, (werber.charakter - 50) / 500);
      staerke += nachbar ? 0.22 : 0.06;
      staerke *= 0.85 + rng.next() * 0.3;
      staerke *= klima;
      if (lern.werbePause && lern.werbePause > sim.woche) staerke *= 0.25;
      const chance = staerke * (1 - starrheit * 0.9);
      return rng.next() < Math.max(0, Math.min(0.92, chance));
    }

    function wirb(lern) {
      const ort = welt.orte[lern.ortId];
      if (!ort || lern.mitglieder.length >= parameter.zielMenschen || ort.poolRest <= 0) return;
      if (lern.werbePause && lern.werbePause > sim.woche && rng.next() < 0.7) return;
      const werber = waehleWerber(lern);
      const besuche = lern.mitglieder.length < 8 ? 4 : 3;
      werber.forEach(function (personWerber) {
        for (let b = 0; b < besuche; b++) {
          if (lern.mitglieder.length >= parameter.zielMenschen || ort.poolRest <= 0) return;
          sim.zaehler.besuche += 1;
          if (!besuchGelingt(lern, personWerber)) {
            sim.zaehler.absagen += 1;
            continue;
          }
          nimmAuf(lern, ort, 1);
        }
      });
    }

    function wachstum() {
      const vorher = sim.mitgliederCache;
      const liste = lerns.filter(function (lern) {
        return !lern.aufgeloest && lern.ebene <= 1;
      }).sort(function (a, b) { return a.id - b.id; });
      liste.forEach(wirb);
      neueKeime();
      if (sim.mitgliederCache <= vorher) sim.wochenOhneWachstum += 1;
      else sim.wochenOhneWachstum = 0;
    }

    function ortSendet(ortId) {
      for (let i = 0; i < lerns.length; i++) {
        const lern = lerns[i];
        if (lern.aufgeloest || lern.ortId !== ortId) continue;
        if (lern.ebene >= 1 || lern.gremium.length >= 3 || lern.mitglieder.length >= 20) return true;
      }
      return false;
    }

    function ortReif(ortId) {
      for (let i = 0; i < lerns.length; i++) {
        const lern = lerns[i];
        if (!lern.aufgeloest && lern.ortId === ortId && lern.ebene >= 1) return true;
      }
      return false;
    }

    function neueKeime() {
      const offen = [];
      welt.ortListe.forEach(function (ort) {
        if (ort.poolRest < parameter.keimGroesse) return;
        const gruppen = lerns.filter(function (lern) {
          return !lern.aufgeloest && lern.ortId === ort.id && lern.ebene <= 1;
        });
        const nachbar = (welt.nachbarn[ort.id] || []).some(ortSendet);
        if (!gruppen.length) {
          if (ort.id === welt.keim.ortId || nachbar) offen.push(ort);
          return;
        }
        let reserve = 0;
        let wachsend = 0;
        gruppen.forEach(function (lern) {
          const fehl = parameter.zielMenschen - lern.mitglieder.length;
          if (fehl > parameter.zielMenschen * 0.1) {
            reserve += fehl;
            wachsend += 1;
          }
        });
        let parallel = 1;
        if (ort.einwohner >= 8000) parallel = 6;
        else if (ort.einwohner >= 4000) parallel = 3;
        else if (ort.einwohner >= 1800) parallel = 2;
        if (wachsend < parallel && ort.poolRest - reserve >= parameter.zielMenschen * 0.8) offen.push(ort);
      });
      if (!offen.length) return;
      offen.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      let reife = 0;
      lerns.forEach(function (lern) { if (!lern.aufgeloest && lern.ebene === 1) reife += 1; });
      let budget = Math.min(parameter.maxNeueKeime, Math.max(2, 4 + Math.floor(reife * 0.18)));
      const werbeFaktor = Math.max(0.2, parameter.anteilWerber / 0.14);
      budget = Math.max(0, Math.round(budget * werbeFaktor * (0.35 + rng.next() * 1.3) * klima));
      if (rng.next() < 0.08) budget = 0;
      for (let i = offen.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        const t = offen[i];
        offen[i] = offen[j];
        offen[j] = t;
      }
      for (let i = 0; i < offen.length && budget > 0; i++) {
        const ort = offen[i];
        const lern = neuerLern(ort.id, 0);
        const dazu = nimmAuf(lern, ort, parameter.keimGroesse);
        if (dazu < 2) {
          lern.aufgeloest = true;
          lern.mitglieder.forEach(function (uid) {
            const p = person(uid);
            if (!p) return;
            geld.abgang(p);
            p.lernId = 0;
            p.konto = "";
            sim.mitgliederCache -= 1;
          });
          lern.mitglieder = [];
          continue;
        }
        const ersterHier = !lerns.some(function (andere) {
          return andere !== lern && !andere.aufgeloest && andere.ortId === ort.id;
        });
        if (ersterHier) {
          protokoll("ebene", "Neuer Keim in " + ort.name + " (" + ort.gebietName + ").", true);
        }
        budget -= 1;
      }
    }

    function maxDistanz(zielEbene) {
      /* L2 bleibt in der Nachbarschaft, L3 in der Region, L4 umfasst Stadt und Landkreis. */
      if (zielEbene === 2) return 2;
      if (zielEbene === 3) return 6;
      return 30;
    }

    function bildeHoehere(zielEbene) {
      const kinderEbene = zielEbene - 1;
      const reichweite = maxDistanz(zielEbene);
      const frei = lerns.filter(function (lern) {
        return !lern.aufgeloest && !lern.elternId && lern.ebene === kinderEbene && lern.gremium.length >= 3 && lern.kaperWochen < 3 && bildungsstandard(lern) && darfAufsteigen(lern);
      }).sort(function (a, b) { return a.id - b.id; });
      const spaet = sim.woche > parameter.horizontWochen * 0.82;
      const noetig = zielEbene >= 4
        ? parameter.idealKinderFuerHoeher
        : (spaet ? parameter.minKinderFuerHoeher : parameter.idealKinderFuerHoeher);
      if (frei.length < noetig) return;
      const maxGruppen = Math.max(1, Math.min(8, Math.floor(frei.length / parameter.minKinderFuerHoeher)));
      const benutzt = {};
      let gruppen = 0;
      for (let i = 0; i < frei.length && gruppen < maxGruppen; i++) {
        const kern = frei[i];
        if (benutzt[kern.id]) continue;
        const nah = frei.filter(function (lern) { return !benutzt[lern.id]; }).map(function (lern) {
          return { lern: lern, d: welt.distanz.zwischen(kern.ortId, lern.ortId) };
        }).sort(function (a, b) { return a.d - b.d || a.lern.id - b.lern.id; });
        const gruppe = [];
        for (let k = 0; k < nah.length; k++) {
          if (gruppe.length >= parameter.idealKinderFuerHoeher) break;
          if (nah[k].d > reichweite) continue;
          gruppe.push(nah[k].lern);
        }
        if (gruppe.length < noetig) continue;
        const genommen = gruppe.slice(0, parameter.maxKinderFuerHoeher);
        const geplant = [];
        genommen.forEach(function (kind) {
          const abgesandte = waehleAbgesandten(kind);
          if (abgesandte) geplant.push({ kind: kind, person: abgesandte });
        });
        while (geplant.length >= noetig && geplant.length % 2 === 0) geplant.pop();
        if (geplant.length < noetig) continue;
        const oben = neuerLern(kern.ortId, zielEbene);
        oben.kinder = [];
        oben.gremium = [];
        geplant.forEach(function (eintrag) {
          benutzt[eintrag.kind.id] = true;
          eintrag.kind.elternId = oben.id;
          oben.kinder.push(eintrag.kind.id);
          setzeErsatz(eintrag.kind, eintrag.person.uid, "Aufstieg nach L" + zielEbene);
          eintrag.person.imGremium = true;
          oben.gremium.push({ uid: eintrag.person.uid, seit: sim.woche, bisWoche: 0 });
        });
        loseAmtszeiten(oben.gremium);
        oben.gremiumKlasse = oben.gremium.length;
        const schluessel = "L" + zielEbene;
        if (!sim.meilen[schluessel]) sim.meilen[schluessel] = { woche: sim.woche, tag: sim.tag };
        protokoll("ebene", oben.name + " entsteht aus " + oben.gremium.length + " L" + kinderEbene + "-Gremien. Wer aufsteigt, wird unten durch eine Ersatzperson ersetzt.", true);
        gruppen += 1;
      }
    }

    function waehleAbgesandten(lern) {
      const rat = lern.gremium.map(function (sitz) { return person(sitz.uid); }).filter(function (p) {
        return p && p.sanktion < 2 && p.alter >= 15;
      });
      if (rat.length < 3) return null;
      rat.forEach(function (p) { p.imGremium = false; });
      const wahl = geheimeWahl(rat, rat, 1);
      rat.forEach(function (p) { p.imGremium = true; });
      return wahl.gewaehlt[0] || rat.slice().sort(function (a, b) { return b.charakter - a.charakter; })[0];
    }

    function darfAufsteigen(lern) {
      if (lern.ebene > 1) return lern.kinder.length >= parameter.minKinderFuerHoeher;
      if (lern.mitglieder.length >= parameter.minMenschenFuerAufstieg) return true;
      const ort = welt.orte[lern.ortId];
      return !!(ort && ort.poolRest < parameter.keimGroesse && lern.mitglieder.length >= parameter.minWaehlerL1);
    }

    function bildungsstandard(lern) {
      if (lern.ebene >= 2) {
        return lern.kinder.every(function (id) {
          const kind = lernNachId(id);
          return kind && bildungsstandard(kind);
        });
      }
      let erwachsen = 0;
      let lesen = 0;
      for (let i = 0; i < lern.mitglieder.length; i++) {
        const p = person(lern.mitglieder[i]);
        if (!p || p.alter < 15 || p.sanktion === 3) continue;
        erwachsen += 1;
        if (p.lesekundig && p.bildungRest <= 0) lesen += 1;
      }
      if (!erwachsen) return false;
      return lesen / erwachsen >= 0.8;
    }

    function teilenWennNoetig(lern) {
      if (lern.ebene !== 1 || lern.aufgeloest) return;
      const wahl = waehlerVon(lern);
      if (wahl.length <= parameter.maxWaehlerL1) return;
      const haelfte = lern.mitglieder.slice().sort(function (a, b) { return a - b; });
      const ab = haelfte.slice(Math.floor(haelfte.length / 2));
      const neu = neuerLern(lern.ortId, 1);
      const gehen = {};
      ab.forEach(function (uid) { gehen[uid] = true; });
      lern.mitglieder = lern.mitglieder.filter(function (uid) { return !gehen[uid]; });
      ab.forEach(function (uid) {
        const p = person(uid);
        if (!p) return;
        p.lernId = neu.id;
        p.imGremium = false;
        neu.mitglieder.push(uid);
        if (neu.haushaltIds.indexOf(p.haushaltId) < 0) neu.haushaltIds.push(p.haushaltId);
      });
      lern.gremium = lern.gremium.filter(function (sitz) { return !gehen[sitz.uid]; });
      lern.gremiumKlasse = 0;
      neu.gremiumKlasse = 0;
      neu.ebene = 1;
      neu.status = "l1";
      const bewegt = Math.round(lern.vorrat * 0.5);
      lern.vorrat -= bewegt;
      neu.vorrat = bewegt;
      protokoll("ebene", lern.name + " hat die Obergrenze überschritten und teilt sich. Neu: " + neu.name + ".", true);
    }

    function ereignis() {
      const ausfall = parameter.ausfallRate;
      const krank = parameter.krankheitsRate;
      const regionalSchwelle = ausfall === 1 ? 0.12 : Math.min(0.9, 0.12 * ausfall);
      if (rng.next() < regionalSchwelle) {
        const betroffene = lerns.filter(function (eintrag) {
          return !eintrag.aufgeloest && eintrag.ebene <= 1 && eintrag.mitglieder.length > 8;
        });
        if (betroffene.length) {
          const kern = betroffene[rng.int(0, betroffene.length - 1)];
          const treffer = {};
          treffer[kern.ortId] = true;
          (welt.nachbarn[kern.ortId] || []).forEach(function (id) { treffer[id] = true; });
          let n = 0;
          lerns.forEach(function (eintrag) {
            if (!treffer[eintrag.ortId] || eintrag.ebene > 1) return;
            eintrag.ernteFaktor = Math.max(0.25, 0.5 / (parameter.ernteSchock || 1));
            eintrag.vorrat = Math.max(0, zahlSicher(eintrag.vorrat * Math.max(0.35, 1 - 0.4 * (parameter.ernteSchock || 1))));
            n += 1;
          });
          if (n) protokoll("versorgung", "Versorgungsengpass um " + welt.orte[kern.ortId].name + " (" + n + " LERNs).", true);
        }
      }
      if (rng.next() > 0.72) return;
      const ziele = lerns.filter(function (lern) {
        return !lern.aufgeloest && lern.ebene <= 1 && lern.mitglieder.length > 0;
      });
      if (!ziele.length) return;
      const lern = ziele[rng.int(0, ziele.length - 1)];
      const los = rng.next();
      /* Bei Rate 1 bleiben die Schwellen die alten Literale, damit dieselbe Saat denselben Zweig nimmt.
         Höhere Krankheitsraten werden auf 1 normiert, sonst liegen 2 und 4 beide über der Restwahrscheinlichkeit und sind gleich. */
      let failBis = 0.18;
      let gutBis = 0.34;
      let neuBis = 0.5;
      let streitBis = 0.66;
      let plunderBis = 0.8;
      let krankBis = 0.9;
      let schwere = 1;
      if (ausfall !== 1 || krank !== 1) {
        const teile = [0.18 * ausfall, 0.16, 0.16, 0.16, 0.14 * ausfall, 0.1 * krank, 0.1];
        let summe = 0;
        teile.forEach(function (teil) { summe += teil; });
        if (summe > 1) {
          for (let i = 0; i < teile.length; i++) teile[i] /= summe;
        }
        let kante = 0;
        const kanten = teile.map(function (teil) { kante += teil; return kante; });
        failBis = kanten[0];
        gutBis = kanten[1];
        neuBis = kanten[2];
        streitBis = kanten[3];
        plunderBis = kanten[4];
        krankBis = kanten[5];
        schwere = Math.max(1, krank);
      }
      if (los < failBis) {
        lern.werbePause = sim.woche + rng.int(1, 3);
        lern.ernteFaktor = Math.max(0.25, 0.45 / (parameter.ernteSchock || 1));
        const vorher = lern.vorrat;
        const faktor = Math.max(0.35, 1 - 0.35 * (parameter.ernteSchock || 1));
        lern.vorrat = Math.max(0, zahlSicher(lern.vorrat * faktor));
        const tage = lern.mitglieder.length ? (vorher - lern.vorrat) / lern.mitglieder.length : 0;
        protokoll("versorgung", lern.name + ": Nachschub fällt aus. Etwa " + tage.toFixed(1) + " Vorratstage weg.", true);
      } else if (los < gutBis) {
        lern.ernteFaktor = 1.28;
        protokoll("versorgung", lern.name + ": gute Woche auf den Feldern und in den Gärten.", false);
      } else if (los < neuBis) {
        const n = rng.int(3, 9);
        let auf = 0;
        let ab = 0;
        for (let i = 0; i < n; i++) {
          if (rng.next() < 0.18) { ab += 1; continue; }
          if (rng.next() < 0.16) { ab += 1; continue; }
          const haus = neuerHaushalt(lern.ortId, rng.int(2, 10));
          const p = neuerMensch({
            lesekundig: rng.next() < 0.7,
            art: ART_NORMAL,
          }, lern.ortId, haus.id);
          haus.personen.push(p.uid);
          if (aufnehmen(p, lern)) {
            auf += 1;
            haushaltEinbringen(lern, haus);
          } else ab += 1;
        }
        sim.zaehler.neuankoemmlinge += auf;
        sim.zaehler.abweisungen += ab;
        if (ab > 0) sim.zaehler.ersteHilfeOhneKonto += ab;
        protokoll("versorgung", lern.name + ": Neuankömmlinge. Aufgenommen " + auf + ", nicht aufgenommen " + ab + ". Erste Hilfe auch ohne Konto, sonst keine LERN-Ressourcen.", true);
      } else if (los < streitBis) {
        lern.konflikte += 2;
        sim.konflikteWoche += 2;
        protokoll("konflikt", lern.name + ": Streit in der Versammlung. Widerspruch bleibt erlaubt.", false);
      } else if (los < plunderBis) {
        const vorher = lern.vorrat;
        lern.werbePause = sim.woche + rng.int(1, 4);
        const faktor = Math.max(0.4, 1 - 0.28 * (parameter.ernteSchock || 1));
        lern.vorrat = Math.max(0, zahlSicher(lern.vorrat * faktor));
        const tage = lern.mitglieder.length ? (vorher - lern.vorrat) / lern.mitglieder.length : 0;
        protokoll("versorgung", lern.name + ": ein Lager wird geplündert. Etwa " + tage.toFixed(1) + " Vorratstage weg.", true);
      } else if (los < krankBis) {
        const basisTreffer = Math.min(8, Math.max(1, Math.floor(lern.mitglieder.length * 0.05)));
        const treffer = schwere === 1
          ? basisTreffer
          : Math.min(lern.mitglieder.length, Math.max(1, Math.round(basisTreffer * schwere)));
        let gesetzt = 0;
        for (let i = 0; i < lern.mitglieder.length && gesetzt < treffer; i++) {
          if (rng.next() > 0.2) continue;
          const p = person(lern.mitglieder[i]);
          if (!p) continue;
          const dauer = rng.int(1, 3);
          p.krankBis = sim.woche + (schwere === 1 ? dauer : dauer * Math.max(1, Math.round(schwere)));
          gesetzt += 1;
        }
        sim.zaehler.kranke += gesetzt;
        protokoll("versorgung", lern.name + ": Krankheit. Einige Menschen fallen für die Arbeit aus.", false);
      } else {
        const werber = lern.mitglieder.map(person).filter(function (p) { return p && p.typ === 1; })[0];
        if (werber) {
          werber.wirbt = true;
          werber.vorfaelle += 1;
          protokoll("konflikt", bez(werber) + " wirbt um Stimmen. Wahlkampf ist nicht erlaubt.", true);
          sanktionieren(werber, lern);
        }
      }
    }

    function kurse() {
      for (let i = 1; i < personen.length; i++) {
        const p = personen[i];
        if (!p || p.bildungRest <= 0) continue;
        p.bildungRest -= 1;
        if (p.bildungRest === 0) {
          p.lesekundig = true;
          sim.zaehler.bildung += 1;
          if (sim.zaehler.bildung <= 6 || sim.zaehler.bildung % 40 === 0) {
            protokoll("bildung", bez(p) + " schließt den Lesekurs ab und darf mitwählen.", false);
          }
        }
      }
      for (let i = 1; i < personen.length; i++) {
        const p = personen[i];
        if (!p || p.sanktion !== 2) continue;
        if (sim.woche < p.sanktionBis) continue;
        p.sanktion = 1;
        p.gesperrt = false;
        p.vorfaelle = 0;
        p.stufe = 5;
        protokoll("sanktion", bez(p) + ": der Ausschluss auf Zeit endet. Konto und Ausweis gelten wieder, die Ermahnung bleibt.", false);
      }
    }

    function hoechsteEbene() {
      let max = 0;
      lerns.forEach(function (lern) {
        if (!lern.aufgeloest && lern.ebene > max) max = lern.ebene;
      });
      return max;
    }

    function beende(ergebnis, grund) {
      sim.fertig = true;
      sim.ausgang = {
        ergebnis: ergebnis,
        grund: grund,
        woche: sim.woche,
        tag: sim.tag,
        hoechsteEbene: hoechsteEbene(),
      };
      protokoll("system", "Ausgang: " + grund, true);
    }

    function hungerProzent() {
      let unter = 0;
      let alle = 0;
      lerns.forEach(function (lern) {
        if (lern.aufgeloest || lern.ebene > 1 || !lern.mitglieder.length) return;
        alle += lern.mitglieder.length;
        if (lern.vorratTage < parameter.rationstage) unter += lern.mitglieder.length;
      });
      return alle ? (100 * unter) / alle : 0;
    }

    function pruefeEnde() {
      const ziel = parameter.zielEbene || 4;
      if (sim.meilen["L" + ziel]) {
        beende("erfolg", "L" + ziel + " ist erreicht.");
        return;
      }
      const hoechste = hoechsteEbene();
      if (sim.woche > 14 && sim.mitgliederCache < 2 && hoechste < 1) {
        beende("gescheitert", "Der Keim ist erloschen.");
        return;
      }
      let gekaperte = 0;
      let l1 = 0;
      lerns.forEach(function (lern) {
        if (lern.aufgeloest || lern.ebene !== 1) return;
        l1 += 1;
        if (lern.kaperWochen >= parameter.kaperWochenBisBruch) gekaperte += 1;
      });
      /* hungerGrenze ist der Anteil der Menschen unter der Ration, in Prozent. */
      if (hungerProzent() >= parameter.hungerGrenze) sim.hungerStreak += 1;
      else sim.hungerStreak = 0;
      if (sim.hungerStreak >= parameter.hungerWochenBisBruch) {
        beende("gescheitert", "Die Versorgung ist über Wochen eingebrochen.");
        return;
      }
      if (l1 > 0 && gekaperte === l1 && hoechste < 2) {
        beende("gescheitert", "Die Gremien sind von Widersachern übernommen, eine Berufung nach oben fehlt.");
        return;
      }
      if (sim.woche > 36 && sim.wochenOhneWachstum >= parameter.stillstandWochen && hoechste < ziel) {
        let grund = "Seit " + parameter.stillstandWochen + " Wochen wächst das Netz nicht mehr. Höchste Ebene: L" + hoechste + ".";
        if (sim.deckel && !sim.deckel.reicht) {
          grund = "L" + ziel + " liegt über dem Bevölkerungsdeckel: etwa " + sim.deckel.bedarf +
            " Menschen nötig, " + sim.deckel.pool + " bereit. Höchste Ebene: L" + hoechste + ".";
        }
        beende("stillstand", grund);
        return;
      }
      if (sim.woche >= parameter.horizontWochen) {
        const waechst = sim.wochenOhneWachstum < parameter.stillstandWochen;
        let grund = waechst
          ? "Der Zeithorizont ist erreicht, das Netz wächst noch. Höchste Ebene: L" + hoechste + "."
          : "Der Zeithorizont ist erreicht. Höchste Ebene: L" + hoechste + ".";
        if (sim.deckel && !sim.deckel.reicht) {
          grund = "L" + ziel + " liegt über dem Bevölkerungsdeckel: etwa " + sim.deckel.bedarf +
            " Menschen nötig, " + sim.deckel.pool + " bereit. Höchste Ebene: L" + hoechste + ".";
        }
        beende(waechst ? "langsam" : "stillstand", grund);
      }
    }

    function snapshot() {
      const ebenen = { keim: 0, l1: 0, l2: 0, l3: 0, l4: 0, l5: 0, l6: 0, l7: 0, l8: 0 };
      let hungerSum = 0;
      let gewicht = 0;
      let vorratSum = 0;
      let waehler = 0;
      lerns.forEach(function (lern) {
        if (lern.aufgeloest) return;
        if (lern.ebene === 0) ebenen.keim += 1;
        else if (lern.ebene === 1) ebenen.l1 += 1;
        else if (lern.ebene === 2) ebenen.l2 += 1;
        else if (lern.ebene === 3) ebenen.l3 += 1;
        else if (lern.ebene === 4) ebenen.l4 += 1;
        else if (lern.ebene === 5) ebenen.l5 += 1;
        else if (lern.ebene === 6) ebenen.l6 += 1;
        else if (lern.ebene === 7) ebenen.l7 += 1;
        else if (lern.ebene === 8) ebenen.l8 += 1;
        if (lern.ebene <= 1 && lern.mitglieder.length) {
          if (lern.vorratTage < parameter.rationstage) hungerSum += lern.mitglieder.length;
          vorratSum += lern.vorratTage * lern.mitglieder.length;
          gewicht += lern.mitglieder.length;
          waehler += waehlerVon(lern).length;
        }
      });
      sim.reihe.push({
        woche: sim.woche,
        tag: sim.tag,
        mitglieder: sim.mitgliederCache,
        waehler: waehler,
        ebenen: ebenen,
        umlauf: Math.round(zahlSicher(sim.umlauf)),
        konflikte: sim.konflikteWoche,
        hunger: gewicht ? (100 * hungerSum) / gewicht : 0,
        vorratTage: gewicht ? vorratSum / gewicht : 0,
      });
      sim.konflikteWoche = 0;
    }

    function schritt() {
      if (sim.fertig) return sim;
      sim.woche += 1;
      sim.tag += parameter.schrittTage;
      ereignis();
      const aktiv = lerns.filter(function (lern) { return !lern.aufgeloest; }).sort(function (a, b) { return a.id - b.id; });
      aktiv.forEach(function (lern) {
        if (lern.ebene === 0) keimBeratung(lern);
        else ratssitzung(lern);
      });
      aktiv.forEach(versorge);
      lerns.forEach(function (lern) {
        if (!lern.aufgeloest && lern.ebene >= 2) geld.ratswoche(lern, []);
      });
      geld.monatsabschluss();
      ausgleichHoeher();
      aktiv.forEach(beschlagnahme);
      aktiv.forEach(hungerAbgang);
      aktiv.forEach(konflikte);
      kurse();
      wachstum();
      lerns.filter(function (lern) { return !lern.aufgeloest && lern.ebene <= 1; })
        .sort(function (a, b) { return a.id - b.id; })
        .forEach(function (lern) {
          aktualisiereGremium(lern);
          teilenWennNoetig(lern);
        });
      const bisEbene = Math.min(8, parameter.zielEbene || 4);
      for (let ebene = 2; ebene <= bisEbene; ebene++) bildeHoehere(ebene);
      if (sim.woche % 4 === 0) {
        const ebenen = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
        lerns.forEach(function (lern) {
          if (!lern.aufgeloest) ebenen[lern.ebene] = (ebenen[lern.ebene] || 0) + 1;
        });
        protokoll("system", "Woche " + sim.woche + " · Tag " + sim.tag + ": " + sim.mitgliederCache + " Mitglieder, Keime " + (ebenen[0] || 0) + ", L1 " + (ebenen[1] || 0) + ", L2 " + (ebenen[2] || 0) + ", L3 " + (ebenen[3] || 0) + ", L4 " + (ebenen[4] || 0) + ", Umlauf " + Math.round(zahlSicher(sim.umlauf)) + " " + parameter.waehrungKuerzel + ", Hunger " + Math.round(hungerProzent()) + " % unter Ration.", true);
      }
      sim.ausgang.hoechsteEbene = hoechsteEbene();
      sim.ausgang.woche = sim.woche;
      sim.ausgang.tag = sim.tag;
      snapshot();
      pruefeEnde();
      return sim;
    }

    function profil() {
      const aus = { selbstlos: 0, normal: 0, widersacher: 0, typen: [0, 0, 0, 0, 0, 0, 0, 0], konten: 0, guthabenOhneKonto: 0 };
      for (let i = 1; i < personen.length; i++) {
        const p = personen[i];
        if (!p || !p.konto) {
          if (p && p.guthaben > 0.01) aus.guthabenOhneKonto += p.guthaben;
          continue;
        }
        aus.konten += 1;
        if (p.art === ART_SELBSTLOS) aus.selbstlos += 1;
        else if (p.art === ART_WIDER) aus.widersacher += 1;
        else aus.normal += 1;
        if (p.typ) aus.typen[p.typ] += 1;
      }
      return aus;
    }

    function gremienKurz() {
      return lerns.filter(function (lern) { return !lern.aufgeloest && lern.ebene >= 1; }).map(function (lern) {
        return {
          name: lern.name,
          ebene: lern.ebene,
          ortId: lern.ortId,
          gegruendetWoche: lern.gegruendet,
          mitglieder: lern.mitglieder.length,
          gremium: lern.gremium.map(function (sitz) {
            const p = person(sitz.uid);
            return p ? p.konto : 0;
          }),
          ersatz: lern.ersatz.map(function (uid) {
            const p = person(uid);
            return p ? p.konto : 0;
          }),
          hunger: Math.round(lern.hunger * 10) / 10,
          vorratTage: Math.round(lern.vorratTage * 10) / 10,
          kinder: lern.kinder.length,
        };
      });
    }

    /* Start: Woche 0, der Keim. */
    (function gruendeAnfang() {
      const vor = welt.keim;
      const ort = welt.orte[vor.ortId];
      const lern = neuerLern(ort.id, 0, { kennung: "ROS" });
      const haus = neuerHaushalt(ort.id, vor.vorratTage);
      const quellen = vor.personen.slice(0, parameter.keimGroesse);
      while (quellen.length < parameter.keimGroesse) quellen.push(null);
      quellen.forEach(function (vorlage, index) {
        let basis = vorlage;
        if (!basis && index >= vor.personen.length) {
          const stuecke = welt.entnimm(ort.id, 1);
          const extra = materialisiere(ort, stuecke);
          if (extra[0]) {
            extra[0].haushaltId = haus.id;
            haus.personen.push(extra[0].uid);
            aufnehmen(extra[0], lern);
            return;
          }
        }
        const p = neuerMensch(basis || {}, ort.id, haus.id);
        haus.personen.push(p.uid);
        aufnehmen(p, lern);
      });
      haushaltEinbringen(lern, haus);
      const namen = lern.mitglieder.map(function (uid) { return bez(person(uid)); }).join(" und ");
      protokoll("system", "Woche 0, Tag 0. Keim in " + ort.name + ", " + vor.strassenName + ": " + namen + ". Ausweisnummer und Kontonummer sind gleich (Kennung-Laufnummer-Prüfziffer). Gemeinschaftskonten " + lern.gemeinschaft[0] + " bis " + lern.gemeinschaft[5] + " sind reserviert, Personen beginnen bei 020. Ohne Konto kein Lohn und kein Vorrat; Erste Hilfe gibt es auch ohne Konto.", true);
    })();

    snapshot();

    sim.schritt = schritt;
    sim.profil = profil;
    sim.gremienKurz = gremienKurz;
    sim.personenZahl = function () { return personen.length - 1; };
    sim.l1Groessen = function () {
      const groessen = lerns.filter(function (lern) {
        return !lern.aufgeloest && lern.ebene === 1;
      }).map(function (lern) { return lern.mitglieder.length; }).sort(function (a, b) { return a - b; });
      if (!groessen.length) return { anzahl: 0, min: null, median: null, max: null };
      const mitte = groessen.length % 2
        ? groessen[(groessen.length - 1) / 2]
        : Math.round((groessen[groessen.length / 2 - 1] + groessen[groessen.length / 2]) / 2);
      return { anzahl: groessen.length, min: groessen[0], median: mitte, max: groessen[groessen.length - 1] };
    };
    sim.lerns = lerns;
    sim.poolRest = function () {
      return welt.ortListe.reduce(function (summe, ort) { return summe + ort.poolRest; }, 0);
    };
    return sim;
  }

  LERN.erstelleSimulation = erstelleSimulation;
})(globalThis.LERN);
