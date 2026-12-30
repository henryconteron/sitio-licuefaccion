/*
 * Contraste con un inventario de campo: el sismo de Pedernales, 16 de abril de 2016.
 * Sitios de Chunga, K., Livio, F. A., Martillo, C., Lara-Saavedra, H., Ferrario, M. F., Zevallos, I. y Michetti, A. M.
 * (2019), Geosciences, 9(9), 371, doi 10.3390/geosciences9090371, material suplementario, licencia CC BY 4.0.
 * Pasados aquí de UTM 17S a longitud y latitud (diezmilésimas de grado) y sin los cuatro registros repetidos.
 * «laterales» son los que los autores clasifican como desplazamiento lateral; «otros», los demás deslizamientos.
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.INVENTARIO = fabrica();
})(this, function () {
  "use strict";
  var LATERALES = "-800448,1071 -802408,-1835 -802544,-1952 -802550,-2016 -802551,-2018 -804415,-5159 -804698,-9901 -804689,-9914 -802277,-9329 " +
    "-802289,-3567 -802684,-3801 -799573,887 -800403,-5402 -807209,-9481 -804713,-9232 -804059,-6579 -804067,-6556 -802369,-7909 " +
    "-802439,-8040 -808817,-11311 -798918,-3769 -799830,668 -800470,712 -802668,-2021 -804236,-6085 -804584,-10606 -801830,-8995 " +
    "-802331,-3540 -802339,-3529 -802940,-4340 -799677,6400 -799945,1226 -800394,-6467 -800406,-5603 -800344,-4855 -807148,-9508 " +
    "-806379,-9445 -806358,-9451 -804412,-9171 -803507,-8467 -801626,-8483 -805019,-8959 -805212,-8507 -801041,-7071 -807915,-9590 " +
    "-808067,-9598 -802044,-8471 -800586,693 -800591,684 -800596,671 -802635,-2069 -800757,329 -800832,208 -802391,-1617 " +
    "-802442,-1843";
  var OTROS = "-800333,3678 -801789,-884 -801920,-979 -802147,-1245 -802161,-1252 -802174,-1259 -802182,-1271 -802165,-1322 -802303,-1412 " +
    "-803731,-3548 -803802,-3568 -804494,-4277 -804500,-4291 -804577,-4617 -804464,-5010 -804460,-5029 -804433,-5124 -804375,-5322 " +
    "-804345,-5379 -804301,-5508 -802250,-3573 -802444,-3340 -802601,-3576 -802649,-3654 -804317,-5460 -802709,-3665 -802733,-3981 " +
    "-802783,-4038 -802842,-4148 -802876,-4174 -799637,4963 -799696,4950 -799807,4886 -799938,4691 -800076,4458 -800109,4256 " +
    "-799871,4124 -802281,-4120 -799671,3845 -799614,3305 -804304,-5501 -804321,-7481 -804608,-7550 -804935,-7715 -800370,-5934 " +
    "-800246,-5907 -800185,-5424 -804238,-7484 -804138,-6812 -798948,-3826 -803659,-5110 -803402,-5494 -798486,-3489 -796754,-887 " +
    "-797362,-806 -802687,-3795 -802396,-1480 -802758,-2313 -803242,-2790 -803470,-3305 -803587,-3399 -804292,-5533 -804170,-5780 " +
    "-804239,-7483 -804900,-10648 -805706,-10749 -805845,-10995 -802926,-9490 -802928,-9459 -802025,-9355 -801813,-8951 -801798,-8909 " +
    "-802267,-3570 -802317,-3555 -802928,-4327 -803922,-5860 -798886,8293 -798956,8231 -799248,7290 -799563,5131 -799594,4994 " +
    "-799978,4668 -799362,1568 -800415,-5250 -800408,-5220 -800114,-4709 -800078,-4667 -805656,-9712 -803945,-6583 -802408,-7975 " +
    "-798818,-3622 -795083,-1871 -797333,-813 -798932,11 -808019,-10518 -808949,-10647 -798790,-3604 -798772,-3635 -798729,-3624 " +
    "-798696,-3591 -798696,-3561 -798677,-3528 -798319,-3456 -796557,-933 -796639,-930 -796646,-914 -797383,-802 -798024,-569 " +
    "-798944,14 -799295,187 -799384,260 -799469,349 -799625,425 -808001,-16964 -798399,-3520 -797925,-3359 -797748,-3471 " +
    "-797645,-3391 -797618,-3403 -795472,-1742 -795485,-1731 -795752,-1359 -795942,-1233 -796172,-1070 -796669,-912 -796683,-910 " +
    "-796685,-905 -796734,-893 -796970,-818 -795313,4331 -795518,9941 -795083,10169 -805477,-13568";
  function puntos(s) { return s.split(" ").map(function (p) { p = p.split(","); return [p[0] / 1e4, p[1] / 1e4]; }); }

  // Las nueve celdas alrededor de i, ella incluida, que no son mar.
  function vecinas(K, i) {
    var nc = K.meta.nc, nr = K.meta.nr, r = Math.floor(i / nc), c = i - r * nc, l = [];
    for (var y = Math.max(0, r - 1); y <= Math.min(nr - 1, r + 1); y++) for (var x = Math.max(0, c - 1); x <= Math.min(nc - 1, c + 1); x++) {
      if (K.region[y * nc + x] !== 0) l.push(y * nc + x);
    }
    return l;
  }

  // Área bajo la curva ROC: de cada cien pares (un sitio, un punto del fondo), en cuántos el sitio
  // tiene el valor mayor. Los empates cuentan la mitad y cada punto del fondo pesa lo que su área.
  function auc(sitios, fondo) {
    var f = fondo.slice().sort(function (a, b) { return a[0] - b[0]; }), s = sitios.slice().sort(function (a, b) { return a - b; });
    if (!f.length || !s.length) return NaN;
    var total = 0, suma = 0, menor = 0, i = 0;
    f.forEach(function (x) { total += x[1]; });
    s.forEach(function (v) {
      while (i < f.length && f[i][0] < v) menor += f[i++][1];
      for (var j = i, igual = 0; j < f.length && f[j][0] === v; j++) igual += f[j][1];
      suma += menor + igual / 2;
    });
    return suma / total / s.length;
  }

  // valor(celda) → { pga, lse } o null fuera del ShakeMap. El fondo es la tierra de Ecuador con PGA ≥ 0.1 g.
  function comparar(K, valor) {
    var n = K.meta.nc * K.meta.nr, V = new Float64Array(n).fill(-1), A = new Float64Array(n), fondo = [], cerca = [], pga = [], i, z;
    for (i = 0; i < n; i++) {
      if (K.region[i] === 0) continue;
      z = valor(K.celda(i)); if (!z) continue;
      V[i] = z.lse || 0; A[i] = z.pga;
    }
    function maximo(k) { return vecinas(K, k).reduce(function (m, j) { return Math.max(m, V[j]); }, 0); }
    for (i = 0; i < n; i++) if (K.region[i] === 1 && V[i] >= 0 && A[i] >= 0.1) {
      var peso = Math.cos(K.celda(i).lat * Math.PI / 180);
      fondo.push([V[i], peso]); cerca.push([maximo(i), peso]); pga.push([A[i], peso]);
    }
    function leer(s) {
      return puntos(s).map(function (p) { var c = K.puntoTierra(p[0], p[1]); return c && V[c.i] >= 0 ? { lse: V[c.i], cerca: maximo(c.i), pga: A[c.i] } : null; }).filter(Boolean);
    }
    var L = leer(LATERALES), O = leer(OTROS);
    function de(l, k) { return l.map(function (x) { return x[k]; }); }
    function uno(x) { return [x, 1]; }
    function parte(l, t) { var T = 0, s = 0; l.forEach(function (x) { T += x[1]; if (x[0] >= t) s += x[1]; }); return s / T; }
    return {
      sitios: L.length, otros: O.length, celdas: fondo.length,
      fondo: auc(de(L, "lse"), fondo), fondoCerca: auc(de(L, "cerca"), cerca), fondoPga: auc(de(L, "pga"), pga),
      contraOtros: auc(de(L, "lse"), de(O, "lse").map(uno)), contraOtrosCerca: auc(de(L, "cerca"), de(O, "cerca").map(uno)),
      uno: { sitios: L.filter(function (x) { return x.lse >= 1; }).length, sitiosCerca: L.filter(function (x) { return x.cerca >= 1; }).length, area: parte(fondo, 1), areaCerca: parte(cerca, 1) }
    };
  }

  return { LATERALES: puntos(LATERALES), OTROS: puntos(OTROS), vecinas: vecinas, auc: auc, comparar: comparar };
});
