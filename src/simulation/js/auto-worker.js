/*
 * Auto-Stapel. Läuft im Worker, damit ein Hintergrund-Tab nicht ausbremst.
 * Stillstand, Scheitern und Erfolg werden gleich behandelt: aufschreiben, nächster Lauf.
 * „stopp“ bricht nur die aktuelle Woche ab und schickt den angefangenen Lauf mit.
 */
"use strict";

var VERSION = "2.1.0";
importScripts(
  "zufall.js?v=" + VERSION,
  "regeln.js?v=" + VERSION,
  "daten.js?v=" + VERSION,
  "waehrung.js?v=" + VERSION,
  "engine.js?v=" + VERSION,
  "paket.js?v=" + VERSION
);

var stopp = false;
var beschaeftigt = false;

function saatNeu() {
  var puffer = new Uint32Array(1);
  crypto.getRandomValues(puffer);
  var zahl = puffer[0] % 90000000;
  return zahl < 1 ? 1 : zahl;
}

function meldung(daten) {
  self.postMessage(daten);
}

self.onmessage = function (event) {
  var msg = event.data || {};
  if (msg.art === "stopp") {
    stopp = true;
    if (!beschaeftigt) meldung({ art: "ende" });
    return;
  }
  if (msg.art !== "start" || beschaeftigt) return;
  beschaeftigt = true;
  stopp = false;
  var daten = msg.daten;
  var vorlage = msg.vorlage;
var index = 0;
      var keimPaarSaat = 0;
      var historie = [];
      try {
        while (!stopp) {
          var info = LERN.planArt(index);
          var saat = saatNeu();
          if (info.art === "keim" && info.paarStart) keimPaarSaat = saat;
          else if (info.art === "keim") saat = keimPaarSaat || saat;
          var plan = LERN.planLauf(index, saat, vorlage, historie);
      index += 1;
      var sim = LERN.erstelleSimulation(daten, plan.parameter);
      sim.plan = plan.plan;
      var letzte = -1;
      while (!sim.fertig && !stopp) {
        sim.schritt();
        if (sim.fertig || sim.woche - letzte >= 4) {
          letzte = sim.woche;
          var punkt = sim.reihe[sim.reihe.length - 1] || {};
          meldung({
            art: "fortschritt",
            saat: sim.saat,
            woche: sim.woche,
            mitglieder: punkt.mitglieder || 0,
            gesammelt: historie.length
          });
        }
      }
      var kompakt = LERN.laufKompakt(sim);
      kompakt.plan = plan.plan;
      if (!sim.fertig) kompakt.abgebrochen = true;
      historie.push(kompakt);
      meldung({ art: "lauf", lauf: kompakt, gesammelt: historie.length });
      if (stopp) break;
    }
  } catch (err) {
    meldung({ art: "fehler", text: err && err.message ? err.message : "Auto abgebrochen." });
  }
  beschaeftigt = false;
  meldung({ art: "ende" });
};
