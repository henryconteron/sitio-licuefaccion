"use strict";
// ShakeMap 3.5 rotula las unidades "pctg", "cms" y "ms". Así siguen publicados muchos sismos
// anteriores a 2017 (p. ej. usp000f66x, 2007). Cabecera y formato copiados de esos archivos.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const SH = require("../js/shakemap");
const campos = [["LON","dd"],["LAT","dd"],["PGA","pctg"],["PGV","cms"],["MMI","intensity"],["PSA03","pctg"],
  ["STDPGA","ln(pctg)"],["URAT",""],["SVEL","ms"]];
const armar = (cambios = {}) => '<shakemap_grid event_id="usp000f66x" shakemap_version="1" code_version="3.5.1586">' +
  '<event event_id="20070306130512" magnitude="5.2" depth="43.0" lat="2.082000" lon="-76.495000" event_timestamp="2007-03-06T13:05:12UTC"/>' +
  '<grid_specification lon_min="-77.995000" lat_min="3.480500" lon_max="-77.895000" lat_max="3.580500" nominal_lon_spacing="0.100000" nominal_lat_spacing="0.100000" nlon="2" nlat="2"/>' +
  campos.map(([n, u], i) => '<grid_field index="' + (i + 1) + '" name="' + n + '" units="' + (cambios[n] || u) + '" />').join("\n") +
  "<grid_data>\n-77.9950 03.5805 22 12 2.22 0.48 0.68 1 600\n-77.8950 03.5805 24 14 2.2 0.5 0.68 1 620\n" +
  "-77.9950 03.4805 26 16 2.3 0.5 0.68 1 640\n-77.8950 03.4805 28 18 2.4 0.5 0.68 1 660\n</grid_data></shakemap_grid>";

test("lee la malla de la versión 3.5 con sus unidades", () => {
  const g = SH.leer(armar());
  assert.ok(Math.abs(SH.valor(g, "pga", -77.995, 3.5805) - 0.22) < 1e-12);
  assert.ok(Math.abs(SH.valor(g, "pga", -77.945, 3.5305) - 0.25) < 1e-9);
  assert.equal(SH.valor(g, "pgv", -77.995, 3.5805), 12);
  assert.equal(SH.valor(g, "svel", -77.995, 3.5805), 600);
  assert.equal(g.evento.mw, 5.2);
});
test("da lo mismo que la misma malla con los rótulos de la versión 4", () => {
  const a = SH.leer(armar()), b = SH.leer(armar({ PGA: "%g", PGV: "cm/s", SVEL: "m/s" }));
  assert.deepEqual([...a.pga, ...a.pgv, ...a.svel], [...b.pga, ...b.pgv, ...b.svel]);
});
test("una unidad desconocida se sigue rechazando", () => {
  for (const c of [{ PGA: "ln(pctg)" }, { PGV: "ms" }, { SVEL: "cms" }]) assert.throws(() => SH.leer(armar(c)), /Unidad no admitida/);
});
