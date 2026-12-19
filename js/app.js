/* Interfaz de Suelo y licuefacción. Cálculos en modelos.js, capas.js y shakemap.js. */
(function () {
  "use strict";
  var M = window.MOD, CP = window.CAPAS, SH = window.SHAKE;
  var CLAVE = "sitio-licuefaccion-v1";
  var ESCENARIO = "https://henryconteron.github.io/escenario-sismico/";

  // ---------------------------------------------------------------- utilidades
  function $(id) { return document.getElementById(id); }
  function num(id) { var v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) ? v : NaN; }
  function f(x, d) { return (x === null || x === undefined || !isFinite(x)) ? "—" : x.toFixed(d); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pct(x) { if (!isFinite(x)) return "—"; return x < 0.1 ? "< 0.1 %" : (x < 10 ? x.toFixed(1) : x.toFixed(0)) + " %"; }
  function nota(txt) {
    var n = $("i-nota");
    n.textContent = txt; n.classList.toggle("oculta", !txt);
    if (txt) setTimeout(function () { if (n.textContent === txt) { n.textContent = ""; n.classList.add("oculta"); } }, 5000);
  }

  // ---------------------------------------------------------------- pestañas
  function abrir(panel) {
    document.querySelectorAll(".pestanas button").forEach(function (x) {
      var a = x.dataset.panel === panel;
      x.classList.toggle("activa", a); x.setAttribute("aria-selected", a ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (x) { x.classList.toggle("activo", x.id === panel); });
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + "#" + panel);
    if (panel === "sitio" && mapa) setTimeout(function () { mapa.invalidateSize(); }, 50);
    if (panel === "metodologia" && window.METODO && !$("metodo").dataset.listo) {
      window.METODO.render($("metodo")); $("metodo").dataset.listo = "1";
    }
    if (panel === "validacion" && window.VALID && !$("val-codigo").dataset.listo) {
      window.VALID.render($("val-codigo")); $("val-codigo").dataset.listo = "1";
    }
  }
  document.querySelectorAll(".pestanas button").forEach(function (b) {
    b.addEventListener("click", function () { abrir(b.dataset.panel); });
  });

  // ---------------------------------------------------------------- estado
  var INICIAL = {
    nombre: "Portoviejo", lon: -80.455, lat: -1.055, modo: "manual", mw: 7.8, pga: 0.35, pgv: 40, pgvest: false,
    evento: "us20005j32", precip: 700, wtd: 3, dr: null, dc: null,
    vsmodo: "medio", vsmed: null, modelo: "usgs", umbral: 0.4, topes: "rb20", p5: true, capa: "vs30"
  };
  var S = JSON.parse(JSON.stringify(INICIAL));
  function leerGuardado() {
    try {
      var g = JSON.parse(localStorage.getItem(CLAVE) || "null");
      if (g && typeof g === "object") for (var k in INICIAL) if (g[k] !== undefined) S[k] = g[k];
    } catch (e) { /* sin almacenamiento */ }
    var q = new URLSearchParams(location.search);
    ["lon", "lat", "mw", "pga", "pgv", "precip", "wtd"].forEach(function (k) {
      if (q.has(k) && isFinite(parseFloat(q.get(k)))) S[k] = parseFloat(q.get(k));
    });
    if (q.has("lon") || q.has("lat")) { S.dr = null; S.dc = null; }
    if (q.has("nombre")) S.nombre = q.get("nombre").slice(0, 40);
    if (q.has("evento")) { S.evento = q.get("evento").slice(0, 30); S.modo = "shakemap"; }
    if (S.modo !== "shakemap") S.modo = "manual";
    if (!M.TOPES[S.topes]) S.topes = "rb20";
  }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* nada */ } }

  // ---------------------------------------------------------------- datos
  var K = null, SM = null, mapa = null, marca = null, capaRaster = null, marcoSM = null, leyenda = null;

  function sitioActual() {
    if (!K) return null;
    var c = K.puntoTierra(S.lon, S.lat);
    if (!c) return { fuera: true };
    var g = c.grad, wa = M.vs30Pendiente(g, "activo", S.vsmodo);
    var vs = S.vsmed > 0 ? S.vsmed : wa.vs30;
    var dr = S.dr !== null && isFinite(S.dr) ? S.dr : c.drio;
    var dc = S.dc !== null && isFinite(S.dc) ? S.dc : c.dcosta;
    return {
      celda: c, grad: g, pend: M.gradosDeGradiente(g), wa: wa, vs30: vs, medido: S.vsmed > 0,
      dr: dr, dc: dc, dw: Math.min(dr, dc), drCapa: c.drio, dcCapa: c.dcosta, drMas: c.drioMas && S.dr === null
    };
  }

  function sacudidaEn(lon, lat) {
    if (S.modo === "shakemap") {
      if (!SM) return null;
      var a = SH.valor(SM, "pga", lon, lat), v = SH.valor(SM, "pgv", lon, lat);
      if (a === null || v === null) return { fuera: true };
      return { pga: a, pgv: v, mw: SM.evento ? SM.evento.mw : S.mw, svel: SH.valor(SM, "svel", lon, lat), fuente: "shakemap" };
    }
    var pgv = S.pgvest ? M.pgvDePga(S.pga) : S.pgv;
    return { pga: S.pga, pgv: pgv, mw: S.mw, estimada: S.pgvest, fuente: "manual" };
  }

  function evaluar(st, sa) {
    var base = { pgv: sa.pgv, pga: sa.pga, mw: sa.mw, vs30: st.vs30, precip: S.precip, wtd: S.wtd, dw: st.dw, dr: st.dr, dc: st.dc, pendiente: st.pend };
    return {
      usgs: M.usgs(base, M.opcionesTopes(S.topes, S.p5)),
      general: M.zhuGeneral(base),
      costero: M.zhuCostero(base)
    };
  }

  // ---------------------------------------------------------------- formulario
  function aFormulario() {
    $("s-nombre").value = S.nombre; $("s-lon").value = S.lon; $("s-lat").value = S.lat;
    $("f-mw").value = S.mw; $("f-pga").value = S.pga; $("f-pgv").value = S.pgv; $("f-pgvest").checked = !!S.pgvest;
    $("f-evento").value = S.evento; $("a-precip").value = S.precip; $("a-wtd").value = S.wtd;
    $("o-vsmodo").value = S.vsmodo; $("o-vsmed").value = S.vsmed > 0 ? S.vsmed : "";
    $("o-modelo").value = S.modelo; $("o-umbral").value = String(S.umbral);
    $("o-topes").value = S.topes; $("o-p5").checked = !!S.p5; $("m-capa").value = S.capa;
    document.querySelectorAll("#f-modo button").forEach(function (b) { b.classList.toggle("activa", b.dataset.modo === S.modo); });
    $("b-manual").classList.toggle("oculto", S.modo !== "manual");
    $("b-shakemap").classList.toggle("oculto", S.modo !== "shakemap");
    $("f-pgv").disabled = !!S.pgvest;
  }

  function desdeFormulario() {
    S.nombre = $("s-nombre").value.trim() || "Sitio";
    var lo = num("s-lon"), la = num("s-lat");
    if (isFinite(lo) && isFinite(la) && (lo !== S.lon || la !== S.lat)) { S.lon = lo; S.lat = la; S.dr = null; S.dc = null; }
    ["mw", "pga", "pgv", "precip", "wtd"].forEach(function (k) {
      var id = { mw: "f-mw", pga: "f-pga", pgv: "f-pgv", precip: "a-precip", wtd: "a-wtd" }[k], v = num(id);
      if (isFinite(v) && v >= 0) S[k] = v;
    });
    S.pgvest = $("f-pgvest").checked;
    S.evento = $("f-evento").value.trim();
    S.vsmodo = $("o-vsmodo").value;
    var vm = num("o-vsmed"); S.vsmed = isFinite(vm) && vm > 0 ? vm : null;
    S.modelo = $("o-modelo").value; S.umbral = parseFloat($("o-umbral").value);
    S.topes = $("o-topes").value; S.p5 = $("o-p5").checked; S.capa = $("m-capa").value;
  }

  // ---------------------------------------------------------------- resultados
  var NOMBRES = { usgs: "USGS (Allstadt et al., 2022)", general: "Zhu et al. (2017) general", costero: "Zhu et al. (2017) costero" };
  var CORTES = {
    pgv: "PGV menor que 3 cm/s: el modelo asigna 0.",
    vs30: "Vs30 mayor que 620 m/s: suelo firme o roca, el modelo asigna 0.",
    pga: "PGA menor que 0.1 g: la versión del USGS asigna 0.",
    pendiente: "Pendiente mayor que 5°: la versión del USGS no calcula licuefacción ahí."
  };
  function etiqueta(P) {
    return P >= S.umbral ? "<span class='etiqueta alta'>sobre el umbral</span>" : "";
  }

  function render() {
    var st = sitioActual();
    actualizarEnlaceEscenario(st);
    if (!K) { $("r-res").innerHTML = "<p class='nota'>Cargando las capas…</p>"; return; }
    if (marca) marca.setLatLng([S.lat, S.lon]);
    if (st.fuera) {
      $("s-cifras").innerHTML = "";
      $("s-avisos").innerHTML = "<p class='aviso'>El punto está fuera de la zona con capas (Ecuador continental, de 81.2° a 75.0° O y de 5.2° S a 1.6° N). Galápagos no está incluido.</p>";
      $("r-res").innerHTML = ""; return;
    }
    var c = st.celda;
    $("a-dr").value = f(st.dr, 1); $("a-dc").value = f(st.dc, 1);
    $("s-cifras").innerHTML =
      cifra("Elevación", c.elev + " m") + cifra("Pendiente", f(st.pend, 2) + "°", "gradiente " + st.grad.toPrecision(2)) +
      cifra("Río más cercano", (st.drMas ? "> " : "") + f(st.dr, 1) + " km") + cifra("Costa", f(st.dc, 1) + " km");
    var avisos = [];
    if (c.region === 2) avisos.push("Este punto está fuera de Ecuador; las capas llegan hasta ahí pero el mapa y la validación se centran en Ecuador.");
    if (c.lon !== undefined && (Math.abs(c.lon - S.lon) > 0.006 || Math.abs(c.lat - S.lat) > 0.006)) avisos.push("El punto cae en el mar en esta malla; se usa la celda de tierra más cercana.");
    $("s-avisos").innerHTML = avisos.map(function (a) { return "<p class='aviso'>" + esc(a) + "</p>"; }).join("");

    var sa = sacudidaEn(S.lon, S.lat), h = "";
    $("r-titulo").textContent = "Resultados: " + S.nombre;
    h += "<div class='res-grande'><div><b>" + f(st.vs30, 0) + " m/s</b> <span>Vs30" + (st.medido ? " medido" : " estimado") + "</span></div>";
    if (!st.medido) h += "<div><span>Clase NEHRP " + st.wa.clase + " · rango " + st.wa.min + "–" + (isFinite(st.wa.max) ? st.wa.max : "más") + " m/s según la pendiente</span></div>";
    h += "</div>";
    if (!st.medido) h += "<p class='nota'>" + (S.vsmodo === "interpolado" ? "Interpolado dentro del rango (Allen y Wald, 2007)" : "Punto medio del rango (Wald y Allen, 2007)") + ", régimen tectónico activo. Es un indicador regional: dentro de un mismo rango de pendiente el Vs30 real puede variar mucho, y en valles estrechos o rellenos artificiales puede estar muy errado.</p>";

    if (!sa) {
      h += "<p class='aviso'>Carga un ShakeMap para calcular la licuefacción en este sitio.</p>";
    } else if (sa.fuera) {
      h += "<p class='aviso'>El sitio está fuera del área del ShakeMap cargado.</p>";
    } else {
      var r = evaluar(st, sa);
      h += "<h3>Licuefacción</h3>";
      h += "<p class='nota'>Sacudida: PGA " + f(sa.pga, 3) + " g · PGV " + f(sa.pgv, 1) + " cm/s" + (sa.estimada ? " (estimada desde la PGA)" : "") + " · Mw " + f(sa.mw, 1) +
        (sa.fuente === "shakemap" ? " · del ShakeMap" : "") + ".</p>";
      h += "<div class='tabla'><table><thead><tr><th>Modelo</th><th class='num'>Probabilidad</th><th class='num'>Área licuada</th><th></th></tr></thead><tbody>";
      ["usgs", "general", "costero"].forEach(function (k) {
        var x = r[k];
        h += "<tr" + (k === S.modelo ? " class='sel'" : "") + "><td>" + NOMBRES[k] + (k === S.modelo ? " ★" : "") + "</td><td class='num'>" + f(x.P, 2) +
          "</td><td class='num'>" + pct(x.LSE) + "</td><td>" + etiqueta(x.P) + "</td></tr>";
      });
      h += "</tbody></table></div>";
      var cortes = {};
      ["usgs", "general", "costero"].forEach(function (k) { if (r[k].corte) cortes[r[k].corte] = 1; });
      Object.keys(cortes).forEach(function (k) { h += "<p class='nota'>" + CORTES[k] + "</p>"; });
      h += "<p class='nota'>La probabilidad es la que da la regresión logística; el área licuada (LSE) es el porcentaje de la celda que se espera con evidencias de licuefacción en superficie (ecuación 2 de Zhu et al., 2017). Zhu et al. (2017) proponen 0.3 como umbral conservador y 0.4 como equilibrado para decir que se espera licuefacción; la etiqueta marca P ≥ " + S.umbral + ". Con celdas de 1 km el modelo rara vez pasa de 0.4 (en Pedernales 2016 el máximo del USGS fue 0.45), así que conviene mirar también el área licuada. El modelo costero es para sismos cuya licuefacción quedó, en promedio, a menos de 20 km de la costa.</p>";
      h += sensibilidad(st, sa);
    }
    h += "<p><a class='boton suave mini' href='" + esc(enlaceEscenario(st)) + "' target='_blank' rel='noopener'>Abrir este sitio en el escenario sísmico</a></p>";
    $("r-res").innerHTML = h;
  }

  function cifra(t, v, sub) { return "<div class='cifra'><span>" + t + "</span><b>" + v + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; }

  // Cuánto cambia la probabilidad del modelo elegido con las entradas más inciertas.
  function sensibilidad(st, sa) {
    var m = S.modelo, base = evaluar(st, sa)[m].P;
    function con(cambios) {
      var s2 = JSON.parse(JSON.stringify(st)), sa2 = JSON.parse(JSON.stringify(sa)), viejo = {};
      Object.keys(cambios.S || {}).forEach(function (k) { viejo[k] = S[k]; S[k] = cambios.S[k]; });
      Object.keys(cambios.st || {}).forEach(function (k) { s2[k] = cambios.st[k]; });
      if (cambios.st && cambios.st.dr !== undefined) s2.dw = Math.min(s2.dr, s2.dc);
      Object.keys(cambios.sa || {}).forEach(function (k) { sa2[k] = cambios.sa[k]; });
      var P = evaluar(s2, sa2)[m].P;
      Object.keys(viejo).forEach(function (k) { S[k] = viejo[k]; });
      return P;
    }
    var filas = [];
    if (!st.medido) filas.push(["Vs30 en los extremos de su rango", con({ st: { vs30: Math.max(st.wa.min, 150) } }), con({ st: { vs30: isFinite(st.wa.max) ? st.wa.max : 760 } })]);
    filas.push(["PGV × 0.5 y × 2", con({ sa: { pgv: sa.pgv / 2 } }), con({ sa: { pgv: sa.pgv * 2 } })]);
    filas.push(["Lluvia ± 500 mm", con({ S: { precip: Math.max(0, S.precip - 500) } }), con({ S: { precip: S.precip + 500 } })]);
    filas.push(["Nivel freático 1 m y 10 m", con({ S: { wtd: 1 } }), con({ S: { wtd: 10 } })]);
    filas.push(["Río a 0 km y al doble", con({ st: { dr: 0 } }), con({ st: { dr: st.dr * 2 } })]);
    var h = "<details class='desplegable'><summary>¿Cuánto cambia con las entradas inciertas?</summary>" +
      "<p class='nota'>Probabilidad del modelo marcado con ★ (" + f(base, 2) + ") al mover una entrada a la vez.</p>" +
      "<div class='tabla'><table><thead><tr><th>Entrada</th><th class='num'>Bajo</th><th class='num'>Alto</th></tr></thead><tbody>";
    filas.forEach(function (r) { h += "<tr><td>" + r[0] + "</td><td class='num'>" + f(r[1], 2) + "</td><td class='num'>" + f(r[2], 2) + "</td></tr>"; });
    return h + "</tbody></table></div></details>";
  }

  function enlaceEscenario(st) {
    var vs = st && !st.fuera ? Math.round(st.vs30) : 360;
    var nom = (S.nombre || "Sitio").replace(/[;,]/g, " ");
    return ESCENARIO + "?sitios=" + encodeURIComponent([nom, S.lon.toFixed(4), S.lat.toFixed(4), vs, "auto"].join(","));
  }
  function actualizarEnlaceEscenario(st) { $("f-escenario").href = enlaceEscenario(st); }

  // ---------------------------------------------------------------- mapa
  var COL_VS = ["#7a0403", "#c42503", "#f05b12", "#fca50a", "#b5de2b", "#35b779", "#21918c", "#31688e"];
  var COL_SEQ = ["#fff5eb", "#fdd0a2", "#fdae6b", "#fd8d3c", "#f16913", "#d94801", "#a63603", "#7f2704"];
  var COL_AZ = ["#08306b", "#2171b5", "#6baed6", "#c6dbef", "#f7fbff"];
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  var PAL = { vs: COL_VS.map(hex), seq: COL_SEQ.map(hex), az: COL_AZ.map(hex) };
  var CORTES_P = [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5];
  var CORTES_L = [0.5, 1, 2, 5, 10, 15, 25];
  var CORTES_PEND = [0.5, 1, 2, 5, 10, 20, 30];
  var CORTES_R = [0.5, 1, 2, 5];
  function bin(v, cortes) { var i = 0; while (i < cortes.length && v >= cortes[i]) i++; return i; }

  function crearMapa() {
    mapa = L.map("mapa", { zoomControl: true }).setView([S.lat, S.lon], 9);
    var bases = {
      "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; colaboradores de OpenStreetMap" }),
      "Topográfico (OpenTopoMap)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "Mapa &copy; OpenTopoMap (CC-BY-SA), datos &copy; OpenStreetMap" }),
      "Satélite (Esri)": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" })
    };
    bases["OpenStreetMap"].addTo(mapa);
    L.control.layers(bases, null, { collapsed: true }).addTo(mapa);
    L.control.scale({ imperial: false }).addTo(mapa);
    leyenda = L.control({ position: "bottomright" });
    leyenda.onAdd = function () { var d = L.DomUtil.create("div", "leyenda-mapa"); d.id = "leyenda"; return d; };
    leyenda.addTo(mapa);
    marca = L.marker([S.lat, S.lon]).addTo(mapa);
    mapa.on("click", function (e) {
      S.lon = +e.latlng.lng.toFixed(4); S.lat = +e.latlng.lat.toFixed(4); S.dr = null; S.dc = null;
      if (S.nombre === INICIAL.nombre || /^Sitio( \d+)?$/.test(S.nombre)) S.nombre = "Sitio";
      aFormulario(); guardar(); render();
    });
  }

  // Dibuja la capa elegida sobre toda la malla (una imagen de 744 × 816 celdas).
  var lienzo = null;
  function dibujarCapa() {
    if (!K || !mapa) return;
    if (capaRaster) { mapa.removeLayer(capaRaster); capaRaster = null; }
    var capa = S.capa, m = K.meta, n = m.nc * m.nr;
    if (capa === "ninguna") { $("leyenda").innerHTML = ""; $("m-nota").textContent = ""; return; }
    if (!lienzo) { lienzo = document.createElement("canvas"); lienzo.width = m.nc; lienzo.height = m.nr; }
    var ctx = lienzo.getContext("2d"), img = ctx.createImageData(m.nc, m.nr), d = img.data;
    var htot = 0, nCeldas = 0, area0 = Math.pow(m.d * 111.195, 2);
    var liq = capa === "P" || capa === "LSE";
    var uniforme = liq ? sacudidaEn(S.lon, S.lat) : null;
    if (liq && S.modo === "shakemap" && !SM) {
      ctx.putImageData(img, 0, 0);
      $("m-nota").textContent = "Carga un ShakeMap para ver la licuefacción en el mapa.";
      $("leyenda").innerHTML = ""; return;
    }
    for (var i = 0; i < n; i++) {
      var reg = K.region[i];
      if (reg === 0) continue;
      var g = K.grad(K.pend[i]), col = null, alfa = reg === 1 ? 175 : 70;
      if (capa === "vs30") col = PAL.vs[M.vs30Pendiente(g, "activo", "medio").i];
      else if (capa === "pend") col = PAL.seq[bin(M.gradosDeGradiente(g), CORTES_PEND)];
      else if (capa === "drio") { var dr = K.drio[i] / 10; col = PAL.az[bin(dr, CORTES_R)]; }
      else if (liq) {
        if (reg !== 1) continue;
        var r = Math.floor(i / m.nc), c = i - r * m.nc;
        var lat = m.lat1 - (r + 0.5) * m.d, lon = m.lon0 + (c + 0.5) * m.d;
        var sa = S.modo === "shakemap" ? sacudidaEn(lon, lat) : uniforme;
        if (!sa || sa.fuera) continue;
        var vs = M.vs30Pendiente(g, "activo", S.vsmodo).vs30;
        var drr = K.drio[i] / 10, dcc = K.dcosta[i] / 10, pd = M.gradosDeGradiente(g);
        var base = { pgv: sa.pgv, pga: sa.pga, mw: sa.mw, vs30: vs, precip: S.precip, wtd: S.wtd, dw: Math.min(drr, dcc), dr: drr, dc: dcc, pendiente: pd };
        var res = S.modelo === "usgs" ? M.usgs(base, M.opcionesTopes(S.topes, S.p5)) : S.modelo === "general" ? M.zhuGeneral(base) : M.zhuCostero(base);
        if (sa.pga >= 0.1) { htot += res.LSE / 100 * area0 * Math.cos(lat * Math.PI / 180); nCeldas++; }
        if (capa === "P") { if (res.P < 0.05) continue; col = PAL.seq[bin(res.P, CORTES_P)]; }
        else { if (res.LSE < 0.5) continue; col = PAL.seq[bin(res.LSE, CORTES_L)]; }
        alfa = 200;
      }
      if (!col) continue;
      d[4 * i] = col[0]; d[4 * i + 1] = col[1]; d[4 * i + 2] = col[2]; d[4 * i + 3] = alfa;
    }
    ctx.putImageData(img, 0, 0);
    var limites = [[m.lat1 - m.nr * m.d, m.lon0], [m.lat1, m.lon0 + m.nc * m.d]];
    capaRaster = L.imageOverlay(lienzo.toDataURL(), limites, { className: "capa-raster", interactive: false }).addTo(mapa);
    leyendaDe(capa);
    var txt = {
      vs30: "Vs30 por rangos de pendiente de Wald y Allen (2007). Fuera de Ecuador se ve atenuado.",
      pend: "Pendiente del terreno en una malla de 30″, la misma con la que se estima el Vs30.",
      drio: "Distancia al río más cercano: red de drenaje calculada desde el relieve con el umbral de HydroSHEDS (100 celdas de 15″, unos 21 km² de cuenca)."
    }[capa];
    if (liq) {
      txt = NOMBRES[S.modelo] + ", lluvia " + S.precip + " mm y nivel freático " + S.wtd + " m en todo el mapa. ";
      txt += S.modo === "shakemap" ? "Sacudida del ShakeMap cargado. Área total equivalente licuada en Ecuador (celdas con PGA ≥ 0.1 g): " + htot.toFixed(0) + " km²."
        : "Con la sacudida del sitio en todo el mapa: sirve para comparar la susceptibilidad entre lugares, no es un escenario.";
    }
    $("m-nota").textContent = txt;
  }

  function leyendaDe(capa) {
    var h = "";
    function barra(t, cols, a, b) {
      return "<b>" + t + "</b><div class='barra'>" + cols.map(function (c) { return "<i style='background:" + c + "'></i>"; }).join("") +
        "</div><div class='extremos'><span>" + a + "</span><span>" + b + "</span></div>";
    }
    if (capa === "vs30") {
      h = "<b>Vs30 (m/s)</b>";
      ["< 180", "180–240", "240–300", "300–360", "360–490", "490–620", "620–760", "> 760"].forEach(function (t, i) {
        h += "<div><i style='background:" + COL_VS[i] + "'></i>" + t + "</div>";
      });
    } else if (capa === "pend") h = barra("Pendiente (°)", COL_SEQ, "< 0.5", "> 30");
    else if (capa === "drio") h = barra("Distancia a río (km)", COL_AZ, "< 0.5", "> 5");
    else if (capa === "P") h = barra("Probabilidad", COL_SEQ, "0.05", "> 0.5");
    else if (capa === "LSE") h = barra("Área licuada (%)", COL_SEQ, "0.5", "> 25");
    $("leyenda").innerHTML = h;
  }

  var tCapa = null;
  function redibujar() { clearTimeout(tCapa); tCapa = setTimeout(dibujarCapa, 120); }

  // ---------------------------------------------------------------- ShakeMap
  function cargarShakemap(id, sinCambiarCapa) {
    var est = $("f-sm-estado");
    est.textContent = "Buscando el ShakeMap de " + id + " en el USGS…";
    return SH.urlDeEvento(id).then(function (info) {
      est.textContent = "Descargando grid.xml" + (info.tam ? " (" + (info.tam / 1e6).toFixed(1) + " MB)" : "") + "…";
      return fetch(info.url).then(function (r) {
        if (!r.ok) throw new Error("El USGS respondió " + r.status + ".");
        return r.text();
      });
    }).then(function (xml) {
      return usarShakemap(SH.leer(xml), id, sinCambiarCapa);
    }).catch(function (e) {
      var pag = "https://earthquake.usgs.gov/earthquakes/eventpage/" + encodeURIComponent(id) + "/shakemap/intensity";
      est.innerHTML = "No se pudo leer el ShakeMap: " + esc(e.message || String(e)) +
        " Si el navegador bloquea la descarga, baja el grid.xml desde <a href='" + pag + "' target='_blank' rel='noopener'>la página del evento</a> (Downloads) y cárgalo con el botón de archivo.";
      throw e;
    });
  }
  function usarShakemap(g, id, sinCambiarCapa) {
    SM = g;
    var ev = g.evento || {};
    $("f-sm-estado").textContent = "Cargado: " + (ev.lugar || id) + " · Mw " + f(ev.mw, 1) + (g.version ? " · versión " + g.version : "") +
      " · " + g.nlon + " × " + g.nlat + " puntos.";
    try {
      if (marcoSM) mapa.removeLayer(marcoSM);
      marcoSM = L.rectangle([[g.latMin, g.lonMin], [g.latMax, g.lonMax]], { color: "#9a4a17", weight: 1, fill: false, dashArray: "4 4" }).addTo(mapa);
    } catch (e) { marcoSM = null; /* el marco es solo una ayuda visual */ }
    if (!sinCambiarCapa && S.modo === "shakemap" && S.capa !== "P" && S.capa !== "LSE") { S.capa = "LSE"; $("m-capa").value = "LSE"; guardar(); }
    render(); dibujarCapa();
    return g;
  }
  $("f-cargar").addEventListener("click", function () {
    desdeFormulario(); guardar();
    if (!S.evento) return;
    cargarShakemap(S.evento).catch(function () { /* el mensaje ya está en pantalla */ });
  });
  $("f-archivo").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    $("f-sm-estado").textContent = "Leyendo " + file.name + "…";
    file.text().then(function (t) { usarShakemap(SH.leer(t), file.name); }).catch(function (err) {
      $("f-sm-estado").textContent = "No se pudo leer el archivo: " + (err.message || err);
    });
  });

  // ---------------------------------------------------------------- eventos
  document.querySelectorAll("#f-modo button").forEach(function (b) {
    b.addEventListener("click", function () {
      S.modo = b.dataset.modo; aFormulario(); guardar(); render(); redibujar();
    });
  });
  ["s-nombre", "s-lon", "s-lat", "f-mw", "f-pga", "f-pgv", "f-pgvest", "a-precip", "a-wtd", "o-vsmodo", "o-vsmed", "o-modelo", "o-umbral", "o-topes", "o-p5", "m-capa"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      desdeFormulario(); aFormulario(); guardar(); render();
      if (id === "s-lon" || id === "s-lat") { if (mapa) mapa.panTo([S.lat, S.lon]); }
      if (!/^s-/.test(id)) redibujar();
      if ((id === "s-lon" || id === "s-lat") && (S.capa === "P" || S.capa === "LSE") && S.modo === "manual") redibujar();
    });
  });
  ["a-dr", "a-dc"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      var v = num(id); if (!(v >= 0)) return;
      if (id === "a-dr") S.dr = v; else S.dc = v;
      guardar(); render();
    });
  });
  $("a-restaurar").addEventListener("click", function () { S.dr = null; S.dc = null; guardar(); render(); });
  $("s-gps").addEventListener("click", function () {
    if (!navigator.geolocation) { nota("Este navegador no da la ubicación."); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      S.lon = +p.coords.longitude.toFixed(4); S.lat = +p.coords.latitude.toFixed(4); S.dr = null; S.dc = null; S.nombre = "Mi ubicación";
      aFormulario(); guardar(); render(); if (mapa) mapa.setView([S.lat, S.lon], 11);
    }, function () { nota("No se pudo obtener la ubicación."); }, { enableHighAccuracy: true, timeout: 15000 });
  });

  $("i-enlace").addEventListener("click", function () {
    var q = new URLSearchParams();
    q.set("nombre", S.nombre); q.set("lon", S.lon); q.set("lat", S.lat);
    if (S.modo === "shakemap") q.set("evento", S.evento);
    else { q.set("mw", S.mw); q.set("pga", S.pga); q.set("pgv", S.pgv); }
    q.set("precip", S.precip); q.set("wtd", S.wtd);
    var url = location.origin + location.pathname + "?" + q.toString();
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { nota("Enlace copiado."); }, function () { prompt("Copia el enlace:", url); });
  });
  $("i-csv").addEventListener("click", function () {
    var st = sitioActual(); if (!st || st.fuera) { nota("No hay un sitio válido."); return; }
    var sa = sacudidaEn(S.lon, S.lat);
    var filas = [["sitio", "lon", "lat", "elev_m", "pendiente_grados", "vs30_ms", "vs30_origen", "clase_nehrp", "dist_rio_km", "dist_costa_km", "lluvia_mm", "nivel_freatico_m", "mw", "pga_g", "pgv_cms", "modelo", "probabilidad", "area_licuada_pct", "corte"]];
    var r = sa && !sa.fuera ? evaluar(st, sa) : null;
    ["usgs", "general", "costero"].forEach(function (k) {
      filas.push([S.nombre, S.lon, S.lat, st.celda.elev, st.pend.toFixed(3), Math.round(st.vs30), st.medido ? "medido" : (S.vsmodo === "interpolado" ? "pendiente, interpolado (Allen y Wald 2007)" : "pendiente, punto medio (Wald y Allen 2007)"), st.medido ? "" : st.wa.clase,
        st.dr.toFixed(2), st.dc.toFixed(2), S.precip, S.wtd, sa && !sa.fuera ? sa.mw : "", sa && !sa.fuera ? sa.pga.toFixed(4) : "", sa && !sa.fuera ? sa.pgv.toFixed(2) : "",
        NOMBRES[k], r ? r[k].P.toFixed(4) : "", r ? r[k].LSE.toFixed(3) : "", r ? r[k].corte : ""]);
    });
    var csv = filas.map(function (f) { return f.map(function (x) { x = String(x); return /[",;\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "licuefaccion-" + S.nombre.replace(/[^\w-]+/g, "_") + ".csv"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("i-borrar").addEventListener("click", function () {
    S = JSON.parse(JSON.stringify(INICIAL)); SM = null; guardar(); aFormulario();
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.hash);
    if (marcoSM) { mapa.removeLayer(marcoSM); marcoSM = null; }
    if (mapa) mapa.setView([S.lat, S.lon], 9);
    render(); dibujarCapa();
  });

  // ---------------------------------------------------------------- inicio
  leerGuardado(); aFormulario();
  if (window.L) crearMapa();
  render();
  CP.cargar("data/").then(function (k) {
    K = k; render(); dibujarCapa();
    if (window.VALID) window.VALID.contexto({ capas: K, M: M, SH: SH, cargarShakemap: function (id) { return cargarShakemap(id, true); }, sm: function () { return SM; }, S: function () { return S; }, umbral: function () { return S.umbral; } });
    if (S.modo === "shakemap" && S.evento && new URLSearchParams(location.search).has("evento")) cargarShakemap(S.evento).catch(function () {});
  }).catch(function (e) {
    $("r-res").innerHTML = "<p class='aviso'>No se pudieron cargar las capas: " + esc(e.message || String(e)) + "</p>";
  });
  function desdeHash() {
    var h = location.hash.slice(1);
    if (h && $(h) && $(h).classList.contains("panel")) abrir(h);
  }
  window.addEventListener("hashchange", desdeHash);
  desdeHash();
})();
