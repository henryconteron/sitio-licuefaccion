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
  function pct(x) { if (x === null || !isFinite(x)) return "—"; return x === 0 ? "0 %" : x < 0.1 ? "< 0.1 %" : (x < 10 ? x.toFixed(1) : x.toFixed(0)) + " %"; }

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
    h += "<tr><td>Valor dentro de cada rango</td><td>punto medio (opción por defecto) o interpolado</td><td>Allen y Wald (2007) dicen que Wald y Allen (2007) usaron la mediana de cada clase y que ellos interpolan; ninguno fija el valor de los extremos (&lt; 180 y &gt; 760 m/s)</td></tr>";
    h += "<tr><td>Rangos de pendiente → Vs30, régimen estable</td><td>2.0e-5, 2.0e-3, 4.0e-3, 7.2e-3, 0.013, 0.018, 0.025</td><td>la misma tabla</td></tr>";
    h += "<tr><td>Zhu et al. (2017), modelo 1 (costero)</td><td>12.435; ln PGV 0.301; ln Vs30 −2.615; lluvia 5.556e-4; √dc −0.0287; dr 0.0666; √dc·dr −0.0369</td><td>Tabla 3 del artículo</td></tr>";
    h += "<tr><td>Zhu et al. (2017), modelo 2 (general)</td><td>8.801; ln PGV 0.334; ln Vs30 −1.918; lluvia 5.408e-4; dw −0.2054; wtd −0.0333</td><td>Tabla 3 del artículo</td></tr>";
    h += "<tr><td>Extensión areal (ecuación 2)</td><td>a / (1 + b e<sup>−cP</sup>)²; modelo 1: a 42.08, b 62.59, c 11.43 · modelo 2: a 49.15, b 42.40, c 9.165</td><td>Ecuación 2 y tabla 6 del artículo; el texto dice que elevar el denominador al cuadrado mejora el ajuste</td></tr>";
    h += "<tr><td>Distancia al agua</td><td>d<sub>w</sub> = mín(d<sub>r</sub>, d<sub>c</sub>)</td><td>Zhu et al. (2017)</td></tr>";
    h += "<tr><td>Cortes</td><td>P = 0 si PGV &lt; 3 cm/s o Vs30 &gt; 620 m/s</td><td>Zhu et al. (2017)</td></tr>";
    h += "<tr><td>Adaptación local de Ground Failure</td><td>PGV × 1/(1+e<sup>−2(M−6)</sup>); P = 0 si PGA &lt; 0.1 g; sin cálculo en pendientes &gt; 5°</td><td>Página técnica del producto Ground Failure del USGS; el umbral de PGA viene de Rashidian y Baise (2020)</td></tr>";
    h += "<tr><td>Tope de lluvia (por defecto)</td><td>lluvia ≤ 1700 mm</td><td>Resumen de Rashidian y Baise (2020): por encima de 1700 mm (cuartil superior de la base de datos) el modelo tiende a sobrestimar</td></tr>";
    h += "<tr><td>GEM 3.24.0</td><td>1700 mm efectivos y 150 cm/s</td><td><a href='https://github.com/gem/oq-engine/blob/v3.24.0/openquake/sep/liquefaction/liquefaction.py#L449-L465'>Cadena de topes</a>. La variante histórica de 2500 mm y 150 cm/s se ofrece por separado.</td></tr>";
    h += "</tbody></table></div>";

    h += "<h3>2. Verificación numérica con OpenQuake</h3>";
    h += "<p>OpenQuake (GEM) trae pruebas con 10 sitios de Cali, Colombia, y los resultados esperados de cada modelo. Aquí se recalculan en tu navegador con el código de esta página (la adaptación local con los topes de GEM 3.24.0, que en estos sitios no actúan):</p>";
    var maxd = 0, filas = "";
    OQ.sitios.forEach(function (s, i) {
      var g = M.zhuGeneral({ pgv: OQ.pgv[i], vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] }).P;
      var c = M.zhuCostero({ pgv: OQ.pgv[i], vs30: s[0], dr: s[1], dc: s[2], precip: s[4] }).P;
      var u = M.usgs({ pgv: OQ.pgv[i], pga: OQ.pga[i], mw: 7.5, vs30: s[0], dw: s[3], wtd: s[5], precip: s[4] }, M.opcionesTopes("oq")).P;
      maxd = Math.max(maxd, Math.abs(g - OQ.general[i]), Math.abs(c - OQ.costero[i]), Math.abs(u - OQ.usgs[i]));
      filas += "<tr><td>" + (i + 1) + "</td><td class='num'>" + OQ.pgv[i] + "</td><td class='num'>" + s[0] + "</td><td class='num'>" + f(g, 4) + " / " + f(OQ.general[i], 4) +
        "</td><td class='num'>" + f(c, 4) + " / " + f(OQ.costero[i], 4) + "</td><td class='num'>" + f(u, 4) + " / " + f(OQ.usgs[i], 4) + "</td></tr>";
    });
    h += "<div class='tabla'><table><thead><tr><th>Sitio</th><th class='num'>PGV</th><th class='num'>Vs30</th><th class='num'>General aquí / OQ</th><th class='num'>Costero aquí / OQ</th><th class='num'>Local / OQ</th></tr></thead><tbody>" + filas + "</tbody></table></div>";
    h += "<p class='" + (maxd < 1e-6 ? "ok" : "mal") + "'>Diferencia máxima: " + maxd.toExponential(1) + (maxd < 1e-6 ? " (coinciden)." : " (revisar).") + "</p>";
    h += "<p class='nota'>Las pruebas del repositorio (<code>node tests/pruebas.js</code>) comprueban además la extensión areal, los cortes, la tabla de Wald y Allen y las capas.</p>";
    el.innerHTML = h;
    var p = $("val-pedernales");
    if (p && !p.innerHTML) p.innerHTML = introPedernales();
  }

  function introPedernales() {
    return "<p>Contraste observacional de Pedernales, Mw 7.8, 16 de abril de 2016. Cinco manifestaciones documentadas por <a href='https://www.istructe.org/IStructE/media/Public/Resources/report-eefit-mission-muisne-ecuador-20180910.pdf'>EEFIT</a>, tres ubicaciones aproximadas y hemisferios reinterpretados en Manta. Sin negativos representativos no se pueden estimar falsas alarmas ni validar la probabilidad para una parcela.</p>" +
      "<p>La comparación con <a href='https://earthquake.usgs.gov/product/ground-failure/20005j32/us/1597468507767/info.json'>Ground Failure v1</a> y SVEL es entre modelos. La cifra oficial de 2533,94 km² tampoco es un inventario de campo.</p>" +
      "<p class='nota'>Los sitios y el primer cálculo del área usan la lluvia y el nivel freático que tengas puestos en Sitio y mapa; la tabla del área muestra otras combinaciones. Descarga varios MB.</p>";
  }

  function contexto(c) { ctx = c; }

  function pedernales() {
    var out = $("val-pedernales");
    if (!ctx) { out.innerHTML = "<p class='aviso'>Las capas todavía se están cargando.</p>"; return; }
    if (!ctx.valido()) { out.textContent = "Revisa los campos indicados en Sitio y mapa."; return; }
    out.innerHTML = introPedernales() + "<p class='nota'>Cargando el ShakeMap…</p>";
    var sm = ctx.sm();
    var prom = sm && sm.evento && /^(us)?20005j32$/.test(sm.evento.id || "") ? Promise.resolve(sm) : ctx.cargarShakemap("us20005j32");
    prom.then(function (g) {
      if (!ctx.valido()) throw new Error("Revisa las entradas del sitio.");
      if (!/^(us)?20005j32$/.test(g.evento.id || "")) throw new Error("El archivo no corresponde a Pedernales.");
      out.innerHTML = introPedernales() + analizar(g);
    }).catch(function (e) {
      out.textContent = "No se pudo validar Pedernales. " + (e.message || e) +
        " Puedes cargar su grid.xml en Sitio y mapa y volver a intentarlo.";
    });
  }

  function analizar(g) {
    var M = ctx.M, K = ctx.capas, SH = ctx.SH, S = ctx.S(), um = S.umbral;
    function eval1(cel, lon, lat) {
      var vs = M.vs30Pendiente(cel.grad, "activo", S.vsmodo).vs30;
      var a = SH.valor(g, "pga", lon, lat), v = SH.valor(g, "pgv", lon, lat);
      if (a === null) return null;
      var b = { pgv: v, pga: a, mw: g.evento.mw, vs30: vs, precip: S.precip, wtd: S.wtd,
                dw: Math.min(cel.drio, cel.dcosta), dr: cel.drio, dc: cel.dcosta, pendiente: M.gradosDeGradiente(cel.grad) };
      return { vs: vs, pga: a, pgv: v, svel: SH.valor(g, "svel", lon, lat), u: M.usgs(b, M.opcionesTopes(S.topes, S.p5)), g: M.zhuGeneral(b), c: M.zhuCostero(b) };
    }
    var version = String(g.version || "sin versión").replace(/[^a-zA-Z0-9 ._-]/g, "");
    var h = "<p class='nota'>ShakeMap us20005j32 · versión " + version + " · Vs30 " + (S.vsmodo === "medio" ? "punto medio" : "interpolado") +
      " · máscara de 5° " + (S.p5 ? "activa" : "desactivada") + " · lluvia máxima " + (M.TOPES[S.topes].topeLluvia ? M.TOPES[S.topes].topeLluvia + " mm" : "sin límite") +
      " · PGV máxima " + (M.TOPES[S.topes].topePgv ? M.TOPES[S.topes].topePgv + " cm/s" : "sin límite") + ". Valores de agua y clima uniformes.</p>";
    h += "<h3>Sitios con licuefacción observada</h3><div class='tabla'><table><thead><tr><th>Sitio</th><th class='num'>PGA (g)</th><th class='num'>PGV (cm/s)</th><th class='num'>Vs30 aquí / USGS (m/s)</th><th class='num'>P local</th><th class='num'>LSE local</th><th class='num'>P general</th><th class='num'>P costero (exploratorio)</th></tr></thead><tbody>";
    var sobre = { u: 0, g: 0, c: 0 }, nobs = { u: 0, g: 0, c: 0 };
    OBS.forEach(function (o) {
      var cel = K.puntoTierra(o.lon, o.lat), r = cel ? eval1(cel, o.lon, o.lat) : null;
      if (!r) { h += "<tr><td>" + o.n + "</td><td colspan='7'>fuera del ShakeMap o de las capas</td></tr>"; return; }
      ["u", "g", "c"].forEach(function (k) {
        if (r[k].P === null) return;
        nobs[k]++;
        if (r[k].P >= um) sobre[k]++;
      });
      h += "<tr><td>" + o.n + " <span class='nota'>(" + o.q + ")</span><br><span class='nota'>" + o.t + "</span></td><td class='num'>" + f(r.pga, 2) + "</td><td class='num'>" + f(r.pgv, 0) +
        "</td><td class='num'>" + f(r.vs, 0) + " / " + f(r.svel, 0) + "</td><td class='num'>" + f(r.u.P, 2) + "</td><td class='num'>" + pct(r.u.LSE) + "</td><td class='num'>" + f(r.g.P, 2) + "</td><td class='num'>" + f(r.c.P, 2) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    h += "<p>Con el umbral " + um + ", los sitios observados que pasan el umbral son: adaptación local " + sobre.u + " de " + nobs.u + ", general " + sobre.g + " de " + nobs.g + ", costero " + sobre.c + " de " + nobs.c + ". Se cuentan únicamente los sitios evaluables por cada variante. Un resultado bajo no descarta una manifestación observada.</p>";

    // Área total y Vs30 en las celdas de Ecuador dentro del ShakeMap.
    var m = K.meta, n = m.nc * m.nr, area0 = Math.pow(m.d * 111.195, 2), C = [];
    for (var i = 0; i < n; i++) {
      if (K.region[i] !== 1) continue;
      var r0 = Math.floor(i / m.nc), c0 = i - r0 * m.nc;
      var lat = m.lat1 - (r0 + 0.5) * m.d, lon = m.lon0 + (c0 + 0.5) * m.d;
      var a = SH.valor(g, "pga", lon, lat);
      if (a === null) continue;
      var gr = K.grad(K.pend[i]);
      C.push({ a: a, v: SH.valor(g, "pgv", lon, lat), sv: SH.valor(g, "svel", lon, lat), g: gr, pd: M.gradosDeGradiente(gr),
               dr: K.drio[i] / 10, dc: K.dcosta[i] / 10, ac: area0 * Math.cos(lat * Math.PI / 180) });
    }
    if (!C.length) return h + "<p class='aviso'>Sin cobertura del ShakeMap en los centros de celda de Ecuador. No se puede comparar el área.</p>";
    if (window.INVENTARIO) h += inventario(g);
    var mw = g.evento.mw, opc = M.opcionesTopes(S.topes, S.p5);
    function htot(precip, wtd, modo) {
      var H = { u: 0, g: 0, c: 0 };
      C.forEach(function (x) {
        if (x.a < 0.1) return;
        var b = { pgv: x.v, pga: x.a, mw: mw, vs30: M.vs30Pendiente(x.g, "activo", modo).vs30, precip: precip, wtd: wtd,
                  dw: Math.min(x.dr, x.dc), dr: x.dr, dc: x.dc, pendiente: x.pd };
        H.u += M.aporteArea(M.usgs(b, opc), x.a, x.ac);
        H.g += M.aporteArea(M.zhuGeneral(b), x.a, x.ac);
        H.c += M.aporteArea(M.zhuCostero(b), x.a, x.ac);
      });
      return H;
    }
    function km(x) { return x > 0 && x < 0.5 ? "menos de 0.5" : Math.round(x).toLocaleString("es"); }
    var hayLocal = C.some(function (x) { return !S.p5 || x.pd <= 5; });
    var H = htot(S.precip, S.wtd, S.vsmodo);
    h += "<h3>Área total licuada en Ecuador</h3>";
    h += "<p>Cobertura de ShakeMap en Ecuador · " + C.length + " celdas. Para el agregado local se usan " +
      C.filter(function (x) { return x.a >= 0.1 && (!S.p5 || x.pd <= 5); }).length + " celdas tras los filtros.</p>";
    h += "<p>Suma de la extensión areal por el área de cada celda con PGA ≥ 0.1 g (el mismo criterio del USGS), con lluvia " + S.precip + " mm y nivel freático " + S.wtd + " m: " + (hayLocal ? "adaptación local del <b>USGS " + km(H.u) + " km²</b>" : "adaptación local sin celdas evaluables por pendiente") + ", general " + km(H.g) + " km², costero " + km(H.c) + " km². " +
      "El producto Ground Failure del USGS da " + km(USGS_HTOT) + " km² para este sismo (Zhu et al. 2017 general; alerta roja por encima de 1 000 km²).</p>";
    if (hayLocal) {
      var LL = [500, 1000, 1500, 1700], WT = [1, 3, 10];
      h += "<p>El resultado depende mucho de la lluvia y del nivel freático, que aquí son un solo valor para todo el mapa. Área total con la adaptación local (km²):</p>";
      h += "<div class='tabla'><table><thead><tr><th>Lluvia / nivel freático</th>" + WT.map(function (w) { return "<th class='num'>" + w + " m</th>"; }).join("") + "</tr></thead><tbody>";
      var vals = [];
      LL.forEach(function (p) {
        h += "<tr><td>" + p + " mm</td>" + WT.map(function (w) { var v = htot(p, w, S.vsmodo).u; vals.push(v); return "<td class='num'>" + km(v) + "</td>"; }).join("") + "</tr>";
      });
      h += "</tbody></table></div>";
      var vmin = Math.min.apply(null, vals), vmax = Math.max.apply(null, vals);
      h += "<p class='nota'>Según la lluvia y el nivel freático, el área total va de " + km(vmin) + " a " + km(vmax) + " km²; el valor del USGS (" + km(USGS_HTOT) + " km²) " +
        (USGS_HTOT >= vmin && USGS_HTOT <= vmax ? "cae dentro de ese rango." : "queda fuera de ese rango.") +
        " Las coberturas y resoluciones difieren. El USGS usa lluvia de WorldClim y nivel freático de Fan et al. (2013) celda por celda, sus propias capas de ríos y costa, una malla de 500 m y también la parte de Colombia. Para el resultado de un sitio, usa la lluvia y el nivel freático reales de ese lugar.</p>";
    }

    // Vs30: las dos formas de leer la tabla contra el del ShakeMap.
    function compara(modo) {
      var nn = 0, n25 = 0, ncl = 0, rs = [];
      C.forEach(function (x) {
        if (!(x.sv > 0)) return;
        var v = M.vs30Pendiente(x.g, "activo", modo).vs30, q = v / x.sv;
        nn++; rs.push(q);
        if (Math.abs(q - 1) <= 0.25) n25++;
        if (M.vs30Pendiente(x.g, "activo").i === claseDeVs(x.sv)) ncl++;
      });
      rs.sort(function (a, b) { return a - b; });
      return { n: nn, med: rs.length ? (rs[Math.floor((nn - 1) / 2)] + rs[Math.floor(nn / 2)]) / 2 : NaN, p25: 100 * n25 / nn, pcl: 100 * ncl / nn };
    }
    if (!g.svel) return h + "<p>El archivo no contiene SVEL. No se puede comparar Vs30.</p>";
    var A = compara("medio"), B = compara("interpolado");
    h += "<h3>Vs30 de las capas contra el del ShakeMap</h3>";
    h += "<div class='tabla'><table><thead><tr><th>Vs30 desde la pendiente</th><th class='num'>Mediana aquí / USGS</th><th class='num'>Dentro de ±25 %</th></tr></thead><tbody>" +
      "<tr><td>Punto medio de cada rango</td><td class='num'>" + f(A.med, 2) + "</td><td class='num'>" + pct(A.p25) + "</td></tr>" +
      "<tr><td>Interpolado dentro del rango</td><td class='num'>" + f(B.med, 2) + "</td><td class='num'>" + pct(B.p25) + "</td></tr></tbody></table></div>";
    h += "<p>En " + A.n.toLocaleString("es") + " celdas de Ecuador; el " + pct(A.pcl) + " cae en el mismo rango de pendiente de Wald y Allen que el Vs30 del USGS.</p>";
    h += "<p class='nota'>El Vs30 del ShakeMap viene del mapa global del USGS, que en lugares sin mapas locales también parte de la pendiente; las diferencias reflejan sobre todo el modelo de elevación y la forma de asignar el valor dentro de cada rango.</p>";
    return h;
  }
  // Los 55 desplazamientos laterales de Chunga et al. (2019) contra el resto del terreno sacudido.
  function inventario(g) {
    var M = ctx.M, SH = ctx.SH, S = ctx.S(), I = window.INVENTARIO, opc = M.opcionesTopes(S.topes, S.p5), h = "", u = null;
    function valor(modelo) {
      return function (c) {
        var a = SH.valor(g, "pga", c.lon, c.lat); if (a === null) return null;
        var b = { pgv: SH.valor(g, "pgv", c.lon, c.lat), pga: a, mw: g.evento.mw, vs30: M.vs30Pendiente(c.grad, "activo", S.vsmodo).vs30, precip: S.precip, wtd: S.wtd,
                  dw: Math.min(c.drio, c.dcosta), dr: c.drio, dc: c.dcosta, pendiente: M.gradosDeGradiente(c.grad) };
        return { pga: a, lse: (modelo === "usgs" ? M.usgs(b, opc) : modelo === "general" ? M.zhuGeneral(b) : M.zhuCostero(b)).LSE };
      };
    }
    function de100(x) { return isFinite(x) ? Math.round(100 * x) : "—"; }
    [["usgs", "Adaptación local del USGS"], ["general", "Zhu et al. (2017), general"], ["costero", "Zhu et al. (2017), costero"]].forEach(function (k) {
      var r = I.comparar(ctx.capas, valor(k[0])); if (k[0] === "usgs") u = r;
      h += "<tr><td>" + k[1] + "</td><td class='num'>" + de100(r.fondo) + "</td><td class='num'>" + de100(r.fondoCerca) + "</td><td class='num'>" + de100(r.contraOtros) + "</td><td class='num'>" + de100(r.contraOtrosCerca) + "</td></tr>";
    });
    if (!u.sitios || !u.celdas) return "";
    return "<h3>Contra un inventario de campo</h3><p>Se comparan " + u.sitios + " desplazamientos laterales anotados en el campo (<a href='https://doi.org/10.3390/geosciences9090371'>Chunga et al., 2019</a>) con las " + u.celdas.toLocaleString("es") +
      " celdas de Ecuador sacudidas con 0.1 g o más, y con los otros " + u.otros + " deslizamientos del mismo inventario. La cifra dice en cuántos de cada 100 pares el modelo le da más área licuada al sitio con desplazamiento lateral. Al azar serían 50.</p>" +
      "<div class='tabla'><table><thead><tr><th>Modelo</th><th class='num'>Frente a cualquier celda</th><th class='num'>Con la mejor de las 9 celdas</th><th class='num'>Frente a otros deslizamientos</th><th class='num'>Con la mejor de las 9 celdas</th></tr></thead><tbody>" + h + "</tbody></table></div>" +
      "<p>La sacudida sola (PGA) da " + de100(u.fondoPga) + " de 100 frente a cualquier celda: buena parte del acierto viene de estar cerca de la ruptura. El modelo dice poco sobre el punto exacto.</p>" +
      "<p class='nota'>El inventario sigue carreteras y costa, y no todo desplazamiento lateral prueba licuefacción. Un sitio sin anotar no es un sitio sin daño.</p>";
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
