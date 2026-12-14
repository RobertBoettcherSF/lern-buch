/*
 * Oberfläche. Sie liest die Einstellungen, startet die Simulation und zeichnet den Stand.
 * Der Lauf selbst gibt die Kontrolle nach jeder Woche an den Browser zurück, damit die Seite nicht einfriert.
 */
(function () {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };
  const FELDER = [
    "saat", "horizontWochen", "zielEbene", "keimGroesse", "zielMenschen", "maxWaehlerL1", "gremium",
    "anteilSelbstlos", "anteilWidersacher", "anteilLesekundig", "mitmachAnteil",
    "waehrungName", "waehrungKuerzel", "anteilWerber", "starrheitMitte", "anfangsvorratTage",
    "ausfallRate", "krankheitsRate",
    "startguthaben", "grundzuteilung", "abschreibungMonat", "erlaubtesMinus", "aussenMindestEbene",
    "wochenlohn", "preis", "entschaedigungJeRation", "anteilEmpfaenglich", "starrheitStreuung",
    "bildungWochen", "dorfSiebenUnter", "ersatzleute", "minMenschenFuerAufstieg",
    "minKinderFuerHoeher", "idealKinderFuerHoeher"
  ];
  const HACKEN = ["bildungAnbieten", "beschlagnahme", "ratPasstAn"];

  let daten = null;
  let sim = null;
  let timer = null;
  let folge = true;
  let filter = "alle";
  let autoAktiv = false;
  let autoLaeufe = [];
  let autoGespeichert = true;
  let autoSpeichert = false;
  let autoWorker = null;
  let autoEnde = null;
  let autoEndeOffen = false;
  let autoFortschritt = null;
  let autoBlob = null;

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
    const kuerzel = sim ? sim.parameter.waehrungKuerzel : "E";
    const zellen = [
      [zahl(p.mitglieder), "Mitglieder"],
      [zahl(p.waehler), "Wahlberechtigte"],
      [zahl(ebenen.keim || 0), "Keime"],
      [zahl(ebenen.l1 || 0), "L1"],
      [zahl(ebenen.l2 || 0), "L2"],
      [zahl(ebenen.l3 || 0), "L3"],
      [zahl(ebenen.l4 || 0), "L4"],
      [zahl(ebenen.l5 || 0), "L5"],
      [zahl(ebenen.l6 || 0), "L6"],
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
        { pfad: "ebenen.l4", farbe: "#8d3a2a" },
        { pfad: "ebenen.l5", farbe: "#6b3f86" },
        { pfad: "ebenen.l6", farbe: "#243056" }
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
    else if (aus.ergebnis === "erfolg") badge.textContent = "L" + ((sim.parameter && sim.parameter.zielEbene) || 4) + " erreicht";
    else if (aus.ergebnis === "gescheitert") badge.textContent = "gescheitert";
    else if (aus.ergebnis === "langsam") badge.textContent = "langsam";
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

  function autoZaehlen() {
    const zahlen = { erfolg: 0, langsam: 0, stillstand: 0, gescheitert: 0 };
    autoLaeufe.forEach(function (lauf) {
      if (lauf.abgebrochen) return;
      const ergebnis = lauf.ausgang && lauf.ausgang.ergebnis;
      if (zahlen[ergebnis] != null) zahlen[ergebnis] += 1;
    });
    return zahlen;
  }

  function autoStatusZeile() {
    const el = $("autoStatus");
    if (!el) return;
    if (!autoAktiv && !autoLaeufe.length) {
      el.textContent = "";
      return;
    }
    const zahlen = autoZaehlen();
    let text = autoLaeufe.length + " Läufe gesammelt, " + zahlen.erfolg + " Erfolge, " +
      zahlen.langsam + " langsam, " + zahlen.stillstand + " Stillstand, " + zahlen.gescheitert + " gescheitert.";
    if (autoAktiv && autoFortschritt) {
      text += " Gerade Saat " + autoFortschritt.saat + ", Woche " + autoFortschritt.woche + ".";
    } else if (autoAktiv) {
      text += " Der nächste Lauf startet.";
    }
    if (!autoAktiv && !autoGespeichert && autoLaeufe.length) {
      text += " Noch nicht gespeichert. Nochmal Auto klicken versucht es erneut.";
    }
    el.textContent = text;
  }

  function autoBeschriftung() {
    const knopf = $("auto");
    if (autoAktiv) knopf.textContent = "Auto ■ (" + autoLaeufe.length + " Läufe)";
    else if (!autoGespeichert && autoLaeufe.length) knopf.textContent = "Auto speichern";
    else knopf.textContent = "Auto";
    knopf.classList.toggle("laeuft", autoAktiv);
  }

  function knoepfe() {
    const laeuft = !!timer;
    const da = !!sim;
    $("start").disabled = !daten || autoAktiv;
    $("schritt").disabled = autoAktiv || !da || laeuft || (sim && sim.fertig);
    $("lauf").disabled = autoAktiv || !da || (sim && sim.fertig);
    $("lauf").textContent = laeuft ? "Pause" : "Lauf";
    $("bericht").disabled = !da;
    autoBeschriftung();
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
    if (autoAktiv) return;
    if (!daten) {
      fehler("Die Gebietsdaten sind noch nicht geladen.");
      return;
    }
    pause();
    fehler("");
    try {
      const parameter = liesFormular();
      sim = LERN.erstelleSimulation(daten, parameter);
      schreibeFormular(sim.parameter);
      const hinweise = [];
      if (sim.anpassungen && sim.anpassungen.length) {
        hinweise.push("Begrenzt: " + sim.anpassungen.map(function (eintrag) {
          return eintrag.feld + " " + eintrag.eingegeben + " → " + eintrag.verwendet;
        }).join("; "));
      }
      if (sim.deckel && !sim.deckel.reicht) {
        hinweise.push("L" + sim.deckel.zielEbene + " liegt über dem Bevölkerungsdeckel (" +
          sim.deckel.pool + " bereit, etwa " + sim.deckel.bedarf + " nötig). Diese Ebene wird nicht erreicht.");
      }
      if (hinweise.length) fehler(hinweise.join(" "));
      folge = true;
      $("saatAnzeige").textContent = "Saat " + sim.saat;
      zeichneAlles();
      knoepfe();
    } catch (err) {
      fehler(err && err.message ? err.message : "Start fehlgeschlagen.");
    }
  }

  function eineWoche() {
    if (autoAktiv || !sim || sim.fertig) return;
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
    if (autoAktiv || !sim) return;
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

  function aktualisiereZielHinweis() {
    const el = $("zielHinweis");
    if (!el) return;
    if (!daten || typeof LERN.bevoelkerungsdeckel !== "function") {
      el.textContent = "";
      el.classList.remove("warn");
      return;
    }
    const p = liesFormular();
    const deckel = LERN.bevoelkerungsdeckel(daten, p);
    const ziel = p.zielEbene || 4;
    const bedarf = LERN.bedarfEbene(ziel, p);
    const reicht = deckel.pool + (p.keimGroesse || 0) >= bedarf;
    el.classList.toggle("warn", !reicht);
    const basis = "Bereit im Gebiet: " + deckel.pool + " von " + deckel.einwohner +
      " Menschen. L" + ziel + " braucht ungefähr " + bedarf + ".";
    el.textContent = reicht
      ? basis + " Das liegt unter dem Deckel."
      : basis + " Das liegt über dem Deckel. L" + ziel + " wird mit diesem Gebiet nicht erreicht.";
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
    knoepfe();
    aktualisiereZielHinweis();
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

  function neueZufallsSaat() {
    const puffer = new Uint32Array(1);
    crypto.getRandomValues(puffer);
    const zahl = puffer[0] % 90000000;
    return zahl < 1 ? 1 : zahl;
  }

  function dateiLaden(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
  }

  function autoDateiname() {
    return "lern-auto-" + autoLaeufe.length + ".lernsim";
  }

  function autoPicker() {
    if (typeof window.showSaveFilePicker !== "function") return null;
    try {
      return window.showSaveFilePicker({
        suggestedName: autoDateiname(),
        types: [{
          description: "LERN-Simulationspaket",
          accept: { "application/gzip": [".lernsim"] }
        }]
      });
    } catch (err) {
      return null;
    }
  }

  function autoWorkerSicher() {
    if (autoWorker) return autoWorker;
    autoWorker = new Worker("js/auto-worker.js?v=2.1.0");
    autoWorker.onmessage = function (event) {
      const msg = event.data || {};
      if (msg.art === "fortschritt") {
        autoFortschritt = { saat: msg.saat, woche: msg.woche };
        $("saatAnzeige").textContent = "Saat " + msg.saat;
        $("zeitAnzeige").textContent = "Woche " + msg.woche;
        autoStatusZeile();
        return;
      }
      if (msg.art === "lauf" && msg.lauf) {
        autoLaeufe.push(msg.lauf);
        autoFortschritt = null;
        autoBlob = null;
        autoGespeichert = false;
        autoBeschriftung();
        autoStatusZeile();
        return;
      }
      if (msg.art === "fehler") {
        fehler(msg.text || "Auto ist abgebrochen. Gesammelte Läufe bleiben im Speicher.");
      }
      if (msg.art === "ende" || msg.art === "fehler") {
        autoAktiv = false;
        autoEndeOffen = false;
        autoFortschritt = null;
        if (autoEnde) {
          const fertig = autoEnde;
          autoEnde = null;
          fertig();
        }
        knoepfe();
        autoStatusZeile();
      }
    };
    autoWorker.onerror = function () {
      autoAktiv = false;
      autoEndeOffen = false;
      fehler("Der Auto-Lauf ist abgebrochen. Gesammelte Läufe bleiben im Speicher.");
      if (autoEnde) {
        const fertig = autoEnde;
        autoEnde = null;
        fertig();
      }
      knoepfe();
      autoStatusZeile();
    };
    return autoWorker;
  }

  function warteAufAutoEnde() {
    if (!autoEndeOffen) return Promise.resolve();
    return new Promise(function (resolve) {
      const timer = setTimeout(function () {
        autoEndeOffen = false;
        autoEnde = null;
        resolve();
      }, 8000);
      autoEnde = function () {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  async function autoBlobHolen() {
    if (autoBlob) return autoBlob;
    const objekt = LERN.paketObjekt(autoLaeufe.slice());
    try {
      autoBlob = await LERN.paketBlob(objekt);
    } catch (err) {
      autoBlob = new Blob([JSON.stringify(objekt)], { type: "application/json" });
    }
    return autoBlob;
  }

  async function autoSpeichern(picker, schonHeruntergeladen) {
    if (autoSpeichert) return;
    autoSpeichert = true;
    const name = autoDateiname();
    let handle = null;
    if (picker) {
      try {
        handle = await picker;
      } catch (err) {
        handle = null;
        if (!schonHeruntergeladen) {
          fehler("Der Speicherdialog ist nicht gelungen. Die Datei wird heruntergeladen. Die Läufe bleiben im Speicher.");
        }
      }
    }
    await warteAufAutoEnde();
    if (!autoLaeufe.length) {
      autoSpeichert = false;
      fehler("Noch kein Lauf zum Speichern.");
      knoepfe();
      autoStatusZeile();
      return;
    }
    let blob;
    try {
      blob = await autoBlobHolen();
    } catch (err) {
      autoGespeichert = false;
      autoSpeichert = false;
      fehler("Die Datei ließ sich nicht bauen. Die Läufe bleiben im Speicher. Klicke Auto noch einmal.");
      knoepfe();
      autoStatusZeile();
      return;
    }
    if (handle) {
      try {
        const schreiber = await handle.createWritable();
        await schreiber.write(blob);
        await schreiber.close();
        autoGespeichert = true;
        fehler("");
        autoStatusZeile();
        knoepfe();
        autoSpeichert = false;
        return;
      } catch (err) {
        fehler("Schreiben in die gewählte Datei ist fehlgeschlagen. Es folgt ein normaler Download.");
      }
    }
    if (schonHeruntergeladen) {
      autoGespeichert = true;
      autoSpeichert = false;
      knoepfe();
      autoStatusZeile();
      return;
    }
    try {
      dateiLaden(blob, name);
      autoGespeichert = true;
      fehler("");
    } catch (err) {
      autoGespeichert = false;
      fehler("Der Download ist nicht gelungen. Die Läufe bleiben im Speicher. Klicke Auto noch einmal.");
    }
    autoSpeichert = false;
    knoepfe();
    autoStatusZeile();
  }

  function autoUmschalten() {
    if (!daten) {
      fehler("Die Gebietsdaten sind noch nicht geladen.");
      return;
    }
    if (autoSpeichert) return;
    if (autoAktiv) {
      autoAktiv = false;
      autoEndeOffen = true;
      const picker = autoPicker();
      autoWorkerSicher().postMessage({ art: "stopp" });
      knoepfe();
      autoStatusZeile();
      void autoSpeichern(picker, false);
      return;
    }
    if (autoLaeufe.length && !autoGespeichert) {
      let schon = false;
      if (autoBlob) {
        try {
          dateiLaden(autoBlob, autoDateiname());
          schon = true;
        } catch (err) {
          schon = false;
        }
      }
      const picker = autoPicker();
      void autoSpeichern(picker, schon);
      return;
    }
    pause();
    autoAktiv = true;
    autoLaeufe = [];
    autoBlob = null;
    autoGespeichert = false;
    autoFortschritt = null;
    fehler("");
    autoWorkerSicher().postMessage({ art: "start", daten: daten, vorlage: liesFormular() });
    knoepfe();
    autoStatusZeile();
  }

  $("start").addEventListener("click", starte);
  $("schritt").addEventListener("click", eineWoche);
  $("lauf").addEventListener("click", laufUmschalten);
  $("bericht").addEventListener("click", berichtLaden);
  $("auto").addEventListener("click", autoUmschalten);
  $("neueSaat").addEventListener("click", function () {
    $("saat").value = String(10000 + (Date.now() % 90000000));
  });
  ["zielEbene", "mitmachAnteil", "zielMenschen"].forEach(function (id) {
    $(id).addEventListener("change", aktualisiereZielHinweis);
    $(id).addEventListener("input", aktualisiereZielHinweis);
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
  if ($("modellAnzeige") && LERN.MODELL) $("modellAnzeige").textContent = "Modell " + LERN.MODELL;
  ladeStandard();
})();
