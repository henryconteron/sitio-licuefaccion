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
    if (!Number.isSafeInteger(n) || n <= 0 || ab.byteLength !== n * 7) throw new Error("Tamaño de capas inválido.");
    var region = new Uint8Array(ab, o, n); o += n;
    var pend = new Uint8Array(ab, o, n); o += n;
    var drio = new Uint8Array(ab, o, n); o += n;
    var dcosta = new Uint16Array(ab.slice(o, o + 2 * n)); o += 2 * n;
    var elev = new Int16Array(ab.slice(o, o + 2 * n));
    var q = meta.pend;
    for (var j = 0; j < n; j++) {
      if (region[j] > 2 || ((region[j] === 0) !== (pend[j] === 255))) throw new Error("Región o pendiente inválida en celda " + j);
    }
    // Centro de píxel global en Web Mercator → celda de la malla geográfica.
    function indiceMercator(x, y, mundo) {
      return indice(x * 360 / mundo - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / mundo))) * 180 / Math.PI);
    }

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
    // Busca hasta tres filas y tres columnas. La distancia informada es al centro utilizado.
    function puntoTierra(lon, lat, permitir) {
      var i = indice(lon, lat);
      if (i < 0) return null;
      function resultado(j) {
        var c = celda(j), rad = Math.PI / 180;
        var h = Math.sin((c.lat-lat)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(c.lat*rad)*Math.sin((c.lon-lon)*rad/2)**2;
        c.distanciaKm = 12742 * Math.asin(Math.sqrt(h));
        c.sustituida = i !== j;
        return c;
      }
      if (region[i] !== 0) return resultado(i);
      if (permitir === false) return null;
      var r0 = Math.floor(i / meta.nc), c0 = i - r0 * meta.nc, mejor = -1, md = Infinity;
      for (var dr = -3; dr <= 3; dr++) for (var dc = -3; dc <= 3; dc++) {
        var r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= meta.nr || c >= meta.nc) continue;
        var j = r * meta.nc + c, d = dr * dr + dc * dc;
        if (region[j] !== 0 && d < md) { md = d; mejor = j; }
      }
      return mejor < 0 ? null : resultado(mejor);
    }
    return {
      meta: meta, region: region, pend: pend, drio: drio, dcosta: dcosta, elev: elev,
      grad: grad, indice: indice, indiceMercator: indiceMercator, celda: celda, punto: punto, puntoTierra: puntoTierra
    };
  }

  // Carga en el navegador (fetch + DecompressionStream).
  async function comprobarHuella(ab, esperada, subtle) {
    var digest = await subtle.digest("SHA-256", ab);
    var hex = Array.from(new Uint8Array(digest), function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    if (esperada !== hex) throw new Error("La huella de las capas no coincide con la revisión.");
  }
  function cargar(base, esperada) {
    return fetch(base + "capas.json?v=20261219d").then(function (r) { return r.json(); }).then(function (meta) {
      return fetch(base + "capas.bin.gz?v=20261219d").then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        if (typeof DecompressionStream === "undefined") throw new Error("Este navegador no puede descomprimir las capas (falta DecompressionStream). Prueba con una versión reciente de Chrome, Firefox o Safari.");
        return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      }).then(async function (ab) {
        if (esperada && window.crypto && crypto.subtle) await comprobarHuella(ab, esperada, crypto.subtle);
        if (meta.nc !== 744 || meta.nr !== 816 || meta.lon0 !== -81.2 || meta.lat1 !== 1.6 ||
            meta.d !== 1/120 || meta.pend.pasos !== 253 || meta.pend.log10min !== -5 || meta.pend.log10max !== 0)
          throw new Error("Geometría o codificación de capas incompatible.");
        return crear(meta, ab);
      });
    });
  }

  return { crear: crear, cargar: cargar, comprobarHuella: comprobarHuella };
});
