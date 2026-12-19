# Suelo y licuefacción

Herramienta web para estimar, en cualquier sitio de Ecuador continental, el Vs30 a partir de la pendiente del terreno y la probabilidad de licuefacción ante un sismo. La sacudida puede venir de tu [escenario sísmico](https://henryconteron.github.io/escenario-sismico/) o del ShakeMap del USGS de un sismo real.

Página: https://henryconteron.github.io/sitio-licuefaccion/

## Qué hace

- **Vs30 desde la pendiente** con los rangos de Wald y Allen (2007) para regiones tectónicamente activas, sobre una malla de 30″ (≈ 0.93 km) de todo Ecuador continental, la misma resolución del artículo. Si tienes un Vs30 medido, lo usa en su lugar.
- **Probabilidad de licuefacción** con el modelo geoespacial de Zhu, Baise y Thompson (2017), en sus versiones general y costera, y con la versión del producto Ground Failure del USGS (Allstadt et al., 2022) con el umbral de PGA y el tope de lluvia de Rashidian y Baise (2020): probabilidad, extensión areal licuada y cuánto cambia el resultado con las entradas más inciertas.
- **Mapas** de Vs30, pendiente, distancia a ríos, probabilidad y área licuada, con el área total equivalente licuada de un sismo.
- **Conexión con el escenario sísmico**: un enlace abre el escenario con el sitio y su Vs30; la PGA y la PGV del escenario se copian de vuelta. Para sismos de interfase o intraplaca (sin PGV en el escenario) la PGV se puede estimar desde la PGA con Worden et al. (2012).
- **ShakeMap del USGS**: carga el grid.xml de cualquier evento por su código (por ejemplo `us20005j32`, Pedernales 2016) o desde un archivo.
- Guarda los datos en el navegador y en el enlace, y exporta CSV.

Las pestañas **Validación** y **Metodología** tienen las ecuaciones, los coeficientes con su fuente, las referencias con DOI y los límites.

## Verificación

```
node tests/pruebas.js
```

114 pruebas (Node 18 o más nuevo):

- Tabla de Wald y Allen (2007) cotejada con la tabla 2 de Allen y Wald (2007, USGS OFR 2007-1357), con sus bordes.
- Coeficientes de Zhu et al. (2017) cotejados con la tabla 3 y la ecuación 2 del artículo.
- Los 10 sitios de prueba de OpenQuake (GEM) para los modelos costero, general y USGS: probabilidad y extensión areal coinciden con diferencia máxima de 4 × 10⁻⁸.
- Cortes de los modelos (PGV < 3 cm/s, Vs30 > 620 m/s, PGA < 0.1 g, pendiente > 5°), topes de lluvia (1700 mm de Rashidian y Baise, 2020, o 2500 mm y 150 cm/s de OpenQuake), monotonía, conversión PGA→PGV y lectura de las capas en lugares conocidos.

La pestaña Validación repite la comparación con OpenQuake en el navegador y, con el ShakeMap del sismo de Pedernales (2016), compara con los sitios donde se observó licuefacción (EEFIT, 2018), con el área total que estimó el USGS (2 534 km²) para varias combinaciones de lluvia y nivel freático, y con el Vs30 que usó el ShakeMap (con el punto medio y con la interpolación dentro de cada rango).

## Límites

- Es una evaluación regional con celdas de 1 km: no reemplaza ensayos de campo (SPT, CPT, Vs medido) ni un estudio geotécnico.
- El Vs30 desde la pendiente es un indicador con mucha dispersión; falla en mesetas de roca, rellenos y valles estrechos.
- La lluvia media anual y el nivel freático son un valor que escribe el usuario, no capas, y pesan mucho: en Pedernales 2016 el área total licuada cambia más del doble entre combinaciones razonables.
- El modelo de Zhu et al. (2017) no se ajustó con sismos de Sudamérica.
- No incluye Galápagos.

## Capas

`data/capas.bin.gz` (≈ 1.9 MB) tiene cinco capas de 744 × 816 celdas (81.2° a 75.0° O, 5.2° S a 1.6° N): región, pendiente, distancia a río, distancia a la costa y elevación. El formato está en `data/capas.json`. Se generan con `scripts/precalc.py` (numpy, scipy y Pillow):

1. Relieve de las teselas Terrarium de AWS Terrain Tiles en zoom 9 (en tierra vienen de SRTM), remuestreado a 15″ y promediado a 30″.
2. Pendiente a 30″ con diferencias centradas.
3. Red de ríos al estilo de HydroSHEDS: Priority-Flood + ε (Barnes et al., 2014), direcciones D8 y ríos con 100 o más celdas de 15″ aguas arriba.
4. Costa y países de Natural Earth 1:10 millones; distancias con transformada de distancia euclidiana.

## Archivos

```
index.html            página
js/modelos.js         Wald y Allen, Zhu et al., versión USGS, Worden
js/capas.js           lectura de las capas
js/shakemap.js        lectura del grid.xml del USGS
js/app.js             interfaz y mapa
js/validacion.js      pestaña de validación
js/metodologia.js     pestaña de metodología
data/                 capas precalculadas
scripts/precalc.py    cómo se generan las capas
vendor/katex/         KaTeX para las ecuaciones (MIT)
tests/pruebas.js      pruebas
```

## Datos y licencias

- Código bajo licencia [MIT](LICENSE).
- Relieve: AWS Terrain Tiles (Tilezen), en tierra derivado de SRTM (NASA y USGS), de uso libre con atribución.
- Costa y países: Natural Earth, dominio público.
- ShakeMap: USGS, dominio público (se descarga en el momento, no está en el repositorio).
