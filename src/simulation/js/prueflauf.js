/*
 * node js/prueflauf.js
 * Prüft Saatgleichheit, Konten, verbotene Sanktionen und ein paar Läufe.
 * Liegt neben der Simulation, damit du nach einer Regeländerung denselben Check fahren kannst.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const wurzel = path.join(__dirname, "..");
const context = { console: console, globalThis: null };
context.globalThis = context;
vm.createContext(context);
["zufall.js", "regeln.js", "daten.js", "waehrung.js", "engine.js", "bericht.js", "paket.js"].forEach(function (datei) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, datei), "utf8"), context, { filename: datei });
});

const LERN = context.LERN;
const daten = JSON.parse(fs.readFileSync(path.join(wurzel, "data", "landshut-synthetisch.json"), "utf8"));
const mini = JSON.parse(fs.readFileSync(path.join(wurzel, "data", "beispiel-eine-strasse.json"), "utf8"));

function assert(bedingung, text) {
  if (!bedingung) {
    console.error("FEHLER:", text);
    process.exitCode = 1;
    throw new Error(text);
  }
}

function lauf(saat, extra, wochen) {
  const parameter = Object.assign({ saat: saat }, extra || {});
  const sim = LERN.erstelleSimulation(daten, parameter);
  const start = Date.now();
  let schritte = 0;
  const grenze = wochen || sim.parameter.horizontWochen;
  while (!sim.fertig && sim.woche < grenze) {
    sim.schritt();
    schritte += 1;
  }
  return { sim: sim, ms: Date.now() - start, schritte: schritte };
}

function finger(sim) {
  const ende = sim.reihe[sim.reihe.length - 1];
  return [
    sim.ausgang.ergebnis,
    sim.ausgang.grund,
    sim.woche,
    ende.mitglieder,
    ende.umlauf,
    sim.zaehler.patts,
    sim.zaehler.aufstiege,
    sim.ereignisse.length,
  ].join("|");
}

const fehler = LERN.pruefeDaten(daten);
assert(LERN.MODELL === "2.1.0", "Modellversion ist nicht 2.1.0");
assert(LERN.normalisiere({}).horizontWochen === 300, "Horizont ist nicht 300");
assert(fehler.length === 0, fehler.join("; "));
const welt = LERN.baueWelt(daten, LERN.normalisiere({}));
const namen = welt.ortListe.map(function (ort) { return ort.id; });
namen.forEach(function (id) {
  const weg = welt.distanz.zwischen("nikola", id);
  assert(weg < 30, id + " ist von Nikola aus nicht erreichbar (" + weg + ")");
});
console.log("Orte", welt.ortListe.length, "Pool Nikola", welt.orte.nikola.poolAnfang, "Birkenau", welt.orte["beispiel-birkenau"].poolAnfang);

const a = lauf(7, null, 40);
const b = lauf(7, null, 40);
assert(finger(a.sim) === finger(b.sim), "Dieselbe Saat weicht ab");
const probeA = LERN.parameterAusSaat(11, LERN.normalisiere({}));
const probeB = LERN.parameterAusSaat(11, LERN.normalisiere({}));
const probeC = LERN.parameterAusSaat(12, LERN.normalisiere({}));
assert(JSON.stringify(probeA) === JSON.stringify(probeB), "Parameter aus der Saat sind nicht fest");
assert(JSON.stringify(probeA) !== JSON.stringify(probeC), "Zwei Saaten liefern dieselben Parameter");
assert([5, 7, 9, 11].indexOf(probeA.gremium) >= 0, "Gremium außerhalb 5/7/9/11");
assert(probeA.keimGroesse >= 2 && probeA.keimGroesse <= 5, "Keimgröße");
const stress = LERN.normalisiere({ saat: 4242, horizontWochen: 80, anfangsvorratTage: 3, anteilWidersacher: 0.25 });
const h1 = [{ parameter: stress, plan: { art: "sweep" }, abgebrochen: false, meilen: {}, kennzahlen: {} }];
const paar2 = LERN.planLauf(1, 4242, null, h1);
const h2 = h1.concat([{ parameter: paar2.parameter, plan: paar2.plan, abgebrochen: false, meilen: {}, kennzahlen: {} }]);
const paar3 = LERN.planLauf(2, 4242, null, h2);
assert(paar2.plan.art === "keim-paar" && paar2.parameter.keimGroesse === 2, "Paar 2");
assert(paar3.plan.art === "keim-paar" && paar3.parameter.keimGroesse === 3, "Paar 3");
assert(paar2.plan.paar === paar3.plan.paar && paar2.parameter.saat === paar3.parameter.saat, "Paar teilt die Saat nicht");
assert(paar2.parameter.horizontWochen === 80 && paar3.parameter.horizontWochen === 80, "Paar-Parameter driften");
assert(paar2.parameter.anfangsvorratTage === 3 && paar3.parameter.anfangsvorratTage === 3, "Paar übernimmt den Vorrat nicht");
assert(paar2.parameter.anteilWidersacher === 0.25 && paar3.parameter.anteilWidersacher === 0.25, "Paar übernimmt die Widersacher nicht");
assert(LERN.planArt(1).groesse === 2 && LERN.planArt(2).groesse === 3, "Jeder dritte Slot ist kein Keim 2 gegen 3");
const kompakt = LERN.laufKompakt(a.sim);
assert(kompakt.saat === 7 && kompakt.reihe.length >= 5 && kompakt.reihe.length <= 48, "Kompakte Reihe");
assert(kompakt.meilen && "L4" in kompakt.meilen && kompakt.konflikt.typen.length === 8, "Meilen oder Typen fehlen");
const paket = LERN.paketObjekt([kompakt]);
assert(paket.format === "lernsim" && paket.version === 2 && paket.anzahl === 1, "Paketkopf");
assert(kompakt.kennzahlen && "wocheL3" in kompakt.kennzahlen && "hungerSpitze" in kompakt.kennzahlen, "Zielzahlen fehlen");
assert(kompakt.kennzahlen.zielEbene === 4 && "wocheZiel" in kompakt.kennzahlen, "Zielebene fehlt im Paket");
assert(LERN.normalisiere({}).zielEbene === 4, "Voreinstellung ist nicht L4");
assert(LERN.normalisiere({}).anteilWerber === 0.14, "Werber-Anteil fehlt");
assert(LERN.normalisiere({}).einladungstempo === undefined, "Einladungstempo ist noch ein Parameter");
assert(a.sim.waehrungModell === "lx-credits", "Währungsmodell ist nicht lx-credits");
assert(a.sim.oekonomie && a.sim.oekonomie.invariantOk !== false, "Umlauf der LX-Credits bricht");
assert(a.sim.oekonomie.monatsreihe.length > 0, "Monatsreihe der Wirtschaft fehlt");
assert(a.sim.zaehler.besuche > 0 && a.sim.zaehler.absagen >= 0, "Keine Werberbesuche");
const deckel = LERN.bevoelkerungsdeckel(daten, LERN.normalisiere({}));
assert(deckel.pool >= LERN.bedarfEbene(4, LERN.normalisiere({})), "L4 liegt über dem Pool");
assert(deckel.pool < LERN.bedarfEbene(5, LERN.normalisiere({})), "L5 passt in den Pool");
assert(deckel.pool < LERN.bedarfEbene(6, LERN.normalisiere({})), "L6 passt in den Pool");
const simZiel5 = LERN.erstelleSimulation(daten, { saat: 1, zielEbene: 5 });
assert(simZiel5.deckel && simZiel5.deckel.reicht === false, "L5 wird als erreichbar gemeldet");
assert(LERN.bericht(simZiel5).objekt.zielEbene === 5, "Bericht ohne Zielebene");
assert(/Bevölkerungsdeckel/.test(LERN.bericht(simZiel5).markdown), "Bericht ohne Deckel");
assert(/reicht nicht/.test(LERN.bericht(simZiel5).markdown), "Bericht verschweigt, dass L5 nicht geht");
const laufL1 = lauf(7, { zielEbene: 1 }, 60);
assert(laufL1.sim.ausgang.ergebnis === "erfolg" && laufL1.sim.meilen.L1, "Zielebene L1 endet nicht bei L1: " + laufL1.sim.ausgang.grund);
assert(!laufL1.sim.meilen.L4, "Zielebene L1 läuft bis L4 weiter");
let hatZiel = false;
for (let schrittZiel = 0; schrittZiel < LERN.SWEEP.length * 24; schrittZiel++) {
  const planZiel = LERN.planLauf(schrittZiel, 3);
  if (planZiel.plan.feld === "zielEbene" && planZiel.parameter.zielEbene === 6) hatZiel = true;
}
assert(hatZiel, "Sweep variiert die Zielebene nicht");
assert(LERN.normalisiere({}).ausfallRate === 1 && LERN.normalisiere({}).krankheitsRate === 1, "Ausfall oder Krankheit ohne Voreinstellung");
const historie = [];
LERN.BELASTUNG.forEach(function (spec) {
  const gitter = spec.feld === "keimGroesse"
    ? [2, 3, 4, 5]
    : LERN.SWEEP.filter(function (eintrag) { return eintrag.feld === spec.feld; })[0].werte;
  gitter.forEach(function (wert) {
    const unsicher = spec.feld === "anfangsvorratTage" && wert === 5;
    historie.push({
      abgebrochen: false,
      saat: 1,
      plan: { art: "sweep", feld: spec.feld, wert: wert },
      parameter: { zielEbene: 4, [spec.feld]: wert },
      meilen: { L4: unsicher ? null : { woche: 100, tag: 700 } },
      kennzahlen: { l4: !unsicher, zielEbene: 4, zielErreicht: !unsicher }
    });
    if (unsicher) {
      historie.push({
        abgebrochen: false,
        saat: 2,
        plan: { art: "sweep", feld: spec.feld, wert: wert },
        parameter: { zielEbene: 4, anfangsvorratTage: 5 },
        meilen: { L4: { woche: 120, tag: 840 } },
        kennzahlen: { l4: true }
      });
    }
  });
});
const grenz = LERN.planLauf(6, 5, null, historie);
assert(grenz.plan.art === "grenze", "Grenzprobe fehlt: " + (grenz.plan && grenz.plan.art));
assert(grenz.plan.feld === "anfangsvorratTage" && grenz.parameter.anfangsvorratTage === 5, "Grenzprobe geht nicht ins unsichere Band");
assert(grenz.parameter.zielEbene === 4, "Grenzprobe zielt nicht auf L4");
assert(LERN.planLauf(6, 5).plan.art === "sweep", "Ohne Historie bleibt der Sweep");
assert(/ROS-020-2/.test(a.sim.ereignisse[0].text), "Keim ohne Nummer ROS-020-2: " + a.sim.ereignisse[0].text);
assert(/ROS-021-3/.test(a.sim.ereignisse[0].text), "Zweite Nummer stimmt nicht");
a.sim.reihe.forEach(function (punkt) {
  assert(Number.isFinite(punkt.umlauf), "Umlauf nicht endlich in Woche " + punkt.woche);
  assert(Number.isFinite(punkt.hunger), "Hunger nicht endlich in Woche " + punkt.woche);
});
const nullVorrat = LERN.normalisiere({ anfangsvorratTage: 0, anteilSelbstlos: 0 });
assert(nullVorrat.anfangsvorratTage === 0, "Anfangsvorrat 0 wurde begrenzt");
assert(nullVorrat.anteilSelbstlos === 0, "Selbstlose 0 wurden begrenzt");
assert(!nullVorrat.anpassungen.length, "0 wurde als Anpassung gemeldet");
const sweep0 = LERN.planLauf(0, 99);
assert(sweep0.plan.art === "sweep" && sweep0.parameter.anfangsvorratTage === 0, "Erster Sweep ist nicht 0 Vorratstage");
const lhs1 = LERN.planLauf(3, 100);
assert(lhs1.plan.art === "lhs" && lhs1.plan.achsen, "Lauf 3 ist kein Latin Hypercube");
let hatNull = false;
let hatHart = false;
let hatWenigLesen = false;
for (let schritt = 0; schritt < LERN.SWEEP.length * 40; schritt++) {
  const plan = LERN.planLauf(schritt, 50);
  if (plan.plan.feld === "anfangsvorratTage" && plan.parameter.anfangsvorratTage === 0) hatNull = true;
  if (plan.plan.feld === "anteilWidersacher" && plan.parameter.anteilWidersacher >= 0.3) hatHart = true;
  if (plan.plan.feld === "anteilLesekundig" && plan.parameter.anteilLesekundig <= 0.35) hatWenigLesen = true;
}
assert(hatNull && hatHart && hatWenigLesen, "Sweep deckt die harten Ränder nicht ab");
const erster = LERN.planLauf(0, 7);
const zweiterSweep = LERN.planLauf(6, 7);
assert(erster.plan.art === "sweep" && zweiterSweep.plan.art === "sweep", "Die ersten Sweeps fehlen");
assert(erster.plan.feld !== zweiterSweep.plan.feld || erster.plan.stufe !== zweiterSweep.plan.stufe, "Sweeps bleiben auf der ersten Stufe");
assert(erster.parameter.anfangsvorratTage !== LERN.STANDARD.anfangsvorratTage, "Sweep wiederholt die Voreinstellung");
function krankLauf(rate) {
  const sim = LERN.erstelleSimulation(daten, { saat: 3003, krankheitsRate: rate, horizontWochen: 24 });
  while (!sim.fertig && sim.woche < 16) sim.schritt();
  return sim.zaehler.kranke + ":" + sim.reihe[sim.reihe.length - 1].mitglieder;
}
assert(krankLauf(2) !== krankLauf(4), "krankheitsRate 2 und 4 laufen gleich");
console.log("Saatgleichheit ok", finger(a.sim), a.ms + " ms");

const profil = a.sim.profil();
assert(profil.guthabenOhneKonto === 0, "Guthaben ohne Konto");
assert(a.sim.zaehler.patts > 0, "Kein Patt mit W4 in 40 Wochen");
const text = a.sim.ereignisse.map(function (e) { return e.text; }).join("\n");
assert(!/Zwangsarbeit|Hinrichtung|Erschieß|Hungerlager/.test(text), "Verbotene Sanktion im Protokoll");

const miniSim = LERN.erstelleSimulation(mini, { saat: 3, horizontWochen: 6, zielMenschen: 20, minWaehlerL1: 50 });
while (!miniSim.fertig && miniSim.woche < 4) miniSim.schritt();
assert(miniSim.profil().konten >= 2, "Mini-Straße erzeugt keine Konten");
assert(miniSim.profil().guthabenOhneKonto === 0, "Mini-Straße: Guthaben ohne Konto");
console.log("Mini-Straße Konten", miniSim.profil().konten, "Woche", miniSim.woche);

const saaten = [11, 22, 44];
saaten.forEach(function (saat) {
  const ergebnis = lauf(saat);
  const s = ergebnis.sim;
  const m = s.meilen;
  const ende = s.reihe[s.reihe.length - 1];
  console.log(
    "Saat", saat,
    s.ausgang.ergebnis,
    s.ausgang.grund,
    "Woche", s.woche,
    "Mitglieder", ende.mitglieder,
    "L1", m.L1 && m.L1.woche,
    "L2", m.L2 && m.L2.woche,
    "L3", m.L3 && m.L3.woche,
    "L4", m.L4 && m.L4.woche,
    "Patts", s.zaehler.patts,
    "Ersatz", s.zaehler.aufstiege,
    "ms", ergebnis.ms
  );
  assert(s.profil().guthabenOhneKonto === 0, "Guthaben ohne Konto, Saat " + saat);
  assert(s.oekonomie && s.oekonomie.invariantOk !== false && Number.isFinite(s.umlauf), "LX-Ledger, Saat " + saat);
  assert(s.zaehler.patts > 0, "Kein W4, Saat " + saat);
  assert(s.zaehler.aufstiege > 0, "Kein Ersatz beim Aufstieg, Saat " + saat);
  assert(s.ausgang.ergebnis === "erfolg", "Saat " + saat + " erreicht kein L4: " + s.ausgang.grund);
  assert(ende.mitglieder > 80000, "Zu wenige Mitglieder für ein L4, Saat " + saat);
  const text = s.ereignisse.map(function (e) { return e.text; }).join("\n");
  assert(!/Zwangsarbeit|Hinrichtung|Erschieß|Hungerlager/.test(text), "Verbotene Sanktion");
  assert(/rückt nach/.test(text), "Protokoll ohne Nachrücken der Ersatzperson");
  const bericht = LERN.bericht(s);
  assert(bericht.objekt.modell === "2.1.0", "Bericht ohne Modell 2.1.0");
  assert(bericht.markdown.indexOf("Modell **2.1.0**") >= 0, "Markdown ohne Modell");
  assert(bericht.objekt.saat === saat, "Bericht ohne Saat");
  assert(bericht.objekt.parameter.saat === saat, "Parameter ohne Saat");
  assert(bericht.objekt.parameter.waehrungKuerzel === "E", "Währung fehlt");
  assert(bericht.objekt.parameter.grundzuteilung != null, "Grundzuteilung fehlt");
  assert(typeof bericht.objekt.parameter.abschreibungMonat === "number", "Abschreibung fehlt");
  assert(bericht.objekt.parameter.erlaubtesMinus != null, "Minusgrenze fehlt");
  assert(bericht.objekt.zeitreihe.length > 10, "Zeitreihe zu kurz");
  assert(bericht.objekt.ereignisse.length > 10, "Ereignisse fehlen");
  assert(bericht.markdown.indexOf("Saat **" + saat) >= 0, "Markdown ohne Saat");
  assert(bericht.objekt.zusammenfassung_markdown.length > 400, "Zusammenfassung leer");
  assert(bericht.dateiname.indexOf(String(saat)) >= 0, "Dateiname ohne Saat");
});

const vergleichSaaten = [58878914, 59407590];
const vergleich = vergleichSaaten.map(function (saat) {
  return lauf(saat, { keimGroesse: 3, gremium: 7, anfangsvorratTage: 5, horizontWochen: 400 });
});
const wochenL4 = vergleich.map(function (ergebnis) { return ergebnis.sim.meilen.L4 && ergebnis.sim.meilen.L4.woche; });
const enden = vergleich.map(function (ergebnis) { return ergebnis.sim.reihe[ergebnis.sim.reihe.length - 1].mitglieder; });
console.log("Saatvergleich L4", wochenL4, "Mitglieder", enden, vergleich.map(function (ergebnis) { return ergebnis.sim.ausgang.ergebnis; }));
assert(
  wochenL4[0] !== wochenL4[1] || Math.abs(enden[0] - enden[1]) > 500,
  "Zwei Saaten mit denselben Parametern laufen fast gleich: " + wochenL4.join(" / ") + " Wochen, " + enden.join(" / ") + " Mitglieder"
);

if (!process.exitCode) console.log("Prüflauf in Ordnung.");
