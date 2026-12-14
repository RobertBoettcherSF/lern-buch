/*
 * Kleine Diagramme ohne Bibliothek. Eine Zeitreihe, mehrere Linien, eine Markierung für die Zeitachse.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  function zahl(canvas) {
    const breite = canvas.clientWidth || 320;
    const hoehe = canvas.clientHeight || 150;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(breite * dpr));
    canvas.height = Math.max(1, Math.floor(hoehe * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, breite: breite, hoehe: hoehe };
  }

  function lese(punkt, pfad) {
    const teile = pfad.split(".");
    let wert = punkt;
    for (let i = 0; i < teile.length; i++) {
      if (wert == null) return 0;
      wert = wert[teile[i]];
    }
    return Number(wert) || 0;
  }

  /**
   * optionen.reihen: [{ pfad, farbe, name }]
   * optionen.marker: Wochenindex, der auf der Zeitachse liegt
   * optionen.ymax: feste Obergrenze, sonst das Maximum der Reihen
   */
  function zeichne(canvas, reihe, optionen) {
    const flaeche = zahl(canvas);
    const ctx = flaeche.ctx;
    const w = flaeche.breite;
    const h = flaeche.hoehe;
    const links = 36;
    const rechts = 8;
    const oben = 8;
    const unten = 18;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    const daten = reihe || [];
    let max = optionen.ymax || 0;
    if (!optionen.ymax) {
      daten.forEach(function (punkt) {
        (optionen.reihen || []).forEach(function (linie) {
          max = Math.max(max, lese(punkt, linie.pfad));
        });
      });
    }
    if (max <= 0) max = 1;
    ctx.strokeStyle = "#e3dac8";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#6f675c";
    ctx.font = "11px Palatino, Georgia, serif";
    for (let g = 0; g <= 3; g++) {
      const y = oben + ((h - oben - unten) * g) / 3;
      ctx.beginPath();
      ctx.moveTo(links, y);
      ctx.lineTo(w - rechts, y);
      ctx.stroke();
      if (g === 0 || g === 3) {
        const wert = Math.round(max * (1 - g / 3));
        ctx.fillText(String(wert), 2, y + 4);
      }
    }
    if (!daten.length) return;
    const innen = w - links - rechts;
    const nutz = h - oben - unten;
    function xVon(index) {
      if (daten.length === 1) return links + innen / 2;
      return links + (innen * index) / (daten.length - 1);
    }
    function yVon(wert) {
      return oben + nutz * (1 - wert / max);
    }
    (optionen.reihen || []).forEach(function (linie) {
      ctx.beginPath();
      ctx.strokeStyle = linie.farbe;
      ctx.lineWidth = 1.8;
      daten.forEach(function (punkt, index) {
        const x = xVon(index);
        const y = yVon(lese(punkt, linie.pfad));
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
    if (optionen.marker != null && daten.length) {
      const index = Math.max(0, Math.min(daten.length - 1, optionen.marker));
      const x = xVon(index);
      ctx.strokeStyle = "#1c1915";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, oben);
      ctx.lineTo(x, h - unten);
      ctx.stroke();
    }
    ctx.fillStyle = "#6f675c";
    ctx.fillText("0", links, h - 4);
    const letzte = daten[daten.length - 1];
    if (letzte) ctx.fillText("W " + letzte.woche, w - 36, h - 4);
  }

  LERN.zeichne = zeichne;
})(globalThis.LERN);
