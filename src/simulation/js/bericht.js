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

  function meilenText(meilen) {
    return ["L1", "L2", "L3", "L4"].map(function (ebene) {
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
      "Saat **" + sim.saat + "**. Daten: " + sim.weltTitel + " (`" + sim.weltId + "`).",
      "Start: " + sim.startOrt + ", " + sim.startStrasse + ".",
      "",
      "## Ausgang",
      "",
      aus.ergebnis === "erfolg"
        ? "Erfolg. " + aus.grund
        : aus.ergebnis === "gescheitert"
          ? "Gescheitert. " + aus.grund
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
      meilenText(sim.meilen),
      "",
      "## Kennzahlen am Ende dieses Stands",
      "",
      "- Mitglieder mit Konto: " + zahl(profil.konten),
      "- Davon selbstlos / normal / Widersacher: " + profil.selbstlos + " / " + profil.normal + " / " + profil.widersacher,
      "- Typen 1–7 (7 = Währungsmissbrauch): " + profil.typen.slice(1).join(", "),
      "- Umlauf: " + zahl(ende.umlauf != null ? ende.umlauf : sim.umlauf) + " " + p.waehrungKuerzel,
      "- Hunger (gewichtet): " + zahl(ende.hunger, 1),
      "- Vorrat: " + zahl(ende.vorratTage, 1) + " Tage",
      "- Patts, per W4 entschieden: " + sim.zaehler.patts,
      "- Eskalation Stufen 1–7: " + (sim.zaehler.stufen || []).slice(1).join(" / "),
      "- Gespräche / Ermahnungen / Ausschlüsse auf Zeit / Verweisungen: " +
        sim.zaehler.gespraeche + " / " + sim.zaehler.warnungen + " / " + sim.zaehler.auschluesse + " / " + sim.zaehler.exile,
      "- Währungsversuche / verhinderte Selbstbuchung / verhinderte zweite Nummer: " +
        (sim.zaehler.waehrungsversuche || 0) + " / " + (sim.zaehler.selbstbuchungVerhindert || 0) + " / " + (sim.zaehler.zweiteNummerVerhindert || 0),
      sim.zaehler.kennungErschoepftWoche
        ? "- Zweistellige Kennungen aufgebraucht in Woche " + sim.zaehler.kennungErschoepftWoche + "."
        : "- Zweistellige Kennungen haben für diesen Lauf gereicht.",
      "- Berufungen: " + sim.zaehler.berufungen,
      "- Beschlagnahmen: " + sim.zaehler.beschlagnahmen + ", Entschädigung " + zahl(sim.zaehler.entschaedigung) + " " + p.waehrungKuerzel,
      "- Lesekurse abgeschlossen: " + sim.zaehler.bildung + ", Mitgliedschaft anderswo: " + sim.zaehler.anderswo,
      "- Aufstiege mit Ersatz: " + sim.zaehler.aufstiege,
      "- Neuankömmlinge aufgenommen / abgewiesen: " + sim.zaehler.neuankoemmlinge + " / " + sim.zaehler.abweisungen,
      "",
      "Nicht im Modell: Zwangsarbeit, Hinrichtung, Hungerlager.",
      "",
      "## Parameter",
      "",
      "| Name | Wert |",
      "| --- | --- |",
      parameterListe(p),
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
      modell: "1.0.0",
      saat: sim.saat,
      erzeugtAm: new Date().toISOString(),
      ausgang: sim.ausgang,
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
