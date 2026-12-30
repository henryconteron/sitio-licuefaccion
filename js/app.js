/* Interfaz de Suelo y licuefacción. Cálculos en modelos.js, capas.js y shakemap.js. */
(function () {
  "use strict";
  var M = window.MOD, CP = window.CAPAS, SH = window.SHAKE;
  var CLAVE = "sitio-licuefaccion-v1";
  var REVISION = "ecuador-2";
  var HUELLA = "707b3aae1ec2479ce0d0b929cf45344217d2795ba37e8b7f9b072f33e520a9a8";
  var privado = false, xmlEsperado = "", errorEnlace = "", errorCapas = "", avisoConsulta = "";
  // El cálculo pertenece a esta entrada del historial. Una URL nueva no hereda el último fragmento.
  var hashCalculo = history.state && history.state.calculo || "";
  if (location.hash.startsWith("#calculo=")) {
    hashCalculo = location.hash;
    history.replaceState({ calculo: hashCalculo }, "", location.pathname + location.search + "#ficha-licuefaccion");
  } else marcarEntrada();
  // Cada entrada del historial dice a qué cálculo pertenece; vacío es el sitio propio.
  function marcarEntrada() { history.replaceState({ calculo: hashCalculo }, ""); }
  var ESCENARIO = "https://henryconteron.github.io/escenario-sismico/";

  // ---------------------------------------------------------------- utilidades
  function $(id) { return document.getElementById(id); }
  function numero(texto) {
    if (typeof texto === "number") return Number.isFinite(texto) ? texto : NaN;
    if (typeof texto !== "string" || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(texto.trim())) return NaN;
    return Number(texto);
  }
  function num(id) { return numero($(id).value); }
  function f(x, d) { return (x === null || x === undefined || !isFinite(x)) ? "—" : x.toFixed(d); }
  // Conservar el lado del corte al redondear y distinguir un positivo pequeño de cero.
  function medida(x, corte, dec) {
    var valor = f(x, dec);
    if (x > 0 && (+valor === 0 || (+valor === corte && x !== corte))) return String(+x.toPrecision(6) === corte ? x : +x.toPrecision(6));
    return valor;
  }
  function probabilidad(x) {
    if (x > 0 && x < 0.005) return "&lt; 0.005";
    if (x >= 0.995 && x < 1) return "&gt; 0.99";
    if (x !== null && x < S.umbral && +f(x, 2) === S.umbral) return "&lt; " + S.umbral;
    return f(x, 2);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pct(x) { if (x === null || !isFinite(x)) return "—"; return x < 0.1 ? "< 0.1 %" : (x < 10 ? x.toFixed(1) : x.toFixed(0)) + " %"; }
  function nota(txt) {
    var n = $("i-nota");
    n.textContent = txt; n.classList.toggle("oculta", !txt);
    if (txt) setTimeout(function () { if (n.textContent === txt) { n.textContent = ""; n.classList.add("oculta"); } }, 5000);
  }

  // ---------------------------------------------------------------- pestañas
  function abrir(panel, sinPaso) {
    document.querySelectorAll(".pestanas button").forEach(function (x) {
      var a = x.dataset.panel === panel;
      x.classList.toggle("activa", a); x.setAttribute("aria-selected", a ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (x) { x.classList.toggle("activo", x.id === panel); });
    Marco.detalle(panel, sinPaso);
    // El mapa se crea al abrirlo: hasta entonces no se pide nada a otros sitios.
    if (panel === "mapa-zona" && window.L) {
      if (!mapa) { crearMapa(); marcarEvento(); render(); dibujarCapa(); }
      setTimeout(function () { mapa.invalidateSize(); }, 50);
    }
    if (panel === "metodologia") {
      if (window.METODO && !$("metodo").dataset.listo) { window.METODO.render($("metodo")); $("metodo").dataset.listo = "1"; }
      if (window.VALID && !$("val-codigo").dataset.listo) { window.VALID.render($("val-codigo")); $("val-codigo").dataset.listo = "1"; }
    }
  }
  document.querySelectorAll(".pestanas button").forEach(function (b) {
    b.addEventListener("click", function () { abrir(b.dataset.panel); });
  });

  // ---------------------------------------------------------------- estado
  // Valores de partida para que siempre haya algo que calcular. «puesto» anota cuáles cambió la persona.
  var INICIAL = {
    v: 2, puesto: {}, ej: false,
    nombre: "Portoviejo", lon: -80.455, lat: -1.055, modo: "manual", mw: 7.8, pga: 0.35, pgv: 40, pgvest: false,
    evento: "us20005j32", precip: 700, wtd: 3, dr: null, dc: null,
    costa: true, vsmodo: "medio", vsmed: null, modelo: "usgs", umbral: 0.4, topes: "rb20", p5: true, capa: "vs30",
    sondeo: "", er: 60, g1: 18, g2: 19.5
  };
  // Perforación inventada para probar la página.
  var EJ_SONDEO = "1.5; 5; 15; arena\n3; 7; 10; arena\n4.5; 6; 8; arena\n6; 9; 5; arena\n7.5; 4; 85; arcilla\n9; 14; 12; arena\n10.5; 22; 6; arena\n12; 31; 5; arena";
  var S = JSON.parse(JSON.stringify(INICIAL));
  var campos = {
    lon: "s-lon", lat: "s-lat", mw: "f-mw", pga: "f-pga", pgv: "f-pgv",
    precip: "a-precip", wtd: "a-wtd", vsmed: "o-vsmed", dr: "a-dr", dc: "a-dc", er: "b-er", g1: "b-g1", g2: "b-g2"
  };
  function cambiarSitio(lon, lat) {
    if (lon === S.lon && lat === S.lat) return;
    $("i-consentir").checked = false;
    if (S.vsmed > 0) nota("Se retiró el Vs30 medido al cambiar de sitio.");
    S.lon = lon; S.lat = lat;
    S.dr = S.dc = S.vsmed = null;
    delete S.puesto.vs; delete S.puesto.agua;
    $("o-vsmed").value = "";
    $("a-dr").value = $("a-dc").value = "";
  }
  function marcas(p) {
    var limpio = {};
    ["lugar", "nombre", "vs", "lluvia", "freatico", "agua", "sacudida", "mw", "pga", "pgv", "sondeo", "ejemplo", "antiguo"].forEach(function (k) {
      if (p && p[k] === 1) limpio[k] = 1;
    });
    return limpio;
  }
  function origen(k) {
    if (S.modo === "shakemap") return "ShakeMap";
    if (k === "pgv" && S.pgvest) return "estimada de la PGA";
    if (S.puesto[k]) return "introducida o recibida por enlace";
    return S.puesto.antiguo ? "origen sin documentar" : "de partida";
  }
  function supuestos() {
    var p = S.puesto, faltan = [];
    if (!p.lugar) faltan.push("coordenadas");
    if (S.modo === "manual") {
      if (!p.mw) faltan.push("Mw");
      if (!p.pga) faltan.push("PGA");
      if (!S.pgvest && !p.pgv) faltan.push("PGV");
    }
    if (!p.lluvia) faltan.push("lluvia");
    if (!p.freatico) faltan.push("nivel freático");
    var nota = faltan.length ? (p.antiguo ? "Origen sin documentar en datos anteriores" : "Valores de partida") + " (" + faltan.join(", ") + "). " : "";
    return (nota + avisoConsulta).trim();
  }
  function leerGuardado() {
    var q = new URLSearchParams(location.search);
    try { privado = localStorage.getItem(CLAVE + "-privado") === "1"; } catch (e) { privado = true; }
    if (hashCalculo) {
      privado = true;
      try { abrirCalculo(); }
      catch (e) { errorEnlace = "El cálculo está incompleto o corresponde a otra versión. Reinicia para empezar."; }
      $("i-guardar").checked = false;
      return;
    }
    $("i-guardar").checked = !privado;
    // Un enlace de cálculo nunca hereda mediciones ni opciones de otra sesión.
    var parametros = ["lon","lat","mw","pga","pgv","precip","wtd","evento","nombre","vs30","vsmed"];
    var compartido = parametros.some(function (k) { return q.has(k); });
    if (parametros.some(function (k) { return q.getAll(k).length > 1; })) errorEnlace = "El enlace contiene parámetros repetidos. Reinicia o corrige el enlace.";
    if (q.has("lon") !== q.has("lat")) errorEnlace = "El enlace necesita las dos coordenadas, lon y lat. Reinicia o corrige el enlace.";
    if (q.has("vs30") || q.has("vsmed")) avisoConsulta = "La consulta no importa Vs30. Comprueba el suelo y, si lo mediste, introdúcelo en la ficha.";
    if (q.has("evento") && ["pga", "pgv", "mw"].some(function (k) { return q.has(k); })) avisoConsulta += " El evento sustituye la sacudida manual de la consulta.";
    if (compartido) { privado = true; $("i-guardar").checked = false; }
    if (!compartido && !privado) {
      try {
        var g = JSON.parse(localStorage.getItem(CLAVE) || "null");
        // La versión anterior podía guardar los valores de partida tal cual: esos no los puso la persona.
        if (g && typeof g === "object" && g.v !== 2) { if (Object.keys(INICIAL).every(function (k) { return k === "v" || k === "puesto" || k === "ej" || k === "capa" || g[k] === undefined || g[k] === INICIAL[k]; })) g = null; else g.puesto = { lugar: 1, vs: 1, freatico: 1, lluvia: 1, sacudida: 1 }; }
        if (g && typeof g === "object") {
          g.puesto = g.ej ? { ejemplo: 1 } : marcas(g.puesto);
          if (g.puesto.sacudida && !g.procedencia && !g.ej) g.puesto.antiguo = 1;
        }
        if (g && typeof g === "object") Object.keys(INICIAL).forEach(function (k) {
          if (g[k] === undefined) return;
          if (k === "topes" && g[k] === "oq" && !g.revision) { S.topes = "local2500"; return; }
          // Una corrección local necesita las dos coordenadas de su sitio.
          if ((k === "vsmed" || k === "dr" || k === "dc") &&
              !(Number.isFinite(numero(g.lon)) && Number.isFinite(numero(g.lat)))) return;
          if (campos[k]) {
            if (g[k] !== null || INICIAL[k] !== null) S[k] = numero(g[k]);
          } else if (typeof g[k] === typeof INICIAL[k]) S[k] = g[k];
        });
      } catch (e) { /* sin almacenamiento */ }
    }
    ["lon","lat","mw","pga","pgv","precip","wtd"].forEach(function (k) {
      if (q.has(k)) { S[k] = numero(q.get(k)); if (["mw","pga","pgv"].includes(k)) S.puesto[k] = 1; S.puesto[{ lon: "lugar", lat: "lugar", precip: "lluvia", wtd: "freatico" }[k] || "sacudida"] = 1; }
    });
    if (compartido) S.nombre = "Sitio compartido";
    if (q.has("nombre")) { S.nombre = q.get("nombre").slice(0, 40).trim() || "Sitio compartido"; S.puesto.nombre = 1; }
    if (q.has("evento")) { S.evento = q.get("evento").slice(0, 30); S.modo = "shakemap"; S.puesto.sacudida = 1; }
    if (S.modo !== "shakemap") S.modo = "manual";
    var opciones = { modelo: "o-modelo", topes: "o-topes", vsmodo: "o-vsmodo", umbral: "o-umbral", capa: "m-capa" };
    Object.keys(opciones).forEach(function (k) {
      if (!Array.from($(opciones[k]).options).some(function (op) { return op.value === String(S[k]); })) S[k] = INICIAL[k];
    });
  }
  function validar() {
    var valido = !errorEnlace;
    Object.keys(campos).forEach(function (k) {
      var input = $(campos[k]), valor = S[k];
      var manual = k === "pga" || k === "pgv" || k === "mw";
      var omitir = (manual && S.modo !== "manual") || (k === "pgv" && S.pgvest);
      var error = !omitir && valor !== null && (!Number.isFinite(valor) || valor < Number(input.min) || valor > Number(input.max));
      var aviso = $(input.id + "-error");
      if (error && !aviso) {
        aviso = document.createElement("small");
        aviso.id = input.id + "-error"; aviso.className = "aviso";
        input.insertAdjacentElement("afterend", aviso);
        input.setAttribute("aria-describedby", aviso.id);
      }
      if (aviso) aviso.textContent = error ? "Introduce un valor entre " + input.min + " y " + input.max +
        (k === "pga" ? " g. Por ejemplo, 35 %g equivale a 0,35 g." : ".") : "";
      if (aviso) aviso.hidden = !error;
      input.setAttribute("aria-invalid", error ? "true" : "false");
      if (error) valido = false;
    });
    return valido;
  }
  function guardar() {
    if (privado || S.ej || !validar()) return;
    if (!Object.keys(S.puesto).length) {
      try { localStorage.removeItem(CLAVE); } catch (e) { nota("No se pudo retirar el sitio guardado."); }
      return;
    }
    try { localStorage.setItem(CLAVE, JSON.stringify(Object.assign({ revision: REVISION, procedencia: 1 }, S))); }
    catch (e) { nota("No se pudo guardar el sitio en este navegador."); }
  }

  // ---------------------------------------------------------------- datos
  var K = null, SM = null, mapa = null, marca = null, capaRaster = null, marcoSM = null, leyenda = null;

  function sitioActual() {
    if (!K) return null;
    var c = K.puntoTierra(S.lon, S.lat, S.costa);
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
      return { pga: a, pgv: v, mw: SM.evento.mw, svel: SH.valor(SM, "svel", lon, lat), fuente: "shakemap" };
    }
    var pgv = S.pgvest ? M.pgvDePga(S.pga) : S.pgv;
    return { pga: S.pga, pgv: pgv, mw: S.mw, estimada: S.pgvest, fuente: "manual", origenPgv: origen("pgv") };
  }

  function evaluar(st, sa) {
    var base = { pgv: sa.pgv, pga: sa.pga, mw: sa.mw, vs30: st.vs30, precip: S.precip, wtd: S.wtd, dw: st.dw, dr: st.dr, dc: st.dc, pendiente: st.pend };
    return {
      usgs: M.usgs(base, M.opcionesTopes(S.topes, S.p5)),
      general: M.zhuGeneral(base),
      costero: M.zhuCostero(base)
    };
  }

  // Lo que da el modelo elegido en las celdas de al lado, con su propio terreno. El sitio puede caer junto al
  // valle o al relleno donde sí hay suelo blando, y una celda de casi 1 km no lo distingue.
  function vecindad() {
    var st = K && sitioActual(), sa = sacudidaEn(S.lon, S.lat);
    if (!st || st.fuera || !sa || sa.fuera || !window.INVENTARIO) return null;
    var P = [], L = [];
    window.INVENTARIO.vecinas(K, st.celda.i).forEach(function (i) {
      var c = K.celda(i), a = S.modo === "shakemap" ? sacudidaEn(c.lon, c.lat) : sa;
      if (!a || a.fuera) return;
      var z = evaluar({ vs30: M.vs30Pendiente(c.grad, "activo", S.vsmodo).vs30, dr: c.drio, dc: c.dcosta, dw: Math.min(c.drio, c.dcosta), pend: M.gradosDeGradiente(c.grad) }, a)[S.modelo];
      if (z.P !== null) { P.push(z.P); L.push(z.LSE); }
    });
    if (P.length < 2) return null;
    return { n: P.length, P: [Math.min.apply(null, P), Math.max.apply(null, P)], LSE: [Math.min.apply(null, L), Math.max.apply(null, L)] };
  }

  // ---------------------------------------------------------------- formulario
  function aFormulario() {
    $("s-costa").checked = S.costa;
    $("s-nombre").value = S.nombre; $("s-lon").value = S.lon; $("s-lat").value = S.lat;
    $("f-mw").value = S.mw; $("f-pga").value = S.pga; $("f-pgv").value = S.pgv; $("f-pgvest").checked = !!S.pgvest;
    $("f-evento").value = S.evento; $("a-precip").value = S.precip; $("a-wtd").value = S.wtd;
    $("o-vsmodo").value = S.vsmodo; $("o-vsmed").value = S.vsmed === null ? "" : S.vsmed;
    if (S.dr !== null) $("a-dr").value = S.dr;
    if (S.dc !== null) $("a-dc").value = S.dc;
    $("o-modelo").value = S.modelo; $("o-umbral").value = String(S.umbral);
    $("o-topes").value = S.topes; $("o-p5").checked = !!S.p5; $("m-capa").value = S.capa;
    document.querySelectorAll("#f-modo button").forEach(function (b) { b.classList.toggle("activa", b.dataset.modo === S.modo); });
    $("b-manual").classList.toggle("oculto", S.modo !== "manual");
    $("b-shakemap").classList.toggle("oculto", S.modo !== "shakemap");
    $("f-pgv").disabled = !!S.pgvest;
    if ($("b-sondeo").value !== S.sondeo) $("b-sondeo").value = S.sondeo;
    $("b-er").value = S.er; $("b-g1").value = S.g1; $("b-g2").value = S.g2;
  }

  function desdeFormulario() {
    S.costa = $("s-costa").checked;
    S.nombre = $("s-nombre").value.trim() || "Sitio";
    cambiarSitio(num("s-lon"), num("s-lat"));
    ["mw", "pga", "pgv", "precip", "wtd", "er", "g1", "g2"].forEach(function (k) { S[k] = num(campos[k]); });
    S.sondeo = $("b-sondeo").value.slice(0, 4000);
    S.pgvest = $("f-pgvest").checked;
    S.evento = $("f-evento").value.trim();
    S.vsmodo = $("o-vsmodo").value;
    var med = $("o-vsmed");
    S.vsmed = med.value === "" && !med.validity.badInput ? null : num("o-vsmed");
    S.modelo = $("o-modelo").value; S.umbral = parseFloat($("o-umbral").value);
    S.topes = $("o-topes").value; S.p5 = $("o-p5").checked; S.capa = $("m-capa").value;
  }

  // ---------------------------------------------------------------- resultados
  var NOMBRES = { usgs: "Adaptación local de Ground Failure", general: "Zhu et al. (2017) general", costero: "Zhu et al. (2017) costero · exploratorio" };
  var CORTES = {
    pgv: "PGV menor que 3 cm/s: el modelo asigna 0.",
    vs30: "Vs30 mayor que 620 m/s: suelo firme o roca, el modelo asigna 0.",
    pga: "PGA menor que 0.1 g: la adaptación local asigna 0.",
    pendiente: "Pendiente mayor que 5°: la adaptación local excluye la celda si el filtro está activo."
  };
  function etiqueta(P) {
    return P >= S.umbral ? "<span class='etiqueta alta'>sobre el umbral</span>" : "";
  }

  // La perforación usa el agua y la sacudida del sitio. Sin datos devuelve null.
  function sondeo() {
    if (!S.sondeo.trim() || !validar()) return null;
    var l = window.SPT.leer(S.sondeo), sa = sacudidaEn(S.lon, S.lat); if (!l.filas.length || !sa || sa.fuera || !(sa.pga > 0)) return { filas: l.filas, errores: l.errores, r: null, sinSacudida: !!l.filas.length };
    return { filas: l.filas, errores: l.errores, mw: sa.mw, pga: sa.pga, r: window.SPT.perfil(l.filas, { wtd: S.wtd, amax: sa.pga, mw: sa.mw, er: S.er, g1: S.g1, g2: S.g2 }) };
  }
  function avisosSondeo(x) {
    var a = x.errores.slice(), sin = x.filas.filter(function (z) { return z.fc === null && !z.arcilla; }).length;
    if (!S.puesto.freatico) a.push("El nivel del agua es un valor de partida: pon el que se midió en la perforación.");
    if (S.modo === "manual" && !(S.puesto.pga && S.puesto.mw)) a.push("La sacudida es un valor de partida: pon la PGA en la superficie y la magnitud.");
    if (sin) a.push((sin > 1 ? sin + " capas no tienen" : "Una capa no tiene") + " porcentaje de finos: se toma 0 %, el lado prudente.");
    if (x.filas.some(function (z) { return z.rechazo; })) a.push("El rechazo se toma como 50 golpes.");
    if (x.r && !x.r.completo && x.r.lpi > 0) a.push("La perforación llega a " + x.r.hondo.toFixed(1) + " m y el índice LPI suma hasta 20 m: puede ser mayor.");
    return a;
  }
  function numFS(c) { return c.fs === null ? "—" : c.fs > 3 ? "más de 3" : c.fs.toFixed(2); }
  function pintarSondeo() {
    var x = sondeo(), h = "";
    if (!x) h = "<p class='nota'>Pega los golpes de tu perforación para ver qué capas se licuarían.</p>";
    else {
      if (x.r) h += "<div class='res-grande'><div><b>" + x.r.lpi.toFixed(1) + "</b> <span>índice LPI, posibilidad " + x.r.clase + " de ver daños en la superficie</span></div></div><div class='tabla' tabindex='0' role='region' aria-label='Capas, se desliza de lado'><table><thead><tr><th class='num'>Hondura (m)</th><th class='num'>Golpes</th><th class='num'>Finos (%)</th><th class='num'>(N₁)₆₀cs</th><th class='num'>CSR</th><th class='num'>Factor de seguridad</th><th class='num'>Probabilidad</th><th></th></tr></thead><tbody>" +
        x.r.capas.map(function (c) { var ok = c.fs !== null; return "<tr><td class='num'>" + c.z + "</td><td class='num'>" + c.n + "</td><td class='num'>" + (c.fc === null ? "—" : c.fc) + "</td><td class='num'>" + (ok ? c.n1cs.toFixed(1) : "—") + "</td><td class='num'>" + (ok ? c.csr.toFixed(3) : "—") + "</td><td class='num'>" + numFS(c) + "</td><td class='num'>" + (ok ? probabilidad(c.pl) : "—") + "</td><td>" + { licua: "<span class='etiqueta alta'>se licúa</span>", resiste: "", seca: "sobre el agua", arcilla: "no se evalúa" }[c.estado] + "</td></tr>"; }).join("") + "</tbody></table></div>";
      else if (x.sinSacudida) h += "<p class='aviso'>Falta la sacudida en este sitio.</p>";
      h += avisosSondeo(x).map(function (a) { return "<p class='aviso'>" + esc(a) + "</p>"; }).join("");
      h += "<p class='nota'>Con Mw " + (x.mw ? f(x.mw, 1) + ", PGA " + f(x.pga, 3) + " g" : "—") + " y el agua a " + S.wtd + " m. Un factor menor que 1 significa que la capa se licuaría con la curva de diseño, que deja un 15 % de probabilidad de licuarse justo en 1. No reemplaza un estudio geotécnico.</p>";
    }
    $("b-res").innerHTML = h;
  }

  function render() {
    pintarSondeo();
    if (!validar()) {
      actualizarEnlaceEscenario(null);
      $("s-cifras").textContent = $("s-avisos").textContent = "";
      $("r-suelo").textContent = "";
      $("r-res").textContent = errorEnlace || "Revisa los campos indicados antes de calcular.";
      dibujarCapa();
      return;
    }
    var st = sitioActual();
    actualizarEnlaceEscenario(st);
    if (!K) { $("r-res").innerHTML = "<p class='nota'>Cargando las capas…</p>"; return; }
    if (marca) marca.setLatLng([S.lat, S.lon]);
    if (st.fuera) {
      $("a-dr").value = $("a-dc").value = "";
      $("s-cifras").innerHTML = "";
      $("s-avisos").textContent = "Sin terreno válido en este punto. Comprueba la cobertura continental o la opción de tierra cercana.";
      $("r-res").innerHTML = $("r-suelo").innerHTML = ""; return;
    }
    var c = st.celda;
    $("a-dr").value = S.dr === null ? f(st.dr, 1) : S.dr;
    $("a-dc").value = S.dc === null ? f(st.dc, 1) : S.dc;
    $("s-cifras").innerHTML =
      cifra("Elevación", c.elev + " m") + cifra("Pendiente", f(st.pend, 2) + "°", "gradiente " + st.grad.toPrecision(2)) +
      cifra("Río más cercano", (st.drMas ? "> " : "") + f(st.dr, 1) + " km") + cifra("Costa", f(st.dc, 1) + " km");
    var avisos = [];
    if (!window.crypto || !crypto.subtle) avisos.push("Este navegador no permite verificar la huella de la malla. Abre la aplicación con HTTPS para reproducir el cálculo.");
    if (c.region === 2) avisos.push("Este punto está fuera de Ecuador; las capas llegan hasta ahí pero el mapa y la validación se centran en Ecuador.");
    avisos.push("Celda " + c.i + " · centro " + f(c.lon, 5) + "°, " + f(c.lat, 5) + "° · a " + f(c.distanciaKm, 2) + " km del punto.");
    if (c.sustituida) avisos.push("El punto cae en el mar. El suelo se toma de tierra cercana y la sacudida en las coordenadas solicitadas. Puedes desactivar esta sustitución.");
    $("s-avisos").innerHTML = avisos.map(function (a) { return "<p class='nota'>" + esc(a) + "</p>"; }).join("");

    var sa = sacudidaEn(S.lon, S.lat), h = "";
    $("r-titulo").textContent = "Resultados: " + S.nombre;
    h += "<div class='res-grande'><div><b>" + medida(st.vs30, 620, 0) + " m/s</b> <span>Vs30" + (st.medido ? " medido" : " estimado") + "</span></div>";
    if (!st.medido) h += "<div><span>Clase NEHRP " + st.wa.clase + " · rango " + st.wa.min + "–" + (isFinite(st.wa.max) ? st.wa.max : "más") + " m/s según la pendiente</span></div>";
    h += "</div>";
    if (!st.medido) h += "<p class='nota'>" + (S.vsmodo === "interpolado" ? "Interpolado dentro del rango (Allen y Wald, 2007)" : "Punto medio del rango (Wald y Allen, 2007)") + ", régimen tectónico activo. Es un indicador regional: dentro de un mismo rango de pendiente el Vs30 real puede variar mucho, y en valles estrechos o rellenos artificiales puede estar muy errado.</p>";

    $("r-suelo").innerHTML = h; h = "";
    if (!sa) {
      h += "<p class='aviso'>Carga un ShakeMap para calcular la licuefacción en este sitio.</p>";
    } else if (sa.fuera) {
      h += "<p class='aviso'>El sitio está fuera del área del ShakeMap cargado.</p>";
    } else {
      var r = evaluar(st, sa);
      h += "<h3>Licuefacción</h3>";
      if (supuestos()) h += "<p class='aviso'>" + esc(supuestos()) + "</p>";
      h += "<p class='nota'>Sacudida: PGA " + medida(sa.pga, 0.1, 3) + " g · PGV " + medida(sa.pgv, 3, 1) + " cm/s" + (sa.estimada ? " (estimada desde la PGA)" : "") + " · Mw " + f(sa.mw, 1) +
        (sa.fuente === "shakemap" ? " · ShakeMap " + esc(identidad(SM)) : "") + ".</p>";
      h += "<div class='tabla'><table><thead><tr><th>Modelo</th><th class='num'>Probabilidad</th><th class='num'>Área licuada</th><th></th></tr></thead><tbody>";
      ["usgs", "general", "costero"].forEach(function (k) {
        var x = r[k];
        h += "<tr" + (k === S.modelo ? " class='sel'" : "") + "><td>" + NOMBRES[k] + (k === S.modelo ? " ★" : "") + "</td><td class='num'>" + probabilidad(x.P) +
          "</td><td class='num'>" + pct(x.LSE) + "</td><td>" + etiqueta(x.P) + "</td></tr>";
      });
      h += "</tbody></table></div>";
      var cortes = {};
      ["usgs", "general", "costero"].forEach(function (k) { if (r[k].corte) cortes[r[k].corte] = 1; });
      Object.keys(cortes).forEach(function (k) { h += "<p class='nota'>" + CORTES[k] + "</p>"; });
      h += "<p class='nota'>P es la probabilidad condicional del modelo regional. LSE es el porcentaje esperado de la celda con manifestaciones superficiales. No hay calibración puntual en Ecuador. Un guion indica exclusión. El umbral P ≥ " + S.umbral + " sirve para comparar sitios.</p>";
      h += "<p class='nota'>Usa el general para comparación regional. El costero es exploratorio salvo que las manifestaciones del evento se concentren en promedio a menos de 20 km de la costa.</p>";
      h += "<p class='nota'>Adaptación local · " + esc($("o-topes").selectedOptions[0].textContent) +
        ". Lluvia efectiva " + r.usgs.precipUsada + " mm. PGV " + f(r.usgs.pgvUsada, 2) +
        " cm/s antes de aplicar el factor " + f(r.usgs.factor, 4) + ". El corte de 3 cm/s se aplica antes de escalar.</p>";
      var v = vecindad();
      if (v) h += "<p>En las " + v.n + " celdas evaluables de alrededor, contando la del sitio, la probabilidad del modelo marcado va de " + probabilidad(v.P[0]) + " a " + probabilidad(v.P[1]) + " y el área licuada de " + pct(v.LSE[0]) + " a " + pct(v.LSE[1]) + ". Mira las dos cifras: en Pedernales 2016 el modelo acertó más con el valor mayor de los alrededores que con el de la celda exacta.</p>";
      if (r[S.modelo].P !== null) h += sensibilidad(st, sa);
    }
    h += "<p><a class='boton suave mini' href='" + esc(enlaceEscenario(st)) + "' target='_blank' rel='noopener'>Abrir este sitio en el escenario sísmico</a></p>";
    h += "<p class='nota'>" + avisoEscenario() + "</p>";
    $("r-res").innerHTML = h;
  }

  function cifra(t, v, sub) { return "<div class='cifra'><span>" + t + "</span><b>" + v + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; }

  // Cuánto cambia la probabilidad del modelo elegido con las entradas más inciertas.
  function filasSensibles(st, sa) {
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
    if (!st.medido) filas.push([st.wa.min === 0 ? "Vs30 de prueba 150 y 180 m/s" : !isFinite(st.wa.max) ? "Vs30 de referencia 760 m/s en ambos casos" : "Vs30 en los extremos de su rango", con({ st: { vs30: Math.max(st.wa.min, 150) } }), con({ st: { vs30: isFinite(st.wa.max) ? st.wa.max : 760 } })]);
    filas.push(["PGV × 0.5 y × 2", con({ sa: { pgv: sa.pgv / 2 } }), con({ sa: { pgv: sa.pgv * 2 } })]);
    filas.push(["Lluvia ± 500 mm", con({ S: { precip: Math.max(0, S.precip - 500) } }), con({ S: { precip: S.precip + 500 } })]);
    filas.push(["Nivel freático 1 m y 10 m", con({ S: { wtd: 1 } }), con({ S: { wtd: 10 } })]);
    filas.push(["Río a 0 km y al doble", con({ st: { dr: 0 } }), con({ st: { dr: st.dr * 2 } })]);
    return filas;
  }
  function sensibilidad(st, sa) {
    var base = evaluar(st, sa)[S.modelo].P, filas = filasSensibles(st, sa);
    var h = "<details class='desplegable'><summary>¿Cuánto cambia con las entradas inciertas?</summary>" +
      "<p class='nota'>Probabilidad del modelo marcado con ★ (" + probabilidad(base) + ") al mover una entrada a la vez.</p>" +
      "<div class='tabla'><table><thead><tr><th>Entrada</th><th class='num'>Bajo</th><th class='num'>Alto</th></tr></thead><tbody>";
    filas.forEach(function (r) { h += "<tr><td>" + r[0] + "</td><td class='num'>" + probabilidad(r[1]) + "</td><td class='num'>" + probabilidad(r[2]) + "</td></tr>"; });
    return h + "</tbody></table></div></details>";
  }

  function avisoEscenario() {
    return "Al abrir el enlace se envían nombre, coordenadas y Vs30. Escenario acepta de 150 a 1500 m/s y lo recibe como estimado. Si lo mediste, vuelve a marcarlo allí.";
  }
  function enlaceEscenario(st) {
    var vs = st.vs30;
    var nom = (S.nombre || "Sitio").replace(/[;,]/g, " ").trim() || "Sitio";
    return ESCENARIO + "?sitios=" + encodeURIComponent([nom, S.lon, S.lat, vs, "auto"].join(","));
  }
  function actualizarEnlaceEscenario(st) {
    if (st && !st.fuera) $("f-escenario").href = enlaceEscenario(st);
    else $("f-escenario").removeAttribute("href");
  }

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
    mapa = L.map("mapa", { zoomControl: true }).setView(validar() ? [S.lat, S.lon] : [INICIAL.lat, INICIAL.lon], 9);
    var bases = {
      "Sin fondo externo": L.layerGroup(),
      "OpenStreetMap": L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>colaboradores de OpenStreetMap</a>" }),
      "Topográfico (OpenTopoMap)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 17, attribution: "Mapa &copy; <a href='https://opentopomap.org/about'>OpenTopoMap</a> (<a href='https://creativecommons.org/licenses/by-sa/3.0/'>CC BY-SA 3.0</a>) · <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> · SRTM" }),
      "Satélite (Esri)": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19, attribution: "Imágenes &copy; <a href='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'>Esri, Vantor, Earthstar Geographics y comunidad SIG</a>" })
    };
    bases["OpenStreetMap"].addTo(mapa);
    L.control.layers(bases, null, { collapsed: true }).addTo(mapa);
    L.control.scale({ imperial: false }).addTo(mapa);
    leyenda = L.control({ position: "bottomright" });
    leyenda.onAdd = function () { var d = L.DomUtil.create("div", "leyenda-mapa"); d.id = "leyenda"; return d; };
    leyenda.addTo(mapa);
    marca = L.marker(mapa.getCenter()).addTo(mapa);
    mapa.on("click", function (e) {
      cambiarSitio(+e.latlng.lng.toFixed(4), +e.latlng.lat.toFixed(4)); S.puesto.lugar = 1; S.ej = false;
      if (S.nombre === INICIAL.nombre || /^Sitio( \d+)?$/.test(S.nombre)) S.nombre = "Sitio";
      aFormulario(); guardar(); render(); redibujar();
    });
  }

  // Cada píxel de una tesela se asigna por su centro a la celda geográfica.
  // Se conserva el ráster original de colores. Solo se reproyecta la vista.
  function capaProyectada(m, colores) {
    var capa = L.gridLayer({ pane: "overlayPane", tileSize: 256, maxZoom: 19, noWrap: true, interactive: false,
      bounds: [[m.lat1 - m.nr*m.d, m.lon0], [m.lat1, m.lon0 + m.nc*m.d]] });
    capa.createTile = function (coord) {
      var canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      canvas.className = "capa-raster";
      var ctx = canvas.getContext("2d"), img = ctx.createImageData(256, 256);
      var mundo = 256 * Math.pow(2, coord.z), cols = new Int32Array(256);
      var origen = (m.lon0 + m.d / 2 + 180) / 360 * mundo;
      for (var x = 0; x < 256; x++) {
        var lon = (coord.x * 256 + x + 0.5) * 360 / mundo - 180;
        cols[x] = Math.floor((lon - m.lon0) / m.d);
      }
      for (var y = 0; y < 256; y++) {
        var inicio = K.indiceMercator(origen, coord.y * 256 + y + 0.5, mundo);
        if (inicio < 0) continue;
        for (var j = 0; j < 256; j++) {
          if (cols[j] < 0 || cols[j] >= m.nc) continue;
          var desde = (inicio + cols[j]) * 4, hasta = (y * 256 + j) * 4;
          for (var k = 0; k < 4; k++) img.data[hasta+k] = colores[desde+k];
        }
      }
      ctx.putImageData(img, 0, 0);
      return canvas;
    };
    return capa;
  }
  function dibujarCapa() {
    if (!K || !mapa) return;
    if (capaRaster) { mapa.removeLayer(capaRaster); capaRaster = null; }
    if (!validar()) { $("leyenda").innerHTML = ""; $("m-nota").textContent = ""; return; }
    var capa = S.capa, m = K.meta, n = m.nc * m.nr;
    if (capa === "ninguna") { $("leyenda").innerHTML = ""; $("m-nota").textContent = ""; return; }
    var d = new Uint8ClampedArray(n * 4);
    var htot = 0, evaluables = 0, area0 = Math.pow(m.d * 111.195, 2);
    var liq = capa === "P" || capa === "LSE";
    var uniforme = liq ? sacudidaEn(S.lon, S.lat) : null;
    if (liq && S.modo === "shakemap" && !SM) {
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
        if (!sa || sa.fuera) { d.set([133,147,164,125],4*i); continue; }
        var vs = M.vs30Pendiente(g, "activo", S.vsmodo).vs30;
        var drr = K.drio[i] / 10, dcc = K.dcosta[i] / 10, pd = M.gradosDeGradiente(g);
        var base = { pgv: sa.pgv, pga: sa.pga, mw: sa.mw, vs30: vs, precip: S.precip, wtd: S.wtd, dw: Math.min(drr, dcc), dr: drr, dc: dcc, pendiente: pd };
        var res = S.modelo === "usgs" ? M.usgs(base, M.opcionesTopes(S.topes, S.p5)) : S.modelo === "general" ? M.zhuGeneral(base) : M.zhuCostero(base);
        if (res.P === null) { d.set([94,73,130,155],4*i); continue; }
        evaluables++;
        htot += M.aporteArea(res, sa.pga, area0 * Math.cos(lat * Math.PI / 180));
        var bajo = capa === "P" ? res.P < 0.05 : res.LSE < 0.5;
        col = bajo ? [180,220,215] : PAL.seq[capa === "P" ? bin(res.P, CORTES_P) : bin(res.LSE, CORTES_L)];
        alfa = bajo ? 145 : 200;
      }
      if (!col) continue;
      d[4 * i] = col[0]; d[4 * i + 1] = col[1]; d[4 * i + 2] = col[2]; d[4 * i + 3] = alfa;
    }
    capaRaster = capaProyectada(m, d).addTo(mapa);
    leyendaDe(capa);
    var txt = {
      vs30: "Vs30 por rangos de pendiente de Wald y Allen (2007). Fuera de Ecuador se ve atenuado.",
      pend: "Pendiente del terreno en una malla de 30″, la misma con la que se estima el Vs30.",
      drio: "Distancia al río más cercano: red de drenaje calculada desde el relieve con el umbral de HydroSHEDS (100 celdas de 15″, unos 21 km² de cuenca)."
    }[capa];
    if (liq) {
      txt = NOMBRES[S.modelo] + ", lluvia " + S.precip + " mm y nivel freático " + S.wtd + " m en todo el mapa. ";
      txt += S.modo === "shakemap" ? "ShakeMap " + identidad(SM) +
        (evaluables ? ". Área equivalente en la cobertura evaluable de Ecuador (" + evaluables + " celdas, suma con PGA ≥ 0.1 g) " +
          (htot > 0 && htot < 0.5 ? "menos de 0.5" : htot.toFixed(0)) + " km²." : ". No hay celdas evaluables en Ecuador para calcular el área.")
        : "Con la sacudida del sitio en todo el mapa: sirve para comparar la susceptibilidad entre lugares, no es un escenario.";
    }
    if (liq && S.modelo === "usgs") txt += " " + $("o-topes").selectedOptions[0].textContent + ".";
    if (liq || capa === "vs30" || capa === "drio") txt += " El mapa regional usa capas originales. Vs30 medido y distancias corregidas solo afectan a la tabla del sitio.";
    if (liq && S.modelo === "costero") txt += " El modo costero es exploratorio.";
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
    if (capa === "P" || capa === "LSE") {
      h += "<div><i style='background:#b4dcd7'></i>" + (capa === "P" ? "P &lt; 0.05" : "LSE &lt; 0.5 %") + "</div>";
      if (S.modelo === "usgs" && S.p5) h += "<div><i style='background:#5e4982'></i>Excluida (&gt; 5°)</div>";
      h += "<div><i style='background:#8593a4'></i>Sin cobertura del evento</div>";
    }
    $("leyenda").innerHTML = h;
  }

  var tCapa = null;
  function redibujar() { clearTimeout(tCapa); tCapa = setTimeout(dibujarCapa, 120); }

  // ---------------------------------------------------------------- ShakeMap
  var turno = 0;
  function limpiarEvento(mensaje) {
    turno++;
    SM = null;
    if (marcoSM) { mapa.removeLayer(marcoSM); marcoSM = null; }
    $("f-sm-estado").textContent = mensaje;
    render(); dibujarCapa(); Marco.refrescar();
    return turno;
  }
  function descargar(id) {
    return SH.urlDeEvento(id).then(function (info) {
      return fetch(info.url).then(function (r) {
        if (!r.ok) throw new Error("El USGS respondió " + r.status + ".");
        return r.text();
      });
    }).then(leerConHuella);
  }
  function cargarShakemap(id, archivo) {
    var actual = limpiarEvento(archivo ? "Leyendo " + archivo.name + "…" : "Descargando el ShakeMap de " + id + "…");
    var carga = archivo ? archivo.text().then(leerConHuella) : descargar(id);
    return carga.then(function (g) {
      if (actual !== turno) return;
      if (xmlEsperado && xmlEsperado !== g.huella) throw new Error("La huella del XML difiere del cálculo compartido. Carga el archivo original.");
      xmlEsperado = "";
      g.archivo = archivo ? archivo.name : "";
      g.consulta = archivo ? "" : id;
      usarShakemap(g);
    }).catch(function (e) {
      if (actual !== turno) return;
      limpiarEvento("No se pudo leer el ShakeMap. " + (e.message || e));
      if (archivo) return;
      var enlace = document.createElement("a");
      enlace.href = "https://earthquake.usgs.gov/earthquakes/eventpage/" + encodeURIComponent(id) + "/shakemap/intensity";
      enlace.textContent = " Descargar grid.xml para cargarlo como archivo.";
      enlace.target = "_blank"; enlace.rel = "noopener";
      $("f-sm-estado").appendChild(enlace);
    });
  }
  function identidad(g) {
    return (g.evento.id || g.consulta || "Sin ID") + (g.version ? " · versión " + g.version : "") +
      (g.archivo ? " · archivo " + g.archivo : "");
  }
  // El recuadro del evento, si el mapa ya está abierto.
  function marcarEvento() {
    if (!mapa || !SM) return;
    try {
      if (marcoSM) mapa.removeLayer(marcoSM);
      marcoSM = L.rectangle([[SM.latMin, SM.lonMin], [SM.latMax, SM.lonMax]], { color: "#9a4a17", weight: 1, fill: false, dashArray: "4 4" }).addTo(mapa);
    } catch (e) { marcoSM = null; /* el marco es solo una ayuda visual */ }
  }
  function usarShakemap(g) {
    g.turno = turno;
    SM = g; S.puesto.sacudida = 1; S.ej = false;
    S.evento = g.consulta || g.evento.id || "";
    $("f-evento").value = S.evento;
    $("f-sm-estado").textContent = "Cargado: " + identidad(g) + " · Mw " + f(g.evento.mw, 1) +
      " · " + g.nlon + " × " + g.nlat + " puntos.";
    marcarEvento();
    if (S.modo === "shakemap" && S.capa !== "P" && S.capa !== "LSE") { S.capa = "LSE"; $("m-capa").value = "LSE"; }
    guardar(); render(); dibujarCapa(); Marco.refrescar();
  }
  $("f-evento").addEventListener("input", function () {
    S.evento = this.value.trim();
    $("f-archivo").value = "";
    xmlEsperado = "";
    limpiarEvento("Carga el evento indicado para obtener resultados.");
  });
  $("f-cargar").addEventListener("click", function () {
    desdeFormulario(); guardar();
    $("f-archivo").value = "";
    if (!S.evento) { limpiarEvento("Indica el código de evento."); return; }
    cargarShakemap(S.evento);
  });
  $("f-archivo").addEventListener("change", function () {
    var file = this.files[0];
    if (!file) return;
    this.value = "";
    cargarShakemap("", file);
  });

  // ---------------------------------------------------------------- eventos
  document.querySelectorAll("#f-modo button").forEach(function (b) {
    b.addEventListener("click", function () {
      if (S.modo !== b.dataset.modo) { xmlEsperado = ""; limpiarEvento("Carga un ShakeMap."); }
      S.modo = b.dataset.modo; S.puesto.sacudida = 1; S.ej = false; aFormulario(); guardar(); render(); redibujar();
    });
  });
  ["s-costa", "s-nombre", "s-lon", "s-lat", "f-mw", "f-pga", "f-pgv", "f-pgvest", "a-precip", "a-wtd", "o-vsmodo", "o-vsmed", "o-modelo", "o-umbral", "o-topes", "o-p5", "m-capa", "b-sondeo", "b-er", "b-g1", "b-g2"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      desdeFormulario();
      var que = { "s-lon": "lugar", "s-lat": "lugar", "s-nombre": "lugar", "f-mw": "sacudida", "f-pga": "sacudida", "f-pgv": "sacudida", "f-pgvest": "sacudida", "a-precip": "lluvia", "a-wtd": "freatico", "o-vsmed": "vs", "o-vsmodo": "vs", "b-sondeo": "sondeo", "b-er": "sondeo", "b-g1": "sondeo", "b-g2": "sondeo" }[id];
      if (que) {
        S.puesto[id === "s-nombre" ? "nombre" : que] = 1;
        if (["f-pga", "f-pgv", "f-mw"].includes(id)) S.puesto[id.slice(2)] = 1;
        S.ej = false;
      }
      aFormulario(); guardar(); render();
      if (id === "s-lon" || id === "s-lat") { if (mapa && validar()) mapa.panTo([S.lat, S.lon]); }
      redibujar();
    });
  });
  ["a-dr", "a-dc"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      var v = num(id);
      if (id === "a-dr") S.dr = v; else S.dc = v; S.puesto.agua = 1; S.ej = false;
      guardar(); render(); redibujar();
    });
  });
  $("a-restaurar").addEventListener("click", function () { S.dr = null; S.dc = null; guardar(); render(); redibujar(); });
  $("s-gps").addEventListener("click", function () {
    if (!navigator.geolocation) { nota("Este navegador no da la ubicación."); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      cambiarSitio(+p.coords.longitude.toFixed(4), +p.coords.latitude.toFixed(4)); S.nombre = "Mi ubicación"; S.puesto.lugar = 1; S.ej = false;
      aFormulario(); guardar(); render(); redibujar(); Marco.refrescar(); if (mapa) mapa.setView([S.lat, S.lon], 11);
    }, function () { nota("No se pudo obtener la ubicación."); Marco.aviso("No se pudo obtener la ubicación."); }, { enableHighAccuracy: true, timeout: 15000 });
  });

  // El fragmento conserva el cálculo en el cliente, sin nombre ni ruta del archivo.
  var claves = ["lon","lat","precip","wtd","dr","dc","vsmed","vsmodo","modelo","umbral","topes","p5","capa","modo","costa"];
  var manuales = ["mw","pga","pgv","pgvest"];
  function leerConHuella(xml) {
    var g = SH.leer(xml);
    if (!window.crypto || !crypto.subtle) return g;
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(xml)).then(function (ab) {
      g.huella = Array.from(new Uint8Array(ab), function (x) { return x.toString(16).padStart(2, "0"); }).join("");
      return g;
    });
  }
  function abrirCalculo() {
    if (!window.crypto || !crypto.subtle) throw new Error();
    var datos = JSON.parse(decodeURIComponent(hashCalculo.slice("#calculo=".length)));
    if (datos.revision !== REVISION || datos.capas !== HUELLA) throw new Error();
    var copia = Object.assign({}, INICIAL, { nombre: "Sitio compartido", ej: datos.ej === true,
      puesto: datos.puesto ? marcas(datos.puesto) : { antiguo: 1 } });
    var selects = { vsmodo: "o-vsmodo", modelo: "o-modelo", umbral: "o-umbral", topes: "o-topes", capa: "m-capa" };
    claves.concat(datos.modo === "manual" ? manuales : []).forEach(function (k) {
      var v = datos[k];
      if (campos[k]) {
        if (!(v === null && INICIAL[k] === null) && !Number.isFinite(v)) throw new Error();
      } else if (typeof v !== typeof INICIAL[k]) throw new Error();
      if (selects[k] && !Array.from($(selects[k]).options).some(function (op) { return op.value === String(v); })) throw new Error();
      copia[k] = v;
    });
    if (datos.modo === "shakemap") {
      if (typeof datos.evento !== "string" || !/^[a-zA-Z0-9_-]{0,30}$/.test(datos.evento) ||
          !/^[a-f0-9]{64}$/.test(datos.xml)) throw new Error();
      copia.evento = datos.evento;
      xmlEsperado = datos.xml;
    } else if (datos.modo !== "manual") throw new Error();
    S = copia;
  }
  function copiar(url) {
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
      nota("Enlace copiado.");
    }, function () { prompt("Copia el enlace:", url); });
  }
  $("i-guardar").addEventListener("change", function () {
    privado = !this.checked; Marco.noGuardar(privado);
    try {
      if (privado) {
        localStorage.removeItem(CLAVE);
        localStorage.removeItem(CLAVE + "-estudio");
        localStorage.setItem(CLAVE + "-privado", "1");
      } else {
        localStorage.removeItem(CLAVE + "-privado");
        guardar();
      }
    } catch (e) { nota("No se pudo cambiar el almacenamiento. Comprueba los datos del navegador."); }
  });
  $("i-enlace").addEventListener("click", function () {
    if (!validar()) return nota("Revisa los campos indicados.");
    copiar(location.origin + location.pathname + "?lon=" + S.lon.toFixed(2) + "&lat=" + S.lat.toFixed(2));
  });
  $("i-calculo").addEventListener("click", function () {
    if (!window.crypto || !crypto.subtle) return nota("Usa HTTPS o localhost para verificar la malla.");
    if (!$("i-consentir").checked) return nota("Confirma que quieres incluir los datos exactos.");
    var st = validar() && sitioActual();
    if (!st || st.fuera) return nota("Revisa el sitio y los campos indicados.");
    var datos = { revision: REVISION, capas: HUELLA, ej: S.ej, puesto: marcas(S.puesto) };
    claves.forEach(function (k) { datos[k] = S[k]; });
    if (S.modo === "shakemap") {
      if (!SM || !SM.huella) return nota("Hace falta un XML válido y un navegador con SHA-256 en HTTPS o localhost.");
      datos.evento = SM.consulta;
      datos.xml = SM.huella;
    } else {
      manuales.forEach(function (k) { datos[k] = S[k]; });
      if (S.pgvest) { datos.pgv = INICIAL.pgv; delete datos.puesto.pgv; }
    }
    this.blur();
    $("i-consentir").checked = false;
    copiar(location.origin + location.pathname + "#calculo=" + encodeURIComponent(JSON.stringify(datos)));
  });
  $("i-csv").addEventListener("click", function () {
    if (!validar()) return nota("Revisa los campos indicados.");
    if (S.modo === "shakemap" && !SM) return nota("Carga un ShakeMap válido antes de exportar.");
    var st = sitioActual(); if (!st || st.fuera) { nota("No hay un sitio válido."); return; }
    var sa = sacudidaEn(S.lon, S.lat);
    var filas = [["sitio", "lon", "lat", "elev_m", "pendiente_grados", "vs30_ms", "vs30_origen", "clase_nehrp", "dist_rio_km", "dist_costa_km", "lluvia_mm", "nivel_freatico_m", "mw", "pga_g", "pgv_cms", "modelo", "probabilidad", "area_licuada_pct", "corte", "evento_id", "shakemap_version", "archivo",
      "revision", "capas_sha256", "xml_sha256", "pgv_origen", "modelo_mapa", "umbral", "vs_modo", "topes", "excluir_5", "lluvia_usada_mm", "pgv_antes_mw_cms", "factor_mw",
      "celda_id", "celda_lon", "celda_lat", "distancia_centro_km", "sustitucion_costa", "permitir_costa", "rio_manual", "costa_manual", "alcance", "supuestos", "ejemplo"]];
    var r = sa && !sa.fuera ? evaluar(st, sa) : null;
    ["usgs", "general", "costero"].forEach(function (k) {
      filas.push([S.nombre, S.lon, S.lat, st.celda.elev, st.pend, st.vs30, st.medido ? "medido" : (S.vsmodo === "interpolado" ? "pendiente, interpolado (Allen y Wald 2007)" : "pendiente, punto medio (Wald y Allen 2007)"), st.medido ? "" : st.wa.clase,
        st.dr, st.dc, S.precip, S.wtd, sa && !sa.fuera ? sa.mw : "", sa && !sa.fuera ? sa.pga : "", sa && !sa.fuera ? sa.pgv : "",
        NOMBRES[k], r && r[k].P !== null ? r[k].P : "", r && r[k].LSE !== null ? r[k].LSE : "", r ? r[k].corte : "",
        SM ? SM.evento.id || SM.consulta : "", SM ? SM.version || "" : "", SM ? SM.archivo : "",
        REVISION, window.crypto && crypto.subtle ? HUELLA : "", SM ? SM.huella || "" : "", S.modo === "manual" && S.pgvest ? "estimada" : S.modo === "manual" && S.puesto.pgv ? "manual o enlace" : origen("pgv"),
        S.modelo, S.umbral, S.vsmodo, S.topes, S.p5, k === "usgs" && r ? r.usgs.precipUsada : S.precip,
        r ? (k === "usgs" ? r.usgs.pgvUsada : sa.pgv) : "", k === "usgs" && r ? r.usgs.factor : "",
        st.celda.i, st.celda.lon, st.celda.lat, st.celda.distanciaKm, st.celda.sustituida, S.costa, S.dr !== null, S.dc !== null,
        k === "costero" ? "exploratorio regional" : "regional sin calibración puntual", supuestos(), S.ej]);
    });
    function celdaCSV(x) {
      if (typeof x === "string" && /^[\s\u0000-\u001f]*[=+@-]/.test(x)) x = "'" + x;
      x = String(x);
      return /[",;\r\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;
    }
    var csv = filas.map(function (fila) { return fila.map(celdaCSV).join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "licuefaccion-" + S.nombre.replace(/[^\w-]+/g, "_") + ".csv"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("i-borrar").addEventListener("click", function () {
    xmlEsperado = errorEnlace = avisoConsulta = hashCalculo = "";
    $("i-consentir").checked = false;
    S = JSON.parse(JSON.stringify(INICIAL)); limpiarEvento("Carga un ShakeMap."); aFormulario();
    try { if (!privado) localStorage.removeItem(CLAVE); } catch (e) { /* sin almacenamiento */ }
    history.replaceState({ calculo: "" }, "", location.pathname + location.hash);
    if (mapa) mapa.setView([S.lat, S.lon], 9);
    render(); dibujarCapa(); Marco.borrar(); nota("Datos borrados.");
  });
  $("s-mapa").addEventListener("click", function () { abrir("mapa-zona"); });

  // ---------------------------------------------------------------- inicio
  leerGuardado(); aFormulario();
  render();
  CP.cargar("data/", HUELLA).then(function (k) {
    K = k; render(); dibujarCapa(); Marco.refrescar();
    if (window.VALID) window.VALID.contexto({ capas: K, M: M, SH: SH, cargarShakemap: descargar, valido: validar, sm: function () { return SM; }, S: function () { return S; }, umbral: function () { return S.umbral; } });
    if (turno === 0 && !errorEnlace && S.modo === "shakemap") {
      if (S.evento && (xmlEsperado || new URLSearchParams(location.search).has("evento"))) cargarShakemap(S.evento);
      else if (xmlEsperado) $("f-sm-estado").textContent = "Carga el XML original. Se verificará su huella antes de calcular.";
    }
  }).catch(function (e) {
    errorCapas = "No se pudieron cargar las capas: " + (e.message || String(e)); Marco.refrescar();
    $("r-res").innerHTML = "<p class='aviso'>No se pudieron cargar las capas: " + esc(e.message || String(e)) + "</p>";
  });
  // Atrás y adelante pueden cambiar el cálculo sin volver a cargar el documento.
  window.addEventListener("popstate", function () {
    if (location.hash.startsWith("#calculo=")) return;
    // Un ancla escrita en la dirección crea una entrada sin marca: sigue siendo este cálculo.
    if (!history.state || typeof history.state.calculo !== "string") marcarEntrada();
    else if (history.state.calculo !== hashCalculo) location.reload();
  });
  window.addEventListener("hashchange", function () { if (location.hash.startsWith("#calculo=")) location.reload(); });

  // ---------------------------------------------------------------- lo que usan las fichas y el informe
  window.Suelo = {
    estado: function () { return S; }, abrirPanel: abrir, capas: function () { return K; }, valido: validar, sitio: function () { return K && validar() ? sitioActual() : null; }, sacudida: function () { return sacudidaEn(S.lon, S.lat); }, sacudidaEn: sacudidaEn, evaluar: evaluar, sensibilidad: filasSensibles, vecindad: vecindad, NOMBRES: NOMBRES, CORTES: CORTES, evento: function () { return SM; }, identidad: identidad, pct: pct,
    // Cambia un dato, anota que lo puso la persona y vuelve a calcular.
    sondeo: sondeo, avisosSondeo: avisosSondeo, numFS: numFS,
    medida: medida, supuestos: supuestos, origen: origen, avisoEscenario: avisoEscenario,
    cambiar: function (que, hacer) {
      hacer(S);
      if (que) { S.puesto[que] = 1; S.ej = false; }
      aFormulario(); guardar(); render(); redibujar();
    },
    editarEvento: function (id) {
      $("f-evento").value = id;
      $("f-evento").dispatchEvent(new Event("input"));
      guardar();
    },
    lugar: function (lon, lat, nombre) { cambiarSitio(lon, lat); S.nombre = nombre || "Sitio"; S.puesto.lugar = 1; S.ej = false; aFormulario(); guardar(); render(); redibujar(); if (mapa) mapa.panTo([S.lat, S.lon]); },
    gps: function () { $("s-gps").click(); }, modo: function (m) { document.querySelector("#f-modo [data-modo=" + m + "]").click(); }, cargar: function (id) { $("f-evento").value = S.evento = id; $("f-cargar").click(); }, avisoEvento: function () { return $("f-sm-estado").textContent; }, escenario: function () { return $("f-escenario").href; }, error: function () { return errorCapas; },
    ejemplo: function () { S = JSON.parse(JSON.stringify(INICIAL)); S.ej = true; S.puesto = { ejemplo: 1 }; S.sondeo = EJ_SONDEO; $("i-consentir").checked = false; limpiarEvento("Carga un ShakeMap."); aFormulario(); guardar(); render(); redibujar(); if (mapa) mapa.setView([S.lat, S.lon], 9); }
  };
  if (privado) Marco.noGuardar(true);
})();
