/* Licuefacción en una perforación con golpes SPT: Idriss y Boulanger (2008, 2010) con el factor de magnitud de
   Boulanger e Idriss (2014), y el índice LPI de Iwasaki et al. (1978). Profundidades en m, esfuerzos en kPa. */
(function (root, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica(); else root.SPT = fabrica();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var PA = 101.325, AGUA = 9.81;

  // Finos (ec. 2.23), corrección por profundidad (ec. 2.15, se resuelve iterando) y varillaje (Youd et al., 2001).
  function deltaFinos(fc) { return Math.exp(1.63 + 9.7 / (fc + 0.01) - Math.pow(15.7 / (fc + 0.01), 2)); }
  function varillaje(z) { var l = z + 1.5; return l < 3 ? 0.75 : l < 4 ? 0.8 : l < 6 ? 0.85 : l < 10 ? 0.95 : 1; }
  function corregir(n60, sef, fc) {
    var d = deltaFinos(fc), n1 = n60, cn = 1, i;
    for (i = 0; i < 80; i++) { cn = Math.min(1.7, Math.pow(PA / sef, 0.784 - 0.0768 * Math.sqrt(Math.min(46, n1 + d)))); n1 = n60 * cn; }
    return { cn: cn, n1: n1, n1cs: n1 + d };
  }
  // Sacudida a cada profundidad (ec. 2.14): cuánto menos se mueve el suelo abajo que en la superficie.
  function rd(z, mw) { return Math.exp(-1.012 - 1.126 * Math.sin(z / 11.73 + 5.133) + (0.106 + 0.118 * Math.sin(z / 11.28 + 5.142)) * mw); }
  function ksigma(sef, n) { var c = Math.min(0.3, 1 / (18.9 - 2.55 * Math.sqrt(Math.min(37, n)))); return Math.min(1.1, 1 - c * Math.log(sef / PA)); }
  function msf(mw, n) { var x = Math.min(2.2, 1.09 + Math.pow(n / 31.5, 2)); return 1 + (x - 1) * (8.64 * Math.exp(-mw / 4) - 1.325); }
  function serie(n) { return n / 14.1 + Math.pow(n / 126, 2) - Math.pow(n / 23.6, 3) + Math.pow(n / 25.4, 4); }
  // Resistencia con Mw 7.5 y 1 atm (ec. 2.25). Desde 37.5 golpes corregidos la arena se toma como densa: no se licúa.
  function crr(n) { return n >= 37.5 ? Infinity : Math.min(2, Math.exp(serie(n) - 2.8)); }
  function fi(x) { // normal acumulada (Abramowitz y Stegun 7.1.26)
    var t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
    return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }
  // Idriss y Boulanger (2010), ec. 6.26: la curva de diseño queda una desviación (0.13) por debajo de la central.
  function probabilidad(csr75, n) { return n >= 37.5 ? 0 : fi((Math.log(csr75) - serie(n) + 2.67) / 0.13); }

  /* Un punto: p = { z, sv, sef, n1, fc, mw, amax } con los golpes ya corregidos, o n60 sin corregir. */
  function punto(p) {
    var c = p.n1 !== undefined ? { cn: null, n1: p.n1, n1cs: p.n1 + deltaFinos(p.fc) } : corregir(p.n60, p.sef, p.fc);
    var r = rd(p.z, p.mw), ks = ksigma(p.sef, c.n1cs), m = msf(p.mw, c.n1cs), csr = 0.65 * p.amax * p.sv / p.sef * r, csr75 = csr / (m * ks), R = crr(c.n1cs);
    return { cn: c.cn, n1: c.n1, n1cs: c.n1cs, rd: r, ks: ks, msf: m, csr: csr, csr75: csr75, crr: R, fs: R / csr75, pl: probabilidad(csr75, c.n1cs) };
  }

  /* Lee «profundidad, golpes, finos, tipo», una capa por línea. Acepta coma o punto decimal, y punto y coma,
     tabulador, espacio o coma entre datos. Devuelve { filas, errores }. */
  function leer(texto) {
    var filas = [], errores = [];
    String(texto || "").split(/\r?\n/).forEach(function (l, i) {
      var t = l.trim(); if (!t) return;
      var c = /[;\t]/.test(t) ? t.split(/[;\t]/) : /\S\s+\S/.test(t) ? t.split(/\s+/).map(function (x) { return x.replace(/,$/, ""); }) : t.split(",");
      c = c.map(function (x) { return x.trim(); }).filter(function (x, j) { return x !== "" || j < 3; });
      function num(x) { var s = String(x || "").replace(",", ".").replace(/%$/, ""); return /^\d+(\.\d*)?$|^\.\d+$/.test(s) ? +s : NaN; }
      var z = num(c[0]), rechazo = /^(r|rechazo)$/i.test(c[1] || ""), n = rechazo ? 50 : num(c[1]);
      if (isNaN(z) && isNaN(n)) { if (filas.length || i > 1) errores.push("Línea " + (i + 1) + ": no se entiende."); return; } // encabezado
      var tipo = c.filter(function (x) { return /[a-záéíóú]{3,}/i.test(x) && !/^rechazo$/i.test(x); }).join(" "), arcilla = /arcill|^c[lh]\b|turba|org[aá]nic/i.test(tipo), fc = num(c[2]);
      if (!(z > 0 && z <= 30)) { errores.push("Línea " + (i + 1) + ": la profundidad va de 0 a 30 m."); return; }
      if (!(n >= 0 && n <= 100)) { errores.push("Línea " + (i + 1) + ": los golpes van de 0 a 100."); return; }
      if (!isNaN(fc) && fc > 100) { errores.push("Línea " + (i + 1) + ": los finos van de 0 a 100 %."); return; }
      if (filas.length && z <= filas[filas.length - 1].z) { errores.push("Línea " + (i + 1) + ": cada profundidad debe ser mayor que la anterior."); return; }
      filas.push({ z: z, n: n, fc: isNaN(fc) ? null : fc, arcilla: arcilla, tipo: tipo, rechazo: rechazo });
    });
    return { filas: filas, errores: errores };
  }

  /* Perfil completo. q = { wtd, amax, mw, er: energía del martillo en %, g1 y g2: peso del suelo sobre y bajo el agua, kN/m³ } */
  function perfil(filas, q) {
    var sup = 0, capas = filas.map(function (f, i) {
      var s = filas[i + 1], base = s ? (f.z + s.z) / 2 : f.z + (i ? (f.z - filas[i - 1].z) / 2 : Math.min(0.75, f.z)), c = { z: f.z, n: f.n, fc: f.fc, arcilla: f.arcilla, tipo: f.tipo, desde: sup, hasta: base }; sup = base;
      var sv = q.g1 * Math.min(f.z, q.wtd) + q.g2 * Math.max(0, f.z - q.wtd), sef = sv - AGUA * Math.max(0, f.z - q.wtd);
      c.sv = sv; c.sef = sef; c.n60 = f.n * q.er / 60 * varillaje(f.z);
      Object.assign(c, punto({ z: f.z, sv: sv, sef: sef, n60: c.n60, fc: f.fc === null ? 0 : f.fc, mw: q.mw, amax: q.amax }));
      c.estado = f.arcilla ? "arcilla" : f.z < q.wtd ? "seca" : c.fs < 1 ? "licua" : "resiste";
      if (c.estado === "arcilla" || c.estado === "seca") c.fs = c.pl = null;
      return c;
    });
    var lpi = 0, espesor = 0, peor = null;
    capas.forEach(function (c) {
      if (c.fs === null) return; if (!peor || c.fs < peor.fs) peor = c; if (c.fs >= 1) return;
      var a = Math.min(20, Math.max(c.desde, q.wtd)), b = Math.min(20, c.hasta); espesor += Math.max(0, c.hasta - Math.max(c.desde, q.wtd));
      if (b > a) lpi += (1 - c.fs) * (10 * (b - a) - 0.25 * (b * b - a * a));
    });
    return { capas: capas, lpi: lpi, clase: clase(lpi), espesor: espesor, peor: peor, hondo: sup, completo: sup >= 20 };
  }
  // Iwasaki et al. (1982).
  function clase(x) { return x === 0 ? "muy baja" : x <= 5 ? "baja" : x <= 15 ? "alta" : "muy alta"; }

  return { deltaFinos: deltaFinos, varillaje: varillaje, corregir: corregir, rd: rd, ksigma: ksigma, msf: msf, crr: crr, probabilidad: probabilidad, punto: punto, leer: leer, perfil: perfil, clase: clase };
});
