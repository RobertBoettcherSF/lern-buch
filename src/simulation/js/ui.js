/*
 * Oberfläche. Sie liest die Einstellungen, startet die Simulation und zeichnet den Stand.
 * Der Lauf selbst gibt die Kontrolle nach jeder Woche an den Browser zurück, damit die Seite nicht einfriert.
 */
(function () {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };
  const FELDER = [
    "saat", "horizontWochen", "keimGroesse", "zielMenschen", "maxWaehlerL1", "gremium",
    "anteilSelbstlos", "anteilWidersacher", "anteilLesekundig", "mitmachAnteil",
    "waehrungName", "waehrungKuerzel", "einladungstempo", "anfangsvorratTage",
    "startguthaben", "grundzuteilung", "abschreibungMonat", "erlaubtesMinus",
    "wochenlohn", "preis", "entschaedigungJeRation", "anteilEmpfaenglich",
    "bildungWochen", "dorfSiebenUnter", "ersatzleute", "minMenschenFuerAufstieg",
    "minKinderFuerHoeher", "idealKinderFuerHoeher"
  ];
  const HACKEN = ["bildungAnbieten", "beschlagnahme"];

  let daten = null;
  let sim = null;
  let timer = null;
  let folge = true;
  let filter = "alle";

  function fehler(text) {
    const box = $("fehler");
    if (!text) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.hidden = false;
    box.textContent = text;
  }

  function liesFormular() {
    const roh = {};
    FELDER.forEach(function (name) {
      const feld = $(name);
      if (!feld) return;
      roh[name] = feld.type === "number" ? Number(feld.value) : feld.value;
    });
    HACKEN.forEach(function (name) {
      roh[name] = $(name).checked;
    });
    return LERN.normalisiere(roh);
  }

  function schreibeFormular(parameter) {
    FELDER.forEach(function (name) {
      if ($(name) && parameter[name] != null) $(name).value = parameter[name];
    });
    HACKEN.forEach(function (name) {
      $(name).checked = !!parameter[name];
    });
  }

  function zahl(wert) {
    return Math.round(Number(wert) || 0).toLocaleString("de-DE");
  }

  function punktAnzeigen() {
    if (!sim || !sim.reihe.length) return sim ? sim.reihe[0] : null;
    const index = Number($("zeit").value) || 0;
    return sim.reihe[Math.max(0, Math.min(sim.reihe.length - 1, index))];
  }

  function kacheln(punkt) {
    const p = punkt || { mitglieder: 0, waehler: 0, ebenen: {}, umlauf: 0, hunger: 0, vorratTage: 0, konflikte: 0 };
    const ebenen = p.ebenen || {};
    const kuerzel = sim ? sim.parameter.waehrungKuerzel : "LW";
    const zellen = [
      [zahl(p.mitglieder), "Mitglieder"],
      [zahl(p.waehler), "Wahlberechtigte"],
      [zahl(ebenen.keim || 0), "Keime"],
      [zahl(ebenen.l1 || 0), "L1"],
      [zahl(ebenen.l2 || 0), "L2"],
      [zahl(ebenen.l3 || 0), "L3"],
      [zahl(ebenen.l4 || 0), "L4"],
      [zahl(p.umlauf) + " " + kuerzel, "im Umlauf"],
      [(Number(p.hunger) || 0).toFixed(1), "Hunger"],
      [(Number(p.vorratTage) || 0).toFixed(1), "Vorratstage"],
      [zahl(p.konflikte), "Konflikte der Woche"]
    ];
    $("kacheln").innerHTML = zellen.map(function (zelle) {
      return "<div class=\"kachel\"><b>" + zelle[0] + "</b><span>" + zelle[1] + "</span></div>";
    }).join("");
  }

  function diagramme() {
    if (!sim) return;
    const reihe = sim.reihe;
    const marker = Number($("zeit").value) || 0;
    LERN.zeichne($("chartMitglieder"), reihe, { reihen: [{ pfad: "mitglieder", farbe: "#143e42" }], marker: marker });
    LERN.zeichne($("chartEbenen"), reihe, {
      reihen: [
        { pfad: "ebenen.keim", farbe: "#8d8474" },
        { pfad: "ebenen.l1", farbe: "#143e42" },
        { pfad: "ebenen.l2", farbe: "#2f6b45" },
        { pfad: "ebenen.l3", farbe: "#c47b2b" },
        { pfad: "ebenen.l4", farbe: "#8d3a2a" }
      ],
      marker: marker
    });
    LERN.zeichne($("chartGeld"), reihe, { reihen: [{ pfad: "umlauf", farbe: "#3d4c7a" }], marker: marker });
    LERN.zeichne($("chartKonflikt"), reihe, { reihen: [{ pfad: "konflikte", farbe: "#8d3a2a" }], marker: marker });
    LERN.zeichne($("chartHunger"), reihe, { reihen: [{ pfad: "hunger", farbe: "#a15c2a" }], marker: marker, ymax: 100 });
    LERN.zeichne($("chartVorrat"), reihe, { reihen: [{ pfad: "vorratTage", farbe: "#2f6b45" }], marker: marker });
  }

  function log() {
    const liste = $("log");
    if (!sim) {
      liste.innerHTML = "";
      return;
    }
    const passend = sim.ereignisse.filter(function (ereignis) {
      return filter === "alle" || ereignis.art === filter;
    });
    const sicht = passend.slice(-80).reverse();
    liste.innerHTML = sicht.map(function (ereignis) {
      return "<li><time>W " + ereignis.woche + "</time>" + ereignis.text + "</li>";
    }).join("");
  }

  function kopf() {
    if (!sim) return;
    $("saatAnzeige").textContent = "Saat " + sim.saat;
    const punkt = punktAnzeigen();
    const text = "Tag " + (punkt ? punkt.tag : 0) + " · Woche " + (punkt ? punkt.woche : 0);
    $("zeitAnzeige").textContent = text;
    $("achsenLabel").textContent = text;
    const aus = sim.ausgang;
    const badge = $("ausgangAnzeige");
    badge.className = "ausgang " + (aus.ergebnis || "");
    if (aus.ergebnis === "laeuft") badge.textContent = timer ? "läuft" : "bereit";
    else if (aus.ergebnis === "erfolg") badge.textContent = "L4 erreicht";
    else if (aus.ergebnis === "gescheitert") badge.textContent = "gescheitert";
    else badge.textContent = "Stillstand";
    if (aus.grund && aus.ergebnis !== "laeuft") badge.title = aus.grund;
  }

  function zeichneAlles() {
    const slider = $("zeit");
    if (sim) {
      slider.disabled = false;
      slider.max = String(Math.max(0, sim.reihe.length - 1));
      if (folge) slider.value = slider.max;
    }
    kopf();
    kacheln(punktAnzeigen());
    diagramme();
    log();
  }

  function knoepfe() {
    const laeuft = !!timer;
    const da = !!sim;
    $("schritt").disabled = !da || laeuft || (sim && sim.fertig);
    $("lauf").disabled = !da || (sim && sim.fertig);
    $("lauf").textContent = laeuft ? "Pause" : "Lauf";
    $("bericht").disabled = !da;
  }

  function pause() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    knoepfe();
    kopf();
  }

  function starte() {
    if (!daten) {
      fehler("Die Gebietsdaten sind noch nicht geladen.");
      return;
    }
    pause();
    fehler("");
    try {
      const parameter = liesFormular();
      sim = LERN.erstelleSimulation(daten, parameter);
      folge = true;
      $("saatAnzeige").textContent = "Saat " + sim.saat;
      zeichneAlles();
      knoepfe();
    } catch (err) {
      fehler(err && err.message ? err.message : "Start fehlgeschlagen.");
    }
  }

  function eineWoche() {
    if (!sim || sim.fertig) return;
    sim.schritt();
    folge = true;
    zeichneAlles();
    knoepfe();
  }

  function weiter() {
    if (!sim || sim.fertig) {
      pause();
      return;
    }
    const beginn = performance.now();
    let schritte = 0;
    while (!sim.fertig && schritte < 2 && performance.now() - beginn < 32) {
      sim.schritt();
      schritte += 1;
    }
    folge = true;
    zeichneAlles();
    if (sim.fertig) {
      pause();
      return;
    }
    timer = setTimeout(weiter, 16);
    knoepfe();
  }

  function laufUmschalten() {
    if (!sim) return;
    if (timer) {
      pause();
      return;
    }
    if (sim.fertig) return;
    weiter();
  }

  function berichtLaden() {
    if (!sim) return;
    const bericht = LERN.bericht(sim);
    const blob = new Blob([JSON.stringify(bericht.objekt, null, 2)], { type: "application/json;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = bericht.dateiname;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
  }

  function datenSetzen(json, name) {
    const pruefung = LERN.pruefeDaten(json);
    if (pruefung.length) {
      fehler(pruefung.join(" "));
      return;
    }
    daten = json;
    fehler("");
    $("datenStatus").textContent = "Geladen: " + (json.titel || name) + ". Orte: " +
      json.gebiete.reduce(function (summe, gebiet) { return summe + (gebiet.orte || []).length; }, 0) + ".";
    $("start").disabled = false;
  }

  function ladeStandard() {
    fetch("data/landshut-synthetisch.json")
      .then(function (antwort) {
        if (!antwort.ok) throw new Error("Datei nicht erreichbar (" + antwort.status + ").");
        return antwort.json();
      })
      .then(function (json) { datenSetzen(json, "Landshut"); })
      .catch(function (err) {
        fehler("Die Standarddaten ließen sich nicht laden. " + err.message + " Öffne die Seite über einen http-Server oder raw.githack, nicht als lokale Datei.");
      });
  }

  $("start").addEventListener("click", starte);
  $("schritt").addEventListener("click", eineWoche);
  $("lauf").addEventListener("click", laufUmschalten);
  $("bericht").addEventListener("click", berichtLaden);
  $("neueSaat").addEventListener("click", function () {
    $("saat").value = String(10000 + (Date.now() % 90000000));
  });
  $("zeit").addEventListener("input", function () {
    if (!sim) return;
    folge = Number($("zeit").value) >= sim.reihe.length - 1;
    kopf();
    kacheln(punktAnzeigen());
    diagramme();
  });
  $("filter").addEventListener("click", function (event) {
    const knopf = event.target.closest("button");
    if (!knopf) return;
    filter = knopf.getAttribute("data-art");
    Array.prototype.forEach.call($("filter").children, function (el) {
      el.classList.toggle("an", el === knopf);
    });
    log();
  });
  $("datei").addEventListener("change", function () {
    const datei = $("datei").files && $("datei").files[0];
    if (!datei) return;
    const leser = new FileReader();
    leser.onload = function () {
      try {
        datenSetzen(JSON.parse(String(leser.result)), datei.name);
      } catch (err) {
        fehler("Die Datei ist kein gültiges JSON.");
      }
    };
    leser.readAsText(datei, "utf-8");
  });
  window.addEventListener("keydown", function (event) {
    if (event.key === "F9") {
      event.preventDefault();
      berichtLaden();
    }
  });
  window.addEventListener("resize", function () {
    if (sim) diagramme();
  });

  const suche = new URLSearchParams(window.location.search);
  if (suche.get("saat")) $("saat").value = suche.get("saat");
  schreibeFormular(LERN.normalisiere({ saat: Number($("saat").value) || LERN.STANDARD.saat }));
  kacheln(null);
  $("start").disabled = true;
  ladeStandard();
})();
