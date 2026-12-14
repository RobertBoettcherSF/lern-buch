/*
 * Saatfester Zufall (Mulberry32).
 * Alle Würfe der Simulation laufen hier durch, auch der W4 bei einem Patt.
 * Dieselbe Saat ergibt denselben Lauf. Math.random wird nicht verwendet.
 */
globalThis.LERN = globalThis.LERN || {};
(function (LERN) {
  "use strict";

  function zufall(saat) {
    let a = (Number(saat) >>> 0) || 1;

    function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    return {
      next: next,
      /* Ganze Zahl von a bis b, jeweils einschließlich. */
      int: function (von, bis) {
        const lo = Math.ceil(Math.min(von, bis));
        const hi = Math.floor(Math.max(von, bis));
        return lo + Math.floor(next() * (hi - lo + 1));
      },
      /* W4: 1, 2, 3 oder 4. Patt im Keim und in einem Gremium. */
      w4: function () {
        return 1 + Math.floor(next() * 4);
      },
    };
  }

  /*
   * Patt auflösen.
   * Ungerade Gremien sollen Patts vermeiden. Wenn es doch 1:1 steht
   * (zwei Menschen, oder ein erkranktes Ratsmitglied), entscheidet ein W4:
   * 1 oder 2 behält die vorsichtigere Variante, 3 oder 4 nimmt den Antrag an.
   * beiPatt(wurf, annahme) wird nur im Patt aufgerufen.
   */
  function entscheidePatt(ja, nein, rng, beiPatt) {
    if (ja > nein) return true;
    if (nein > ja) return false;
    const wurf = rng.w4();
    const annahme = wurf >= 3;
    if (typeof beiPatt === "function") beiPatt(wurf, annahme);
    return annahme;
  }

  LERN.zufall = zufall;
  LERN.entscheidePatt = entscheidePatt;
})(globalThis.LERN);
