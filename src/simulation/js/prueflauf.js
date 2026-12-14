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
["zufall.js", "regeln.js", "daten.js", "engine.js", "bericht.js"].forEach(function (datei) {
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
assert(/RG-020-2/.test(a.sim.ereignisse[0].text), "Keim ohne Nummer RG-020-2: " + a.sim.ereignisse[0].text);
assert(/RG-021-3/.test(a.sim.ereignisse[0].text), "Zweite Nummer stimmt nicht");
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
  assert(s.zaehler.patts > 0, "Kein W4, Saat " + saat);
  assert(s.zaehler.aufstiege > 0, "Kein Ersatz beim Aufstieg, Saat " + saat);
  assert(s.ausgang.ergebnis === "erfolg", "Saat " + saat + " erreicht kein L4: " + s.ausgang.grund);
  assert(ende.mitglieder > 80000, "Zu wenige Mitglieder für ein L4, Saat " + saat);
  const text = s.ereignisse.map(function (e) { return e.text; }).join("\n");
  assert(!/Zwangsarbeit|Hinrichtung|Erschieß|Hungerlager/.test(text), "Verbotene Sanktion");
  assert(/rückt nach/.test(text), "Protokoll ohne Nachrücken der Ersatzperson");
  const bericht = LERN.bericht(s);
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

if (!process.exitCode) console.log("Prüflauf in Ordnung.");
