/*
 * Pestaña de validación: (1) coeficientes cotejados con los artículos,
 * (2) los 10 sitios de prueba de OpenQuake recalculados en el navegador,
 * (3) el sismo de Pedernales de 2016 con el ShakeMap del USGS.
 */
(function (root) {
  "use strict";
  var ctx = null;
  function $(id) { return document.getElementById(id); }
  function f(x, d) { return (x === null || x === undefined || !isFinite(x)) ? "—" : x.toFixed(d); }
  function pct(x) { if (!isFinite(x)) return "—"; return x < 0.1 ? "< 0.1 %" : (x < 10 ? x.toFixed(1) : x.toFixed(0)) + " %"; }

  // Datos de openquake/sep/tests (test_site_params.csv y test_liquefaction.py).
  var OQ = {
    sitios: [[270, 0.361944848, 73, 0.361944848, 170, 0.3], [425, 0.389552893, 70, 0.389552893, 129, 1.25],
      [270, 0.042624722, 74, 0.042624722, 166, 0.3], [330, 0.066346306, 70, 0.066346306, 149, 1.75],
      [270, 0.189752404, 75, 0.189752404, 144, 0.3], [210, 0.385008676, 78, 0.385008676, 129, 0.3],
      [270, 0.516388542, 69, 0.516388542, 141, 1.75], [425, 0.080060347, 66, 0.080060347, 133, 4],
      [270, 0.353599867, 72, 0.353599867, 174, 1.75], [330, 1.085147536, 71, 1.085147536, 185, 1.75]],
    pga: [0.29624916, 0.80906772, 0.35025253, 0.78940926, 0.56134898, 0.25358895, 0.10497708, 0.05846073, 0.67329238, 0.69782966],
    pgv: [10, 20, 30, 40, 45, 50, 55, 60, 65, 70],
    general: [0.238647776, 0.134912013, 0.325250532, 0.253336248, 0.34605218, 0.458236498, 0.334831618, 0.1798869, 0.359086043, 0.252791617],
    costero: [0.147724296, 0.059958674, 0.206449471, 0.142744967, 0.218298201, 0.342584912, 0.217105303, 0.088124828, 0.234620795, 0.13528652],
    usgs: [0.235711715, 0.133029207, 0.321699203, 0.25027888, 0.342388975, 0.454210576, 0.33122703, 0, 0.355359841, 0.249738624]
  };

  // Sitios con licuefacción observada (EEFIT, 2018). Las coordenadas del puente
  // Mejía y del puerto de Manta son las del informe (en Manta se corrigió el
  // hemisferio, que el informe da como N y E); las demás son aproximadas.
  var OBS = [
    { n: "Puente Mejía, vía 39A (Portoviejo)", lon: -80.4697, lat: -0.9899, q: "informe", t: "Desplazamiento lateral del terraplén" },
    { n: "Puerto de Manta", lon: -80.72428, lat: -0.94156, q: "informe", t: "Licuefacción en superficie" },
    { n: "Portoviejo, orillas del río Portoviejo", lon: -80.4544, lat: -1.0546, q: "aprox.", t: "Desplazamiento lateral y relleno licuado" },
    { n: "Estuario del río Chone (San Vicente)", lon: -80.39, lat: -0.62, q: "aprox.", t: "Diques de camaroneras y manglar" },
    { n: "Pedernales, puente Chile", lon: -80.053, lat: 0.071, q: "aprox.", t: "Rotación y desplazamiento de cimentaciones" }
  ];
  var USGS_HTOT = 2534; // km², Zhu et al. (2017) general, producto Ground Failure del USGS para us20005j32.

  function render(el) {
    var M = window.MOD, h = "<h2>Validación</h2>";
    h += "<h3>1. Coeficientes cotejados con los artículos</h3>";
    h += "<div class='tabla'><table><thead><tr><th>Qué</th><th>Valores</th><th>Fuente revisada</th></tr></thead><tbody>";
    h += "<tr><td>Rangos de pendiente → Vs30, régimen activo</td><td>1.0e-4, 2.2e-3, 6.3e-3, 0.018, 0.050, 0.10, 0.138</td><td>Allen y Wald (2007), USGS OFR 2007-1357, tabla 2; igual a OpenQuake</td></tr>";
    h += "<tr><td>Rangos de pendiente → Vs30, régimen estable</td><td>2.0e-5, 2.0e-3, 4.0e-3, 7.2e-3, 0.013, 0.018, 0.025</td><td>la misma tabla</td></tr>";
    h += "<tr><td>Zhu et al. (2017), modelo 1 (costero)</td><td>12.435; ln PGV 0.301; ln Vs30 −2.615; lluvia 5.556e-4; √dc −0.0287; dr 0.0666; √dc·dr −0.0369</td><td>Tabla 3 del artículo</td></tr>";
    h += "<tr><td>Zhu et al. (2017), modelo 2 (general)</td><td>8.801; ln PGV 0.334; ln Vs30 −1.918; lluvia 5.408e-4; dw −0.2054; wtd −0.0333</td><td>Tabla 3 del artículo</td></tr>";
    h += "<tr><td>Extensión areal (ecuación 2)</td><td>modelo 1: a 42.08, b 62.59, c 11.43 · modelo 2: a 49.15, b 42.40, c 9.165</td><td>Ecuación 2 y tabla 6 del artículo</td></tr>";
    h += "<tr><td>Cortes</td><td>P = 0 si PGV &lt; 3 cm/s o Vs30 &gt; 620 m/s</td><td>Zhu et al. (2017)</td></tr>";
    h += "<tr><td>Versión del USGS</td><td>PGV × 1/(1+e<sup>−2(M−6)</sup>); P = 0 si PGA &lt; 0.1 g; sin cálculo en pendientes &gt; 5°</td><td>Página técnica del producto Ground Failure del USGS</td></tr>";
    h += "<tr><td>Topes de la versión del USGS</td><td>PGV ≤ 150 cm/s, lluvia ≤ 2500 mm</td><td>Implementación de OpenQuake de Allstadt et al. (2022); no los encontré en el texto que pude leer</td></tr>";
    h += "</tbody></table></div>";

    h += "<h3>2. Comparación con OpenQuake</h3>";
    h += "<p>OpenQuake (GEM) trae pruebas con 10 sitios de Cali, Colombia, y los resultados esperados de cada modelo. Aquí se recalculan en tu navegador con el código de esta página:</p>";
    var maxd = 0, filas = "";
    OQ.sitios.forEach(function (s, i) {
      var g = M.zhuGeneral({ pgv: OQ.pgv[i], vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] }).P;
      var c = M.zhuCostero({ pgv: OQ.pgv[i], vs30: s[0], dr: s[1], dc: s[2], precip: s[4] }).P;
      var u = M.usgs({ pgv: OQ.pgv[i], pga: OQ.pga[i], mw: 7.5, vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] }).P;
      maxd = Math.max(maxd, Math.abs(g - OQ.general[i]), Math.abs(c - OQ.costero[i]), Math.abs(u - OQ.usgs[i]));
      filas += "<tr><td>" + (i + 1) + "</td><td class='num'>" + OQ.pgv[i] + "</td><td class='num'>" + s[0] + "</td><td class='num'>" + f(g, 4) + " / " + f(OQ.general[i], 4) +
        "</td><td class='num'>" + f(c, 4) + " / " + f(OQ.costero[i], 4) + "</td><td class='num'>" + f(u, 4) + " / " + f(OQ.usgs[i], 4) + "</td></tr>";
    });
    h += "<div class='tabla'><table><thead><tr><th>Sitio</th><th class='num'>PGV</th><th class='num'>Vs30</th><th class='num'>General aquí / OQ</th><th class='num'>Costero aquí / OQ</th><th class='num'>USGS aquí / OQ</th></tr></thead><tbody>" + filas + "</tbody></table></div>";
    h += "<p class='" + (maxd < 1e-6 ? "ok" : "mal") + "'>Diferencia máxima: " + maxd.toExponential(1) + (maxd < 1e-6 ? " (coinciden)." : " (revisar).") + "</p>";
    h += "<p class='nota'>Las pruebas del repositorio (<code>node tests/pruebas.js</code>) comprueban además la extensión areal, los cortes, la tabla de Wald y Allen y las capas.</p>";
    el.innerHTML = h;
    var p = $("val-pedernales");
    if (p && !p.innerHTML) p.innerHTML = introPedernales();
  }

  function introPedernales() {
    return "<p>Prueba con un caso real: el sismo de Pedernales (Mw 7.8) del 16 de abril de 2016. Se carga el ShakeMap del USGS y se comparan tres cosas: la probabilidad en los sitios donde se observó licuefacción (EEFIT, 2018), el área total licuada que estima el producto Ground Failure del USGS con el mismo modelo (" + USGS_HTOT.toLocaleString("es") + " km²), y el Vs30 de las capas contra el que usó el USGS en el ShakeMap.</p>" +
      "<p class='nota'>Usa la lluvia y el nivel freático que tengas puestos en Sitio y mapa (en la costa de Manabí la lluvia anual es baja comparada con el resto del país). Descarga varios MB.</p>";
  }

  function contexto(c) { ctx = c; }

  function pedernales() {
    var out = $("val-pedernales");
    if (!ctx) { out.innerHTML = "<p class='aviso'>Las capas todavía se están cargando.</p>"; return; }
    out.innerHTML = introPedernales() + "<p class='nota'>Cargando el ShakeMap…</p>";
    var sm = ctx.sm();
    var prom = sm && sm.evento && /20005j32/.test(sm.evento.id || "") ? Promise.resolve(sm) : ctx.cargarShakemap("us20005j32");
    prom.then(function (g) { out.innerHTML = introPedernales() + analizar(g); }).catch(function (e) {
      out.innerHTML = introPedernales() + "<p class='aviso'>No se pudo cargar el ShakeMap: " + String(e.message || e) +
        ". Puedes bajar el grid.xml del evento us20005j32 en la página del USGS, cargarlo en Sitio y mapa (ShakeMap del USGS) y volver a pulsar el botón.</p>";
    });
  }

  function analizar(g) {
    var M = ctx.M, K = ctx.capas, SH = ctx.SH, S = ctx.S(), um = S.umbral;
    function eval1(cel, lon, lat) {
      var vs = M.vs30Pendiente(cel.grad, "activo", S.vsmodo).vs30;
      var a = SH.valor(g, "pga", lon, lat), v = SH.valor(g, "pgv", lon, lat);
      if (a === null) return null;
      var b = { pgv: v, pga: a, mw: g.evento ? g.evento.mw : 7.8, vs30: vs, precip: S.precip, wtd: S.wtd,
                dw: Math.min(cel.drio, cel.dcosta), dr: cel.drio, dc: cel.dcosta, pendiente: M.gradosDeGradiente(cel.grad) };
      return { vs: vs, pga: a, pgv: v, svel: SH.valor(g, "svel", lon, lat), u: M.usgs(b, { topes: S.topes, pendiente: S.p5 }), g: M.zhuGeneral(b), c: M.zhuCostero(b) };
    }
    var h = "<h3>Sitios con licuefacción observada</h3><div class='tabla'><table><thead><tr><th>Sitio</th><th class='num'>PGA (g)</th><th class='num'>PGV (cm/s)</th><th class='num'>Vs30 aquí / USGS</th><th class='num'>P USGS</th><th class='num'>Área USGS</th><th class='num'>P general</th><th class='num'>P costero</th></tr></thead><tbody>";
    var sobre = { u: 0, g: 0, c: 0 }, nobs = 0;
    OBS.forEach(function (o) {
      var cel = K.puntoTierra(o.lon, o.lat), r = cel ? eval1(cel, o.lon, o.lat) : null;
      if (!r) { h += "<tr><td>" + o.n + "</td><td colspan='7'>fuera del ShakeMap o de las capas</td></tr>"; return; }
      nobs++;
      ["u", "g", "c"].forEach(function (k) { if (r[k].P >= um) sobre[k]++; });
      h += "<tr><td>" + o.n + " <span class='nota'>(" + o.q + ")</span><br><span class='nota'>" + o.t + "</span></td><td class='num'>" + f(r.pga, 2) + "</td><td class='num'>" + f(r.pgv, 0) +
        "</td><td class='num'>" + f(r.vs, 0) + " / " + f(r.svel, 0) + "</td><td class='num'>" + f(r.u.P, 2) + "</td><td class='num'>" + pct(r.u.LSE) + "</td><td class='num'>" + f(r.g.P, 2) + "</td><td class='num'>" + f(r.c.P, 2) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    h += "<p>Con el umbral " + um + ", los sitios observados que el modelo marca como probables son: USGS " + sobre.u + " de " + nobs + ", general " + sobre.g + " de " + nobs + ", costero " + sobre.c + " de " + nobs + ". Como referencia, la probabilidad más alta que dio el propio USGS para todo este sismo fue 0.45, así que el modelo casi nunca pasa de 0.4 con celdas de 1 km: sirve más para comparar lugares (y por el área licuada esperada) que como un sí o no en un punto.</p>";

    // Área total y Vs30 en las celdas de Ecuador dentro del ShakeMap.
    var m = K.meta, n = m.nc * m.nr, area0 = Math.pow(m.d * 111.195, 2);
    var H = { u: 0, g: 0, c: 0 }, cmpN = 0, cmpClase = 0, cmp25 = 0, ratios = [];
    for (var i = 0; i < n; i++) {
      if (K.region[i] !== 1) continue;
      var r0 = Math.floor(i / m.nc), c0 = i - r0 * m.nc;
      var lat = m.lat1 - (r0 + 0.5) * m.d, lon = m.lon0 + (c0 + 0.5) * m.d;
      var cel = { grad: K.grad(K.pend[i]), drio: K.drio[i] / 10, dcosta: K.dcosta[i] / 10 };
      var r = eval1(cel, lon, lat);
      if (!r) continue;
      if (r.pga >= 0.1) {
        var ac = area0 * Math.cos(lat * Math.PI / 180) / 100;
        H.u += r.u.LSE * ac; H.g += r.g.LSE * ac; H.c += r.c.LSE * ac;
      }
      if (r.svel > 0) {
        cmpN++;
        ratios.push(r.vs / r.svel);
        if (Math.abs(r.vs / r.svel - 1) <= 0.25) cmp25++;
        if (M.vs30Pendiente(cel.grad, "activo").i === claseDeVs(r.svel)) cmpClase++;
      }
    }
    ratios.sort(function (a, b) { return a - b; });
    var med = ratios.length ? ratios[Math.floor(ratios.length / 2)] : NaN;
    h += "<h3>Área total licuada en Ecuador</h3>";
    h += "<p>Suma de la extensión areal por el área de cada celda con PGA ≥ 0.1 g (el mismo criterio del USGS): <b>USGS " + Math.round(H.u).toLocaleString("es") + " km²</b>, general " + Math.round(H.g).toLocaleString("es") + " km², costero " + Math.round(H.c).toLocaleString("es") + " km². " +
      "El producto Ground Failure del USGS da " + USGS_HTOT.toLocaleString("es") + " km² para este sismo (Zhu et al. 2017 general, alerta roja por encima de 1 000 km²).</p>";
    h += "<p class='nota'>No tienen por qué coincidir: el USGS usa lluvia de WorldClim y nivel freático de Fan et al. (2013) celda por celda, sus propias capas de ríos y costa, una malla de 500 m y también la parte de Colombia; aquí la lluvia y el nivel freático son un solo valor para todo el mapa. Lo que sí debe salir es el mismo orden de magnitud.</p>";
    h += "<h3>Vs30 de las capas contra el del ShakeMap</h3>";
    h += "<p>En " + cmpN.toLocaleString("es") + " celdas de Ecuador: mediana del cociente (aquí / USGS) " + f(med, 2) + ", " + pct(100 * cmp25 / cmpN) + " a menos de ±25 % y " + pct(100 * cmpClase / cmpN) + " en el mismo rango de pendiente de Wald y Allen.</p>";
    h += "<p class='nota'>El Vs30 del ShakeMap viene del mapa global del USGS, que en lugares sin mapas locales también parte de la pendiente; las diferencias reflejan sobre todo el modelo de elevación y si se interpola dentro de cada rango.</p>";
    return h;
  }
  function claseDeVs(v) {
    var c = [180, 240, 300, 360, 490, 620, 760], i = 0;
    while (i < c.length && v >= c[i]) i++;
    return i;
  }

  var b = document.getElementById("v-cargar");
  if (b) b.addEventListener("click", pedernales);

  root.VALID = { render: render, contexto: contexto, OQ: OQ, OBS: OBS, analizar: function (g) { return analizar(g); } };
})(this);
