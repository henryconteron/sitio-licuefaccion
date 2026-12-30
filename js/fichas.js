/* Preguntas, dibujos e informe de suelo y licuefacción. Las piezas comunes (vistas, controles, informe) están en js/marco.js. */
/* global Marco, Suelo, MOD, METODO */
(function () {
  "use strict";
  var B = Suelo, M = Marco, D = M.D, sig = M.sig, esc = M.esc;
  var COLOR = { lugar: "#8be0b4", suelo: "#f3c98b", agua: "#8fd4f5", sacudida: "#ffa98f", licuefaccion: "#d5c3ea", zona: "#ffe08a", perforacion: "#c7dd8b" };
  var CORTES = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5], TONOS = ["#cfe9e3", "#fde3bd", "#fdc37f", "#f98f3f", "#e2620f", "#b23c03", "#7a2402"];
  var CLASES = ["< 180", "180 a 240", "240 a 300", "300 a 360", "360 a 490", "490 a 620", "620 a 760", "> 760"], TVS = ["#7a4a2b", "#a0643a", "#c28350", "#d9a066", "#c9b48a", "#b0b09a", "#97a3a0", "#7f8f97"];
  var CIUDADES = [["Portoviejo", -80.455, -1.055], ["Quito", -78.51, -0.22], ["Guayaquil", -79.9, -2.19], ["Manta", -80.72, -0.95], ["Esmeraldas", -79.65, 0.96], ["Cuenca", -79.0, -2.9], ["Tena", -77.81, -0.99], ["Loja", -79.2, -3.99]];
  function S() { return B.estado(); }
  function hay() { return Object.keys(S().puesto).length > 0; }
  function ej() { return S().ej ? true : hay() ? false : "Valores de partida"; }
  function t() { var x = B.sitio(); return x && !x.fuera ? x : null; }
  function sa() { if (!B.valido()) return null; var x = B.sacudida(); return x && !x.fuera ? x : null; }
  function r() { var a = t(), b = sa(); return a && b ? B.evaluar(a, b) : null; }
  function porque() { if (B.error()) return B.error(); if (!B.capas()) return "Cargando el terreno…"; if (!B.valido()) return "Hay un dato fuera de rango"; if (!t()) return "Fuera del Ecuador continental"; return S().modo === "shakemap" ? B.evento() ? "Fuera del ShakeMap" : "Falta el ShakeMap" : ""; }
  function intervalo(wa) {
    if (!wa.min) return "menos de 180 m/s";
    return isFinite(wa.max) ? wa.min + " a " + wa.max + " m/s" : "760 m/s o más";
  }
  function km(x) { return x < 0.1 ? "menos de 0.1" : sig(x); }
  function P(x) {
    if (x === null || !isFinite(x)) return "—";
    if (x > 0 && x < 0.005) return "menos de 0.5 %";
    if (x >= 0.995 && x < 1) return "más de 99 %";
    var pct = Math.round(100 * x);
    if (x < S().umbral && pct === Math.round(100 * S().umbral)) return "menos de " + pct + " %";
    return pct + " %";
  }
  function intensidad(g) { return ["I", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][Math.max(1, Math.min(10, Math.round(MOD.mmiDePga(g))))]; }

  // ---------------------------------------------------------------- dibujos
  /* Ecuador dibujado con las capas de la herramienta, sin fondo externo.
     q: { capa: "tierra" | "P", zona: grados alrededor del sitio o 0, pin } */
  var memo = {}, vista = null;
  function mapa(o, q) {
    var K = B.capas(), u = o.letra, s = S(); if (!K) return D.svg(o, D.rect(0, 0, o.w, o.h, "#cfe9f7") + (o.sinTexto ? "" : D.letra(o.w / 2, o.h / 2, u * 1.1, "Cargando el terreno…")), "Mapa");
    var m = K.meta, lo0 = m.lon0, la1 = m.lat1, an = m.nc * m.d, al = m.nr * m.d, c = [lo0 + an / 2, la1 - al / 2]; if (q.zona) { c = [s.lon, s.lat]; an = al = 2 * q.zona; }
    var k = q.zona ? Math.max(o.w, o.h) / an : o.sinTexto ? Math.max(o.w / (an * 0.92), o.h / al) : Math.min(o.w / an, o.h / al), nx = Math.round(Math.min(420, o.w * 0.8)), ny = Math.round(nx * o.h / o.w), W = o.w / k, H = o.h / k, x0 = c[0] - W / 2, y1 = c[1] + H / 2, a = q.capa === "P" ? sa() : null, ev = S().modo === "shakemap";
    var clave = JSON.stringify([q.capa, nx, ny, x0, y1, W, q.capa === "P" ? [a && !ev ? [a.pga, a.pgv, a.mw] : ev && B.evento() ? B.evento().turno : 0, s.precip, s.wtd, s.modelo, s.topes, s.p5, s.vsmodo] : 0]), im = memo[q.capa + nx];
    if (!im || im.c !== clave) {
      var cv = document.createElement("canvas"); cv.width = nx; cv.height = ny; var x = cv.getContext("2d"), d = x.createImageData(nx, ny), i, j;
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var n = K.indice(x0 + (i + 0.5) / nx * W, y1 - (j + 0.5) / ny * H), z = color(K, n, q.capa, x0 + (i + 0.5) / nx * W, y1 - (j + 0.5) / ny * H, a, ev), p = 4 * (j * nx + i); d.data[p] = z[0]; d.data[p + 1] = z[1]; d.data[p + 2] = z[2]; d.data[p + 3] = 255; }
      x.putImageData(d, 0, 0); im = memo[q.capa + nx] = { c: clave, u: cv.toDataURL() };
    }
    var g = "<image href='" + im.u + "' x='0' y='0' width='" + D.n(o.w) + "' height='" + D.n(o.h) + "' preserveAspectRatio='none'/>", X = (s.lon - x0) * k, Y = (y1 - s.lat) * k;
    if (q.pin !== false) g += D.pin(X, Y, u * 0.75);
    if (!o.sinTexto) { if (q.pin !== false) g += D.placa(X, Y + u * 1.4, u * 0.9, s.nombre, o); if (q.zona) { var paso = [1, 2, 5, 10, 20, 50].filter(function (v) { return v / 111.2 * k < u * 7; }).pop() || 1, l = paso / 111.2 * k, y = o.h - u * 0.7; g += D.trazo([[u, y], [u + l, y]], "#fff", u * 0.6) + D.trazo([[u, y], [u + l, y]], D.tinta, u * 0.26) + D.letra(u + l / 2, y - u * 0.5, u * 0.88, paso + " km"); } }
    if (!o.sinTexto) vista = { x0: x0, y1: y1, k: k }; return D.svg(o, g, q.capa === "P" ? "Mapa de probabilidad de licuefacción" : "Mapa del Ecuador con el lugar elegido");
  }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  var MAR = rgb("#bfe3f4"), OTRO = rgb("#e9e6ee"), NADA = rgb("#d6d1dd"), TP = TONOS.map(rgb), BAJO = rgb("#a9d99b"), ALTO = rgb("#e4c08c"), CIMA = rgb("#f7f2ea");
  function color(K, n, capa, lon, lat, a, ev) {
    if (n < 0) return lon > -78.5 ? OTRO : MAR; if (K.region[n] === 0) return MAR; var e = K.elev[n]; if (K.region[n] === 2) return OTRO;
    if (capa === "tierra") { var f = Math.max(0, Math.min(1, e / 2600)), p = f < 0.8 ? BAJO : ALTO, q = f < 0.8 ? ALTO : CIMA, h = f < 0.8 ? f / 0.8 : (f - 0.8) / 0.2; return [0, 1, 2].map(function (i) { return p[i] + (q[i] - p[i]) * h; }); }
    if (ev) { var centro = K.celda(n); a = B.sacudidaEn(centro.lon, centro.lat); } if (!a || a.fuera) return NADA; var s = S(), g = K.grad(K.pend[n]), dr = K.drio[n] / 10, dc = K.dcosta[n] / 10, b = { pgv: a.pgv, pga: a.pga, mw: a.mw, vs30: MOD.vs30Pendiente(g, "activo", s.vsmodo).vs30, precip: s.precip, wtd: s.wtd, dw: Math.min(dr, dc), dr: dr, dc: dc, pendiente: MOD.gradosDeGradiente(g) };
    var z = s.modelo === "usgs" ? MOD.usgs(b, MOD.opcionesTopes(s.topes, s.p5)) : s.modelo === "general" ? MOD.zhuGeneral(b) : MOD.zhuCostero(b); if (z.P === null) return NADA; var i = 0; while (i < CORTES.length && z.P >= CORTES[i]) i++; return TP[i];
  }
  function leyenda() { return "<div class='inf-leyenda'>" + TONOS.map(function (c, i) { return "<span><i style='background:" + c + "'></i>" + (i ? (i === CORTES.length ? "más de " : "") + Math.round(100 * CORTES[i - 1]) + " %" : "menos de 5 %") + "</span>"; }).join("") + "<span><i style='background:#d6d1dd'></i>no se calcula</span></div>"; }

  /* 30 m de suelo y la onda que lo cruza: más lenta en suelo blando, más corta y más ancha. */
  function columna(o, vs) {
    var u = o.letra, i = 0, g = D.rect(0, 0, o.w, o.h, "#dff1fb"), top = o.h * 0.17, H = o.h - top, n, x, y; while (i < 7 && vs >= MOD.WA07.activo.vs[i]) i++;
    g += D.rect(0, top, o.w, H, TVS[i]) + D.rect(0, top, o.w, u * 0.45, "#6fae55") + D.trazo([[0, top], [o.w, top]], D.tinta, u * 0.18);
    var duro = i / 7, num = Math.round(70 - 46 * duro); for (n = 0; n < num; n++) { x = (n * 0.618034 % 1) * o.w; y = top + u + (n * 0.754878 % 1) * (H - u * 1.4); if (duro < 0.5) g += D.circ(x, y, u * (0.17 + 0.2 * duro), "#fff", "opacity='.45'"); else { var r = u * (0.5 + duro * 0.6), a = n * 1.3; g += D.forma([0, 1, 2, 3, 4].map(function (k) { return [x + r * Math.cos(a + k * 1.257), y + r * 0.7 * Math.sin(a + k * 1.257)]; }), "#fff", "opacity='.3'"); } }
    var cx = o.w * 0.52, A = u * (3.1 - 1.9 * duro), L = Math.max(u * 2.2, H * vs / 700), p = []; for (n = 0; n <= 120; n++) { y = n / 120; p.push([cx + A * (1 - 0.45 * y) * Math.sin(2 * Math.PI * y * H / L), top + y * H]); }
    g += D.trazo(p, "#fff", u * 0.85) + D.trazo(p, "#e0452f", u * 0.42); if (!o.sinTexto) { [10, 20].forEach(function (m) { var Y = top + H * m / 30; g += D.trazo([[0, Y], [u * 0.8, Y]], D.tinta, u * 0.18) + D.letra(u * 1.1, Y + u * 0.32, u * 0.88, m + " m", { a: "start" }); }); g += D.placa(Math.min(o.w - u * 5, cx + A + u * 5), top + H * 0.42, u, Math.round(vs) + " m/s", o); }
    return D.svg(o, g, "Treinta metros de suelo con una onda que viaja a " + Math.round(vs) + " metros por segundo");
  }
  /* Corte con el nivel freático a escala; el río a un lado, sin escala. */
  function corteAgua(o, q) {
    var u = o.letra, top = o.h * 0.36, H = o.h - top, tot = Math.max(6, q.wtd * 1.5), yn = top + Math.min(H * 0.94, H * q.wtd / tot), g = D.rect(0, 0, o.w, o.h, "#dff1fb"), i, n = Math.round(Math.min(46, q.lluvia / 90)), rx = o.w * 0.78;
    for (i = 0; i < n; i++) { var x = (i * 0.618034 % 1) * o.w, y = u * 1.4 + (i * 0.754878 % 1) * (top - u * 2.6); g += D.trazo([[x, y], [x - u * 0.2, y + u * 0.7]], "#3f93cf", u * 0.17); }
    [[0.2, 1.3], [0.48, 1.7]].forEach(function (c) { if (!n) return; [[-1, 0.7], [0, 1], [1, 0.75]].forEach(function (b) { g += D.circ(o.w * c[0] + b[0] * u * c[1], u * 0.9, u * c[1] * b[1], "#fff"); }); });
    g += D.forma([[0, top], [rx - u * 1.6, top], [rx, top + u * 1.9], [rx + u * 4, top + u * 1.9], [Math.max(o.w, rx + u * 5.6), top], [o.w, o.h], [0, o.h]], "#e6bf83") + D.rect(0, yn, o.w, o.h - yn, "#3f93cf", "opacity='.55'");
    for (i = 0; i < 60; i++) { x = (i * 0.618034 % 1) * o.w; y = top + u + (i * 0.754878 % 1) * (H - u * 1.4); if (x > rx - u * 1.6 && y < top + u * 2.6) continue; g += D.circ(x, y, u * 0.2, y > yn ? "#fff" : "#a9793d", "opacity='.6'"); }
    g += D.forma([[rx - u * 1.2, top + u * 0.5], [rx, top + u * 1.9], [rx + u * 4, top + u * 1.9], [rx + u * 5.2, top + u * 0.5]], "#2b6fd6") + D.trazo([[0, top], [rx - u * 1.6, top], [rx, top + u * 1.9], [rx + u * 4, top + u * 1.9], [rx + u * 5.6, top]], D.tinta, u * 0.2) + D.trazo([[0, yn], [o.w, yn]], "#1f4a9c", u * 0.24, "stroke-dasharray='" + D.n(u * 0.8) + " " + D.n(u * 0.55) + "'");
    var cx = o.w * 0.2; g += D.rect(cx - u * 0.45, top - u * 0.7, u * 0.9, yn - top + u * 1.9, "#fff", D.borde(u * 0.17)) + D.rect(cx - u * 0.3, yn, u * 0.6, u * 1.05, "#2b6fd6");
    if (!o.sinTexto) g += D.cota(cx + u * 1.7, top, cx + u * 1.7, Math.max(yn, top + 2), u * 0.95, sig(q.wtd) + " m", o) + D.placa(rx + u * 1.6, top - u * 1.1, u * 0.95, q.rot, o);
    return D.svg(o, g, "Corte del suelo: el agua está a " + sig(q.wtd) + " metros de hondura");
  }
  var IC = { I: "#fff", II: "#dfe6ff", III: "#a0e5ff", IV: "#80ffff", V: "#7aff93", VI: "#ffff00", VII: "#ffc800", VIII: "#ff9100", IX: "#ff0000", X: "#c80000" };
  function casa(x, y, a, giro, u, c) { return "<g transform='translate(" + D.n(x) + " " + D.n(y) + ") rotate(" + D.n(giro) + ")'>" + D.rect(-a, -a * 1.5, 2 * a, a * 1.5, c || "#fff", D.borde(u * 0.2)) + D.forma([[-a * 1.25, -a * 1.5], [0, -a * 2.5], [a * 1.25, -a * 1.5]], "#e0452f", D.borde(u * 0.2)) + D.rect(-a * 0.25, -a * 0.8, a * 0.5, a * 0.8, "#1c1a3a") + "</g>"; }
  /* Registro dibujado: su altura crece con la PGA y su duración con la magnitud. No es una señal real. */
  function registro(o, q) {
    var u = o.letra, top = o.h * 0.58, g = D.rect(0, 0, o.w, o.h, "#fff3ee"), f = Math.min(1, Math.sqrt(q.pga / 1)), p = [], n, N = 260, dur = Math.max(0.25, Math.min(0.9, (q.mw - 4) / 5)), cy = o.h * 0.79, A = o.h * 0.17 * f, ic = intensidad(q.pga);
    g += D.rect(0, top, o.w, o.h - top, "#fff") + D.trazo([[0, top], [o.w, top]], D.tinta, u * 0.18);
    for (n = 0; n <= N; n++) { var x = n / N, e = x < 0.08 ? 0.03 : x < 0.16 ? 0.2 : Math.exp(-Math.pow(Math.max(0, x - 0.2) / dur, 2) * 3) * Math.min(1, (x - 0.14) / 0.06); p.push([x * o.w, cy + A * e * (0.62 * Math.sin(n * 0.9) + 0.38 * Math.sin(n * 1.73 + 1))]); }
    g += D.trazo([[0, cy], [o.w, cy]], "#e6d3cb", u * 0.12) + D.trazo(p, "#e0452f", u * 0.26); var cs = o.sinTexto ? [0.3, 0.7] : [0.34, 0.62]; cs.forEach(function (c, i) { var X = o.w * c, a = u * (o.sinTexto ? 1.9 : 1.75); g += casa(X, top, a, (i ? -1 : 1) * 9 * f, u, IC[ic]); [1, 2].forEach(function (k) { if (f * 3 < k) return; [-1, 1].forEach(function (d) { var w = X + d * (a * 1.35 + u * 0.75 * k); g += D.trazo([[w, top - a * 1.7], [w + d * u * 0.35, top - a * 1.05], [w, top - a * 0.4]], D.tinta, u * 0.17); }); }); });
    if (!o.sinTexto) g += D.placa(o.w - u * 5, o.h * 0.68, u, sig(q.pga) + " g", o); return D.svg(o, g, "Casas y registro de una sacudida de " + sig(q.pga) + " g");
  }
  /* Suelo licuado: los volcanes de arena y lo que se hunden las casas crecen con el área afectada. */
  function hervor(o, q) {
    var u = o.letra, top = o.h * 0.5, g = D.rect(0, 0, o.w, o.h, "#dff1fb"), f = q.P === null ? 0 : Math.min(1, q.P), n = q.P === null || q.LSE < 0.5 ? 0 : Math.max(1, Math.round(q.LSE / 25 * 6)), i, x, y, H = o.h - top, agua = top + H * 0.3;
    g += D.rect(0, top, o.w, H, "#d9a066") + D.rect(0, agua, o.w, o.h - agua, "#8fb4c9") + D.rect(0, o.h - H * 0.16, o.w, H * 0.16, "#7a6a86");
    for (i = 0; i < 90; i++) { x = (i * 0.618034 % 1) * o.w; y = agua + u * 0.5 + (i * 0.754878 % 1) * (H * 0.5); g += D.circ(x + (f > 0.4 ? Math.sin(i) * u * 0.4 : 0), y, u * 0.24, "#f3ddb0"); }
    var sitios = [0.5, 0.14, 0.86, 0.35, 0.68, 0.95].slice(0, n); sitios.forEach(function (c, k) { var X = o.w * c, a = u * (1.7 - 0.12 * k); g += D.trazo([[X, agua + H * 0.25], [X + u * 0.25, (agua + top) / 2], [X, top - a * 0.6]], "#f3ddb0", u * 0.7) + D.forma([[X - a, top + u * 0.1], [X - a * 0.2, top - a * 0.75], [X + a * 0.2, top - a * 0.75], [X + a, top + u * 0.1]], "#f3ddb0", D.borde(u * 0.17)) + D.trazo([[X, top - a * 0.9], [X - u * 0.35, top - a * 1.5]], "#3f93cf", u * 0.24) + D.trazo([[X, top - a * 0.9], [X + u * 0.35, top - a * 1.5]], "#3f93cf", u * 0.24); });
    g += D.trazo([[0, top], [o.w, top]], D.tinta, u * 0.18); [[0.24, 1], [0.77, -1]].forEach(function (c) { var h = n ? f * u * 1.1 : 0; g += "<g>" + casa(o.w * c[0], top + h, u * 1.7, c[1] * 13 * (n ? f : 0), u) + "</g>"; if (h > 1) g += D.rect(o.w * c[0] - u * 3, top, u * 6, h + u * 0.6, "#d9a066") + D.trazo([[o.w * c[0] - u * 3, top], [o.w * c[0] + u * 3, top]], D.tinta, u * 0.18); });
    if (!o.sinTexto) { var bw = o.w * 0.62, bx = (o.w - bw) / 2, by = o.h - u * 1.75, ux = bx + bw * q.um; g += D.rect(bx, by, bw, u * 0.9, "#fff", "rx='" + D.n(u * 0.45) + "' " + D.borde(u * 0.16)) + D.rect(bx + u * 0.12, by + u * 0.12, Math.max(0, bw * f - u * 0.24), u * 0.66, "#e2620f", "rx='" + D.n(u * 0.33) + "'") + D.trazo([[ux, by - u * 0.35], [ux, by + u * 1.2]], D.tinta, u * 0.24) + D.letra(ux, by - u * 0.6, u * 0.82, "umbral"); }
    return D.svg(o, g, q.P === null ? "El modelo no se aplica aquí" : "Suelo con probabilidad de licuefacción de " + P(q.P));
  }
  function vacia(o) { return D.svg(o, D.rect(0, 0, o.w, o.h, "#e9e6ee") + (o.sinTexto ? "" : D.letra(o.w / 2, o.h / 2, o.letra * 1.1, porque() || "Sin datos")), porque()); }
  function clasifica(z) { return z.P === null ? "" : z.corte ? B.CORTES[z.corte] : z.P >= S().umbral ? "Pasa el umbral de " + Math.round(100 * S().umbral) + " % del modelo regional." : "No llega al umbral de " + Math.round(100 * S().umbral) + " % del modelo regional."; }
  function modelo() { return { usgs: "Ground Failure, adaptado aquí", general: "Zhu et al. (2017), general", costero: "Zhu et al. (2017), costero" }[S().modelo]; }

  var F = {
    lugar: {
      nombre: "El lugar", da: "Dónde está tu terreno", panel: "lugar", banda: "Coordenadas, elevación, pendiente y distancias.",
      pregunta: function () { return "¿Dónde es?"; },
      estado: function () { return { hay: !!S().puesto.lugar, texto: S().nombre, falta: "De partida" }; },
      datos: function () { var s = S(), c = CIUDADES.filter(function (z) { return Math.abs(z[1] - s.lon) < 1e-6 && Math.abs(z[2] - s.lat) < 1e-6; })[0]; return M.et("Toca el mapa, o elige una ciudad.") + M.chips("ciudad", CIUDADES.map(function (z) { return [z[0], z[0]]; }), c ? c[0] : "") + M.accion("gps", "Usar mi ubicación") + M.texto("nombre", "Nombre", s.nombre, "Por ejemplo, Mi terreno") + M.dos(M.campo("lat", "Latitud", s.lat, "°"), M.campo("lon", "Longitud", s.lon, "°")); },
      escena: function (o) { return mapa(o, { capa: "tierra" }); }, ejemplo: ej, ejArriba: "der",
      resultado: function () { var x = t(), s = S(); if (!x) return { tit: "El lugar", vacio: porque() || "Sin datos", nota: B.capas() && B.valido() ? "Las capas cubren el Ecuador continental, sin Galápagos." : "" }; return { tit: esc(s.nombre) + " está a", valor: String(x.celda.elev), u: "m", nota: "Sobre el mar, con " + sig(x.pend) + "° de pendiente. El río más cercano está a " + (x.drMas ? "más de " : "") + km(x.dr) + " km y la costa, a " + km(x.dc) + " km.", aviso: x.celda.sustituida ? "El punto cae en el mar. Se usa una celda de tierra a " + sig(x.celda.distanciaKm) + " km." : x.celda.region === 2 ? "Está fuera de Ecuador." : hay() ? "" : "Es un lugar de partida. Pon el tuyo." }; },
      toque: function (x, y) { if (!vista) return; var lon = +(vista.x0 + x / vista.k).toFixed(4), lat = +(vista.y1 - y / vista.k).toFixed(4); B.lugar(lon, lat); },
      acciones: { ciudad: function (n) { var c = CIUDADES.filter(function (z) { return z[0] === n; })[0]; B.lugar(c[1], c[2], n); }, gps: function () { B.gps(); return "Buscando tu ubicación…"; }, nombre: function (v) { B.cambiar("nombre", function (s) { s.nombre = v.trim().slice(0, 40) || "Sitio"; }); }, lat: function (v) { return pos("lat", v, -90, 90); }, lon: function (v) { return pos("lon", v, -180, 180); } },
      arte: function (o) { return mapa(o, { capa: "tierra" }); }
    },
    suelo: {
      nombre: "El suelo", da: "Qué tan firme es", panel: "suelo", banda: "Vs30 desde la pendiente o medido, y clase de sitio.",
      pregunta: function () { return "¿Qué tan firme es el suelo?"; },
      estado: function () { var x = t(); return { hay: !!(S().puesto.vs && S().vsmed), parcial: !!(S().puesto.lugar && x), texto: x ? B.medida(x.vs30, 620, 0) + " m/s, " + (x.medido ? "medido" : "estimado") : "", falta: "Estimado" }; },
      datos: function () { var s = S(), x = t(); return M.et("Si mediste el Vs30 en este lugar, escríbelo.") + M.control("vs") + (s.vsmed ? M.accion("quitar", "Usar el estimado por la pendiente") : M.pista("Si no, se estima con la pendiente del terreno.")) + (x && !x.medido ? "<div class='f-lista'><div class='f-dato'><b>" + sig(x.pend) + "°</b><span>pendiente</span></div><div class='f-dato'><b>Clase " + x.wa.clase + "</b><span>NEHRP</span></div></div>" : ""); },
      escena: function (o) { var x = t(); return x ? columna(o, x.vs30) : vacia(o); }, ejemplo: function () { return S().puesto.vs ? false : ej(); }, ejArriba: true,
      resultado: function () { var x = t(); if (!x) return { tit: "El suelo", vacio: porque() }; return { tit: "Las ondas viajan a", valor: String(B.medida(x.vs30, 620, 0)), u: "m/s", nota: "Es el Vs30, el promedio de los primeros 30 m. " + (x.vs30 < 360 ? "Es un suelo blando a medio." : x.vs30 <= 620 ? "Es un suelo firme." : "Por encima de 620 m/s los modelos asignan probabilidad cero."), aviso: x.medido ? "" : "Intervalo de la tabla por pendiente, " + intervalo(x.wa) + "." }; },
      acciones: { quitar: function () { B.cambiar(null, function (s) { s.vsmed = null; delete s.puesto.vs; }); } },
      arte: function (o) { return columna(o, 200); }
    },
    agua: {
      nombre: "El agua", da: "Si el suelo está lleno de agua", panel: "agua", banda: "Lluvia, nivel freático y distancias al agua.",
      pregunta: function () { return "¿Cuánta agua hay?"; },
      estado: function () { var p = S().puesto; return { hay: !!(p.lluvia || p.freatico || p.agua), texto: "Agua a " + sig(S().wtd) + " m", falta: "De partida" }; },
      datos: function () { var x = t(); return M.control("wtd") + M.control("precip") + M.pista("Escribe los miles sin separador. Aquí 1.200 equivale a 1,2 mm. Para mil doscientos escribe 1200.") + (x ? "<div>" + M.et("Distancias, de las capas. Corrígelas si conoces mejor el lugar.") + M.dos(M.campo("dr", "Al río", +x.dr.toFixed(1), "km"), M.campo("dc", "A la costa", +x.dc.toFixed(1), "km")) + "</div>" : ""); },
      escena: function (o) { var x = t(), s = S(); return corteAgua(o, { wtd: s.wtd, lluvia: s.precip, rot: x ? (x.dr <= x.dc ? "río a " : "mar a ") + km(x.dw) + " km" : "" }); }, ejemplo: ej, ejArriba: true,
      resultado: function () { var s = S(), p = s.puesto; return { tit: "El agua está a", valor: sig(s.wtd), u: "m", nota: "De hondura. " + (s.wtd <= 3 ? "Muy cerca de la superficie: ayuda a que el suelo se licúe." : s.wtd <= 10 ? "A media hondura." : "Honda: es menos probable que se licúe.") + " Llueven " + sig(s.precip) + " mm al año.", aviso: p.freatico && p.lluvia ? "" : "No pusiste " + M.unir([].concat(p.freatico ? [] : ["el nivel del agua"], p.lluvia ? [] : ["la lluvia"])).replace(/ y /, " ni ") + ": es un valor de partida." }; },
      acciones: { dr: function (v) { return dist("dr", v, 100); }, dc: function (v) { return dist("dc", v, 1000); } },
      arte: function (o) { return corteAgua(o, { wtd: 2, lluvia: 1800, rot: "" }); }
    },
    sacudida: {
      nombre: "La sacudida", da: "Qué tan fuerte se mueve", panel: "sacudida", banda: "Magnitud, PGA y PGV en el sitio, o ShakeMap del USGS.",
      pregunta: function () { return "¿Qué tan fuerte sacude?"; },
      estado: function () { var a = sa(); return { hay: !!(S().puesto.sacudida && a), texto: a ? "Mw " + a.mw.toFixed(1) + ", " + B.medida(a.pga, 0.1, 3) + " g" : "", falta: "De partida" }; },
      datos: function () {
        var s = S(), m = s.modo === "manual", g = B.evento();
        return M.chips("modo", [["manual", "Un sismo supuesto"], ["shakemap", "Uno que ya pasó"]], s.modo, "Qué sismo") + (m ? M.control("mw") + M.control("pga") + (s.pgvest ? "" : M.control("pgv")) + M.chips("est", [["no", "Conozco la PGV"], ["si", "Estimarla de la PGA"]], s.pgvest ? "si" : "no", "Velocidad (PGV)") + M.pista("Si no conoces estos valores, sácalos de tu <a href='" + esc(B.escenario()) + "' target='_blank' rel='noopener'>escenario sísmico</a>. " + B.avisoEscenario()) :
          M.texto("evento", "Código del sismo en el USGS", s.evento, "us20005j32") + M.accion("cargar", g ? "Volver a cargar" : "Traer el ShakeMap") + "<button type='button' class='f-hacer' data-archivo='f-archivo'>Abrir un grid.xml</button>" + M.pista(esc(B.avisoEvento())));
      },
      escena: function (o) { var a = sa(); return a ? registro(o, a) : vacia(o); }, ejemplo: function () { return S().puesto.sacudida && !S().ej ? false : ej(); }, ejArriba: true,
      resultado: function () { var a = sa(); if (!a) return { tit: "La sacudida", vacio: porque(), nota: S().modo === "shakemap" ? "El ShakeMap dice cuánto se movió cada lugar en un sismo real." : "" }; return { tit: "El suelo se sacude con", valor: B.medida(a.pga, 0.1, 3), u: "g", nota: "Intensidad " + intensidad(a.pga) + ", aproximadamente. La velocidad del suelo llega a " + B.medida(a.pgv, 3, 1) + " cm/s, " + B.origen("pgv") + ".", aviso: (a.pga < 0.1 ? "Con menos de 0.1 g solo la adaptación local aplica el corte de PGA. " : "") + B.supuestos() }; },
      acciones: { modo: function (m) { B.modo(m); }, est: function (v) { B.cambiar("sacudida", function (s) { s.pgvest = v === "si"; }); }, evento: function (v) { B.editarEvento(v.trim()); }, cargar: function () { if (!S().evento) return "Escribe el código del sismo."; B.cargar(S().evento); return "Pidiendo el ShakeMap al USGS…"; } },
      arte: function (o) { return registro(o, { pga: 0.35, mw: 7.4 }); }
    },
    licuefaccion: {
      nombre: "¿Se licúa?", da: "La respuesta para tu lugar", panel: "licuefaccion", banda: "Los tres modelos, sus topes y cuánto cambian.",
      pregunta: function () { return "¿Se licúa el suelo?"; },
      estado: function () { var z = r(); z = z && z[S().modelo]; return { hay: hay() && !!z, texto: z ? z.P === null ? "No se calcula aquí" : "Probabilidad de " + P(z.P) : "" }; },
      datos: function () { var z = r(); return M.chips("m", [["usgs", "Ground Failure"], ["general", "Zhu general"], ["costero", "Zhu costero"]], S().modelo, "Modelo") + (z ? "<div>" + M.et("Lo que dice cada uno") + "<div class='f-lista'>" + [["usgs", "Ground Failure"], ["general", "Zhu general"], ["costero", "Zhu costero"]].map(function (k) { return "<div class='f-dato'><b>" + P(z[k[0]].P) + "</b><span>" + k[1] + "</span></div>"; }).join("") + "</div></div>" : "") + M.pista(S().modelo === "costero" ? "El costero es exploratorio: sirve si los daños se concentran a menos de 20 km de la costa." : "Son modelos regionales, con celdas de casi 1 km. No reemplazan un ensayo en el terreno."); },
      escena: function (o) { var z = r(); if (!z) return vacia(o); z = z[S().modelo]; return hervor(o, { P: z.P, LSE: z.LSE, um: S().umbral }); }, ejemplo: ej, ejArriba: true,
      resultado: function () { var z = r(); if (!z) return { tit: "La licuefacción", vacio: porque() }; z = z[S().modelo]; if (z.P === null) return { tit: "En este lugar", vacio: "No se calcula", nota: B.CORTES[z.corte] }; return { tit: "La probabilidad es de", valor: P(z.P).replace(" %", ""), u: "%", nota: clasifica(z) + (z.LSE >= 0.1 ? " Cerca del " + sig(z.LSE, 2) + " % de la celda mostraría señales en la superficie." : "") + vecinasTxt(), aviso: B.supuestos() }; },
      acciones: { m: function (v) { B.cambiar(null, function (s) { s.modelo = v; }); } },
      arte: function (o) { return hervor(o, { P: 0.55, LSE: 14, um: 0.4 }); }
    },
    zona: {
      nombre: "La zona", da: "Dónde más pasaría", panel: "mapa-zona", banda: "Mapa con fondo y todas las capas.",
      pregunta: function () { return "¿Y en los alrededores?"; },
      estado: function () { return { hay: hay() && !!r(), texto: "Mapa de probabilidad" }; },
      datos: function () { return M.chips("cerca", [["0", "Todo el país"], ["1", "Mi zona"]], cerca ? "1" : "0", "Ver") + leyenda() + M.pista(S().modo === "shakemap" ? "Con la sacudida de cada lugar según el ShakeMap." : "Usa la misma sacudida, lluvia y nivel del agua en todo el mapa. Sirve para comparar lugares, no es un escenario."); },
      escena: function (o) { return S().modo === "shakemap" && !B.evento() ? vacia(o) : mapa(o, { capa: "P", zona: cerca ? 0.35 : 0 }); }, ejemplo: ej, ejArriba: "der",
      resultado: function () { var z = r(); if (!z) return { tit: "La zona", vacio: porque() }; var c = alrededor();
        if (!c.n) return { tit: "La zona", vacio: "Sin celdas evaluables", nota: resumenZona(c) };
        return { tit: "A menos de 10 km alcanza el umbral", valor: Math.round(100 * c.si / c.n), u: "%", nota: resumenZona(c), aviso: B.supuestos() }; },
      acciones: { cerca: function (v) { cerca = v === "1"; } },
      toque: function (x, y) { if (!vista) return; B.lugar(+(vista.x0 + x / vista.k).toFixed(4), +(vista.y1 - y / vista.k).toFixed(4)); },
      arte: function (o) { return B.capas() && sa() ? mapa(o, { capa: "P", pin: false }) : mapa(o, { capa: "tierra", pin: false }); }
    },
    perforacion: {
      nombre: "Tu perforación", da: "Qué capas se licuarían", panel: "perforacion", banda: "Golpes SPT, finos y factor de seguridad por capa.",
      pregunta: function () { return "¿Qué dice tu perforación?"; },
      estado: function () { var x = B.sondeo(); return { hay: !!(x && x.filas.length), texto: x && x.r ? x.r.lpi > 0 ? "Se licuarían " + sig(x.r.espesor, 2) + " m" : "Resiste" : x ? M.plural(x.filas.length, "capa") : "" }; },
      datos: function () { return M.et("Una capa por línea: profundidad, golpes, finos y tipo de suelo.") + M.pega("sondeo", S().sondeo, "1.5; 4; 12; arena\n3.0; 6; 8; arena\n4.5; 5; 70; arcilla", 7, "Golpes de la perforación") + M.control("wtd2") + M.pista("Los golpes son los del ensayo SPT, sin corregir. El método no evalúa arcillas: escribe «arcilla» en esas capas. La sacudida sale de la ficha La sacudida."); },
      escena: function (o) { var x = B.sondeo(); return x && x.r ? perfil(o, x.r) : perfil(o, null); }, ejemplo: function () { return S().puesto.sondeo ? false : !!S().ej; }, ejArriba: "der",
      resultado: function () { var x = B.sondeo(); if (!x || !x.r) return { tit: "Tu perforación", vacio: x && x.sinSacudida ? "Falta la sacudida" : "Sin golpes todavía", nota: x && x.errores.length ? x.errores[0] : "Es lo único que puede hablar de un punto exacto. El mapa solo compara zonas." }; return Object.assign(resSondeo(x), { aviso: B.avisosSondeo(x).join(" ") }); },
      acciones: { sondeo: function (v) { B.cambiar("sondeo", function (s) { s.sondeo = v.slice(0, 4000); }); } },
      arte: function (o) { return perfil(o, ARTE); }
    }
  };
  function resSondeo(x) {
    var r = x.r, p = r.peor; if (!p) return { tit: "Tu perforación", vacio: "Nada que evaluar", nota: "Todas las capas son arcilla o están sobre el agua." };
    var malas = r.capas.filter(function (c) { return c.estado === "licua"; });
    return { tit: "La capa más débil, a " + sig(p.z) + " m, tiene un factor de", valor: B.numFS(p).replace("más de ", ">\u202f"), u: "", nota: malas.length ? "Menos de 1 significa que se licuaría. Pasa en " + M.plural(malas.length, "capa") + ", cerca de " + sig(r.espesor, 2) + " m de suelo. El índice LPI es " + sig(r.lpi, 2) + ": posibilidad " + r.clase + " de ver daños en la superficie." : "Más de 1 significa que resiste. Ninguna capa evaluada se licuaría con esta sacudida." };
  }
  /* Perforación: cada barra es una capa, su largo son los golpes. */
  var ARTE = { capas: [[1.5, 5, "seca"], [3, 7, "licua"], [4.5, 6, "licua"], [6, 9, "licua"], [7.5, 4, "arcilla"], [9, 20, "resiste"], [10.5, 30, "resiste"]].map(function (c, i) { return { z: c[0], n: c[1], estado: c[2], desde: i * 1.5 + (i ? 0.75 : 0), hasta: i * 1.5 + 2.25 }; }), hondo: 11.25 };
  function perfil(o, r) {
    var u = o.letra, top = o.sinTexto ? 0 : u * 2.4, H = o.h - top, x0 = o.sinTexto ? 0 : u * 3.4, W = o.w - x0, g = D.rect(0, 0, o.w, o.h, "#dff1fb"), c = r ? r.capas : [], hondo = r ? Math.max(6, r.hondo) : 12, k = H / hondo, nmax = Math.max(30, Math.max.apply(null, c.map(function (z) { return z.n; }).concat(0)) * 1.1), wtd = r === ARTE ? 2.3 : S().wtd, FON = { licua: "#ffd2c4", resiste: "#dcecc0", seca: "#f1e2c4", arcilla: "#cdbfd6" }, BAR = { licua: "#e0452f", resiste: "#5f9c3a", seca: "#b89a63", arcilla: "#8d7a9c" };
    g += D.rect(0, top, o.w, H, "#efe3cb");
    c.forEach(function (z) { var y = top + z.desde * k, h = (z.hasta - z.desde) * k, l = Math.max(u * 0.3, W * (o.sinTexto ? 0.86 : 0.62) * Math.min(1, z.n / nmax)), a = Math.min(h * 0.55, u * 1.7); g += D.rect(0, y, o.w, h + 0.5, FON[z.estado]) + D.trazo([[0, y], [o.w, y]], "#fff", u * 0.12) + D.rect(x0, top + z.z * k - a / 2, l, a, BAR[z.estado], "rx='" + D.n(a / 3) + "' " + D.borde(u * 0.14)); });
    if (wtd < hondo) { var y = top + wtd * k; g += D.trazo([[0, y], [o.w, y]], "#1f4a9c", u * 0.26, "stroke-dasharray='" + D.n(u * 0.8) + " " + D.n(u * 0.55) + "'"); if (!o.sinTexto) g += D.placa(o.w - u * 3.6, y, u * 0.9, "agua", o); }
    g += D.trazo([[0, top], [o.w, top]], D.tinta, u * 0.2);
    if (!o.sinTexto) {
      var paso = hondo > 16 ? 5 : hondo > 8 ? 2 : 1, m; for (m = paso; m < hondo; m += paso) g += D.letra(u * 0.5, top + m * k + u * 0.35, u * 0.88, m + " m", { a: "start" });
      if (c.length) g += D.letra(x0, top - u * 0.8, u * 0.95, "Golpes por capa", { a: "start" }); else g += D.letra(o.w / 2, top + H / 2, u * 1.1, "Pega los golpes de tu perforación");
      c.forEach(function (z) { var l = W * (o.sinTexto ? 0.86 : 0.62) * Math.min(1, z.n / nmax), y = top + z.z * k; if ((z.hasta - z.desde) * k < u * 1.1) return; g += D.letra(x0 + Math.max(u * 0.3, l) + u * 0.5, y + u * 0.35, u * 0.92, z.n + (z.estado === "licua" ? " · se licúa" : ""), { a: "start" }); });
    }
    return D.svg(o, g, r && r !== ARTE ? "Perforación: " + c.map(function (z) { return "a " + z.z + " m, " + z.n + " golpes, " + { licua: "se licuaría", resiste: "resiste", seca: "sobre el agua", arcilla: "arcilla" }[z.estado]; }).join("; ") : "Perforación con sus golpes por capa");
  }
  var cerca = true, viz = null;
  function vecinasTxt() { var v = B.vecindad(); return v ? " En las celdas de al lado, a cerca de 1 km, va de " + P(v.P[0]) + " a " + P(v.P[1]) + "." : ""; }
  // Celdas de tierra con el centro a menos de 10 km del sitio que pasan el umbral.
  function alrededor() {
    var K = B.capas(), s = S(), a0 = sa(), ev = s.modo === "shakemap", c = JSON.stringify([s.lon, s.lat, a0, s.precip, s.wtd, s.modelo, s.umbral, s.topes, s.p5, s.vsmodo, ev && B.evento() ? B.evento().turno : 0]); if (viz && viz.c === c) return viz;
    var q = { c: c, n: 0, si: 0 }, m = K.meta, rad = Math.PI / 180;
    var fila = Math.floor((m.lat1 - s.lat) / m.d), col = Math.floor((s.lon - m.lon0) / m.d);
    // Recorrer índices evita contar dos veces una celda al caer en un borde por redondeo.
    for (var y = Math.max(0, fila - 12); y <= Math.min(m.nr - 1, fila + 12); y++) for (var x = Math.max(0, col - 12); x <= Math.min(m.nc - 1, col + 12); x++) {
      var i = y * m.nc + x;
      if (K.region[i] !== 1) continue;
      var punto = K.celda(i);
      var h = Math.sin((punto.lat - s.lat) * rad / 2) ** 2 +
        Math.cos(s.lat * rad) * Math.cos(punto.lat * rad) * Math.sin((punto.lon - s.lon) * rad / 2) ** 2;
      if (12742 * Math.asin(Math.sqrt(h)) >= 10) continue;
      var a = ev ? B.sacudidaEn(punto.lon, punto.lat) : a0;
      if (!a || a.fuera) continue;
      var g = K.grad(K.pend[i]), dr = K.drio[i] / 10, dc = K.dcosta[i] / 10, b = { pgv: a.pgv, pga: a.pga, mw: a.mw, vs30: MOD.vs30Pendiente(g, "activo", s.vsmodo).vs30, precip: s.precip, wtd: s.wtd, dw: Math.min(dr, dc), dr: dr, dc: dc, pendiente: MOD.gradosDeGradiente(g) }, z = s.modelo === "usgs" ? MOD.usgs(b, MOD.opcionesTopes(s.topes, s.p5)) : s.modelo === "general" ? MOD.zhuGeneral(b) : MOD.zhuCostero(b);
      if (z.P === null) continue;
      q.n++;
      if (z.P >= s.umbral) q.si++;
    }
    return (viz = q);
  }
  function resumenZona(c) {
    if (!c.n) return "Sin celdas evaluables de Ecuador con centro a menos de 10 km.";
    return c.si + " de " + c.n + " celdas evaluables de Ecuador (" + Math.round(100 * c.si / c.n) +
      " %) alcanzan el umbral de " + Math.round(100 * S().umbral) + " % a menos de 10 km, con " + modelo() + ". Se usan los centros y las capas regionales.";
  }
  function pos(k, v, a, b) { var x = M.leer(v), s = S(); if (!(x >= a && x <= b)) return "Escribe un número entre " + a + " y " + b + "."; if (k === "lon") B.lugar(x, s.lat); else B.lugar(s.lon, x); }
  function dist(k, v, b) { if (!String(v).trim()) { B.cambiar("agua", function (s) { s[k] = null; }); return; } var x = M.leer(v); if (!(x >= 0 && x <= b)) return "Escribe un número entre 0 y " + b + " km."; B.cambiar("agua", function (s) { s[k] = x; }); }

  // ---------------------------------------------------------------- informe
  function informe(ancho) {
    var s = S(), x = t(), a = sa(), z = r(), cif = [], sec = [], bien = [], rev = [], sup = [], fal = [], refs = ["Wald, D. J. y Allen", "Zhu, J."], tb, m = z && z[s.modelo];
    if (m) cif.push(["licuefaccion", "Probabilidad de licuarse", P(m.P), ""]); if (m && m.LSE !== null) cif.push(["licuefaccion", "Área con señales", B.pct(m.LSE), ""]); if (x) cif.push(["suelo", "Vs30 " + (x.medido ? "medido" : "estimado"), String(B.medida(x.vs30, 620, 0)), "m/s"]); cif.push(["agua", "Nivel del agua", sig(s.wtd), "m"]); if (a) cif.push(["sacudida", "Sacudida (PGA" + (B.origen("pga") === "de partida" ? " de partida" : "") + ")", B.medida(a.pga, 0.1, 3), "g"]);
    if (x) {
      tb = M.dl([["Coordenadas", s.lat.toFixed(4) + ", " + s.lon.toFixed(4)], ["Elevación", x.celda.elev + " m"], ["Pendiente", sig(x.pend) + "°"], ["Río más cercano", (x.drMas ? "más de " : "") + km(x.dr) + " km"], ["Costa", km(x.dc) + " km"]]); sec.push({ t: "El lugar", html: M.figura(mapa(M.caja(ancho, 460), { capa: "tierra" }), "Mapa hecho con las capas de la herramienta, en celdas de unos 0.93 km.") + tb.html, txt: tb.txt }); if (x.celda.sustituida) rev.push("El punto cae en el mar: el suelo se tomó de una celda de tierra a " + sig(x.celda.distanciaKm) + " km."); if (x.celda.region === 2) rev.push("El punto está fuera de Ecuador, donde las capas no se han comprobado.");
      tb = M.dl([["Vs30", B.medida(x.vs30, 620, 0) + " m/s, " + (x.medido ? "medido" : "estimado por la pendiente")]].concat(x.medido ? [] : [["Clase NEHRP", x.wa.clase], ["Intervalo de la tabla", intervalo(x.wa)]])); sec.push({ t: "El suelo", html: M.figura(columna(M.caja(ancho, 360), x.vs30), "Los primeros 30 m y la onda que los cruza. El dibujo del suelo es ilustrativo.") + tb.html, txt: tb.txt }); if (x.medido) bien.push("El Vs30 es medido, no estimado."); else fal.push("Un Vs30 medido en el lugar.");
    } else rev.push((porque() || "No hay terreno en ese punto") + ".");
    tb = M.dl([["Nivel del agua", sig(s.wtd) + " m de hondura"], ["Lluvia media", sig(s.precip) + " mm al año"]].concat(x ? [["Agua más cercana", km(x.dw) + " km" + (s.dr !== null || s.dc !== null ? ", corregida a mano" : "")]] : [])); sec.push({ t: "El agua", html: M.figura(corteAgua(M.caja(ancho, 360), { wtd: s.wtd, lluvia: s.precip, rot: x ? (x.dr <= x.dc ? "río a " : "mar a ") + km(x.dw) + " km" : "" }), "La hondura del agua está a escala. La distancia al río, no.") + tb.html, txt: tb.txt });
    if (a) { tb = M.dl([["Magnitud", "Mw " + a.mw.toFixed(1) + ", " + B.origen("mw")], ["PGA", B.medida(a.pga, 0.1, 3) + " g, " + B.origen("pga")], ["PGV", B.medida(a.pgv, 3, 1) + " cm/s, " + B.origen("pgv")], ["Intensidad aproximada", intensidad(a.pga)], ["De dónde sale", a.fuente === "shakemap" ? "ShakeMap " + B.identidad(B.evento()) : s.ej ? "ejemplo" : "sismo supuesto"]]); sec.push({ t: "La sacudida", html: tb.html, txt: tb.txt }); refs.push("Worden"); } else fal.push(S().modo === "shakemap" ? "El ShakeMap del sismo (ficha La sacudida)." : "La sacudida en el lugar.");
    if (z) {
      tb = M.tabla([["Modelo"], ["Probabilidad", 1], ["Área con señales", 1]], ["usgs", "general", "costero"].map(function (k) { return [B.NOMBRES[k] + (k === s.modelo ? " (elegido)" : ""), P(z[k].P), z[k].LSE === null ? "—" : B.pct(z[k].LSE)]; })); var fs = m.P !== null ? B.sensibilidad(x, a) : [], tb2 = fs.length ? M.tabla([["Si cambia…"], ["De", 1], ["A", 1]], fs.map(function (f) { return [f[0], P(f[1]), P(f[2])]; })) : null;
      sec.push({ t: "¿Se licúa?", html: M.figura(hervor(M.caja(ancho, 400), { P: m.P, LSE: m.LSE, um: s.umbral }), "Dibujo ilustrativo. La barra es la probabilidad del modelo elegido.") + "<p>" + esc(m.P === null ? B.CORTES[m.corte] : "La probabilidad es de " + P(m.P) + ". " + clasifica(m) + vecinasTxt()) + "</p>" + tb.html + (tb2 ? "<h4>Cuánto cambia si un dato es otro</h4>" + tb2.html : ""), txt: [clasifica(m) || B.CORTES[m.corte]].concat(tb.txt, tb2 ? tb2.txt : []) }); refs.push("Allstadt", "Rashidian");
      if (fs.length) sup.push("La sensibilidad cambia un dato a la vez. El rango no es un intervalo de confianza.");
      var pr = fs.map(function (f) { return [f[1], f[2]]; }).reduce(function (l, f) { return l.concat(f); }, []).filter(function (v) { return v !== null && isFinite(v); }); if (pr.length && m.P !== null) { pr.push(m.P); var lo = Math.min.apply(null, pr), hi = Math.max.apply(null, pr); if (lo < s.umbral && hi >= s.umbral) rev.push("La respuesta puede cambiar de lado del umbral con un solo dato: va de " + P(lo) + " a " + P(hi) + "."); else bien.push("Al cambiar un dato a la vez, la respuesta queda del mismo lado del umbral (" + P(lo) + " a " + P(hi) + ")."); }
      var c = alrededor(); sec.push({ t: "La zona", html: M.figura(mapa(M.caja(ancho, 460), { capa: "P", zona: 0.35 }), "Probabilidad con el modelo elegido" + (s.modo === "shakemap" ? "." : ", con la misma sacudida, lluvia y nivel del agua en todo el mapa.")) + leyenda() + "<p>" + esc(resumenZona(c)) + "</p>", txt: [resumenZona(c)] });
    }
    var ve = m && m.P !== null ? B.vecindad() : null; if (ve && ve.P[0] < s.umbral && ve.P[1] >= s.umbral) rev.push("En las celdas de al lado, a cerca de 1 km, la probabilidad va de " + P(ve.P[0]) + " a " + P(ve.P[1]) + ": un paso cambia la respuesta.");
    if (B.supuestos()) sup.unshift(B.supuestos());
    var so = B.sondeo();
    if (so && so.r) {
      var q = so.r, rs = resSondeo(so); tb = M.tabla([["Hondura (m)", 1], ["Golpes", 1], ["Finos (%)", 1], ["Factor", 1], ["Probabilidad", 1], ["Resultado"]], q.capas.map(function (c) { return [sig(c.z), String(c.n), c.fc === null ? "—" : sig(c.fc), B.numFS(c), c.pl === null ? "—" : P(c.pl), { licua: "se licúa", resiste: "resiste", seca: "sobre el agua", arcilla: "no se evalúa" }[c.estado]]; }));
      sec.push({ t: "Tu perforación", html: M.figura(perfil(M.caja(ancho, 460), q), "El largo de cada barra son los golpes medidos.") + "<p>" + esc((rs.valor ? rs.tit + " " + B.numFS(q.peor) + ". " : "") + rs.nota) + "</p>" + tb.html, txt: [(rs.valor ? rs.tit + " " + B.numFS(q.peor) + ". " : "") + rs.nota].concat(tb.txt) });
      if (q.peor) cif.push(["perforacion", "Factor más bajo, a " + sig(q.peor.z) + " m", B.numFS(q.peor), ""]); if (q.peor) cif.push(["perforacion", "Índice LPI", sig(q.lpi, 2), ""]);
      B.avisosSondeo(so).forEach(function (a) { rev.push(a); });
      sup.push("En la perforación: martillo con " + sig(s.er) + " % de energía, barras 1.5 m más largas que la profundidad y suelo de " + sig(s.g1) + " y " + sig(s.g2) + " kN/m³ sobre y bajo el agua.", "Un factor menor que 1 usa la curva de diseño, que está del lado prudente: en 118 sitios que no se licuaron, avisó de más en 30.");
      refs.push("Boulanger", "Idriss", "Iwasaki", "Youd");
    }
    sup.push("Los modelos no se ajustaron con sismos de Ecuador ni con pozos de este lugar.", "El mapa no señala el punto exacto. En Pedernales 2016, los 55 desplazamientos laterales vistos en el campo caían en celdas con más valor que una cualquiera solo 60 de cada 100 veces.", "Cada celda mide casi 1 km: no se ven rellenos, cauces viejos ni capas de arena bajo el terreno."); if (!(so && so.r)) fal.push("Ensayos en el terreno para saber si hay arena suelta. Con golpes SPT, usa la ficha Tu perforación.");
    return { nombre: s.nombre, tipo: "Informe de suelo y licuefacción", ejemplo: s.ej ? "Es un caso puesto para probar la página: la sacudida, la lluvia y el nivel del agua son valores de prueba." : "", cifras: cif, secciones: sec, bien: bien, revisar: rev, supuesto: sup, falta: fal, refs: M.referencias(METODO.HTML, refs), pie: "Hecho con Suelo y licuefacción. Es una estimación regional: no reemplaza ensayos de campo ni un estudio geotécnico." };
  }

  function ct(que, k, op) { op.leer = function () { return S()[k]; }; op.poner = function (v) { B.cambiar(que, function (s) { s[k] = v; if (que === "sacudida") s.puesto[k] = 1; }); }; return op; }
  M.iniciar({
    clave: "sitio-licuefaccion-v1", color: COLOR, orden: ["lugar", "suelo", "agua", "sacudida", "licuefaccion", "zona", "perforacion"], datos: ["lugar", "suelo", "agua", "sacudida"], fichas: F, paneles: ["lugar", "suelo", "agua", "sacudida", "licuefaccion", "mapa-zona", "perforacion", "metodologia"], metodo: "metodologia", abrirPanel: B.abrirPanel, antes: { sitio: "licuefaccion", validacion: "metodologia" },
    tuEstudio: "Tu estudio", ejNombre: "Por ejemplo, Terreno del río", ejSitio: "Por ejemplo, Portoviejo", pregunta: "¿Se licuaría tu terreno?", sub: "Con agua y una sacudida fuerte, la arena suelta se comporta como líquido. Elige un lugar y mira qué tan probable es.", conQue: "Elige un lugar o cambia la sacudida.",
    controles: {
      vs: ct("vs", "vsmed", { et: "Vs30 medido", u: "m/s", min: 100, max: 1500, base: 300, paso: 10, tope: [100, 2000] }), wtd: ct("freatico", "wtd", { et: "Hondura del agua", ayuda: "nivel freático", u: "m", min: 0, max: 40, base: 3, paso: 0.5, tope: [0, 200] }), wtd2: ct("freatico", "wtd", { et: "Hondura del agua", ayuda: "en la perforación", u: "m", min: 0, max: 40, base: 3, paso: 0.5, tope: [0, 200] }), precip: ct("lluvia", "precip", { et: "Lluvia", ayuda: "media de un año", u: "mm", min: 0, max: 5000, base: 700, paso: 50, tope: [0, 8000] }),
      mw: ct("sacudida", "mw", { et: "Magnitud", u: "Mw", min: 5, max: 9, base: 7.8, dec: 1, paso: 0.1, tope: [4, 9.5] }), pga: ct("sacudida", "pga", { et: "PGA", ayuda: "aceleración máxima del suelo", u: "g", min: 0.02, max: 1.5, base: 0.35, log: true, tope: [0, 3] }), pgv: ct("sacudida", "pgv", { et: "PGV", ayuda: "velocidad máxima del suelo", u: "cm/s", min: 1, max: 200, base: 40, log: true, tope: [0, 400] })
    },
    hayDatos: hay, ejemplo: { es: function () { return !!S().ej; }, abrir: B.ejemplo, texto: "Es un caso puesto para probar la página: la sacudida, la lluvia y el nivel del agua son valores de prueba." }, informe: informe
  });
})();
