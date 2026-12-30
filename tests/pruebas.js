/*
 * Pruebas: node tests/pruebas.js
 * 1. Wald y Allen (2007): tabla de rangos (USGS OFR 2007-1357, tabla 2) y
 *    la implementación de OpenQuake (openquake/sep/utils.py).
 * 2. Zhu et al. (2017) y Allstadt et al. (2022): los 10 sitios de prueba de
 *    OpenQuake (openquake/sep/tests/test_liquefaction.py y data/test_site_params.csv),
 *    con sus valores esperados de probabilidad y extensión areal.
 * 3. Propiedades: cortes, monotonía, conversión PGA→PGV, lectura de capas.
 */
"use strict";
var M = require("../js/modelos.js");
var C = require("../js/capas.js");
var fs = require("fs"), path = require("path"), zlib = require("zlib");

var n = 0, fallos = 0;
function ok(cond, msg) { n++; if (!cond) { fallos++; console.log("FALLA: " + msg); } }
function cerca(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + " (obtenido " + a + ", esperado " + b + ")"); }

// ---------------------------------------------------------------- 1. Wald y Allen
var tabla = [ // [pendiente dentro del rango, Vs30 punto medio, clase] régimen activo
  [5e-5, 90, "E"], [1e-3, 210, "D"], [4e-3, 270, "D"], [0.01, 330, "D"],
  [0.03, 425, "C"], [0.07, 555, "C"], [0.12, 690, "C"], [0.3, 760, "B"]
];
tabla.forEach(function (t) {
  var r = M.vs30Pendiente(t[0], "activo");
  ok(r.vs30 === t[1] && r.clase === t[2], "WA07 activo g=" + t[0] + " → " + r.vs30 + " " + r.clase);
});
// Bordes: los límites son inclusivos por abajo, como en OpenQuake (lo <= g < hi).
[[1.0e-4, 210], [2.2e-3, 270], [6.3e-3, 330], [0.018, 425], [0.05, 555], [0.10, 690], [0.138, 760]].forEach(function (t) {
  ok(M.vs30Pendiente(t[0], "activo").vs30 === t[1], "WA07 borde " + t[0]);
});
[[1e-5, 90], [2e-5, 210], [3e-3, 270], [5e-3, 330], [0.01, 425], [0.015, 555], [0.02, 690], [0.025, 760]].forEach(function (t) {
  ok(M.vs30Pendiente(t[0], "estable").vs30 === t[1], "WA07 estable " + t[0]);
});
// Interpolado: en los bordes da el Vs30 del borde, y es monótono.
cerca(M.vs30Pendiente(0.018, "activo", "interpolado").vs30, 360, 1e-9, "interpolado en 0.018");
cerca(M.vs30Pendiente(0.05 * (1 - 1e-12), "activo", "interpolado").vs30, 490, 1e-6, "interpolado justo bajo 0.05");
var prev = 0, mono = true;
for (var lg = -5; lg <= 0; lg += 0.01) { var v = M.vs30Pendiente(Math.pow(10, lg), "activo", "interpolado").vs30; if (v < prev - 1e-9) mono = false; prev = v; }
ok(mono, "interpolado monótono");
cerca(M.gradosDeGradiente(M.gradienteDeGrados(5)), 5, 1e-12, "grados ↔ gradiente");

// ---------------------------------------------------------------- 2. OpenQuake
var sitios = [ // vs30, dr, dc, dw, precip, gwd (test_site_params.csv)
  [270, 0.361944848, 73, 0.361944848, 170, 0.3], [425, 0.389552893, 70, 0.389552893, 129, 1.25],
  [270, 0.042624722, 74, 0.042624722, 166, 0.3], [330, 0.066346306, 70, 0.066346306, 149, 1.75],
  [270, 0.189752404, 75, 0.189752404, 144, 0.3], [210, 0.385008676, 78, 0.385008676, 129, 0.3],
  [270, 0.516388542, 69, 0.516388542, 141, 1.75], [425, 0.080060347, 66, 0.080060347, 133, 4],
  [270, 0.353599867, 72, 0.353599867, 174, 1.75], [330, 1.085147536, 71, 1.085147536, 185, 1.75]
];
var pga = [0.29624916, 0.80906772, 0.35025253, 0.78940926, 0.56134898, 0.25358895, 0.10497708, 0.05846073, 0.67329238, 0.69782966];
var pgv = [10, 20, 30, 40, 45, 50, 55, 60, 65, 70];
var esp = {
  costeroP: [0.147724296, 0.059958674, 0.206449471, 0.142744967, 0.218298201, 0.342584912, 0.217105303, 0.088124828, 0.234620795, 0.13528652],
  costeroL: [0.266467348, 0.039739528, 0.880926509, 0.239906371, 1.107989336, 8.333205144, 1.082937311, 0.073922458, 1.50712136, 0.204819111],
  generalP: [0.238647776, 0.134912013, 0.325250532, 0.253336248, 0.34605218, 0.458236498, 0.334831618, 0.1798869, 0.359086043, 0.252791617],
  generalL: [1.482171022, 0.277301525, 4.948255956, 1.846543588, 6.368079142, 18.36402489, 5.569162964, 0.586570244, 7.395635138, 1.831734979],
  usgsP: [0.235711715, 0.133029207, 0.321699203, 0.25027888, 0.342388975, 0.454210576, 0.33122703, 0, 0.355359841, 0.249738624],
  usgsL: [1.417553345, 0.268584431, 4.732082598, 1.764759601, 6.098616151, 17.83890389, 5.329037755, 0.026094205, 7.090862255, 1.750645015]
};
var maxDif = 0;
// GEM 3.24.0 aplica topes efectivos de 1700 mm y 150 cm/s; en estos sitios no actúan.
sitios.forEach(function (s, i) {
  var c = M.zhuCostero({ pgv: pgv[i], vs30: s[0], dr: s[1], dc: s[2], precip: s[4] });
  var g = M.zhuGeneral({ pgv: pgv[i], vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] });
  var u = M.usgs({ pgv: pgv[i], pga: pga[i], mw: 7.5, vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] }, M.opcionesTopes("oq"));
  [[c.P, esp.costeroP[i], "costero P"], [c.LSE, esp.costeroL[i], "costero LSE"],
   [g.P, esp.generalP[i], "general P"], [g.LSE, esp.generalL[i], "general LSE"],
   [u.P, esp.usgsP[i], "USGS P"], [u.LSE, esp.usgsL[i], "USGS LSE"]].forEach(function (t) {
    maxDif = Math.max(maxDif, Math.abs(t[0] - t[1]));
    cerca(t[0], t[1], 1e-6, "OpenQuake sitio " + i + " " + t[2]);
  });
});

// ---------------------------------------------------------------- 3. Propiedades
ok(M.zhuGeneral({ pgv: 2.9, vs30: 200, precip: 1000, dw: 0, wtd: 0 }).P === 0, "PGV < 3 cm/s → P = 0");
ok(M.zhuGeneral({ pgv: 50, vs30: 621, precip: 1000, dw: 0, wtd: 0 }).P === 0, "Vs30 > 620 → P = 0");
ok(M.zhuGeneral({ pgv: 50, vs30: 620, precip: 1000, dw: 0, wtd: 0 }).P > 0, "Vs30 = 620 se calcula");
ok(M.usgs({ pgv: 50, pga: 0.09, mw: 7, vs30: 250, precip: 1000, dw: 0, wtd: 0 }).P === 0, "USGS PGA < 0.1 g → 0");
ok(M.usgs({ pgv: 50, pga: 0.3, mw: 7, vs30: 250, precip: 1000, dw: 0, wtd: 0, pendiente: 6 }).P === null, "USGS pendiente > 5° → excluida");
ok(M.usgs({ pgv: 50, pga: 0.3, mw: 7, vs30: 250, precip: 1000, dw: 0, wtd: 0, pendiente: 4 }).P > 0, "USGS pendiente 4° se calcula");
cerca(M.factorMagnitud(6), 0.5, 1e-12, "factor de magnitud en M6");
cerca(M.usgs({ pgv: 400, pga: 1, mw: 9, vs30: 250, precip: 4000, dw: 0, wtd: 0 }, M.opcionesTopes("oq")).X,
  M.zhuGeneral({ pgv: 150, vs30: 250, precip: 1700, dw: 0, wtd: 0 }, M.factorMagnitud(9)).X, 1e-12, "topes de OpenQuake");
cerca(M.usgs({ pgv: 400, pga: 1, mw: 9, vs30: 250, precip: 4000, dw: 0, wtd: 0 }, M.opcionesTopes("rb20")).X,
  M.zhuGeneral({ pgv: 400, vs30: 250, precip: 1700, dw: 0, wtd: 0 }, M.factorMagnitud(9)).X, 1e-12, "tope de lluvia de Rashidian y Baise");
cerca(M.usgs({ pgv: 400, pga: 1, mw: 9, vs30: 250, precip: 4000, dw: 0, wtd: 0 }, M.opcionesTopes("no")).X,
  M.zhuGeneral({ pgv: 400, vs30: 250, precip: 4000, dw: 0, wtd: 0 }, M.factorMagnitud(9)).X, 1e-12, "sin topes");
ok(M.usgs({ pgv: 50, pga: 0.3, mw: 7, vs30: 250, precip: 1000, dw: 0, wtd: 0 }).precipUsada === 1000, "lluvia bajo el tope sin cambio");
cerca(M.lse(0, "general"), 49.15 / Math.pow(43.40, 2), 1e-12, "LSE(0) general");
var p1 = M.zhuGeneral({ pgv: 20, vs30: 250, precip: 1000, dw: 1, wtd: 2 }).P;
ok(M.zhuGeneral({ pgv: 40, vs30: 250, precip: 1000, dw: 1, wtd: 2 }).P > p1, "más PGV → más P");
ok(M.zhuGeneral({ pgv: 20, vs30: 350, precip: 1000, dw: 1, wtd: 2 }).P < p1, "más Vs30 → menos P");
ok(M.zhuGeneral({ pgv: 20, vs30: 250, precip: 1000, dw: 5, wtd: 2 }).P < p1, "más lejos del agua → menos P");
// Worden: la conversión PGA→PGV pasa por la misma intensidad.
[0.02, 0.1, 0.3, 0.8].forEach(function (a) {
  var v = M.pgvDePga(a), lx = Math.log10(v);
  var C = M.W12.pgv, mm = lx < C.bajo.t1 ? C.bajo.c1 + C.bajo.c2 * lx : lx < C.t1 ? C.c1 + C.c2 * lx : C.c3 + C.c4 * lx;
  cerca(mm, M.mmiDePga(a), 1e-9, "PGA " + a + " g → PGV " + v.toFixed(1) + " misma IMM");
});
cerca(M.mmiDePga(0.1), 1.60 * -1 + 3.70 * Math.log10(0.1 * 980.665), 1e-9, "IMM de 0.1 g (rama alta)");

// Capas: si existe data/capas.bin.gz, se comprueban la cabecera y lugares conocidos.
var f = path.join(__dirname, "..", "data", "capas.bin.gz");
if (fs.existsSync(f)) {
  var meta = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "capas.json"), "utf8"));
  var buf = zlib.gunzipSync(fs.readFileSync(f));
  var K = C.crear(meta, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  var q = K.punto(-79.90, -2.19);
  ok(q && q.region === 1 && q.grad < 0.02, "Guayaquil: llano, en Ecuador");
  q = K.punto(-78.82, -1.47);
  ok(q && q.grad > 0.138, "Chimborazo: pendiente de roca (B)");
  q = K.punto(-80.455, -1.055);
  ok(q && q.drio < 2 && q.dcosta > 10 && q.dcosta < 30, "Portoviejo: río cerca, costa a 10–30 km");
  q = K.punto(-77.81, -0.99);
  ok(q && q.dcosta > 200, "Tena: lejos de la costa");
  ok(K.punto(-90, -1) === null, "fuera de la malla → null");
  var ocean = K.punto(-81.0, -1.5);
  ok(ocean && ocean.region === 0, "océano frente a Manabí");
  var cerc = K.puntoTierra(-80.7243, -0.9416);
  ok(cerc && cerc.region !== 0, "puerto de Manta: celda de tierra más cercana");
}

// ---------------------------------------------------------------- inventario de campo de Pedernales (Chunga et al., 2019)
(function () {
  var I = require("../js/inventario.js");
  ok(I.LATERALES.length === 55 && I.OTROS.length === 133, "inventario: 55 laterales y 133 de otro tipo");
  var mejia = I.LATERALES.filter(function (p) { return Math.abs(p[0] + 80.4697) < 5e-4 && Math.abs(p[1] + 0.9899) < 5e-4; });
  ok(mejia.length === 1, "el puente Mejía cae donde lo pone el informe EEFIT (paso de UTM a grados)");
  cerca(I.auc([1, 2, 3], [[0, 1], [2, 1], [5, 2]]), 0.375, 1e-12, "AUC con empates y pesos, hecho a mano");
  cerca(I.auc([4, 4], [[4, 1], [4, 3]]), 0.5, 1e-12, "AUC sin diferencia: 0.5");
  cerca(I.auc([9], [[1, 1], [2, 1]]), 1, 1e-12, "AUC perfecto");
  // Malla chica: 5 × 5, mar en la primera columna.
  var region = new Uint8Array(25).fill(1); for (var f = 0; f < 5; f++) region[f * 5] = 0;
  var K2 = { meta: { nc: 5, nr: 5 }, region: region };
  ok(I.vecinas(K2, 12).length === 9 && I.vecinas(K2, 11).length === 6 && I.vecinas(K2, 4).length === 4, "vecinas: nueve, sin el mar y en la esquina");
  if (typeof K !== "undefined" && K) {
    // Un mapa que solo mira los sitios acierta siempre; uno parejo, la mitad de las veces.
    var marcadas = {}; I.LATERALES.forEach(function (p) { marcadas[K.puntoTierra(p[0], p[1]).i] = 1; });
    var perfecto = I.comparar(K, function (c) { return { pga: 0.3, lse: marcadas[c.i] ? 9 : 0 }; }), plano = I.comparar(K, function () { return { pga: 0.3, lse: 2 }; });
    ok(perfecto.sitios === 55 && perfecto.otros === 133 && perfecto.fondo > 0.999, "comparar: mapa perfecto cerca de 1");
    cerca(plano.fondo, 0.5, 1e-9, "comparar: mapa parejo 0.5"); cerca(plano.contraOtrosCerca, 0.5, 1e-9, "comparar: parejo contra otros 0.5");
    var lejos = I.comparar(K, function (c) { return c.lat > -0.5 ? { pga: 0.3, lse: null } : null; });
    ok(lejos.sitios < 55 && lejos.sitios > 0 && Math.abs(lejos.fondo - 0.5) < 1e-9, "comparar: fuera del ShakeMap no cuenta y una celda excluida vale 0");
  }
})();

console.log(n + " pruebas, " + fallos + " fallos. Máxima diferencia con OpenQuake: " + maxDif.toExponential(2));
process.exit(fallos ? 1 : 0);
