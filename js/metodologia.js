/* Pestaña de metodología: texto con ecuaciones (KaTeX) y referencias. */
(function (root) {
  "use strict";

  function ec(tex) { return "<div class='ecuacion' data-tex='" + tex.replace(/'/g, "&#39;") + "'></div>"; }
  function i(tex) { return "<span data-texi='" + tex.replace(/'/g, "&#39;") + "'></span>"; }
  function doi(d) { return "<a href='https://doi.org/" + d + "'>doi:" + d + "</a>"; }

  var HTML = [
    "<h2>Metodología</h2>",
    "<p>La herramienta hace dos estimaciones <b>regionales</b> a partir de datos globales: el " + i("V_{S30}") + " de un sitio a partir de la pendiente del terreno, y la probabilidad de licuefacción con un modelo geoespacial que combina la sacudida con indicadores del suelo y del agua. Las dos sirven para comparar lugares y priorizar dónde hacer estudios, no para diseñar: no reemplazan ensayos de campo.</p>",

    "<h3>1. Vs30 desde la pendiente (Wald y Allen, 2007)</h3>",
    "<p>" + i("V_{S30}") + " es la velocidad media de las ondas de corte en los 30 m superiores:</p>",
    ec("V_{S30} = \\frac{30\\ \\mathrm{m}}{\\sum_k h_k / V_{S,k}}"),
    "<p>Wald y Allen (2007) mostraron que la pendiente topográfica, calculada con el modelo SRTM de 30″ (≈ 1 km), separa bien los suelos blandos de las cuencas y valles (pendiente baja) de la roca de las montañas (pendiente alta), porque los sedimentos finos se depositan en terrenos planos. Ajustaron rangos de pendiente para cada rango de " + i("V_{S30}") + " de las clases NEHRP, distintos para regiones tectónicamente activas y para continentes estables. Ecuador es una región activa:</p>",
    "<div class='tabla'><table><thead><tr><th>Clase NEHRP</th><th class='num'>Vs30 (m/s)</th><th class='num'>Pendiente (m/m), activa</th><th class='num'>Valor usado</th></tr></thead><tbody>",
    "<tr><td>E</td><td class='num'>&lt; 180</td><td class='num'>&lt; 1.0×10⁻⁴</td><td class='num'>90</td></tr>",
    "<tr><td>D</td><td class='num'>180–240</td><td class='num'>1.0×10⁻⁴ – 2.2×10⁻³</td><td class='num'>210</td></tr>",
    "<tr><td>D</td><td class='num'>240–300</td><td class='num'>2.2×10⁻³ – 6.3×10⁻³</td><td class='num'>270</td></tr>",
    "<tr><td>D</td><td class='num'>300–360</td><td class='num'>6.3×10⁻³ – 0.018</td><td class='num'>330</td></tr>",
    "<tr><td>C</td><td class='num'>360–490</td><td class='num'>0.018 – 0.050</td><td class='num'>425</td></tr>",
    "<tr><td>C</td><td class='num'>490–620</td><td class='num'>0.050 – 0.10</td><td class='num'>555</td></tr>",
    "<tr><td>C</td><td class='num'>620–760</td><td class='num'>0.10 – 0.138</td><td class='num'>690</td></tr>",
    "<tr><td>B</td><td class='num'>&gt; 760</td><td class='num'>&gt; 0.138</td><td class='num'>760</td></tr>",
    "</tbody></table></div>",
    "<p>La tabla se cotejó con la tabla 2 de Allen y Wald (2007, USGS OFR 2007-1357), de los mismos autores. Ese informe explica que Wald y Allen (2007) asignaron la mediana de cada clase, mientras que ellos interpolan dentro de cada rango según la pendiente. La herramienta ofrece las dos: por defecto el punto medio de cada rango, como Wald y Allen (2007) y OpenQuake, y como opción la interpolación de " + i("\\ln V_{S30}") + " contra " + i("\\ln") + " de la pendiente entre los bordes del rango. Ninguno de los dos trabajos fija un valor para los extremos abiertos (" + i("< 180") + " y " + i("> 760") + " m/s): con el punto medio se usan 90 y 760 m/s, como OpenQuake, y con la interpolación 180 y 760 m/s. En Ecuador casi ninguna celda cae en la clase E.</p>",
    "<p><b>Pendiente.</b> Allen y Wald (2007) advierten que la relación depende de la resolución del relieve, así que se calcula a la misma escala del artículo, 30″. El relieve son las teselas Terrarium de AWS Terrain Tiles en zoom 9, que sobre tierra vienen de SRTM (en el mar, de ETOPO1); se muestrean a 15″ y luego se promedian a 30″, de forma parecida a como se armó SRTM30. Los autores no dicen con qué algoritmo calcularon la pendiente; aquí se usa la magnitud del gradiente con diferencias centradas, con el paso este–oeste corregido por la latitud:</p>",
    ec("s = \\sqrt{\\left(\\frac{\\partial z}{\\partial x}\\right)^2 + \\left(\\frac{\\partial z}{\\partial y}\\right)^2}, \\qquad \\Delta y = 926.6\\ \\mathrm{m}, \\quad \\Delta x = \\Delta y\\cos\\varphi"),
    "<p><b>Límites.</b> Es un indicador estadístico con mucha dispersión: dentro de un mismo rango de pendiente el " + i("V_{S30}") + " real puede ser la mitad o el doble. Falla en mesetas de roca (pendiente baja con roca), en rellenos artificiales y en valles más estrechos que la celda de 1 km. Para el sismo de 2016, Beauval et al. (2017) encontraron diferencias de hasta 200 m/s entre el " + i("V_{S30}") + " de la pendiente y el inferido en estaciones del antearco, y de hasta 600 m/s en la Cordillera. Si tienes un " + i("V_{S30}") + " medido (MASW, refracción, sísmica de pozo), ponlo en las opciones y la herramienta lo usa en lugar del estimado.</p>",

    "<h3>2. Probabilidad de licuefacción (Zhu et al., 2017)</h3>",
    "<p>Zhu, Baise y Thompson (2017) ajustaron una regresión logística con 27 inventarios de licuefacción (sismos de Estados Unidos, Japón, Nueva Zelanda, China, Taiwán e India; ninguno de Sudamérica), usando solo variables disponibles en todo el mundo. La probabilidad es</p>",
    ec("P = \\frac{1}{1 + e^{-X}}"),
    "<p>con dos versiones. El <b>modelo 2 (general)</b>, el que los autores recomiendan para uso global y el que usa el USGS:</p>",
    ec("X = 8.801 + 0.334\\ln\\mathrm{PGV} - 1.918\\ln V_{S30} + 5.408\\times10^{-4}\\,\\mathrm{lluvia} - 0.2054\\,d_w - 0.0333\\,\\mathrm{wtd}"),
    "<p>El <b>modelo 1 (costero)</b>, para sismos cuya licuefacción quedó en promedio a menos de 20 km de la costa:</p>",
    ec("X = 12.435 + 0.301\\ln\\mathrm{PGV} - 2.615\\ln V_{S30} + 5.556\\times10^{-4}\\,\\mathrm{lluvia} - 0.0287\\sqrt{d_c} + 0.0666\\,d_r - 0.0369\\sqrt{d_c}\\,d_r"),
    "<p>donde PGV es la velocidad máxima del suelo (cm/s), " + i("V_{S30}") + " en m/s, la lluvia media anual en mm, " + i("d_r") + " la distancia al río más cercano, " + i("d_c") + " la distancia a la costa y " + i("d_w = \\min(d_r, d_c)") + " la distancia al agua, todas en km, y wtd la profundidad del nivel freático en m. Los coeficientes son los de la tabla 3 del artículo. Los autores asignan " + i("P = 0") + " si " + i("\\mathrm{PGV} < 3") + " cm/s o si " + i("V_{S30} > 620") + " m/s.</p>",
    "<p><b>Extensión areal.</b> La probabilidad se convierte en el porcentaje de la celda que se espera con evidencias de licuefacción en superficie. Es la ecuación 2 del artículo, una función logística en la que, según los autores, elevar el denominador al cuadrado mejora el ajuste:</p>",
    ec("\\mathrm{LSE}(P) = \\frac{a}{\\left(1 + b\\,e^{-cP}\\right)^2}"),
    "<p>con " + i("a = 42.08,\\ b = 62.59,\\ c = 11.43") + " para el modelo 1 y " + i("a = 49.15,\\ b = 42.40,\\ c = 9.165") + " para el modelo 2. Por eso un valor de " + i("P") + " de 0.3 o 0.4, que parece bajo, ya es alto: los autores proponen 0.3 como umbral conservador y 0.4 como equilibrado para decir que se espera licuefacción.</p>",

    "<h3>3. Adaptación local de Ground Failure</h3>",
    "<p>El producto Ground Failure del USGS (Allstadt et al., 2022) usa el modelo 2 con estos cambios, que la herramienta aplica en la fila «Adaptación local»:</p>",
    "<ul>",
    "<li>El corte de 3 cm/s se evalúa antes de escalar la velocidad por magnitud. Un valor excluido por pendiente queda sin P ni LSE. La curva de extensión conserva su valor para P igual a cero en las celdas evaluables.</li>",
    "<li>Factor de magnitud sobre la PGV, para no sobrestimar en sismos moderados: " + i("\\mathrm{PGV}' = \\mathrm{PGV}\\big/\\left(1 + e^{-2(M_w-6)}\\right)") + ".</li>",
    "<li>" + i("P = 0") + " si la PGA es menor que 0.1 g (Rashidian y Baise, 2020).</li>",
    "<li>No se calcula licuefacción donde la pendiente pasa de 5°.</li>",
    "<li>Tope de lluvia. Rashidian y Baise (2020) encontraron que el modelo sobrestima donde la lluvia anual pasa de 1700 mm (el cuartil superior de su base de datos); por defecto la lluvia se limita a ese valor. La página técnica del USGS no menciona un tope; <a href='https://github.com/gem/oq-engine/blob/v3.24.0/openquake/sep/liquefaction/liquefaction.py#L449-L465'>OpenQuake 3.24.0</a> limita PGV a 150 cm/s y lluvia a 2500 mm antes de invocar una función que vuelve a limitar la lluvia a 1700 mm. El modo histórico conserva el primer tope sin el segundo. Las cuatro opciones están en «Opciones de los modelos». En la Amazonía, con más de 3000 mm al año, la elección importa.</li>",
    "</ul>",
    "<p>El área total equivalente licuada de un sismo es la suma " + i("H = \\sum_i \\mathrm{LSE}_i A_i") + " sobre las celdas con PGA ≥ 0.1 g. El USGS da alerta amarilla por encima de 10 km², naranja por encima de 100 y roja por encima de 1 000.</p>",

    "<h3>4. Entradas</h3>",
    "<div class='tabla'><table><thead><tr><th>Variable</th><th>En el artículo</th><th>Aquí</th></tr></thead><tbody>",
    "<tr><td>PGV, PGA</td><td>ShakeMap del USGS</td><td>Escribes los valores (por ejemplo, la mediana de tu escenario sísmico) o cargas un ShakeMap del USGS</td></tr>",
    "<tr><td>" + i("V_{S30}") + "</td><td>Pendiente de GMTED2010 con Wald y Allen (2007)</td><td>Pendiente a 30″ de las teselas Terrarium con Wald y Allen (2007), o tu valor medido</td></tr>",
    "<tr><td>Lluvia media anual</td><td>WorldClim</td><td>Un valor que escribes; no hay capa de lluvia en la página</td></tr>",
    "<tr><td>Nivel freático</td><td>Modelo global de Fan et al. (2013)</td><td>Un valor que escribes</td></tr>",
    "<tr><td>Distancia a ríos</td><td>Ríos de HydroSHEDS (el artículo no dice cuál producto; todas sus variables están a 30″)</td><td>Red de drenaje calculada desde el mismo relieve con el umbral de los ríos de HydroSHEDS de 15″ (ver abajo)</td></tr>",
    "<tr><td>Distancia a la costa</td><td>Distance to the Nearest Coast (NASA)</td><td>Tierra de Natural Earth 1:10 millones</td></tr>",
    "</tbody></table></div>",
    "<p><b>Red de ríos.</b> La red de ríos de HydroSHEDS de 15″ para Sudamérica usa un umbral de 100 celdas aguas arriba (Lehner et al., 2008). Aquí se repite ese criterio: el relieve de 15″ se rellena con el algoritmo Priority-Flood con " + i("\\varepsilon") + " (Barnes et al., 2014) para que no haya depresiones cerradas, se asigna a cada celda la dirección de mayor descenso de sus 8 vecinas (D8), se acumula el número de celdas aguas arriba y se toman como río las que tienen 100 o más (unos 21 km² de cuenca). La distancia a esa red se calcula con una transformada de distancia euclidiana. En llanuras muy planas (por ejemplo en la Amazonía baja), D8 traza cauces paralelos artificiales y la distancia a río puede salir más corta de lo real.</p>",
    "<p><b>Lluvia y nivel freático.</b> En la página son un solo valor para todo el mapa porque las capas globales pesan cientos de MB; los valores iniciales son solo de ejemplo. 1000 mm más de lluvia suben " + i("X") + " en 0.54 y 10 m más de nivel freático lo bajan en 0.33, lo que puede cambiar el área licuada total más del doble (ver la validación). Para un sitio, usa la lluvia media anual de WorldClim o de una estación del INAMHI y el nivel freático de un pozo cercano o del modelo de Fan et al. (2013). La sección «¿Cuánto cambia…?» de los resultados muestra el efecto en tu sitio.</p>",
    "<p><b>PGV desde la PGA.</b> El escenario sísmico solo da PGV para fallas corticales. Si no tienes PGV, la casilla correspondiente la estima pasando por la intensidad con Worden et al. (2012): la PGA da una IMM y se busca la PGV que da esa misma IMM. Es una aproximación gruesa (cada conversión tiene una desviación de unas 0.6–0.7 unidades de IMM).</p>",

    "<h3>5. Tu perforación</h3>",
    "<p>El mapa compara zonas. Para un punto hacen falta golpes medidos. La ficha usa el ensayo de penetración estándar (SPT) con el método de Idriss y Boulanger (2008, 2010) y el factor de magnitud de Boulanger e Idriss (2014).</p>",
    "<p>La sacudida que recibe cada capa, con " + i("a") + " la PGA en la superficie, " + i("\\sigma_v") + " el esfuerzo total y " + i("\\sigma'_v") + " el efectivo:</p>",
    ec("\\mathrm{CSR} = 0.65\\,\\frac{a}{g}\\,\\frac{\\sigma_v}{\\sigma'_v}\\,r_d, \\qquad r_d = \\exp\\!\\left[-1.012 - 1.126\\sin\\!\\left(\\tfrac{z}{11.73} + 5.133\\right) + \\left(0.106 + 0.118\\sin\\!\\left(\\tfrac{z}{11.28} + 5.142\\right)\\right)M_w\\right]"),
    "<p>Los golpes se llevan a 60 % de energía, se corrigen por el largo del varillaje (Youd et al., 2001; se suman 1.5 m a la profundidad), por el peso del suelo de encima (" + i("C_N \\le 1.7") + ") y por los finos " + i("FC") + ", en %. No se corrige por el diámetro del pozo ni por el muestreador:</p>",
    ec("N_{cs} = (N_1)_{60} + \\exp\\!\\left[1.63 + \\frac{9.7}{FC+0.01} - \\left(\\frac{15.7}{FC+0.01}\\right)^2\\right], \\qquad C_N = \\left(\\frac{p_a}{\\sigma'_v}\\right)^{0.784 - 0.0768\\sqrt{N_{cs}}}"),
    "<p>La resistencia y el factor de seguridad, con " + i("K_\\sigma \\le 1.1") + " por la profundidad y " + i("\\mathrm{MSF}") + " por la duración del sismo:</p>",
    ec("\\mathrm{CRR} = \\exp\\!\\left[\\frac{N_{cs}}{14.1} + \\left(\\frac{N_{cs}}{126}\\right)^2 - \\left(\\frac{N_{cs}}{23.6}\\right)^3 + \\left(\\frac{N_{cs}}{25.4}\\right)^4 - 2.8\\right], \\qquad FS = \\frac{\\mathrm{CRR}\\;\\mathrm{MSF}\\;K_\\sigma}{\\mathrm{CSR}}"),
    ec("\\mathrm{MSF} = 1 + (\\mathrm{MSF}_{max} - 1)\\left(8.64\\,e^{-M_w/4} - 1.325\\right), \\qquad \\mathrm{MSF}_{max} = 1.09 + \\left(\\frac{N_{cs}}{31.5}\\right)^2 \\le 2.2"),
    "<p>Una capa con " + i("FS < 1") + " se licuaría. Es una curva de diseño, del lado prudente: justo en " + i("FS = 1") + " la probabilidad es del 16 %. La probabilidad de cada capa sale de la ecuación 6.26 de Idriss y Boulanger (2010), con la constante 2.67 y una desviación de 0.13. Desde 37.5 golpes corregidos la arena se toma como densa. Las arcillas y las capas sobre el agua no se evalúan.</p>",
    "<p>El índice LPI de Iwasaki et al. (1978) suma lo que falta para llegar a 1 en los primeros 20 m, con más peso arriba: " + i("\\mathrm{LPI} = \\int_0^{20} (1-FS)(10 - 0.5z)\\,dz") + ". Con 0 la posibilidad de daños en la superficie es muy baja; hasta 5, baja; hasta 15, alta; más de 15, muy alta (Iwasaki et al., 1982). Toprak y Holzer (2003) encontraron en California señales en la superficie en el 58 % de los sitios con 5 o más y en el 93 % con 15 o más.</p>",
    "<p><b>Comprobación.</b> Con los 254 casos de campo de esos dos informes, los pasos intermedios coinciden con los publicados: la mitad de los golpes corregidos difiere en menos de 0.05. De los 133 sitios que se licuaron, la página marca 127. De los 118 que no, marca 30 de más: avisa antes que callar. En los 24 casos que los autores agregaron en 2014, con la curva ya fijada, acierta 17 de 18 que se licuaron y marca de más los 6 que no. Los otros 230 sirvieron para ajustar la curva, así que no son una prueba independiente. No hay casos de Ecuador: el estudio de perforaciones de Portoviejo no publica los golpes por pozo (Ortiz-Hernández et al., 2022).</p>",

    "<h3>6. Límites</h3>",
    "<ul>",
    "<li>Es una evaluación regional de primer nivel con celdas de 1 km. No ve un relleno, un estrato de arena o un nivel freático local: eso solo lo dan los ensayos (SPT, CPT, " + i("V_S") + " medido). Con golpes SPT, la ficha Tu perforación los usa.</li>",
    "<li>El modelo no se ajustó con sismos de Ecuador ni de subducción sudamericana; la validación, más abajo, lo compara con lo observado en 2016.</li>",
    "<li>El mapa dice poco sobre el punto exacto. Frente a un inventario de campo de 2016, los sitios con desplazamiento lateral superan a una celda cualquiera 60 de cada 100 veces, y 65 si se toma la mejor de las nueve celdas de alrededor. El producto oficial del USGS da 53 y 56.</li>",
    "<li>Los resultados dependen del ShakeMap o del escenario que uses: la sacudida tiene su propia incertidumbre (un factor de 2 en la PGV es normal).</li>",
    "<li>Las capas cubren Ecuador continental (81.2° a 75.0° O, 5.2° S a 1.6° N); Galápagos no está incluido.</li>",
    "</ul>",

    "<h3>Referencias</h3>",
    "<ol class='referencias'>",
    "<li>Allen, T. I. y Wald, D. J. (2007). Topographic slope as a proxy for seismic site-conditions (V<sub>S30</sub>) and amplification around the globe. U.S. Geological Survey Open-File Report 2007-1357. " + doi("10.3133/ofr20071357") + "</li>",
    "<li>Allstadt, K. E., Thompson, E. M., Jibson, R. W., Wald, D. J., Hearne, M., Hunter, E. J., Fee, J., Schovanec, H., Slosky, D. y Haynie, K. L. (2022). The US Geological Survey ground failure product: Near-real-time estimates of earthquake-triggered landslides and liquefaction. Earthquake Spectra, 38(1), 5–36. " + doi("10.1177/87552930211032685") + "</li>",
    "<li>Barnes, R., Lehman, C. y Mulla, D. (2014). Priority-flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models. Computers &amp; Geosciences, 62, 117–127. " + doi("10.1016/j.cageo.2013.04.024") + "</li>",
    "<li>Beauval, C., Mariniere, J., Laurendeau, A., Singaucho, J.-C., Viracucha, C., Vallée, M., Maufroy, E., Mercerat, D., Yepes, H., Ruiz, M. y Alvarado, A. (2017). Comparison of observed ground-motion attenuation for the 16 April 2016 Mw 7.8 Ecuador megathrust earthquake and its two largest aftershocks with existing ground-motion prediction equations. Seismological Research Letters, 88(2A), 287–299. " + doi("10.1785/0220160150") + "</li>",
    "<li>Boulanger, R. W. e Idriss, I. M. (2014). CPT and SPT based liquefaction triggering procedures. Report UCD/CGM-14/01, University of California, Davis.</li>",
    "<li>Castillo, R., Duran, B., Kegyes-Brassai, O., Safiey, A., Holtzer, G., Prevatt, D., Robertson, I. y Mosalam, K. (2023). StEER: 2023 Ecuador Earthquake Preliminary Virtual Reconnaissance Report (PVRR). DesignSafe-CI. " + doi("10.17603/ds2-2kp1-cc91") + "</li>",
    "<li>Chunga, K., Livio, F. A., Martillo, C., Lara-Saavedra, H., Ferrario, M. F., Zevallos, I. y Michetti, A. M. (2019). Landslides triggered by the 2016 Mw 7.8 Pedernales, Ecuador earthquake: Correlations with ESI-07 intensity, lithology, slope and PGA-h. Geosciences, 9(9), 371. " + doi("10.3390/geosciences9090371") + " Inventario en su material suplementario, CC BY 4.0.</li>",
    "<li>EEFIT (2018). The Muisne, Ecuador earthquake of 16 April 2016. A field report by EEFIT. Institution of Structural Engineers, Londres.</li>",
    "<li>Fan, Y., Li, H. y Miguez-Macho, G. (2013). Global patterns of groundwater table depth. Science, 339(6122), 940–943. " + doi("10.1126/science.1229881") + "</li>",
    "<li>Idriss, I. M. y Boulanger, R. W. (2008). Soil liquefaction during earthquakes. Monograph MNO-12, Earthquake Engineering Research Institute.</li>",
    "<li>Idriss, I. M. y Boulanger, R. W. (2010). SPT-based liquefaction triggering procedures. Report UCD/CGM-10/02, University of California, Davis.</li>",
    "<li>Iwasaki, T., Tatsuoka, F., Tokida, K. y Yasuda, S. (1978). A practical method for assessing soil liquefaction potential based on case studies at various sites in Japan. 2nd International Conference on Microzonation, 885–896. La clasificación en Iwasaki, T., Tokida, K., Tatsuoka, F., Watanabe, S., Yasuda, S. y Sato, H. (1982), 3rd International Conference on Microzonation. Definición y clasificación tomadas de trabajos que los citan.</li>",
    "<li>Lehner, B., Verdin, K. y Jarvis, A. (2008). New global hydrography derived from spaceborne elevation data. Eos, 89(10), 93–94. " + doi("10.1029/2008EO100001") + "</li>",
    "<li>Ortiz-Hernández, E., Chunga, K., Pastor, J. L. y Toulkeridis, T. (2022). Assessing susceptibility to soil liquefaction using the Standard Penetration Test (SPT). A case study from the city of Portoviejo, coastal Ecuador. Land, 11(4), 463. " + doi("10.3390/land11040463") + "</li>",
    "<li>Rashidian, V. y Baise, L. G. (2020). Regional efficacy of a global geospatial liquefaction model. Engineering Geology, 272, 105644. " + doi("10.1016/j.enggeo.2020.105644") + "</li>",
    "<li>Toprak, S. y Holzer, T. L. (2003). Liquefaction potential index: Field assessment. Journal of Geotechnical and Geoenvironmental Engineering, 129(4), 315–322. " + doi("10.1061/(ASCE)1090-0241(2003)129:4(315)") + "</li>",
    "<li>Wald, D. J. y Allen, T. I. (2007). Topographic slope as a proxy for seismic site conditions and amplification. Bulletin of the Seismological Society of America, 97(5), 1379–1395. " + doi("10.1785/0120060267") + "</li>",
    "<li>Worden, C. B., Gerstenberger, M. C., Rhoades, D. A. y Wald, D. J. (2012). Probabilistic relationships between ground-motion parameters and Modified Mercalli intensity in California. Bulletin of the Seismological Society of America, 102(1), 204–221. " + doi("10.1785/0120110156") + "</li>",
    "<li>Youd, T. L., Idriss, I. M., Andrus, R. D., et al. (2001). Liquefaction resistance of soils: Summary report from the 1996 NCEER and 1998 NCEER/NSF workshops. Journal of Geotechnical and Geoenvironmental Engineering, 127(10), 817–833. " + doi("10.1061/(ASCE)1090-0241(2001)127:10(817)") + "</li>",
    "<li>Zhu, J., Baise, L. G. y Thompson, E. M. (2017). An updated geospatial liquefaction model for global application. Bulletin of the Seismological Society of America, 107(3), 1365–1385. " + doi("10.1785/0120160198") + "</li>",
    "</ol>",
    "<p class='nota'>Datos: AWS Terrain Tiles (Tilezen; en tierra, SRTM de NASA y USGS), Natural Earth (dominio público), ShakeMap y Ground Failure del USGS (dominio público). El código de los modelos se comparó con OpenQuake Engine (GEM, AGPL), sin copiar código.</p>"
  ].join("\n");

  function render(cont) {
    cont.innerHTML = HTML;
    if (!root.katex) return;
    cont.querySelectorAll("[data-tex]").forEach(function (e) {
      root.katex.render(e.getAttribute("data-tex"), e, { displayMode: true, throwOnError: false });
    });
    cont.querySelectorAll("[data-texi]").forEach(function (e) {
      root.katex.render(e.getAttribute("data-texi"), e, { displayMode: false, throwOnError: false });
    });
  }

  root.METODO = { render: render, HTML: HTML };
})(typeof window !== "undefined" ? window : this);
