/*
 * Capas precalculadas para Ecuador continental en una malla de 30" (≈ 0.93 km).
 * Archivo data/capas.bin.gz (ver scripts/precalc.py y data/capas.json):
 *   región u8 (0 mar, 1 Ecuador, 2 otro país) · pendiente u8 (log) ·
 *   distancia a río u8 (0.1 km) · distancia a la costa u16 (0.1 km) · elevación i16 (m).
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.CAPAS = fabrica();
})(this, function () {
  "use strict";

  function crear(meta, ab) {
    var n = meta.nc * meta.nr, o = 0;
    var region = new Uint8Array(ab, o, n); o += n;
    var pend = new Uint8Array(ab, o, n); o += n;
    var drio = new Uint8Array(ab, o, n); o += n;
    var dcosta = new Uint16Array(ab.slice(o, o + 2 * n)); o += 2 * n;
    var elev = new Int16Array(ab.slice(o, o + 2 * n));
    var q = meta.pend;

    function grad(k) {
      if (k === 255) return NaN;
      if (k === 254) return 1;
      return Math.pow(10, q.log10min + k * (q.log10max - q.log10min) / q.pasos);
    }
    function indice(lon, lat) {
      var c = Math.floor((lon - meta.lon0) / meta.d), r = Math.floor((meta.lat1 - lat) / meta.d);
      if (c < 0 || r < 0 || c >= meta.nc || r >= meta.nr) return -1;
      return r * meta.nc + c;
    }
    function celda(i) {
      var r = Math.floor(i / meta.nc), c = i - r * meta.nc;
      return {
        i: i, region: region[i], grad: grad(pend[i]),
        drio: drio[i] === 254 ? 25.4 : drio[i] / 10, drioMas: drio[i] === 254,
        dcosta: dcosta[i] / 10, elev: elev[i],
        lon: meta.lon0 + (c + 0.5) * meta.d, lat: meta.lat1 - (r + 0.5) * meta.d
      };
    }
    function punto(lon, lat) { var i = indice(lon, lat); return i < 0 ? null : celda(i); }
    // Celda de tierra más cercana (hasta 3 celdas), para puertos y orillas.
    function puntoTierra(lon, lat) {
      var i = indice(lon, lat);
      if (i < 0) return null;
      if (region[i] !== 0) return celda(i);
      var r0 = Math.floor(i / meta.nc), c0 = i - r0 * meta.nc, mejor = -1, md = Infinity;
      for (var dr = -3; dr <= 3; dr++) for (var dc = -3; dc <= 3; dc++) {
        var r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= meta.nr || c >= meta.nc) continue;
        var j = r * meta.nc + c, d = dr * dr + dc * dc;
        if (region[j] !== 0 && d < md) { md = d; mejor = j; }
      }
      return mejor < 0 ? null : celda(mejor);
    }
    return {
      meta: meta, region: region, pend: pend, drio: drio, dcosta: dcosta, elev: elev,
      grad: grad, indice: indice, celda: celda, punto: punto, puntoTierra: puntoTierra
    };
  }

  // Carga en el navegador (fetch + DecompressionStream).
  function cargar(base) {
    return fetch(base + "capas.json?v=20261219c").then(function (r) { return r.json(); }).then(function (meta) {
      return fetch(base + "capas.bin.gz?v=20261219c").then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        if (typeof DecompressionStream === "undefined") throw new Error("Este navegador no puede descomprimir las capas (falta DecompressionStream). Prueba con una versión reciente de Chrome, Firefox o Safari.");
        return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      }).then(function (ab) { return crear(meta, ab); });
    });
  }

  return { crear: crear, cargar: cargar };
});
