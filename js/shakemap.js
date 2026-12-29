/*
 * Lectura de un ShakeMap del USGS (grid.xml): PGA (%g o g), PGV (cm/s) y SVEL
 * (Vs30 que usó el USGS) en una malla regular, con interpolación bilineal.
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.SHAKE = fabrica();
})(this, function () {
  "use strict";

  function atr(tag, nombre) {
    var m = new RegExp("\\s" + nombre + "\\s*=\\s*([\"'])(.*?)\\1").exec(tag);
    return m ? m[2] : null;
  }
  function numero(t) {
    return t && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(t) ? Number(t) : NaN;
  }
  function leer(xml) {
    // No confundir etiquetas documentadas en comentarios con datos del evento.
    xml = xml.replace(/<!--[\s\S]*?-->/g, " ");
    if (/<!--|<!\[CDATA\[|<!DOCTYPE/i.test(xml)) throw new Error("El XML contiene bloques no admitidos.");
    ["shakemap_grid", "event", "grid_specification", "grid_data"].forEach(function (nombre) {
      if ((xml.match(new RegExp("<" + nombre + "\\b", "g")) || []).length > 1)
        throw new Error("Etiqueta duplicada en el grid.xml: " + nombre + ".");
    });
    var spec = /<grid_specification\b[^>]*>/.exec(xml);
    var ev = /<event\b[^>]*>/.exec(xml), raiz = /<shakemap_grid\b[^>]*>/.exec(xml);
    if (!spec || !ev || !raiz || !/<\/shakemap_grid\s*>/.test(xml)) throw new Error("Se requiere un grid.xml completo de ShakeMap.");
    function dato(nombre) { return numero(atr(spec[0], nombre)); }
    var g = {
      lonMin: dato("lon_min"), latMin: dato("lat_min"), lonMax: dato("lon_max"), latMax: dato("lat_max"),
      nlon: dato("nlon"), nlat: dato("nlat"), version: atr(raiz[0], "shakemap_version"),
      evento: { id: atr(ev[0], "event_id") || atr(raiz[0], "event_id"), mw: numero(atr(ev[0], "magnitude")),
        lugar: atr(ev[0], "event_description"), lat: numero(atr(ev[0], "lat")), lon: numero(atr(ev[0], "lon")),
        fecha: atr(ev[0], "event_timestamp") }
    };
    if (!(g.evento.mw > 0 && g.evento.mw < 10)) throw new Error("Magnitud de evento ausente o fuera del intervalo admitido (0 < Mw < 10).");
    if (!(Number.isSafeInteger(g.nlon) && Number.isSafeInteger(g.nlat) && g.nlon >= 2 && g.nlat >= 2 &&
          g.lonMin >= -180 && g.lonMax <= 180 && g.lonMax > g.lonMin &&
          g.latMin >= -90 && g.latMax <= 90 && g.latMax > g.latMin)) throw new Error("Dimensiones o límites de malla inválidos.");
    // El paso nominal puede estar redondeado. Los extremos representan centros.
    g.dlon = (g.lonMax - g.lonMin) / (g.nlon - 1);
    g.dlat = (g.latMax - g.latMin) / (g.nlat - 1);

    var campos = Object.create(null), unidades = Object.create(null), indices = new Set();
    var re = /<grid_field\b[^>]*>/g, m;
    while ((m = re.exec(xml))) {
      var nombre = atr(m[0], "name"), indice = numero(atr(m[0], "index"));
      if (!nombre || campos[nombre] !== undefined || !Number.isSafeInteger(indice) || indice < 1 || indices.has(indice))
        throw new Error("Nombre o índice de columna duplicado o inválido.");
      indices.add(indice);
      campos[nombre] = indice - 1;
      unidades[nombre] = atr(m[0], "units");
    }
    var nc = indices.size;
    indices.forEach(function (i) { if (i > nc) throw new Error("Índices de columnas discontinuos."); });
    function exigir(k, permitidas) {
      if (campos[k] === undefined) throw new Error("Falta el campo " + k + " en el grid.xml.");
      if (permitidas.indexOf(unidades[k]) < 0) throw new Error("Unidad no admitida para " + k + ". Se espera " + permitidas.join(" o ") + ".");
    }
    // ShakeMap 4 rotula "%g", "cm/s" y "m/s"; ShakeMap 3.5, "pctg", "cms" y "ms".
    exigir("LAT", ["dd"]); exigir("LON", ["dd"]); exigir("PGA", ["%g", "pctg", "g"]); exigir("PGV", ["cm/s", "cms"]);
    if (campos.SVEL !== undefined) exigir("SVEL", ["m/s", "ms"]);
    var divisor = unidades.PGA === "g" ? 1 : 100;
    var i0 = xml.indexOf("<grid_data>"), i1 = xml.indexOf("</grid_data>");
    var n = g.nlon * g.nlat;
    if (i0 < 0 || i1 <= i0 || n * nc * 2 - 1 > i1 - i0 - 11) throw new Error("Faltan datos para las dimensiones declaradas.");
    // Doble precisión para no redondear una PGA próxima al corte de 0,1 g.
    g.pga = new Float64Array(n); g.pgv = new Float64Array(n);
    g.svel = campos.SVEL !== undefined ? new Float64Array(n) : null;
    var vistos = new Uint8Array(n), fila = new Float64Array(nc), col = 0, k = 0;
    var pos = i0 + 11;
    while (pos < i1) {
      while (pos < i1 && xml.charCodeAt(pos) <= 32) pos++;
      if (pos === i1) break;
      var ini = pos;
      while (pos < i1 && xml.charCodeAt(pos) > 32) pos++;
      fila[col++] = numero(xml.slice(ini, pos));
      if (col !== nc) continue;
      col = 0;
      var x = (fila[campos.LON] - g.lonMin) / g.dlon, y = (g.latMax - fila[campos.LAT]) / g.dlat;
      var c = Math.round(x), r = Math.round(y);
      // Hasta 0,00011° por redondeo a cuatro decimales, nunca más de 1/10 de celda.
      if (!(c >= 0 && r >= 0 && c < g.nlon && r < g.nlat &&
            Math.abs(x-c) <= Math.min(0.1, 0.00011/g.dlon) && Math.abs(y-r) <= Math.min(0.1, 0.00011/g.dlat)))
        throw new Error("Coordenadas incompatibles con la malla en el punto " + (k + 1) + ".");
      var j = r * g.nlon + c;
      if (vistos[j]) throw new Error("Nodo duplicado en el punto " + (k + 1) + ".");
      vistos[j] = 1;
      g.pga[j] = fila[campos.PGA] / divisor;
      g.pgv[j] = fila[campos.PGV];
      if (g.svel) g.svel[j] = fila[campos.SVEL];
      if (!(Number.isFinite(g.pga[j]) && g.pga[j] >= 0 && Number.isFinite(g.pgv[j]) && g.pgv[j] >= 0 &&
            (!g.svel || (Number.isFinite(g.svel[j]) && g.svel[j] > 0))))
        throw new Error("PGA, PGV o SVEL ausente o inválido en el punto " + (k + 1) + ".");
      k++;
    }
    if (k !== n || col) throw new Error("Datos incompletos o sobrantes (" + k + " de " + n + " puntos).");
    return g;
  }

  function valor(g, campo, lon, lat) {
    var a = g[campo];
    if (!a || !(lon >= g.lonMin && lon <= g.lonMax && lat >= g.latMin && lat <= g.latMax)) return null;
    var x = Math.min((lon - g.lonMin) / g.dlon, g.nlon - 1);
    var y = Math.min((g.latMax - lat) / g.dlat, g.nlat - 1);
    var c = Math.min(Math.floor(x), g.nlon - 2), r = Math.min(Math.floor(y), g.nlat - 2);
    var fx = x - c, fy = y - r, i = r * g.nlon + c;
    var norte = a[i] + fx * (a[i+1] - a[i]);
    var sur = a[i+g.nlon] + fx * (a[i+g.nlon+1] - a[i+g.nlon]);
    return norte + fy * (sur - norte);
  }

  // Busca el grid.xml del ShakeMap preferido de un evento del catálogo del USGS.
  function urlDeEvento(id) {
    var u = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid=" + encodeURIComponent(id);
    return fetch(u).then(function (r) {
      if (!r.ok) throw new Error("El USGS respondió " + r.status + " para el evento " + id + ".");
      return r.json();
    }).then(function (j) {
      var sm = j.properties && j.properties.products && j.properties.products.shakemap;
      if (!sm || !sm.length) throw new Error("El evento " + id + " no tiene ShakeMap.");
      for (var i = 0; i < sm.length; i++) {
        var c = sm[i].contents && sm[i].contents["download/grid.xml"];
        if (c && c.url) return { url: c.url, tam: c.length, titulo: j.properties.title, mw: j.properties.mag };
      }
      throw new Error("El ShakeMap de " + id + " no trae grid.xml.");
    });
  }

  return { leer: leer, valor: valor, urlDeEvento: urlDeEvento };
});
