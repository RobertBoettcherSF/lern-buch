/*
 * Bericht für einen Lauf: ein JSON mit Kennzahlen, Zeitreihe, Ereignissen
 * und einer lesbaren Markdown-Zusammenfassung im Feld zusammenfassung_markdown.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  function zahl(wert, stellen) {
    const n = Number(wert) || 0;
    return n.toLocaleString("de-DE", {
      maximumFractionDigits: stellen == null ? 0 : stellen,
      minimumFractionDigits: stellen == null ? 0 : stellen,
    });
  }

function meilenText(meilen, bis) {
      const namen = [];
      for (let i = 1; i <= bis; i++) namen.push("L" + i);
      return namen.map(function (ebene) {
      const punkt = meilen[ebene];
      if (!punkt) return "| " + ebene + " | — | — |";
      return "| " + ebene + " | " + punkt.woche + " | " + punkt.tag + " |";
    }).join("\n");
  }

  function parameterListe(parameter) {
    return Object.keys(parameter).map(function (schluessel) {
      const wert = parameter[schluessel];
      const text = Array.isArray(wert) ? wert.map(function (eintrag) {
        return typeof eintrag === "number" ? Math.round(eintrag * 1000) / 1000 : eintrag;
      }).join(", ") : wert;
      return "| " + schluessel + " | " + text + " |";
    }).join("\n");
  }

  function stichpunkte(reihe) {
    if (!reihe.length) return "_Keine Zeitreihe._";
    const zeilen = [];
    reihe.forEach(function (punkt, index) {
      const letzte = index === reihe.length - 1;
      if (!letzte && punkt.woche % 10 !== 0) return;
      zeilen.push(
        "- Woche " + punkt.woche + " (Tag " + punkt.tag + "): " +
        zahl(punkt.mitglieder) + " Mitglieder, L1 " + punkt.ebenen.l1 +
        ", L2 " + punkt.ebenen.l2 + ", L3 " + punkt.ebenen.l3 + ", L4 " + punkt.ebenen.l4 +
        ", Umlauf " + zahl(punkt.umlauf) + ", Hunger " + zahl(punkt.hunger, 1) +
        ", Vorrat " + zahl(punkt.vorratTage, 1) + " Tage, Konflikte " + punkt.konflikte
      );
    });
    return zeilen.join("\n");
  }

  function wirtschaftText(sim) {
      const oeko = sim.oekonomie;
      if (!oeko) return "";
      const zeilen = ["- Währungsmodell: lx-credits. Jede Ebene schöpft nur ihre eigenen Credits. Umlauf = geschaffen − vernichtet."];
      for (let ebene = 1; ebene <= 4; ebene++) {
        const geschaffen = oeko.geschaffen && oeko.geschaffen[ebene];
        if (!geschaffen) continue;
        zeilen.push(
          "- L" + ebene + ": Umlauf " + zahl(oeko.geschaffen[ebene] - oeko.vernichtet[ebene]) +
          ", geschaffen " + zahl(oeko.geschaffen[ebene]) +
          ", vernichtet " + zahl(oeko.vernichtet[ebene]) +
          ", Kurs " + ((oeko.kurse && oeko.kurse[ebene]) || 0) + " MÄ" +
          ", Vertrauen " + ((oeko.vertrauen && oeko.vertrauen[ebene]) || 0)
        );
      }
      const k = oeko.kredite || {};
      zeilen.push("- Kredite offen " + (k.offen || 0) + ", zurückgezahlt " + (k.zurueck || 0) + ", erlassen " + (k.erlassen || 0) + " (Volumen " + zahl(k.erlassenVolumen || 0) + "). Zins 0.");
      const b = oeko.beschaffung || {};
      zeilen.push("- Beschaffung gelungen " + (b.gelungen || 0) + ", gescheitert " + (b.gescheitert || 0) + ", Naturaltausch " + (b.naturaltausch || 0) + ".");
      zeilen.push("- Wechsel: " + zahl(oeko.wechsel && oeko.wechsel.volumenMA) + " MÄ, Spread vernichtet " + zahl(oeko.wechsel && oeko.wechsel.spreadVernichtet) + " MÄ.");
      const letzte = (oeko.beschluesse || []).slice(-5).map(function (eintrag) {
        return "Woche " + eintrag.woche + " " + eintrag.rat + ": " + eintrag.feld + " " + eintrag.alt + " → " + eintrag.neu + " (" + eintrag.grund + ", " + eintrag.weg + ")";
      });
      if (letzte.length) zeilen.push("- Letzte Beschlüsse: " + letzte.join("; "));
      return zeilen.join("\n");
    }

    function deckelText(sim) {
      const d = sim.deckel;
      if (!d) return "";
      const satz = d.reicht
        ? "Das reicht für L" + d.zielEbene + "."
        : "Das reicht nicht für L" + d.zielEbene + ". Der Lauf kann diese Ebene mit dem geladenen Gebiet nicht erreichen.";
      return "Bevölkerungsdeckel: " + d.einwohner + " Menschen im Datensatz, davon " + d.pool +
        " bereit. L" + d.zielEbene + " braucht ungefähr " + d.bedarf + " (ideal viele L1 à Zielgröße). " + satz;
    }

    function abweichungen(parameter) {
      const standard = LERN.normalisiere({});
      const zeilen = [];
      Object.keys(standard).forEach(function (schluessel) {
        if (schluessel === "anpassungen" || schluessel === "typGewichte" || schluessel === "saat") return;
        const ist = parameter[schluessel];
        const soll = standard[schluessel];
        if (typeof ist === "object") return;
        if (ist !== soll) zeilen.push("| " + schluessel + " | " + soll + " | " + ist + " |");
      });
      if (!zeilen.length) return "Keine. Dieser Lauf nutzt die Voreinstellung (außer der Saat).";
      return ["| Parameter | Voreinstellung | Verwendet |", "| --- | --- | --- |", zeilen.join("\n")].join("\n");
    }

    function anpassungsText(liste) {
      if (!liste || !liste.length) return "";
      const zeilen = liste.map(function (eintrag) {
        return "- " + eintrag.feld + ": eingegeben " + eintrag.eingegeben + ", verwendet " + eintrag.verwendet;
      });
      return ["## Eingaben, die begrenzt wurden", "", zeilen.join("\n"), ""].join("\n");
    }

    function hungerVerlauf(reihe) {
      if (!reihe || !reihe.length) return "_Keine Zeitreihe._";
      return reihe.filter(function (punkt, index) {
        return index === reihe.length - 1 || punkt.woche % 4 === 0;
      }).map(function (punkt) {
        return "- Woche " + punkt.woche + ": " + zahl(punkt.hunger, 1) + " % unter Ration, Vorrat " + zahl(punkt.vorratTage, 1) + " Tage";
      }).join("\n");
    }

    function markdown(sim, profil) {
    const p = sim.parameter;
    const aus = sim.ausgang;
    const ende = sim.reihe[sim.reihe.length - 1] || {};
    const wichtig = sim.ereignisse.filter(function (ereignis) { return ereignis.wichtig; });
    const auszug = wichtig.slice(-180).map(function (ereignis) {
      return "- Woche " + ereignis.woche + " · " + ereignis.text;
    }).join("\n");
    return [
      "# LERN-Simulationsbericht",
      "",
      "Modell **" + (LERN.MODELL || "2.1.0") + "**.",
      "",
      "Saat **" + sim.saat + "**. Daten: " + sim.weltTitel + " (`" + sim.weltId + "`).",
      "Start: " + sim.startOrt + ", " + sim.startStrasse + ". Zielebene: L" + (p.zielEbene || 4) +
        ". Witterung aus der Saat: " + (sim.witterung != null ? sim.witterung : "—") + " (skaliert Einladungen und neue Keime über den ganzen Lauf).",
      deckelText(sim),
      "",
      "## Abweichungen von der Voreinstellung",
      "",
      abweichungen(p),
      "",
      anpassungsText(sim.anpassungen),
      "## Ausgang",
      "",
      aus.ergebnis === "erfolg"
        ? "Erfolg. " + aus.grund
        : aus.ergebnis === "gescheitert"
          ? "Gescheitert. " + aus.grund
          : aus.ergebnis === "langsam"
            ? "Langsam. " + aus.grund
            : aus.ergebnis === "stillstand"
              ? "Stillstand. " + aus.grund
              : "Der Lauf ist noch nicht zu Ende. " + (aus.grund || "Zwischenstand."),
      "",
      "Woche " + sim.woche + ", Tag " + sim.tag + ". Höchste Ebene: L" + (aus.hoechsteEbene || 0) + ".",
      "",
      "## Zeit bis zu den Ebenen",
      "",
      "| Ebene | Woche | Tag |",
      "| --- | --- | --- |",
      meilenText(sim.meilen, Math.max(4, p.zielEbene || 4)),
      "",
      "## Kennzahlen am Ende dieses Stands",
      "",
      "- Mitglieder mit Konto: " + zahl(profil.konten),
      "- Davon selbstlos / normal / Widersacher: " + profil.selbstlos + " / " + profil.normal + " / " + profil.widersacher,
      "- Typen 1–7 (7 = Währungsmissbrauch): " + profil.typen.slice(1).join(", "),
      "- Umlauf L1-Credits: " + zahl(ende.umlauf != null ? ende.umlauf : sim.umlauf),
      wirtschaftText(sim),
      "- Hunger: " + zahl(ende.hunger, 1) + " % der Mitglieder in Gruppen mit weniger als " + p.rationstage + " Vorratstagen",
      "- Vorrat: " + zahl(ende.vorratTage, 1) + " Tage",
      "- L1-Größen (Menschen): " + (function () {
        const g = sim.l1Groessen ? sim.l1Groessen() : null;
        if (!g || !g.anzahl) return "noch kein L1";
        return g.anzahl + " Gruppen, min " + g.min + ", Median " + g.median + ", max " + g.max;
      })(),
      "- Patts, per W4 entschieden: " + sim.zaehler.patts,
      "- Eskalation Stufen 1–7: " + (sim.zaehler.stufen || []).slice(1).join(" / "),
      "- Gespräche / Ermahnungen / Ausschlüsse auf Zeit / Verweisungen: " +
        sim.zaehler.gespraeche + " / " + sim.zaehler.warnungen + " / " + sim.zaehler.auschluesse + " / " + sim.zaehler.exile,
      "- Währungsversuche / verhinderte Selbstbuchung / verhinderte zweite Nummer: " +
        (sim.zaehler.waehrungsversuche || 0) + " / " + (sim.zaehler.selbstbuchungVerhindert || 0) + " / " + (sim.zaehler.zweiteNummerVerhindert || 0),
      "- Weggang wegen Hunger: " + (sim.zaehler.hungerAbgaenge || 0),
      "- Berufungen: " + sim.zaehler.berufungen,
      "- Beschlagnahmen: " + sim.zaehler.beschlagnahmen + ", Entschädigung " + zahl(sim.zaehler.entschaedigung) + " " + p.waehrungKuerzel,
      "- Lesekurse abgeschlossen: " + sim.zaehler.bildung + ", Mitgliedschaft anderswo: " + sim.zaehler.anderswo,
      "- Aufstiege mit Ersatz: " + sim.zaehler.aufstiege,
      "- Neuankömmlinge aufgenommen / abgewiesen: " + sim.zaehler.neuankoemmlinge + " / " + sim.zaehler.abweisungen,
      "- Besuche / Absagen (Starrheit): " + (sim.zaehler.besuche || 0) + " / " + (sim.zaehler.absagen || 0),
      "- Währungsmodell: " + (sim.waehrungModell || "kapitel-8") + ". Ein späteres Modell (Gutschriften je Ebene, Kredite, Etats) ersetzt nur js/waehrung.js.",
      "",
      "Nicht im Modell: Zwangsarbeit, Hinrichtung, Hungerlager.",
      "",
      "## Parameter",
      "",
      "| Name | Wert |",
      "| --- | --- |",
      parameterListe(p),
      "",
      "## Hunger je Woche",
      "",
      "Einheit: Prozent der Mitglieder, deren Gruppe weniger als " + p.rationstage + " Vorratstage hat. Die Abbruchgrenze liegt bei " + p.hungerGrenze + " % über " + p.hungerWochenBisBruch + " Wochen.",
      "",
      hungerVerlauf(sim.reihe),
      "",
      "## Verlauf",
      "",
      stichpunkte(sim.reihe),
      "",
      "## Ereignisse",
      "",
      auszug || "_Noch keine markierten Ereignisse._",
      "",
    ].join("\n");
  }

  function bericht(sim) {
    const profil = sim.profil();
    const ende = sim.reihe[sim.reihe.length - 1] || {};
    const text = markdown(sim, profil);
    const objekt = {
      titel: "LERN-Simulationsbericht",
      modell: LERN.MODELL || "2.1.0",
      saat: sim.saat,
      erzeugtAm: new Date().toISOString(),
      ausgang: sim.ausgang,
      zielEbene: sim.parameter.zielEbene,
      deckel: sim.deckel || null,
      oekonomie: sim.oekonomie || null,
      anpassungen: sim.anpassungen || [],
      meilensteine: sim.meilen,
      daten: {
        id: sim.weltId,
        titel: sim.weltTitel,
        hinweis: sim.weltHinweis,
        startOrt: sim.startOrt,
        startStrasse: sim.startStrasse,
      },
      kennzahlen: {
        woche: sim.woche,
        tag: sim.tag,
        mitglieder: ende.mitglieder || 0,
        waehler: ende.waehler || 0,
        ebenen: ende.ebenen || {},
        umlauf: ende.umlauf || 0,
        waehrung: sim.parameter.waehrungKuerzel,
        hunger: ende.hunger || 0,
        vorratTage: ende.vorratTage || 0,
        konflikteLetzteWoche: ende.konflikte || 0,
        profil: profil,
        zaehler: sim.zaehler,
      },
      parameter: sim.parameter,
      zeitreihe: sim.reihe,
      ereignisse: sim.ereignisse,
      gremien: sim.gremienKurz(),
      zusammenfassung_markdown: text,
    };
    const dateiname = "lern-bericht-saat-" + sim.saat + "-woche-" + sim.woche + ".json";
    return { objekt: objekt, markdown: text, dateiname: dateiname };
  }

  LERN.bericht = bericht;
})(globalThis.LERN);
