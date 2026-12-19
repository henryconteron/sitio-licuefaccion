/*
 * Lectura de un ShakeMap del USGS (grid.xml): PGA (%g), PGV (cm/s) y SVEL
 * (Vs30 que usó el USGS) en una malla regular, con interpolación bilineal.
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.SHAKE = fabrica();
})(this, function () {
  "use strict";

  function atr(tag, nombre) {
    var m = new RegExp(nombre + '="([^"]*)"').exec(tag);
    return m ? m[1] : null;
  }

  function leer(xml) {
    var spec = /<grid_specification[^>]*>/.exec(xml);
    if (!spec) throw new Error("El archivo no parece un grid.xml de ShakeMap.");
    var s = spec[0];
    var g = {
      lonMin: +atr(s, "lon_min"), latMin: +atr(s, "lat_min"), lonMax: +atr(s, "lon_max"), latMax: +atr(s, "lat_max"),
      dlon: +atr(s, "nominal_lon_spacing"), dlat: +atr(s, "nominal_lat_spacing"), nlon: +atr(s, "nlon"), nlat: +atr(s, "nlat")
    };
    var ev = /<event [^>]*>/.exec(xml);
    if (ev) {
      g.evento = { id: atr(ev[0], "event_id"), mw: +atr(ev[0], "magnitude"), lugar: atr(ev[0], "event_description"),
                   lat: +atr(ev[0], "lat"), lon: +atr(ev[0], "lon"), fecha: atr(ev[0], "event_timestamp") };
    }
    var vers = /<shakemap_grid [^>]*>/.exec(xml);
    if (vers) g.version = atr(vers[0], "shakemap_version");
    var campos = {}, re = /<grid_field[^>]*>/g, m;
    while ((m = re.exec(xml))) campos[atr(m[0], "name")] = +atr(m[0], "index") - 1;
    var nc = Object.keys(campos).length;
    ["LON", "LAT", "PGA", "PGV"].forEach(function (k) {
      if (campos[k] === undefined) throw new Error("Falta el campo " + k + " en el grid.xml.");
    });
    var i0 = xml.indexOf("<grid_data>"), i1 = xml.indexOf("</grid_data>");
    if (i0 < 0 || i1 < 0) throw new Error("Falta grid_data en el grid.xml.");
    var n = g.nlon * g.nlat;
    g.pga = new Float32Array(n); g.pgv = new Float32Array(n);
    g.svel = campos.SVEL !== undefined ? new Float32Array(n) : null;
    // Lectura rápida de números separados por espacios.
    var txt = xml.slice(i0 + 11, i1), pos = 0, len = txt.length, k = 0, col = 0, fila = new Float64Array(nc);
    while (pos < len && k < n) {
      while (pos < len && txt.charCodeAt(pos) <= 32) pos++;
      var ini = pos;
      while (pos < len && txt.charCodeAt(pos) > 32) pos++;
      if (pos === ini) break;
      fila[col++] = +txt.slice(ini, pos);
      if (col === nc) {
        // Orden del USGS: filas de norte a sur, longitud creciente.
        var lon = fila[campos.LON], lat = fila[campos.LAT];
        var c = Math.round((lon - g.lonMin) / g.dlon), r = Math.round((g.latMax - lat) / g.dlat);
        if (c >= 0 && r >= 0 && c < g.nlon && r < g.nlat) {
          var j = r * g.nlon + c;
          g.pga[j] = fila[campos.PGA] / 100;
          g.pgv[j] = fila[campos.PGV];
          if (g.svel) g.svel[j] = fila[campos.SVEL];
        }
        col = 0; k++;
      }
    }
    if (k < n) throw new Error("El grid.xml está incompleto (" + k + " de " + n + " puntos).");
    return g;
  }

  // Interpolación bilineal de un campo ("pga", "pgv" o "svel"). null fuera.
  function valor(g, campo, lon, lat) {
    var a = g[campo];
    if (!a) return null;
    var x = (lon - g.lonMin) / g.dlon, y = (g.latMax - lat) / g.dlat;
    if (x < 0 || y < 0 || x > g.nlon - 1 || y > g.nlat - 1) return null;
    var c = Math.min(Math.floor(x), g.nlon - 2), r = Math.min(Math.floor(y), g.nlat - 2);
    var fx = x - c, fy = y - r, i = r * g.nlon + c;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + g.nlon] * (1 - fx) + a[i + g.nlon + 1] * fx) * fy;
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
