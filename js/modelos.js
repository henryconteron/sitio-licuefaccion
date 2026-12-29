/*
 * Modelos de sitio y licuefacción (funciones puras, sin interfaz).
 *  - Vs30 desde la pendiente: Wald y Allen (2007), tabla de rangos de pendiente
 *    subdividida (también en Allen y Wald, 2007, USGS OFR 2007-1357, tabla 2).
 *  - Licuefacción: Zhu, Baise y Thompson (2017), modelos 1 (costero) y 2 (general),
 *    tabla 3 y ecuación 2; y la versión del producto Ground Failure del USGS
 *    (Allstadt et al., 2022; Rashidian y Baise, 2020).
 *  - Conversión PGA → PGV pasando por la intensidad (Worden et al., 2012).
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.MOD = fabrica();
})(this, function () {
  "use strict";

  // ------------------------------------------------------------ Wald y Allen (2007)
  // Límites superiores de pendiente (m/m) de cada rango de Vs30.
  var WA07 = {
    activo: {
      cortes: [1.0e-4, 2.2e-3, 6.3e-3, 0.018, 0.050, 0.10, 0.138],
      vs: [180, 240, 300, 360, 490, 620, 760],
      clase: ["E", "D", "D", "D", "C", "C", "C", "B"]
    },
    estable: {
      cortes: [2.0e-5, 2.0e-3, 4.0e-3, 7.2e-3, 0.013, 0.018, 0.025],
      vs: [180, 240, 300, 360, 490, 620, 760],
      clase: ["E", "D", "D", "D", "C", "C", "C", "B"]
    }
  };

  // Devuelve { vs30, min, max, clase, i } para un gradiente (m/m).
  // modo "medio": punto medio del rango (como OpenQuake: E = 90, B = 760).
  // modo "interpolado": interpolación lineal de log(Vs30) contra log(pendiente)
  // dentro del rango; E = 180 y B = 760 en los extremos.
  function vs30Pendiente(g, region, modo) {
    if (!Number.isFinite(g) || g < 0) throw new Error("Pendiente ausente o inválida.");
    var T = WA07[region || "activo"];
    var i = 0;
    while (i < T.cortes.length && !(g < T.cortes[i])) i++;
    var lo = i === 0 ? 0 : T.vs[i - 1];
    var hi = i < T.vs.length ? T.vs[i] : Infinity;
    var v;
    if (modo === "interpolado") {
      if (i === 0) v = 180;
      else if (i === T.cortes.length) v = 760;
      else {
        var g0 = T.cortes[i - 1], g1 = T.cortes[i];
        var t = (Math.log(g) - Math.log(g0)) / (Math.log(g1) - Math.log(g0));
        v = Math.exp(Math.log(lo) + t * (Math.log(hi) - Math.log(lo)));
      }
    } else {
      v = i === T.cortes.length ? 760 : (lo + hi) / 2;
    }
    return { vs30: v, min: lo, max: hi, clase: T.clase[i], i: i };
  }

  function gradienteDeGrados(deg) { return Math.tan(deg * Math.PI / 180); }
  function gradosDeGradiente(g) { return Math.atan(g) * 180 / Math.PI; }

  // ------------------------------------------------------------ Zhu et al. (2017)
  var ZHU17 = {
    general: { b0: 8.801, pgv: 0.334, vs30: -1.918, precip: 5.408e-4, dw: -0.2054, wtd: -0.0333,
               lse: { a: 49.15, b: 42.40, c: 9.165 } },
    costero: { b0: 12.435, pgv: 0.301, vs30: -2.615, precip: 5.556e-4, dc: -0.0287, dr: 0.0666, dcdr: -0.0369,
               lse: { a: 42.08, b: 62.59, c: 11.43 } }
  };
  var PGV_MIN = 3, VS30_MAX = 620;

  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }

  // Extensión areal de licuefacción (%), ecuación 2 de Zhu et al. (2017).
  function lse(P, modelo) {
    var c = ZHU17[modelo].lse;
    return c.a / Math.pow(1 + c.b * Math.exp(-c.c * P), 2);
  }

  // Modelo 2 (general). s: { pgv cm/s, vs30 m/s, precip mm, dw km, wtd m }.
  function zhuGeneral(s, escalaPgv) {
    var C = ZHU17.general, k = escalaPgv === undefined ? 1 : escalaPgv;
    var X = C.b0 + C.pgv * Math.log(k * Math.max(s.pgv, 1e-5)) + C.vs30 * Math.log(s.vs30) +
      C.precip * s.precip + C.dw * s.dw + C.wtd * s.wtd;
    var P = sigmoide(X), corte = "";
    if (s.pgv < PGV_MIN) { P = 0; corte = "pgv"; }
    else if (s.vs30 > VS30_MAX) { P = 0; corte = "vs30"; }
    return { X: X, P: P, LSE: lse(P, "general"), corte: corte };
  }

  // Modelo 1 (costero). s: { pgv, vs30, precip, dc km, dr km }.
  function zhuCostero(s) {
    var C = ZHU17.costero, rdc = Math.sqrt(Math.max(s.dc, 0));
    var X = C.b0 + C.pgv * Math.log(Math.max(s.pgv, 1e-5)) + C.vs30 * Math.log(s.vs30) +
      C.precip * s.precip + C.dc * rdc + C.dr * s.dr + C.dcdr * rdc * s.dr;
    var P = sigmoide(X), corte = "";
    if (s.pgv < PGV_MIN) { P = 0; corte = "pgv"; }
    else if (s.vs30 > VS30_MAX) { P = 0; corte = "vs30"; }
    return { X: X, P: P, LSE: lse(P, "costero"), corte: corte };
  }

  // Versión del producto Ground Failure del USGS (Allstadt et al., 2022):
  // modelo general con PGV escalada por magnitud, P = 0 si PGA < 0.1 g
  // (Rashidian y Baise, 2020) y sin cálculo en pendientes > 5°.
  // Topes opcionales: lluvia ≤ 1700 mm (recomendado por Rashidian y Baise, 2020)
  // o PGV ≤ 150 cm/s con 1700 mm efectivos en GEM 3.24.0 o 2500 mm en la opción histórica.
  // s: { pgv, pga g, mw, vs30, precip, dw, wtd, pendiente grados (opcional) }.
  // opciones: { topeLluvia: mm o null, topePgv: cm/s o null, pendiente: bool }.
  var TOPES = {
    rb20: { topeLluvia: 1700, topePgv: null },
    oq: { topeLluvia: 1700, topePgv: 150 },
    local2500: { topeLluvia: 2500, topePgv: 150 },
    no: { topeLluvia: null, topePgv: null }
  };
  function opcionesTopes(clave, pendiente) {
    var t = TOPES[clave] || TOPES.rb20;
    return { topeLluvia: t.topeLluvia, topePgv: t.topePgv, pendiente: pendiente !== false };
  }
  function factorMagnitud(mw) { return 1 / (1 + Math.exp(-2 * (mw - 6))); }
  function usgs(s, opciones) {
    var o = opciones || {};
    var pgv = o.topePgv > 0 ? Math.min(s.pgv, o.topePgv) : s.pgv;
    var precip = o.topeLluvia > 0 ? Math.min(s.precip, o.topeLluvia) : s.precip;
    if (o.pendiente !== false && s.pendiente > 5) {
      return { X: null, P: null, LSE: null, corte: "pendiente", factor: factorMagnitud(s.mw), precipUsada: precip, pgvUsada: pgv };
    }
    var r = zhuGeneral({ pgv: pgv, vs30: s.vs30, precip: precip, dw: s.dw, wtd: s.wtd }, factorMagnitud(s.mw));
    if (!r.corte && s.pga < 0.1) { r.P = 0; r.corte = "pga"; }
    r.LSE = lse(r.P, "general");
    r.factor = factorMagnitud(s.mw);
    r.precipUsada = precip;
    r.pgvUsada = pgv;
    return r;
  }

  // Área equivalente en km² para una celda. LSE se expresa en porcentaje.
  function aporteArea(resultado, pga, km2) {
    if (pga < 0.1 || resultado.LSE === null) return 0;
    return resultado.LSE / 100 * km2;
  }

  // ------------------------------------------------------------ Worden et al. (2012)
  // Mismos coeficientes que el escenario sísmico (USGS ShakeLib, wgrw12).
  var G = 9.80665;
  var W12 = {
    pga: { c1: 1.78, c2: 1.55, c3: -1.60, c4: 3.70, t1: 1.57, bajo: { c1: 1.71, c2: 2.08, t1: 0.14 } },
    pgv: { c1: 3.78, c2: 1.47, c3: 2.89, c4: 3.16, t1: 0.53, bajo: { c1: 4.62, c2: 2.17, t1: -1.21 } }
  };
  function mmiLog(imt, lx) {
    var C = W12[imt];
    if (lx < C.bajo.t1) return C.bajo.c1 + C.bajo.c2 * lx;
    if (lx < C.t1) return C.c1 + C.c2 * lx;
    return C.c3 + C.c4 * lx;
  }
  // pga en g → IMM (sin recortar a 1–10 para poder invertir).
  function mmiDePga(pga) { return mmiLog("pga", Math.log10(pga * 100 * G)); }
  function pgvDeMmi(m) {
    var lo = -4, hi = 4;
    for (var k = 0; k < 100; k++) {
      var mid = (lo + hi) / 2;
      if (mmiLog("pgv", mid) < m) lo = mid; else hi = mid;
    }
    return Math.pow(10, (lo + hi) / 2);
  }
  function pgvDePga(pga) { return pga === 0 ? 0 : pgvDeMmi(mmiDePga(pga)); }

  return {
    aporteArea: aporteArea, WA07: WA07, vs30Pendiente: vs30Pendiente, gradienteDeGrados: gradienteDeGrados, gradosDeGradiente: gradosDeGradiente,
    ZHU17: ZHU17, PGV_MIN: PGV_MIN, VS30_MAX: VS30_MAX, sigmoide: sigmoide, lse: lse,
    zhuGeneral: zhuGeneral, zhuCostero: zhuCostero, usgs: usgs, factorMagnitud: factorMagnitud, TOPES: TOPES, opcionesTopes: opcionesTopes,
    W12: W12, mmiDePga: mmiDePga, pgvDeMmi: pgvDeMmi, pgvDePga: pgvDePga
  };
});
